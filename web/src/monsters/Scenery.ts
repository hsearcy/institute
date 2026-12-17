import * as THREE from "three";

// One draw per asset, but only submit the visible prefix. Never mutate the
// placement data used for gameplay, or repack from an already culled frame.
export function sceneryBatch(mesh: THREE.InstancedMesh) {
  const matrices = mesh.instanceMatrix.array.slice();
  const colors = mesh.instanceColor?.array.slice();
  const previous = new Int32Array(mesh.count).fill(-1);
  const matrix = new THREE.Matrix4();
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const bounds = Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix);
    return mesh.geometry.boundingSphere!.clone().applyMatrix4(matrix);
  });
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; // our bounds refer to the original, uncompressed set
  return (frustum: THREE.Frustum, focus: THREE.Vector3, mirror?: THREE.Frustum) => {
    let n = 0, changed = false;
    for (let i = 0; i < bounds.length; i++) {
      const sphere = bounds[i];
      const r = sphere.radius;
      // Preserve nearby off-screen shadow casters; reflected trees can be
      // visible below the horizon even if they miss the main camera.
      if (sphere.center.distanceToSquared(focus) > (42 + r) ** 2) {
        if (!frustum.intersectsSphere(sphere) && !mirror?.intersectsSphere(sphere)) continue;
      }
      if (previous[n] !== i) {
        previous[n] = i;
        changed = true;
        for (let j = 0; j < 16; j++) mesh.instanceMatrix.array[n * 16 + j] = matrices[i * 16 + j];
        if (colors && mesh.instanceColor) {
          for (let j = 0; j < 3; j++) mesh.instanceColor.array[n * 3 + j] = colors[i * 3 + j];
        }
      }
      n++;
    }
    mesh.count = n;
    mesh.visible = n > 0;
    if (changed) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}
