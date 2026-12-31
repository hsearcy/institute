import * as THREE from "three";
import type { Level } from "./Graphics";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import type { WorldMood } from "./ValleyWorld";

export interface MotionBlurParams {
  /** Effective clamped strength in [0, 1] (0 on "low" detail or when bypassed). */
  strength: number;
  /** Normalized screen-space X direction (0 when directionless). */
  dirX: number;
  /** Normalized screen-space Y direction (0 when directionless). */
  dirY: number;
  /** Radial focal-sharp blur factor in [0, 1]. */
  radial: number;
  /** True when the shader bypasses extra texture fetches completely. */
  bypassed: boolean;
}

export interface ImpactPostParams {
  /** Clamped impact pulse in [0, 1]. */
  pulse: number;
  /** Final bloom strength (bounded to prevent blown-out whites). */
  bloomStrength: number;
  /** Final bloom threshold (transiently lowered during impact, floored safely). */
  bloomThreshold: number;
  /** Whether UnrealBloomPass is active at the current detail level. */
  bloomEnabled: boolean;
  /** Subtle element-tinted bloom composite multiplier [r, g, b] in [0, 1]. */
  bloomTint: [number, number, number];
  /** Balanced warm/element-tinted grade glow color [r, g, b] in [0, 1]. */
  gradeTint: [number, number, number];
  /** Transient S-curve contrast lift applied in PainterlyGradeShader. */
  contrastBoost: number;
  /** Transient vignette boost applied in PainterlyGradeShader. */
  vignetteBoost: number;
}

export const DEFAULT_IMPACT_TINT_HEX = 0xffc878;
const MOTION_BLUR_EPSILON = 0.001;

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * Safely converts a 24-bit RGB hex integer to normalized [r, g, b] in [0, 1].
 * Falls back to warm golden amber on undefined, NaN, Infinity, or out-of-range values.
 */
export function hexToSafeTintRgb(tintHex?: number): [number, number, number] {
  const valid =
    typeof tintHex === "number" &&
    Number.isFinite(tintHex) &&
    tintHex >= 0 &&
    tintHex <= 0xffffff;
  const hex = valid ? Math.round(tintHex) & 0xffffff : DEFAULT_IMPACT_TINT_HEX;
  return [
    ((hex >> 16) & 0xff) / 255,
    ((hex >> 8) & 0xff) / 255,
    (hex & 0xff) / 255,
  ];
}

/**
 * Clamps and validates directional + radial velocity motion blur parameters.
 * Guarantees NaN-safety, unit direction normalization, and complete bypass on
 * Laptop ("low") detail or negligible strength so idle/explore costs 0 extra fetches.
 */
export function clampMotionBlurParams(
  strength: number,
  dirX = 1,
  dirY = 0,
  radial = 0,
  detail: Level = "high",
): MotionBlurParams {
  const rawStrength = THREE.MathUtils.clamp(finiteOr(strength, 0), 0, 1);
  const clampedRadial = THREE.MathUtils.clamp(finiteOr(radial, 0), 0, 1);
  const rx = finiteOr(dirX, 0);
  const ry = finiteOr(dirY, 0);
  const dirLen = Math.hypot(rx, ry);
  const nx = dirLen > 1e-5 ? rx / dirLen : 0;
  const ny = dirLen > 1e-5 ? ry / dirLen : 0;

  const detailScale = detail === "low" ? 0 : detail === "balanced" ? 0.78 : 1;
  const scaledStrength = rawStrength * detailScale;
  const hasVector = dirLen > 1e-5 || clampedRadial >= MOTION_BLUR_EPSILON;
  const bypassed = scaledStrength < MOTION_BLUR_EPSILON || !hasVector;

  return {
    strength: bypassed ? 0 : scaledStrength,
    dirX: nx,
    dirY: ny,
    radial: clampedRadial,
    bypassed,
  };
}

/**
 * Computes bounded, NaN-safe post-processing parameters for combat impact pulses.
 * Drives both a subtle element-tinted bloom surge and a warm/element-tinted radial
 * contrast punch without ever blowing out whites or washing out actor silhouettes.
 */
export function computeImpactPostParams(
  baseThreshold: number,
  baseStrength: number,
  amount: number,
  tintHex?: number,
  detail: Level = "high",
): ImpactPostParams {
  const safeBaseThreshold = THREE.MathUtils.clamp(
    finiteOr(baseThreshold, 0.9),
    0.4,
    2.0,
  );
  const safeBaseStrength = THREE.MathUtils.clamp(
    finiteOr(baseStrength, 0.2),
    0,
    1.0,
  );
  const pulse = THREE.MathUtils.clamp(finiteOr(amount, 0), 0, 1);
  const rawTint = hexToSafeTintRgb(tintHex);
  const peak = Math.max(rawTint[0], rawTint[1], rawTint[2]);
  const gradeTint: [number, number, number] =
    peak > 0.001
      ? [
          THREE.MathUtils.lerp(rawTint[0] / peak, 1.0, 0.22),
          THREE.MathUtils.lerp(rawTint[1] / peak, 1.0, 0.22),
          THREE.MathUtils.lerp(rawTint[2] / peak, 1.0, 0.22),
        ]
      : [0.95, 0.88, 0.78];

  const bloomEnabled = detail !== "low";
  const surge = bloomEnabled
    ? pulse * (detail === "balanced" ? 0.82 : 1.0)
    : 0;
  const bloomStrength = bloomEnabled
    ? Math.min(0.68, safeBaseStrength + surge * 0.22)
    : safeBaseStrength;
  const bloomThreshold = bloomEnabled
    ? Math.max(0.62, safeBaseThreshold - surge * 0.14)
    : safeBaseThreshold;
  const tintWeight = surge * 0.42;
  const bloomTint: [number, number, number] = [
    THREE.MathUtils.lerp(1.0, gradeTint[0], tintWeight),
    THREE.MathUtils.lerp(1.0, gradeTint[1], tintWeight),
    THREE.MathUtils.lerp(1.0, gradeTint[2], tintWeight),
  ];

  return {
    pulse,
    bloomStrength,
    bloomThreshold,
    bloomEnabled,
    bloomTint,
    gradeTint,
    contrastBoost: pulse * 0.14,
    vignetteBoost: pulse * 0.09,
  };
}

export interface PostProcessHandle {
  setDetail: (level: Level) => void;
  setMood: (mood: WorldMood) => void;
  setDayNight: (nightFactor: number, sunsetFactor: number) => void;
  setImpactPulse: (amount: number, tintHex?: number) => void;
  setMotionBlur: (
    strength: number,
    dirX?: number,
    dirY?: number,
    radial?: number,
  ) => void;
  resize: (width: number, height: number) => void;
  /**
   * Executes a callback with the composer's HDR linear render target bound so
   * `renderer.compile(...)` warmups match the exact RenderPass shader cache keys
   * (preventing first-cast shader recompilations).
   */
  withRenderTarget: (fn: () => void) => void;
  getSceneRenderInfo: () => {
    drawCalls: number;
    triangles: number;
    postPasses: number;
    postPassTriangles: number;
  };
  getMsaaSamples: () => number;
  getRendererInfo: () => {
    rendererName: string;
    vendor: string;
    maxSamples: number;
    msaaSamples: number;
    pixelRatio: number;
    width: number;
    height: number;
  };
  render: () => void;
  dispose: () => void;
}

interface MoodPostPreset {
  bloomThreshold: number;
  bloomStrength: number;
  bloomRadius: number;
  shadowTint: [number, number, number];
  highlightTint: [number, number, number];
  splitStrength: number;
  vignette: number;
  vignetteColor: [number, number, number];
  vibrance: number;
  contrast: number;
  toeDepth: number;
  highlightRolloff: number;
  coolSatBoost: number;
}

const POST_MOOD_PRESETS: Record<WorldMood, MoodPostPreset> = {
  inkwellDusk: {
    bloomThreshold: 0.90,
    bloomStrength: 0.27,
    bloomRadius: 0.50,
    shadowTint: [0.78, 0.86, 1.16],
    highlightTint: [1.10, 1.01, 0.87],
    splitStrength: 0.46,
    vignette: 0.25,
    vignetteColor: [0.22, 0.21, 0.36],
    vibrance: 0.14,
    contrast: 0.12,
    toeDepth: 0.18,
    highlightRolloff: 0.26,
    coolSatBoost: 0.07,
  },
  sunlitMeadow: {
    bloomThreshold: 1.12,
    bloomStrength: 0.11,
    bloomRadius: 0.38,
    shadowTint: [0.75, 0.96, 1.03],
    highlightTint: [1.03, 1.005, 0.955],
    splitStrength: 0.36,
    vignette: 0.15,
    vignetteColor: [0.23, 0.35, 0.33],
    vibrance: 0.13,
    contrast: 0.15,
    toeDepth: 0.27,
    highlightRolloff: 0.54,
    coolSatBoost: 0.16,
  },
  slateStudio: {
    bloomThreshold: 0.96,
    bloomStrength: 0.18,
    bloomRadius: 0.4,
    shadowTint: [0.94, 0.98, 1.04],
    highlightTint: [1.02, 1.01, 0.99],
    splitStrength: 0.22,
    vignette: 0.26,
    vignetteColor: [0.22, 0.28, 0.32],
    vibrance: 0.07,
    contrast: 0.11,
    toeDepth: 0.1,
    highlightRolloff: 0.22,
    coolSatBoost: 0.04,
  },
};

const STARLIT_NIGHT_POST: MoodPostPreset = {
  bloomThreshold: 0.84,
  bloomStrength: 0.32,
  bloomRadius: 0.56,
  shadowTint: [0.74, 0.84, 1.22],
  highlightTint: [1.06, 0.99, 0.92],
  splitStrength: 0.44,
  vignette: 0.26,
  vignetteColor: [0.11, 0.15, 0.30],
  vibrance: 0.13,
  contrast: 0.11,
  toeDepth: 0.14,
  highlightRolloff: 0.24,
  coolSatBoost: 0.12,
};

const PainterlyGradeShader = {
  name: "InkwellPainterlyGradeShader",
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uShadowTint: { value: new THREE.Vector3(0.78, 0.86, 1.18) },
    uHighlightTint: { value: new THREE.Vector3(1.11, 1.01, 0.86) },
    uSplitStrength: { value: 0.48 },
    uVignette: { value: 0.26 },
    uVignetteColor: { value: new THREE.Vector3(0.24, 0.22, 0.38) },
    uVibrance: { value: 0.13 },
    uContrast: { value: 0.11 },
    uToeDepth: { value: 0.16 },
    uHighlightRolloff: { value: 0.24 },
    uCoolSatBoost: { value: 0.06 },
    uImpactPulse: { value: 0.0 },
    uImpactTint: { value: new THREE.Vector3(1.0, 0.83, 0.58) },
    uMotionBlur: { value: 0.0 },
    uMotionDir: { value: new THREE.Vector2(1.0, 0.0) },
    uMotionRadial: { value: 0.0 },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uEdgeAaStrength: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uSplitStrength;
    uniform float uVignette;
    uniform vec3 uVignetteColor;
    uniform float uVibrance;
    uniform float uContrast;
    uniform float uToeDepth;
    uniform float uHighlightRolloff;
    uniform float uCoolSatBoost;
    uniform float uImpactPulse;
    uniform vec3 uImpactTint;
    uniform float uMotionBlur;
    uniform vec2 uMotionDir;
    uniform float uMotionRadial;
    uniform vec2 uTexelSize;
    uniform float uEdgeAaStrength;
    varying vec2 vUv;

    float getLuma(vec3 c) {
      return dot(max(c, vec3(0.0)), vec3(0.2126, 0.7152, 0.0722));
    }

    vec3 safeRgb(vec3 c) {
      return vec3(
        (c.r >= 0.0 && c.r < 1e4) ? c.r : 0.0,
        (c.g >= 0.0 && c.g < 1e4) ? c.g : 0.0,
        (c.b >= 0.0 && c.b < 1e4) ? c.b : 0.0
      );
    }

    vec3 safeSample(vec2 uv) {
      return safeRgb(texture2D(tDiffuse, uv).rgb);
    }

    void main() {
      vec3 col = safeSample(vUv);

      // 0. Subpixel edge-gradient clamped FXAA-lite silhouette anti-aliasing micro-pass:
      // Smooths high-contrast silhouette jaggedness on fur ears, pine needles, and grass tips
      // while preserving crisp interior fur & stone brushwork via directional coherence clamping!
      if (uEdgeAaStrength > 0.001) {
        vec2 px = uTexelSize;
        vec3 cN  = safeSample(vUv + vec2( 0.0,  -px.y));
        vec3 cS  = safeSample(vUv + vec2( 0.0,   px.y));
        vec3 cW  = safeSample(vUv + vec2(-px.x,  0.0 ));
        vec3 cE  = safeSample(vUv + vec2( px.x,  0.0 ));
        vec3 cNW = safeSample(vUv + vec2(-px.x, -px.y));
        vec3 cNE = safeSample(vUv + vec2( px.x, -px.y));
        vec3 cSW = safeSample(vUv + vec2(-px.x,  px.y));
        vec3 cSE = safeSample(vUv + vec2( px.x,  px.y));

        float lM  = getLuma(col);
        float lN  = getLuma(cN);
        float lS  = getLuma(cS);
        float lW  = getLuma(cW);
        float lE  = getLuma(cE);
        float lNW = getLuma(cNW);
        float lNE = getLuma(cNE);
        float lSW = getLuma(cSW);
        float lSE = getLuma(cSE);

        float lMin = min(lM, min(min(lN, lS), min(lW, lE)));
        float lMax = max(lM, max(max(lN, lS), max(lW, lE)));
        float lRange = lMax - lMin;
        float edgeThresh = max(0.048, lMax * 0.115);

        if (lRange > edgeThresh) {
          // Sobel-weighted edge tangent for coherent silhouette alignment (ears, pine needles, blades)
          vec2 dirRaw = vec2(
            -((lNW + 2.0 * lN + lNE) - (lSW + 2.0 * lS + lSE)),
             ((lNW + 2.0 * lW + lSW) - (lNE + 2.0 * lE + lSE))
          ) * 0.25;

          float gradMag = length(dirRaw);
          float dirCoherence = smoothstep(0.26, 0.78, gradMag / max(lRange, 0.001));
          float lAvg = (lN + lS + lW + lE) * 0.25;
          float subpix = clamp(abs(lAvg - lM) / max(lRange, 0.001), 0.0, 1.0);
          float subpixClamp = smoothstep(0.08, 0.56, subpix) * (0.45 + 0.55 * dirCoherence);

          float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
          float rcpDirMin = 1.0 / (min(abs(dirRaw.x), abs(dirRaw.y)) + dirReduce);
          vec2 dir = clamp(dirRaw * rcpDirMin, vec2(-2.6), vec2(2.6)) * px;

          vec3 innerA = safeSample(vUv + dir * 0.20);
          vec3 innerB = safeSample(vUv - dir * 0.20);
          vec3 rgbA = (innerA + innerB) * 0.5;

          vec3 outerA = safeSample(vUv + dir * 0.50);
          vec3 outerB = safeSample(vUv - dir * 0.50);
          vec3 rgbB = rgbA * 0.5 + (outerA + outerB) * 0.25;

          float lumaB = getLuma(rgbB);
          float lMinAll = min(lMin, min(min(lNW, lNE), min(lSW, lSE)));
          float lMaxAll = max(lMax, max(max(lNW, lNE), max(lSW, lSE)));
          vec3 smoothed = (lumaB < lMinAll || lumaB > lMaxAll) ? rgbA : rgbB;

          float edgeMask = smoothstep(edgeThresh, edgeThresh + 0.14, lRange);
          float blend = edgeMask * clamp(dirCoherence * 0.78 + subpixClamp * 0.42, 0.0, 1.0);
          col = mix(col, smoothed, clamp(blend * uEdgeAaStrength * 0.86, 0.0, 0.88));
        }
      }

      // 0.5. GPU-cheap 7-tap focal-protected directional + radial velocity motion blur.
      // Completely bypassed when uMotionBlur < 0.001 so idle/explore pays 0 extra texture fetches.
      // Protects the central combat focal region so creature silhouettes stay razor-sharp while
      // peripheral speed-streaks frame high-velocity dashes, dives, and impacts without tap ghosting.
      if (uMotionBlur > 0.001) {
        float mbStrength = clamp(uMotionBlur, 0.0, 1.0);
        float mbRadial = clamp(uMotionRadial, 0.0, 1.0);
        vec2 mbCentered = vUv - 0.5;
        float mbDist = length(mbCentered * vec2(1.18, 1.0));
        float edgeMask = smoothstep(0.24, 0.74, mbDist);
        float focalMask = mix(0.06, 1.0, edgeMask);
        float dirLen = length(uMotionDir);
        vec2 unitDir = dirLen > 0.0001 ? uMotionDir / dirLen : vec2(0.0);
        float radLen = length(mbCentered);
        vec2 unitRad = radLen > 0.0001 ? mbCentered / radLen : vec2(0.0);
        vec2 rawVec = dirLen > 0.0001
          ? mix(unitDir, unitRad, mbRadial * 0.72)
          : unitRad;
        float rawLen = length(rawVec);
        vec2 blurDir = rawLen > 0.0001 ? rawVec / rawLen : vec2(0.0);
        vec2 stepUv = blurDir * (mbStrength * focalMask * 0.0072);
        if (dot(stepUv, stepUv) > 1e-8) {
          vec3 sNeg3 = safeSample(clamp(vUv - stepUv, vec2(0.001), vec2(0.999)));
          vec3 sNeg2 = safeSample(clamp(vUv - stepUv * 0.6667, vec2(0.001), vec2(0.999)));
          vec3 sNeg1 = safeSample(clamp(vUv - stepUv * 0.3333, vec2(0.001), vec2(0.999)));
          vec3 sPos1 = safeSample(clamp(vUv + stepUv * 0.3333, vec2(0.001), vec2(0.999)));
          vec3 sPos2 = safeSample(clamp(vUv + stepUv * 0.6667, vec2(0.001), vec2(0.999)));
          vec3 sPos3 = safeSample(clamp(vUv + stepUv, vec2(0.001), vec2(0.999)));
          col = col * 0.28 + (sNeg1 + sPos1) * 0.19 + (sNeg2 + sPos2) * 0.11 + (sNeg3 + sPos3) * 0.06;
        }
      }

      // Perceptual luminance in sRGB
      float luma = getLuma(col);

      // 1. Filmic highlight shoulder rolloff with warm/emerald chroma preservation
      // Keeps bright flame plumes, sunlit grass tips, ears & chest fur detailed instead of clipping flat white
      float peak = max(col.r, max(col.g, col.b));
      if (uHighlightRolloff > 0.001 && peak > 0.56) {
        float hiPeak = peak - 0.56;
        float rolledPeak = 0.56 + hiPeak / (1.0 + hiPeak * uHighlightRolloff * 2.45);
        float peakRatio = rolledPeak / max(peak, 0.0001);
        vec3 rolledCol = col * peakRatio;

        // Gentle luminance shoulder for balanced mid-highs
        if (luma > 0.60) {
          float hiLuma = luma - 0.60;
          float targetLuma = 0.60 + hiLuma / (1.0 + hiLuma * uHighlightRolloff * 2.25);
          vec3 lumaScaled = col * (targetLuma / max(luma, 0.0001));
          rolledCol = mix(rolledCol, lumaScaled, 0.44);
        }

        // Preserve warm gold, fiery orange & sunlit emerald chroma separation in upper highlights
        float rolledLuma = getLuma(rolledCol);
        float hiChromaKeep = smoothstep(0.56, 0.96, peak) * (0.18 + uHighlightRolloff * 0.26);
        vec3 chromaKept = mix(vec3(rolledLuma), rolledCol, 1.0 + hiChromaKeep);
        col = mix(rolledCol, max(chromaKept, vec3(0.0)), 0.82);
        luma = getLuma(col);
      }

      // 2. Calibrated toe contrast deepening (rich deep-emerald grass shadow contrast without crushing blacks)
      float toeMask = (1.0 - smoothstep(0.04, 0.52, luma)) * smoothstep(0.0, 0.035, luma);
      vec3 deepened = pow(max(col, vec3(0.0001)), vec3(1.0 + uToeDepth));
      col = mix(col, deepened, toeMask * 0.88);
      luma = dot(col, vec3(0.2126, 0.7152, 0.0722));

      // 3. Mood-calibrated warm-highlights / cool-shadows split toning
      // Protects deep blacks and pure-white glints from color cast
      float shadowMask = (1.0 - smoothstep(0.04, 0.56, luma)) * smoothstep(0.0, 0.06, luma);
      float highMask = smoothstep(0.46, 0.90, luma) * (1.0 - smoothstep(0.95, 1.0, luma));
      col = mix(col, col * uShadowTint, shadowMask * uSplitStrength);
      col = mix(col, col * uHighlightTint, highMask * uSplitStrength);

      // 4. Selective painterly vibrance + rich emerald-foliage & sky cool-channel richness
      float maxC = max(col.r, max(col.g, col.b));
      float minC = min(col.r, min(col.g, col.b));
      float sat = maxC - minC;
      float vibAmt = uVibrance * (1.0 - smoothstep(0.25, 0.85, sat));
      float coolWeight = clamp((col.g + col.b) * 0.5 - col.r + 0.24, 0.0, 1.0);
      float emeraldShadowLift = (1.0 - smoothstep(0.18, 0.62, luma)) * clamp(col.g - col.r * 0.85, 0.0, 0.5);
      float coolBoost =
        uCoolSatBoost * coolWeight * (1.0 - smoothstep(0.42, 0.88, sat)) +
        emeraldShadowLift * uCoolSatBoost * 0.55;
      col = mix(vec3(luma), col, 1.0 + vibAmt + coolBoost);

      // 5. Subtle filmic S-curve micro-contrast lift (preserves painted brushwork)
      vec3 clampedCol = clamp(col, 0.0, 1.0);
      vec3 sCurve = clampedCol * clampedCol * (3.0 - 2.0 * clampedCol);
      col = mix(clampedCol, sCurve, uContrast);

      // 6. Transient element-tinted radial contrast & glow punch on heavy/elemental impacts
      vec2 centered = vUv - 0.5;
      float dist = length(centered * vec2(1.18, 1.0));
      if (uImpactPulse > 0.001) {
        float pulse = clamp(uImpactPulse, 0.0, 1.0);
        float centerGlow = 1.0 - smoothstep(0.0, 0.78, dist);
        float edgeRim = smoothstep(0.32, 0.92, dist);
        // Highlight headroom guard keeps whites crisp and actor silhouettes unobstructed
        float headroom = 1.0 - smoothstep(0.68, 0.98, getLuma(col));
        vec3 tint = clamp(uImpactTint, vec3(0.0), vec3(1.0));
        col += tint * (0.068 * centerGlow + 0.022 * edgeRim) * pulse * (0.35 + 0.65 * headroom);
        vec3 impactCurve = clamp(col, 0.0, 1.0);
        impactCurve = impactCurve * impactCurve * (3.0 - 2.0 * impactCurve);
        col = mix(col, impactCurve, pulse * 0.14);
      }

      // 7. Soft mood-tinted cinematic edge vignette
      float vig = smoothstep(0.42, 0.98, dist);
      float vigAmount = clamp(uVignette + uImpactPulse * 0.09, 0.0, 0.55);
      vec3 vigTint = mix(
        uVignetteColor,
        uVignetteColor * (0.74 + 0.36 * clamp(uImpactTint, vec3(0.0), vec3(1.0))),
        clamp(uImpactPulse, 0.0, 1.0) * 0.42
      );
      col = mix(col, col * vigTint, vig * vigAmount);

      gl_FragColor = vec4(clamp(safeRgb(col), 0.0, 1.0), 1.0);
    }
  `,
};

export function createPostProcess(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
): PostProcessHandle {
  const size = renderer.getSize(new THREE.Vector2());
  let curWidth = Math.max(1, Math.floor(size.width));
  let curHeight = Math.max(1, Math.floor(size.height));
  const pixelRatio = renderer.getPixelRatio();

  // WebGL2 MSAA HalfFloat HDR render target for crisp 4x hardware MSAA on native GPUs,
  // disabling MSAA on software rasterizers (SwiftShader/llvmpipe) for ~5-6x faster headless QA
  const isWebGL2 = renderer.capabilities.isWebGL2;
  const hasHalfFloatRender =
    isWebGL2 &&
    (renderer.extensions.has("EXT_color_buffer_float") ||
      renderer.extensions.has("EXT_color_buffer_half_float"));
  const gl = renderer.getContext();
  const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
  const rawRenderer = String(gl.getParameter(gl.RENDERER) ?? "");
  const unmaskedRenderer = debugInfo
    ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? "")
    : "";
  const rawVendor = String(gl.getParameter(gl.VENDOR) ?? "");
  const unmaskedVendor = debugInfo
    ? String(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) ?? "")
    : "";
  const rendererName = (unmaskedRenderer || rawRenderer).trim() || "Unknown";
  const vendor = (unmaskedVendor || rawVendor).trim() || "Unknown";
  const rendererStr = `${rawRenderer} ${unmaskedRenderer}`;
  const isSoftware = /SwiftShader|llvmpipe|Software/i.test(rendererStr);
  const maxSamples = renderer.capabilities.maxSamples || 0;
  const maxMsaa =
    isWebGL2 && !isSoftware && maxSamples >= 4
      ? 4
      : isWebGL2 && !isSoftware && maxSamples > 0
        ? Math.min(4, maxSamples)
        : 0;

  let samples = maxMsaa;
  const renderTarget = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(curWidth * pixelRatio)),
    Math.max(1, Math.floor(curHeight * pixelRatio)),
    {
      type: hasHalfFloatRender ? THREE.HalfFloatType : THREE.UnsignedByteType,
      samples,
    },
  );
  renderTarget.texture.name = "InkwellPostProcess.hdr";

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(curWidth, curHeight);

  const renderPass = new RenderPass(scene, camera);
  let lastSceneDrawCalls = 0;
  let lastSceneTriangles = 0;
  let lastPostPasses = 0;
  let lastPostPassTriangles = 0;
  const origRenderPassRender = renderPass.render.bind(renderPass);
  renderPass.render = (r, writeBuffer, readBuffer, deltaTime, maskActive) => {
    origRenderPassRender(r, writeBuffer, readBuffer, deltaTime, maskActive);
    // Capture true complete 3D scene draw calls & triangles BEFORE bloom/output/grade fullscreen quads!
    lastSceneDrawCalls = r.info.render.calls;
    lastSceneTriangles = r.info.render.triangles;
    // Reset render info cleanly so subsequent composer passes accumulate exact post-pass calls & triangles
    r.info.reset();
  };
  composer.addPass(renderPass);

  let activePreset: MoodPostPreset = { ...POST_MOOD_PRESETS.sunlitMeadow };
  let detailLevel: Level = "high";
  let impactPulse = 0;
  let impactTintHex: number | undefined;
  let motionBlurStrength = 0;
  let motionBlurDirX = 1;
  let motionBlurDirY = 0;
  let motionBlurRadial = 0;

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(curWidth, curHeight),
    activePreset.bloomStrength,
    activePreset.bloomRadius,
    activePreset.bloomThreshold,
  );
  // Prevent any stray NaN/Inf HDR pixel from poisoning all 5 Gaussian bloom mip levels
  // and blacking out the entire viewport!
  bloomPass.materialHighPassFilter.fragmentShader =
    bloomPass.materialHighPassFilter.fragmentShader.replace(
      "vec4 texel = texture2D( tDiffuse, vUv );",
      `vec4 texel = texture2D( tDiffuse, vUv );
      texel = vec4(
        (texel.r >= 0.0 && texel.r < 1e4) ? min(texel.r, 16.0) : 0.0,
        (texel.g >= 0.0 && texel.g < 1e4) ? min(texel.g, 16.0) : 0.0,
        (texel.b >= 0.0 && texel.b < 1e4) ? min(texel.b, 16.0) : 0.0,
        1.0
      );`,
    );
  bloomPass.materialHighPassFilter.needsUpdate = true;
  const bloomTintUniform = { value: new THREE.Vector3(1, 1, 1) };
  bloomPass.compositeMaterial.uniforms.uImpactBloomTint = bloomTintUniform;
  bloomPass.compositeMaterial.fragmentShader =
    bloomPass.compositeMaterial.fragmentShader
      .replace(
        "uniform float bloomStrength;",
        "uniform float bloomStrength;\nuniform vec3 uImpactBloomTint;",
      )
      .replace(
        "float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );",
        `bloom = vec3(
        (bloom.r >= 0.0 && bloom.r < 1e4) ? min(bloom.r, 16.0) : 0.0,
        (bloom.g >= 0.0 && bloom.g < 1e4) ? min(bloom.g, 16.0) : 0.0,
        (bloom.b >= 0.0 && bloom.b < 1e4) ? min(bloom.b, 16.0) : 0.0
      ) * clamp( uImpactBloomTint, vec3(0.0), vec3(1.5) );
      float bloomAlpha = clamp( max( bloom.r, max( bloom.g, bloom.b ) ), 0.0, 1.0 );`,
      );
  bloomPass.compositeMaterial.needsUpdate = true;
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const gradePass = new ShaderPass(PainterlyGradeShader);
  gradePass.uniforms.uTexelSize.value.set(
    1 / Math.max(1, Math.floor(curWidth * pixelRatio)),
    1 / Math.max(1, Math.floor(curHeight * pixelRatio)),
  );
  // Whisper-light 0.14 chroma-safe edge polish on native 4x MSAA GPUs (avoids double-blurring MSAA),
  // full 0.90 3x3 Sobel FXAA-lite when on software fallback (samples === 0).
  gradePass.uniforms.uEdgeAaStrength.value =
    samples >= 4 ? 0.14 : samples > 0 ? 0.24 : 0.90;
  composer.addPass(gradePass);

  function syncImpactPost() {
    const params = computeImpactPostParams(
      activePreset.bloomThreshold,
      activePreset.bloomStrength,
      impactPulse,
      impactTintHex,
      detailLevel,
    );
    bloomPass.enabled = params.bloomEnabled;
    bloomPass.strength = params.bloomStrength;
    bloomPass.threshold = params.bloomThreshold;
    bloomTintUniform.value.set(
      params.bloomTint[0],
      params.bloomTint[1],
      params.bloomTint[2],
    );
    gradePass.uniforms.uImpactPulse.value = params.pulse;
    gradePass.uniforms.uImpactTint.value.set(
      params.gradeTint[0],
      params.gradeTint[1],
      params.gradeTint[2],
    );
  }

  function syncMotionBlur() {
    const params = clampMotionBlurParams(
      motionBlurStrength,
      motionBlurDirX,
      motionBlurDirY,
      motionBlurRadial,
      detailLevel,
    );
    gradePass.uniforms.uMotionBlur.value = params.bypassed ? 0 : params.strength;
    gradePass.uniforms.uMotionDir.value.set(params.dirX, params.dirY);
    gradePass.uniforms.uMotionRadial.value = params.radial;
  }

  function applyPreset(preset: MoodPostPreset) {
    activePreset = preset;
    bloomPass.radius = preset.bloomRadius;
    syncImpactPost();

    gradePass.uniforms.uShadowTint.value.set(
      preset.shadowTint[0],
      preset.shadowTint[1],
      preset.shadowTint[2],
    );
    gradePass.uniforms.uHighlightTint.value.set(
      preset.highlightTint[0],
      preset.highlightTint[1],
      preset.highlightTint[2],
    );
    gradePass.uniforms.uSplitStrength.value = preset.splitStrength;
    gradePass.uniforms.uVignette.value = preset.vignette;
    gradePass.uniforms.uVignetteColor.value.set(
      preset.vignetteColor[0],
      preset.vignetteColor[1],
      preset.vignetteColor[2],
    );
    gradePass.uniforms.uVibrance.value = preset.vibrance;
    gradePass.uniforms.uContrast.value = preset.contrast;
    gradePass.uniforms.uToeDepth.value = preset.toeDepth;
    gradePass.uniforms.uHighlightRolloff.value = preset.highlightRolloff;
    gradePass.uniforms.uCoolSatBoost.value = preset.coolSatBoost;
  }

  function setMood(mood: WorldMood) {
    applyPreset(POST_MOOD_PRESETS[mood] ?? POST_MOOD_PRESETS.inkwellDusk);
  }

  const blendedPreset: MoodPostPreset = {
    bloomThreshold: 1.12,
    bloomStrength: 0.11,
    bloomRadius: 0.38,
    shadowTint: [0.75, 0.96, 1.03],
    highlightTint: [1.03, 1.005, 0.955],
    splitStrength: 0.36,
    vignette: 0.15,
    vignetteColor: [0.23, 0.35, 0.33],
    vibrance: 0.13,
    contrast: 0.15,
    toeDepth: 0.27,
    highlightRolloff: 0.54,
    coolSatBoost: 0.16,
  };

  function setDayNight(nightFactor: number, sunsetFactor: number) {
    const n = THREE.MathUtils.clamp(nightFactor, 0, 1);
    const s = THREE.MathUtils.clamp(sunsetFactor, 0, 1);
    const day = POST_MOOD_PRESETS.sunlitMeadow;
    const dusk = POST_MOOD_PRESETS.inkwellDusk;
    const night = STARLIT_NIGHT_POST;
    const mix3 = (a: number, b: number, c: number) =>
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, s), c, n);

    blendedPreset.bloomThreshold = mix3(day.bloomThreshold, dusk.bloomThreshold, night.bloomThreshold);
    blendedPreset.bloomStrength = mix3(day.bloomStrength, dusk.bloomStrength, night.bloomStrength);
    blendedPreset.bloomRadius = mix3(day.bloomRadius, dusk.bloomRadius, night.bloomRadius);
    for (let i = 0; i < 3; i++) {
      blendedPreset.shadowTint[i] = mix3(day.shadowTint[i], dusk.shadowTint[i], night.shadowTint[i]);
      blendedPreset.highlightTint[i] = mix3(day.highlightTint[i], dusk.highlightTint[i], night.highlightTint[i]);
      blendedPreset.vignetteColor[i] = mix3(day.vignetteColor[i], dusk.vignetteColor[i], night.vignetteColor[i]);
    }
    blendedPreset.splitStrength = mix3(day.splitStrength, dusk.splitStrength, night.splitStrength);
    blendedPreset.vignette = mix3(day.vignette, dusk.vignette, night.vignette);
    blendedPreset.vibrance = mix3(day.vibrance, dusk.vibrance, night.vibrance);
    blendedPreset.contrast = mix3(day.contrast, dusk.contrast, night.contrast);
    blendedPreset.toeDepth = mix3(day.toeDepth, dusk.toeDepth, night.toeDepth);
    blendedPreset.highlightRolloff = mix3(day.highlightRolloff, dusk.highlightRolloff, night.highlightRolloff);
    blendedPreset.coolSatBoost = mix3(day.coolSatBoost, dusk.coolSatBoost, night.coolSatBoost);
    applyPreset(blendedPreset);
  }

  function setImpactPulse(amount: number, tintHex?: number) {
    const next = THREE.MathUtils.clamp(finiteOr(amount, 0), 0, 1);
    if (tintHex !== undefined) {
      impactTintHex = tintHex;
    } else if (next <= 0.001 || next > impactPulse + 0.05) {
      impactTintHex = undefined;
    }
    impactPulse = next;
    syncImpactPost();
  }

  function setMotionBlur(
    strength: number,
    dirX = 1,
    dirY = 0,
    radial = 0,
  ) {
    motionBlurStrength = finiteOr(strength, 0);
    motionBlurDirX = finiteOr(dirX, 0);
    motionBlurDirY = finiteOr(dirY, 0);
    motionBlurRadial = finiteOr(radial, 0);
    syncMotionBlur();
  }

  function resize(w: number, h: number) {
    curWidth = Math.max(1, Math.floor(w));
    curHeight = Math.max(1, Math.floor(h));
    const pr = renderer.getPixelRatio();
    composer.setPixelRatio(pr);
    composer.setSize(curWidth, curHeight);
    gradePass.uniforms.uTexelSize.value.set(
      1 / Math.max(1, Math.floor(curWidth * pr)),
      1 / Math.max(1, Math.floor(curHeight * pr)),
    );
  }

  function withRenderTarget(fn: () => void) {
    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(composer.readBuffer);
    try {
      fn();
    } finally {
      renderer.setRenderTarget(prevTarget);
    }
  }

  function getSceneRenderInfo() {
    return {
      drawCalls: lastSceneDrawCalls,
      triangles: lastSceneTriangles,
      postPasses: lastPostPasses,
      postPassTriangles: lastPostPassTriangles,
    };
  }

  function setDetail(level: Level) {
    detailLevel = level;
    syncImpactPost();
    syncMotionBlur();
    const next = level === "high" ? maxMsaa : 0;
    if (next === samples) return;
    samples = next;
    gradePass.uniforms.uEdgeAaStrength.value = samples >= 4 ? 0.14 : samples ? 0.24 : 0.90;
    // The composer swaps targets each frame. Both attachments need rebuilding
    // even when the CSS size and pixel ratio happen to be unchanged.
    for (const target of [composer.readBuffer, composer.writeBuffer]) {
      target.dispose();
      target.samples = samples;
    }
  }

  function getMsaaSamples() {
    return samples;
  }

  function getRendererInfo() {
    return {
      rendererName,
      vendor,
      maxSamples,
      msaaSamples: samples,
      pixelRatio: renderer.getPixelRatio(),
      width: curWidth,
      height: curHeight,
    };
  }

  function render() {
    const prevAutoReset = renderer.info.autoReset;
    renderer.info.autoReset = false;
    renderer.info.reset();
    try {
      composer.render();
      lastPostPasses = renderer.info.render.calls;
      lastPostPassTriangles = renderer.info.render.triangles;
    } finally {
      renderer.info.autoReset = prevAutoReset;
    }
  }

  function dispose() {
    renderPass.dispose();
    bloomPass.dispose();
    outputPass.dispose();
    gradePass.dispose();
    composer.dispose();
  }

  setMood("inkwellDusk");

  return {
    setMood,
    setDayNight,
    setImpactPulse,
    setMotionBlur,
    resize,
    withRenderTarget,
    getSceneRenderInfo,
    setDetail,
    getMsaaSamples,
    getRendererInfo,
    render,
    dispose,
  };
}
