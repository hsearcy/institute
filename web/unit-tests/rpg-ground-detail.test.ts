import { expect, test } from 'bun:test';
import { Matrix4, Object3D, PlaneGeometry } from 'three';
import { actorShadows, markPaving } from '../src/rpg/world/groundDetail';

test('Floor engravings stay centred on the hall after batching and skip corridors', () => {
  for (const hall of [true, false]) {
    const floor = new PlaneGeometry(12, 16).rotateX(-Math.PI / 2);
    markPaving(floor, 12, 16, hall);
    floor.translate(40, -.05, 17);
    const room = floor.attributes.room;
    expect(room.getX(0)).toBe(-6);
    expect(room.getY(0)).toBe(-8);
    expect(room.getZ(0)).toBe(hall ? 6 : 0);
    expect(room.getW(0)).toBe(8);
    floor.dispose();
  }
});

test('Shadows follow moving actors and disappear with hidden or dissolved enemies', () => {
  const shadows = actorShadows(), hero = new Object3D(), root = new Object3D();
  const enemies = [{ root, height: 2 }];
  shadows.update(hero, enemies);
  expect(shadows.mesh.count).toBe(2);
  root.position.x = 9;
  shadows.update(hero, enemies);
  const m = new Matrix4();
  shadows.mesh.getMatrixAt(1, m);
  expect(m.elements[12]).toBeCloseTo(9 + 2 * 1.12 * .08);
  root.visible = false;
  shadows.update(hero, enemies);
  expect(shadows.mesh.count).toBe(1);
  root.visible = true;
  root.userData.electricDissolve = 1;
  shadows.update(hero, enemies);
  expect(shadows.mesh.count).toBe(1);
  shadows.mesh.dispose();
  shadows.mesh.geometry.dispose();
  shadows.mesh.material.dispose();
});
