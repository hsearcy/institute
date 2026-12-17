import { test, expect } from "bun:test";
import * as THREE from "three";
import { Graphics, renderScale, graphicsMode } from "../src/monsters/Graphics";
import { sceneryBatch } from "../src/monsters/Scenery";

function feed(g: Graphics, count: number, duration: number) {
  for (let i = 0; i < count; i++) g.sample(duration);
  return g.level;
}

test("auto ignores pauses and one bad window, backs down under sustained load", () => {
  const g = new Graphics("auto");
  feed(g, 150, 20);
  expect(feed(g, 20, 1000)).toBe("balanced");
  expect(feed(g, 15, 50)).toBe("balanced");
  expect(feed(g, 60, 20)).toBe("balanced");
  expect(feed(g, 65, 48)).toBe("low");
  expect(feed(g, 1900, 16)).toBe("low");
  expect(feed(g, 3200, 16)).toBe("balanced");
  expect(feed(g, 1400, 16)).toBe("high");
  expect(feed(g, 110, 43)).toBe("balanced");
});

test("manual levels stay pinned and scale only within budget", () => {
  expect(graphicsMode("constructor")).toBe("auto");
  expect(graphicsMode(null)).toBe("auto");
  expect(feed(new Graphics("low"), 5000, 16)).toBe("low");
  expect(feed(new Graphics("high"), 500, 80)).toBe("high");
  for (const [w, h] of [[3840,2160],[1366,768],[1280,720],[390,844]]) {
    const ratio = renderScale("low", w, h, 2);
    expect(ratio * ratio * w * h).toBeLessThanOrEqual(800001);
    expect(ratio).toBeLessThan(renderScale("balanced", w, h, 2));
  }
});

test("rotating and reflecting restore original scenery matrices and tints", () => {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 3);
  for (const [i, z] of [-75, 75, 5].entries()) {
    mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, 0, z));
    mesh.setColorAt(i, new THREE.Color(1 << (8 * i)));
  }
  const view = (angle: number) => {
    const camera = new THREE.PerspectiveCamera(50, 1, .1, 100);
    camera.rotation.y = angle;
    camera.updateMatrixWorld();
    return new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  };
  const pack = sceneryBatch(mesh), focus = new THREE.Vector3();
  pack(view(0), focus);
  expect(mesh.count).toBe(2); // includes nearby shadow caster behind camera
  pack(view(Math.PI), focus);
  expect(mesh.instanceMatrix.array[14]).toBe(75);
  const tint = new THREE.Color();
  mesh.getColorAt(0, tint);
  expect(tint.getHex()).toBe(0x100);
  const version = mesh.instanceMatrix.version;
  pack(view(Math.PI), focus);
  expect(mesh.instanceMatrix.version).toBe(version);
  pack(view(Math.PI), focus, view(0));
  expect(mesh.count).toBe(3);
  expect(mesh.instanceMatrix.array[14]).toBe(-75);
  mesh.getColorAt(0, tint);
  expect(tint.getHex()).toBe(1);
});
