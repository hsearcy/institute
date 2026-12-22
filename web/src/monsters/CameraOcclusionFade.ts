import * as THREE from "three";

interface CameraOcclusionFrame {
  active: boolean;
  camPos: THREE.Vector3;
  targetA: THREE.Vector3;
  targetB?: THREE.Vector3;
  targetC?: THREE.Vector3;
  nearInner?: number;
  nearOuter?: number;
  corridorRadius?: number;
  corridorSoftness?: number;
  minVisibility?: number;
  floorYCutoff?: number;
  tEndMax?: number;
}

const uniforms = {
  uOccCamPos: { value: new THREE.Vector3() },
  uOccTargetA: { value: new THREE.Vector3() },
  uOccTargetB: { value: new THREE.Vector3() },
  uOccTargetC: { value: new THREE.Vector3() },
  uOccParams: { value: new THREE.Vector4() },
  uOccSettings: { value: new THREE.Vector4() },
};
let active = false;
let suspended = false;

function floorCutoff(frame: CameraOcclusionFrame) {
  return frame.floorYCutoff ?? Math.min(frame.targetA.y, (frame.targetB ?? frame.targetA).y) - 0.9;
}

export function setCameraOcclusionFrame(frame: CameraOcclusionFrame): void {
  active = frame.active;
  uniforms.uOccCamPos.value.copy(frame.camPos);
  uniforms.uOccTargetA.value.copy(frame.targetA);
  uniforms.uOccTargetB.value.copy(frame.targetB ?? frame.targetA);
  uniforms.uOccTargetC.value.copy(frame.targetC ?? frame.targetA);
  const nearInner = frame.nearInner ?? 1.2;
  const nearOuter = Math.max(nearInner + 0.01, frame.nearOuter ?? 2.35);
  const corridorRadius = frame.corridorRadius ?? 1.35;
  const corridorSoftness = Math.max(0.01, frame.corridorSoftness ?? 1.1);
  uniforms.uOccParams.value.set(nearInner, nearOuter, corridorRadius, corridorSoftness);
  uniforms.uOccSettings.value.set(
    active && !suspended ? 1 : 0, frame.minVisibility ?? 0.18, floorCutoff(frame), frame.tEndMax ?? 0.88,
  );
}

export function setCameraOcclusionSuspended(value: boolean): void {
  suspended = value;
  uniforms.uOccSettings.value.x = active && !suspended ? 1 : 0;
}

export function shouldApplyCameraOcclusionToWorldGlb(url: string): boolean {
  return !/(?:^|\/)(?:grand-compass-plaza|field-atlas-plaza|coastal-compass-dais)\.glb$/i.test(url.split(/[?#]/, 1)[0]);
}

const { smoothstep } = THREE.MathUtils;

function corridorWeight(point: THREE.Vector3, target: THREE.Vector3, state: CameraOcclusionFrame) {
  const cam = state.camPos;
  const x = point.x - cam.x, y = point.y - cam.y, z = point.z - cam.z;
  const dx = target.x - cam.x, dy = target.y - cam.y, dz = target.z - cam.z;
  const t = (x * dx + y * dy + z * dz) / Math.max(dx * dx + dy * dy + dz * dz, 0.0001);
  const end = state.tEndMax ?? 0.88;
  if (t <= 0 || t >= end) return 0;
  const distance = Math.hypot(x - t * dx, y - t * dy, z - t * dz);
  const radius = state.corridorRadius ?? 1.35;
  return (1 - smoothstep(distance, radius, radius + (state.corridorSoftness ?? 1.1))) *
    (1 - smoothstep(t, end - 0.14, end));
}

/** Continuous visibility before the screen pixel selects its Bayer threshold. */
export function evaluateCameraOcclusionVisibility(worldPos: THREE.Vector3, state: CameraOcclusionFrame): number {
  if (!state.active) return 1;
  const near = smoothstep(worldPos.distanceTo(state.camPos), state.nearInner ?? 1.2, state.nearOuter ?? 2.35);
  const floor = floorCutoff(state);
  const weight = Math.max(
    corridorWeight(worldPos, state.targetA, state),
    corridorWeight(worldPos, state.targetB ?? state.targetA, state),
    corridorWeight(worldPos, state.targetC ?? state.targetA, state),
  );
  return Math.min(near, 1 - (1 - (state.minVisibility ?? 0.18)) * smoothstep(worldPos.y, floor, floor + 0.35) * weight);
}

const vertexPosition = `#include <project_vertex>
  vec4 occWorldPos = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    occWorldPos = batchingMatrix * occWorldPos;
  #endif
  #ifdef USE_INSTANCING
    occWorldPos = instanceMatrix * occWorldPos;
  #endif
  vOccWorldPos = (modelMatrix * occWorldPos).xyz;`;

const fragmentHeader = `
varying vec3 vOccWorldPos;
uniform vec3 uOccCamPos, uOccTargetA, uOccTargetB, uOccTargetC;
uniform vec4 uOccParams, uOccSettings;

float occCorridorWeight(vec3 offset, vec3 target) {
  vec3 seg = target - uOccCamPos;
  float t = dot(offset, seg) / max(dot(seg, seg), 0.0001);
  float endT = uOccSettings.w;
  if (t <= 0.0 || t >= endT) return 0.0;
  float d = length(offset - t * seg);
  return (1.0 - smoothstep(uOccParams.z, uOccParams.z + uOccParams.w, d))
       * (1.0 - smoothstep(endT - 0.14, endT, t));
}

float occBayerThreshold() {
  const mat4 bayer = mat4(
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  ivec2 cell = ivec2(mod(floor(gl_FragCoord.xy), 4.0));
  return (bayer[cell.y][cell.x] + 0.5) / 16.0;
}
`;

const fragmentFade = `#include <clipping_planes_fragment>
  if (uOccSettings.x > 0.5) {
    vec3 offset = vOccWorldPos - uOccCamPos;
    float vis = smoothstep(uOccParams.x, uOccParams.y, length(offset));
    if (vOccWorldPos.y > uOccSettings.z) {
      float weight = max(occCorridorWeight(offset, uOccTargetA),
        max(occCorridorWeight(offset, uOccTargetB), occCorridorWeight(offset, uOccTargetC)));
      float aboveFloor = smoothstep(uOccSettings.z, uOccSettings.z + 0.35, vOccWorldPos.y);
      vis = min(vis, 1.0 - (1.0 - uOccSettings.y) * aboveFloor * weight);
    }
    if (vis < 0.995 && vis <= occBayerThreshold()) discard;
  }`;

const patched = new WeakSet<THREE.Material>();

export function attachCameraOcclusionFade(material: THREE.Material): void {
  if (patched.has(material)) return;
  if (!(material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshLambertMaterial ||
        material instanceof THREE.MeshPhongMaterial || material instanceof THREE.MeshBasicMaterial)) return;
  patched.add(material);

  const compile = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey;
  // Three's default key reads this.onBeforeCompile, which is about to change.
  const originalKey = cacheKey === THREE.Material.prototype.customProgramCacheKey ? compile.toString() : null;
  material.customProgramCacheKey = function () {
    return (originalKey ?? cacheKey.call(this)) + "|cameraOcclusionV1";
  };
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = "varying vec3 vOccWorldPos;\n" +
      shader.vertexShader.replace("#include <project_vertex>", vertexPosition);
    shader.fragmentShader = fragmentHeader +
      shader.fragmentShader.replace("#include <clipping_planes_fragment>", fragmentFade);
  };
  material.needsUpdate = true;
}
