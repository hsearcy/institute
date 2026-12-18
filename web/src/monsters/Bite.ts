import { MathUtils } from "three";

const { smoothstep } = MathUtils;
export const BITE_HIT = 0.48;
export const BITE_END = 1.1;

export function bitePull(reach: number) {
  return Math.min(0.3, 0.45 * reach);
}

function tug(age: number) {
  return smoothstep(age, 0.522, 0.673);
}

export function biteExit(age: number) {
  return 0.58 * smoothstep(age, 0.729, 0.906) + 0.42 * smoothstep(age, 0.868, 1.042);
}

export function biteAdvance(age: number, reach: number, pull: number) {
  // Close most of the distance, check the stride, then snap the muzzle forward.
  const load = smoothstep(age, 0, 0.134);
  const approach = smoothstep(age, 0.134, 0.39);
  const snap = smoothstep(age, 0.402, BITE_HIT);
  const check = Math.min(reach * 0.25, 0.36);
  const run = (reach - check) * approach ** 1.35 - 0.105 * load * (1 - approach);
  return (run + check * snap - pull * tug(age)) * (1 - biteExit(age));
}

// The muzzle and the defender travel together until release. The defender
// oversteps a little, braces, then gets its weight back on the rear foot.
export function biteFollow(age: number, pull: number) {
  const overstep = 0.24 * smoothstep(age, 0.7, 0.766);
  const recover = 0.66 * smoothstep(age, 0.8, 0.968) + 0.34 * smoothstep(age, 0.94, 1.086);
  return pull * (tug(age) + overstep) * (1 - recover);
}
