import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const gltfLoader = new GLTFLoader();
const templateCache = new Map<string, Promise<THREE.Group | null>>();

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

export async function spawnWorldGlbInstance(
  url: string,
  opts: {
    x: number;
    y: number;
    z: number;
    yaw?: number;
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
  inst.rotation.y = opts.yaw ?? 0;
  return inst;
}
