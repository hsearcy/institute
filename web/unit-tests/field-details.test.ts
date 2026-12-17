import { expect, test } from "bun:test";
import * as THREE from "three";
import { fieldDetails } from "../src/monsters/FieldDetails";

const sites = [
  [-8, -35],
  [-24, 36],
  [-56, 51],
  [62, 142],
  [162, 105],
  [145, 19],
  [172, -62],
  [-24, 5],
  [48, 25],
  [54, -42],
];

test("local motion stays in a single bounded buffer; moving away clears the previous scene", () => {
  const cam = new THREE.PerspectiveCamera();
  const wake = new THREE.Vector4(-55, 46, 1, 0.8);
  for (const coast of [false, true]) {
    const root = new THREE.Group();
    const draw = fieldDetails(
      root,
      coast,
      () => 0.35,
      () => 62,
      [wake],
    );
    expect(root.children.length).toBe(1);
    const mesh = root.children[0] as THREE.Mesh;
    const geo = mesh.geometry;
    const pos = geo.getAttribute("position");
    for (const [x, z] of coast ? sites.slice(7) : sites.slice(0, 7)) {
      cam.position.set(x, 3, z);
      cam.updateMatrixWorld();
      for (const level of ["low", "balanced", "high"] as const) {
        draw(cam, level, 1.15, 0.6, false);
        expect(geo.drawRange.count).toBeGreaterThan(0);
        expect(geo.drawRange.count).toBeLessThan(pos.count);
        expect(pos.array.slice(0, geo.drawRange.count * 3).every(Number.isFinite)).toBe(true);
      }
    }
    const before = pos.array.slice(0, geo.drawRange.count * 3);
    draw(cam, "high", 1.15, 0.6, true);
    const still = pos.array.slice(0, geo.drawRange.count * 3);
    draw(cam, "high", 3.15, 0.6, true);
    expect(pos.array.slice(0, geo.drawRange.count * 3)).toEqual(still);
    expect(still).not.toEqual(before);
    cam.position.set(900, 0, 900);
    cam.updateMatrixWorld();
    draw(cam, "high", 4, 0.6, false);
    expect(geo.drawRange.count).toBe(0);
  }
});
