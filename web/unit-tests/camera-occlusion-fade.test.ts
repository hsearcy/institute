import assert from "node:assert/strict";
import { test } from "bun:test";
import * as THREE from "three";
import {
  attachCameraOcclusionFade,
  evaluateCameraOcclusionVisibility as visibility,
  setCameraOcclusionFrame,
  setCameraOcclusionSuspended,
  shouldApplyCameraOcclusionToWorldGlb,
} from "../src/monsters/CameraOcclusionFade";
import { MonsterGame } from "../src/monsters/MonsterGame";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const explore = {
  active: true, camPos: v(0, 1, 0), targetA: v(0, 1, 10),
  nearInner: 1.2, nearOuter: 2.35, corridorRadius: 1.35, corridorSoftness: 1.1,
  minVisibility: 0.18, floorYCutoff: 0.12, tEndMax: 0.88,
};
const battle = {
  active: true, camPos: v(0, 1, 0), targetA: v(-8, 1, 10), targetB: v(8, 1, 10), targetC: v(0, 1, 10),
  nearInner: 1.45, nearOuter: 2.85, corridorRadius: 1.85, corridorSoftness: 1.35,
  minVisibility: 0.13, floorYCutoff: 0.15, tEndMax: 0.90,
};

function close(actual: number, expected: number) {
  assert(Math.abs(actual - expected) < 1e-7, `${actual} should be ${expected}`);
}

test("the lens clears in all directions, even below the protected floor on a hill", () => {
  for (const state of [explore, battle]) {
    close(visibility(state.camPos, state), 0);
    close(visibility(v(0, -0.1, 0), state), 0);
    // Sample straight up so neither angled battle corridor masks the lens curve.
    close(visibility(v(0, 1 + state.nearInner, 0), state), 0);
    close(visibility(v(0, 1 + (state.nearInner + state.nearOuter) / 2, 0), state), 0.5);
    close(visibility(v(0, 1 + state.nearOuter, 0), state), 1);
    close(visibility(v(0, 1, 2), state), state.minVisibility);
    close(visibility(v(0, 1, 1), { ...state, active: false }), 1);
  }
});

test("explore fades the torso and follower corridors with soft edges and a solid floor", () => {
  const follower = { ...explore, targetB: v(8, 1, 10) };
  close(visibility(v(0, 1, 5), explore), 0.18);
  close(visibility(v(4, 1, 5), explore), 1);
  close(visibility(v(4, 1, 5), follower), 0.18);
  close(visibility(v(1.35, 1, 5), explore), 0.18);
  close(visibility(v(1.9, 1, 5), explore), 0.59);
  close(visibility(v(2.45, 1, 5), explore), 1);
  close(visibility(v(0, 0, 5), explore), 1);
  close(visibility(v(0, 0.12, 5), explore), 1);
  close(visibility(v(0, 0.295, 5), explore), 0.59);
});

test("battle clears both actors and the gap between their sightlines", () => {
  for (const x of [-4.8, 0, 4.8]) close(visibility(v(x, 1, 6), battle), 0.13);
  close(visibility(v(0, 1, 6), { ...battle, targetC: undefined }), 1);
  close(visibility(v(0, 1, 8.3), battle), 0.565);
  for (const x of [-8, 0, 8]) close(visibility(v(x, 1, 11), battle), 1);
});

test("depth fades back before the subject and stays opaque beyond either end", () => {
  close(visibility(v(0, 1, 7.4), explore), 0.18);
  close(visibility(v(0, 1, 8.1), explore), 0.59);
  for (const z of [-5, 8.8, 10, 12, 100]) close(visibility(v(0, 1, z), explore), 1);
  close(visibility(v(0, 1, 5), { ...explore, targetA: explore.camPos }), 1);
  const angled = { ...explore, camPos: v(7, 9, 3), targetA: v(-3, 3, -5) };
  close(visibility(v(2, 6, -1), angled), 0.18);
  close(visibility(v(-4, 2.4, -5.8), angled), 1);
});

test("only the walkable plazas and dais are excluded from world props", () => {
  for (const name of ["grand-compass-plaza", "field-atlas-plaza", "coastal-compass-dais"]) {
    assert(!shouldApplyCameraOcclusionToWorldGlb(`/assets/world/${name}.glb?v=2#mesh`));
    assert(!shouldApplyCameraOcclusionToWorldGlb(`${name}.glb`));
  }
  for (const name of ["birch-tree", "pine-tree", "meadow-oak", "giant-redwood", "meadow-bush",
    "mossy-boulder", "cliff-rock", "downed-log", "wooden-fence", "town-cottage", "dock-shack",
    "survey-hall", "town-gatehouse", "archway", "ruin-pillar", "town-lamppost", "old-windmill",
    "leaning-lighthouse", "supply-crate", "water-reeds", "grand-compass-plaza-arch"]) {
    assert(shouldApplyCameraOcclusionToWorldGlb(`/assets/world/${name}.glb`), name);
  }
});

function compile(material: THREE.Material, lib = THREE.ShaderLib.standard) {
  const shader = { ...lib, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}

test("all four r184 shader pairs apply instance and model transforms and discard before lighting", () => {
  for (const [material, lib] of [
    [new THREE.MeshStandardMaterial(), THREE.ShaderLib.standard],
    [new THREE.MeshLambertMaterial(), THREE.ShaderLib.lambert],
    [new THREE.MeshPhongMaterial(), THREE.ShaderLib.phong],
    [new THREE.MeshBasicMaterial(), THREE.ShaderLib.basic],
  ] as const) {
    const key = material.customProgramCacheKey();
    attachCameraOcclusionFade(material);
    const hook = material.onBeforeCompile;
    attachCameraOcclusionFade(material);
    assert.equal(material.onBeforeCompile, hook);
    assert.notEqual(material.customProgramCacheKey(), key);
    assert.equal(material.version, 1);
    assert(!material.transparent && material.depthWrite);
    const { vertexShader, fragmentShader } = compile(material, lib);
    assert.match(vertexShader, /<project_vertex>[\s\S]*vec4\(transformed, 1.0\)[\s\S]*USE_INSTANCING[\s\S]*instanceMatrix \* occWorldPos[\s\S]*modelMatrix \* occWorldPos/);
    assert.equal(vertexShader.match(/varying vec3 vOccWorldPos;/g)?.length, 1);
    assert.match(fragmentShader, /<clipping_planes_fragment>[\s\S]*discard;[\s\S]*<map_fragment>/);
    assert.match(fragmentShader, /mod\(floor\(gl_FragCoord.xy\), 4.0\)/);
    assert.match(fragmentShader, /vis < 0\.995 && vis <= occBayerThreshold\(\)/);
  }
});

test("keeps existing hooks, dynamic cache keys and the identity of distinct default hooks", () => {
  const material = new THREE.MeshStandardMaterial();
  let variant = "wet";
  material.customProgramCacheKey = () => variant;
  material.onBeforeCompile = function (shader) {
    assert.equal(this, material);
    shader.uniforms.tide = { value: 7 };
  };
  attachCameraOcclusionFade(material);
  assert.equal(compile(material).uniforms.tide.value, 7);
  const key = material.customProgramCacheKey();
  variant = "dry";
  assert.notEqual(material.customProgramCacheKey(), key);
  const a = new THREE.MeshStandardMaterial(), b = a.clone();
  b.onBeforeCompile = shader => { shader.uniforms.tint = { value: 1 }; };
  attachCameraOcclusionFade(a);
  attachCameraOcclusionFade(b);
  assert.notEqual(a.customProgramCacheKey(), b.customProgramCacheKey());
  for (const other of [new THREE.MeshDepthMaterial(), new THREE.ShaderMaterial(), new THREE.PointsMaterial()]) {
    const original = other.onBeforeCompile;
    attachCameraOcclusionFade(other);
    assert.equal(other.onBeforeCompile, original);
    assert.equal(other.version, 0);
  }
});

function uniforms() {
  const material = new THREE.MeshStandardMaterial();
  attachCameraOcclusionFade(material);
  return compile(material).uniforms;
}

test("the shader and math mirror use the same defaults when only one target is supplied", () => {
  const state = { active: true, camPos: v(0, 4, 0), targetA: v(0, 4, 10) };
  const u = uniforms();
  setCameraOcclusionFrame(state);
  assert.deepEqual(u.uOccParams.value.toArray(), [1.2, 2.35, 1.35, 1.1]);
  assert.deepEqual(u.uOccSettings.value.toArray(), [1, 0.18, 3.1, 0.88]);
  close(visibility(v(0, 4, 5), state), 0.18);
  close(visibility(v(0, 3.1, 5), state), 1);
  close(visibility(v(0, 4, 8.8), state), 1);
  state.camPos.z = 2;
  state.targetA.y = 9;
  assert.equal(u.uOccCamPos.value.z, 0);
  assert.equal(u.uOccTargetA.value.y, 4);
});

test("shared uniforms update in place and suspension restores only an active frame", () => {
  const a = uniforms(), b = uniforms();
  setCameraOcclusionFrame(battle);
  const target = a.uOccTargetB.value;
  for (const name of ["uOccCamPos", "uOccTargetA", "uOccTargetB", "uOccTargetC", "uOccParams", "uOccSettings"]) {
    assert.equal(a[name], b[name]);
  }
  assert.notEqual(target, battle.targetB);
  assert.deepEqual(target, battle.targetB);
  setCameraOcclusionSuspended(true);
  try {
    assert.equal(b.uOccSettings.value.x, 0);
    setCameraOcclusionFrame(explore);
    assert.equal(b.uOccSettings.value.x, 0);
  } finally {
    setCameraOcclusionSuspended(false);
  }
  assert.equal(a.uOccSettings.value.x, 1);
  assert.equal(target, b.uOccTargetB.value);
  assert.deepEqual(target, explore.targetA);
  assert.deepEqual(a.uOccTargetC.value, explore.targetA);
  setCameraOcclusionFrame({ ...explore, active: false });
  setCameraOcclusionSuspended(true);
  setCameraOcclusionSuspended(false);
  assert.equal(a.uOccSettings.value.x, 0);
});

test("game modes use live body centers, the stage midpoint and the correct presets", () => {
  const u = uniforms();
  const game = Object.create(MonsterGame.prototype);
  game.occlusionFrame = { targetA: v(0, 0, 0), targetB: v(0, 0, 0), targetC: v(0, 0, 0) };
  game.camera = { position: v(1, 2, 3) };
  game.mode = "explore";
  game.tamerPos = v(4, 0, 6);
  game.partnerPos = v(7, 2, 8);
  game.updateCameraOcclusion();
  assert.deepEqual(u.uOccCamPos.value, game.camera.position);
  assert.deepEqual(u.uOccTargetA.value, v(4, 1.15, 6));
  assert.deepEqual(u.uOccTargetB.value, u.uOccTargetA.value);
  assert.deepEqual(u.uOccParams.value.toArray(), [1.2, 2.35, 1.35, 1.1]);
  assert.deepEqual(u.uOccSettings.value.toArray(), [1, 0.18, 0.12, 0.88]);
  game.partner = { getWorldCenter: (out: THREE.Vector3) => out.set(2, 1, 4) };
  game.updateCameraOcclusion();
  assert.deepEqual(u.uOccTargetB.value, v(7, 2.75, 8));
  assert.deepEqual(u.uOccTargetC.value, u.uOccTargetA.value);
  game.mode = "battle";
  game.battle = { wild: { actor: { getWorldCenter: (out: THREE.Vector3) => out.set(6, 3, 8) } } };
  game.updateCameraOcclusion();
  assert.deepEqual(u.uOccTargetA.value, v(2, 1, 4));
  assert.deepEqual(u.uOccTargetB.value, v(6, 3, 8));
  assert.deepEqual(u.uOccTargetC.value, v(4, 2, 6));
  assert.deepEqual(u.uOccParams.value.toArray(), [1.45, 2.85, 1.85, 1.35]);
  assert.deepEqual(u.uOccSettings.value.toArray(), [1, 0.13, 1 - 0.85, 0.9]);
  game.partner = null;
  game.updateCameraOcclusion();
  assert.deepEqual(u.uOccTargetA.value, v(7, 2.85, 8));
  game.battle = null;
  for (const mode of ["battle", "profile", "starter", "bestiary", "evolution", "workshop"]) {
    game.mode = mode;
    game.updateCameraOcclusion();
    assert.equal(u.uOccSettings.value.x, 0);
  }
});
