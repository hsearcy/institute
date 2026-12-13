import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import type { WorldMood } from "./ValleyWorld";

export interface PostProcessHandle {
  setMood: (mood: WorldMood) => void;
  setImpactPulse: (amount: number) => void;
  resize: (width: number, height: number) => void;
  /**
   * Executes a callback with the composer's HDR linear render target bound so
   * `renderer.compile(...)` warmups match the exact RenderPass shader cache keys
   * (preventing first-cast shader recompilations).
   */
  withRenderTarget: (fn: () => void) => void;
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
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = max(texel.rgb, vec3(0.0));

      // Perceptual luminance in sRGB
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));

      // 1. Filmic highlight shoulder rolloff (preserves crisp sunlit stone, fur, sand & cloud detail without washout)
      if (uHighlightRolloff > 0.001 && luma > 0.62) {
        float hi = luma - 0.62;
        float rolledHi = hi / (1.0 + hi * uHighlightRolloff * 2.25);
        float targetLuma = 0.62 + rolledHi;
        float ratio = targetLuma / max(luma, 0.0001);
        // Preserve subtle chroma separation in sunlit fur & stone highlights
        vec3 scaled = col * ratio;
        float hiSatKeep = smoothstep(0.62, 0.96, luma) * uHighlightRolloff * 0.14;
        col = mix(scaled, mix(vec3(targetLuma), scaled, 1.0 + hiSatKeep), 0.75);
        luma = targetLuma;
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

      // 6. Transient radial warm contrast & glow punch on heavy spell impacts
      vec2 centered = vUv - 0.5;
      float dist = length(centered * vec2(1.18, 1.0));
      if (uImpactPulse > 0.001) {
        float pulse = clamp(uImpactPulse, 0.0, 1.0);
        float centerGlow = 1.0 - smoothstep(0.0, 0.78, dist);
        col += vec3(0.075, 0.052, 0.025) * pulse * centerGlow;
        vec3 impactCurve = clamp(col, 0.0, 1.0);
        impactCurve = impactCurve * impactCurve * (3.0 - 2.0 * impactCurve);
        col = mix(col, impactCurve, pulse * 0.14);
      }

      // 7. Soft mood-tinted cinematic edge vignette
      float vig = smoothstep(0.42, 0.98, dist);
      float vigAmount = clamp(uVignette + uImpactPulse * 0.10, 0.0, 0.55);
      col = mix(col, col * uVignetteColor, vig * vigAmount);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), texel.a);
    }
  `,
};

export function createPostProcess(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
): PostProcessHandle {
  const size = renderer.getSize(new THREE.Vector2());
  const width = Math.max(1, Math.floor(size.width));
  const height = Math.max(1, Math.floor(size.height));
  const pixelRatio = renderer.getPixelRatio();

  // WebGL2 MSAA HalfFloat HDR render target for crisp antialiased bloom input on native GPUs,
  // disabling MSAA on software rasterizers (SwiftShader/llvmpipe) for ~5-6x faster headless QA
  const hasHalfFloatRender =
    renderer.capabilities.isWebGL2 &&
    (renderer.extensions.has("EXT_color_buffer_float") ||
      renderer.extensions.has("EXT_color_buffer_half_float"));
  const gl = renderer.getContext();
  const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
  const rendererStr = `${String(gl.getParameter(gl.RENDERER) ?? "")} ${
    debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? "") : ""
  }`;
  const isSoftware = /SwiftShader|llvmpipe|Software/i.test(rendererStr);
  const samples =
    hasHalfFloatRender && !isSoftware
      ? Math.min(4, renderer.capabilities.maxSamples || 0)
      : 0;

  const renderTarget = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(width * pixelRatio)),
    Math.max(1, Math.floor(height * pixelRatio)),
    {
      type: THREE.HalfFloatType,
      samples,
    },
  );
  renderTarget.texture.name = "InkwellPostProcess.hdr";

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  let activePreset = POST_MOOD_PRESETS.inkwellDusk;
  let impactPulse = 0;

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    activePreset.bloomStrength,
    activePreset.bloomRadius,
    activePreset.bloomThreshold,
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const gradePass = new ShaderPass(PainterlyGradeShader);
  composer.addPass(gradePass);

  function syncBloomStrength() {
    bloomPass.strength = activePreset.bloomStrength + impactPulse * 0.16;
  }

  function setMood(mood: WorldMood) {
    activePreset = POST_MOOD_PRESETS[mood] ?? POST_MOOD_PRESETS.inkwellDusk;
    bloomPass.threshold = activePreset.bloomThreshold;
    bloomPass.radius = activePreset.bloomRadius;
    syncBloomStrength();

    gradePass.uniforms.uShadowTint.value.set(
      activePreset.shadowTint[0],
      activePreset.shadowTint[1],
      activePreset.shadowTint[2],
    );
    gradePass.uniforms.uHighlightTint.value.set(
      activePreset.highlightTint[0],
      activePreset.highlightTint[1],
      activePreset.highlightTint[2],
    );
    gradePass.uniforms.uSplitStrength.value = activePreset.splitStrength;
    gradePass.uniforms.uVignette.value = activePreset.vignette;
    gradePass.uniforms.uVignetteColor.value.set(
      activePreset.vignetteColor[0],
      activePreset.vignetteColor[1],
      activePreset.vignetteColor[2],
    );
    gradePass.uniforms.uVibrance.value = activePreset.vibrance;
    gradePass.uniforms.uContrast.value = activePreset.contrast;
    gradePass.uniforms.uToeDepth.value = activePreset.toeDepth;
    gradePass.uniforms.uHighlightRolloff.value = activePreset.highlightRolloff;
    gradePass.uniforms.uCoolSatBoost.value = activePreset.coolSatBoost;
  }

  function setImpactPulse(amount: number) {
    impactPulse = THREE.MathUtils.clamp(amount, 0, 1);
    gradePass.uniforms.uImpactPulse.value = impactPulse;
    syncBloomStrength();
  }

  function resize(w: number, h: number) {
    const rw = Math.max(1, Math.floor(w));
    const rh = Math.max(1, Math.floor(h));
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(rw, rh);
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

  function render() {
    composer.render();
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
    setImpactPulse,
    resize,
    withRenderTarget,
    render,
    dispose,
  };
}
