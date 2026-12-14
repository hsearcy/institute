import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const gltfLoader = new GLTFLoader();
const templateCache = new Map<string, Promise<THREE.Group | null>>();
const instancedProtoCache = new Map<string, Promise<InstancedProto | null>>();

interface InstancedProto {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  baseHeight: number;
  baseWidth: number;
  baseDepth: number;
}

export interface WorldGlbInstanceTransform {
  x: number;
  y: number;
  z: number;
  yaw?: number;
  pitch?: number;
  roll?: number;
  /** Uniform height fit (mutually exclusive with fitWidth when scaling uniformly). */
  targetHeight?: number;
  /** Uniform width fit (along local X); if both targetHeight & targetWidth are set, scales X & Y independently. */
  targetWidth?: number;
  /** Optional explicit depth fit (along local Z). */
  targetDepth?: number;
  scaleMul?: [number, number, number];
  /** Optional subtle multiplicative PBR tint (default 0xffffff = exact baked PBR albedo). */
  color?: number;
}

/**
 * Loads and caches a sculpted Ink Studio world prop / building GLB once per session,
 * strips any dynamic PointLights (zero shader recompile hitches), normalizes its base to Y = 0,
 * and scales uniformly to targetHeight. Returns null cleanly if an optional asset isn't built yet.
 */
export function loadWorldGlbTemplate(url: string): Promise<THREE.Group | null> {
  const existing = templateCache.get(url);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const head = await fetch(url, { method: "HEAD" });
      if (!head.ok) return null;
      const gltf = await gltfLoader.loadAsync(url);
      const root = new THREE.Group();
      root.name = `glb_tpl_${url}`;
      const scene = gltf.scene;
      scene.updateMatrixWorld(true);

      // Remove any dynamic PointLights that could trigger GPU shader recompiles
      const lightsToRemove: THREE.Object3D[] = [];
      scene.traverse((obj) => {
        if ((obj as THREE.Light).isLight) {
          lightsToRemove.push(obj);
          return;
        }
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (m && "envMapIntensity" in m) {
              (m as THREE.MeshStandardMaterial).envMapIntensity = 0.65;
            }
          }
        }
      });
      for (const l of lightsToRemove) l.parent?.remove(l);

      const box = new THREE.Box3().setFromObject(scene);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      // Recenter horizontally and place exact bottom on Y = 0
      scene.position.set(-center.x, -box.min.y, -center.z);
      root.add(scene);
      root.userData.baseHeight = Math.max(0.01, size.y);
      root.userData.baseWidth = Math.max(0.01, size.x);
      root.userData.baseDepth = Math.max(0.01, size.z);
      return root;
    } catch {
      return null;
    }
  })();

  templateCache.set(url, promise);
  return promise;
}

/**
 * Extracts a single baked-transform BufferGeometry + PBR Material from an Ink Studio GLB
 * for zero-overhead GPU InstancedMesh rendering (1 draw call for 100+ trees/rocks/walls/fences!).
 */
function loadInstancedProto(url: string): Promise<InstancedProto | null> {
  const existing = instancedProtoCache.get(url);
  if (existing) return existing;

  const promise = (async () => {
    const tpl = await loadWorldGlbTemplate(url);
    if (!tpl) return null;
    tpl.updateMatrixWorld(true);

    const meshes: THREE.Mesh[] = [];
    tpl.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshes.push(obj as THREE.Mesh);
      }
    });
    if (meshes.length !== 1) return null;

    const mesh = meshes[0];
    const geo = mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    return {
      geometry: geo,
      material: mesh.material,
      baseHeight: (tpl.userData.baseHeight as number) || 1,
      baseWidth: (tpl.userData.baseWidth as number) || 1,
      baseDepth: (tpl.userData.baseDepth as number) || 1,
    };
  })();

  instancedProtoCache.set(url, promise);
  return promise;
}

export async function spawnWorldGlbInstance(
  url: string,
  opts: {
    x: number;
    y: number;
    z: number;
    yaw?: number;
    pitch?: number;
    roll?: number;
    targetHeight: number;
    scaleMul?: [number, number, number];
  },
): Promise<THREE.Group | null> {
  const tpl = await loadWorldGlbTemplate(url);
  if (!tpl) return null;
  const inst = tpl.clone(true);
  const baseH = (tpl.userData.baseHeight as number) || 1;
  const s = opts.targetHeight / baseH;
  const mul = opts.scaleMul ?? [1, 1, 1];
  inst.scale.set(s * mul[0], s * mul[1], s * mul[2]);
  inst.position.set(opts.x, opts.y, opts.z);
  inst.rotation.set(opts.pitch ?? 0, opts.yaw ?? 0, opts.roll ?? 0, "YXZ");
  return inst;
}

/**
 * Spawns N transforms of a sculpted Ink Studio world prop GLB as a single GPU InstancedMesh
 * (1 draw call total!). Falls back seamlessly to a Group of clones if a GLB has multiple meshes.
 */
export async function spawnInstancedWorldGlb(
  url: string,
  transforms: WorldGlbInstanceTransform[],
  opts?: { castShadow?: boolean; receiveShadow?: boolean },
): Promise<THREE.Object3D | null> {
  if (transforms.length === 0) return null;
  const castShadow = opts?.castShadow ?? true;
  const receiveShadow = opts?.receiveShadow ?? true;

  const proto = await loadInstancedProto(url);
  if (proto) {
    const inst = new THREE.InstancedMesh(proto.geometry, proto.material, transforms.length);
    inst.name = `glb_inst_${url}`;
    inst.userData.sharedGlbGeometry = true;
    inst.castShadow = castShadow;
    inst.receiveShadow = receiveShadow;
    inst.frustumCulled = false;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let usesTint = false;
    for (const tr of transforms) {
      if (tr.color !== undefined && tr.color !== 0xffffff) {
        usesTint = true;
        break;
      }
    }

    for (let i = 0; i < transforms.length; i++) {
      const tr = transforms[i];
      const mul = tr.scaleMul ?? [1, 1, 1];
      let sx: number;
      let sy: number;
      let sz: number;
      if (tr.targetHeight !== undefined && tr.targetWidth !== undefined) {
        sx = (tr.targetWidth / proto.baseWidth) * mul[0];
        sy = (tr.targetHeight / proto.baseHeight) * mul[1];
        sz = ((tr.targetDepth ?? tr.targetHeight) / (tr.targetDepth !== undefined ? proto.baseDepth : proto.baseHeight)) * mul[2];
      } else if (tr.targetWidth !== undefined) {
        const s = tr.targetWidth / proto.baseWidth;
        sx = s * mul[0];
        sy = s * mul[1];
        sz = (tr.targetDepth !== undefined ? tr.targetDepth / proto.baseDepth : s) * mul[2];
      } else {
        const s = (tr.targetHeight ?? proto.baseHeight) / proto.baseHeight;
        sx = s * mul[0];
        sy = s * mul[1];
        sz = (tr.targetDepth !== undefined ? tr.targetDepth / proto.baseDepth : s) * mul[2];
      }

      dummy.position.set(tr.x, tr.y, tr.z);
      dummy.rotation.set(tr.pitch ?? 0, tr.yaw ?? 0, tr.roll ?? 0, "YXZ");
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      if (usesTint) {
        color.setHex(tr.color ?? 0xffffff);
        inst.setColorAt(i, color);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    return inst;
  }

  // Fallback for multi-mesh GLBs
  const tpl = await loadWorldGlbTemplate(url);
  if (!tpl) return null;
  const baseH = (tpl.userData.baseHeight as number) || 1;
  const baseW = (tpl.userData.baseWidth as number) || 1;
  const group = new THREE.Group();
  group.name = `glb_batch_${url}`;
  for (const tr of transforms) {
    const clone = tpl.clone(true);
    const mul = tr.scaleMul ?? [1, 1, 1];
    const s =
      tr.targetHeight !== undefined
        ? tr.targetHeight / baseH
        : tr.targetWidth !== undefined
          ? tr.targetWidth / baseW
          : 1;
    clone.scale.set(
      (tr.targetWidth !== undefined ? tr.targetWidth / baseW : s) * mul[0],
      s * mul[1],
      s * mul[2],
    );
    clone.position.set(tr.x, tr.y, tr.z);
    clone.rotation.set(tr.pitch ?? 0, tr.yaw ?? 0, tr.roll ?? 0, "YXZ");
    group.add(clone);
  }
  return group;
}
