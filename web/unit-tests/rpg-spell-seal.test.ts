import { expect, test } from 'bun:test';
import { Vector3 } from 'three';
import { spellSeal } from '../src/rpg/world/spellSeal';
import { spellImpact } from '../src/rpg/world/spellImpact';

test('cast stays on the floor and fragments leave the struck body along the attack direction', () => {
  for (const school of ['ember', 'frost', 'storm'] as const) {
    const at = new Vector3(-3, 1, 5), from = new Vector3(0, 2, 1);
    const cast = spellSeal(school, from), hit = spellImpact(school, at, from, 1);
    at.set(0, 0, 0); from.set(0, 0, 0);
    cast.material.uniforms.age.value = .75;
    expect(hit.material.uniforms.age.value).toBe(0);
    expect(cast.position.toArray()).toEqual([0, .055, 1]);
    expect(hit.position.toArray()).toEqual([-3, 1, 5]);
    expect(hit.material.uniforms.direction.value.distanceTo(new Vector3(-.6, 0, .8))).toBeLessThan(1e-6);
    expect(hit.material.uniforms.floorY.value + hit.position.y).toBeCloseTo(.045);
    expect(hit.material.uniforms.frost.value).toBe(school === 'frost');
    expect(hit.material.uniforms.fire.value).toBe(school === 'ember');
    expect(hit.material.premultipliedAlpha).toBe(true);
    for (const mesh of [cast, hit]) {
      expect(mesh.material.depthWrite).toBe(false);
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
});
