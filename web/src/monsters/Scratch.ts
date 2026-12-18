import { MathUtils } from "three";
import { StrikeRecovery } from "./StrikeRecovery";

const { smoothstep, clamp } = MathUtils;
export const SCRATCH_LEAD = 0.48;
export const SCRATCH_HIT = 0.62;
export const SCRATCH_END = 1.16;

// The lead paw checks range. Step through with the other shoulder before pushing off.
export function scratchExit(age: number) {
  return 0.47 * smoothstep(age, 0.755, 0.895) + 0.34 * smoothstep(age, 0.865, 1.005)
    + 0.19 * smoothstep(age, 0.978, 1.09);
}

export function scratchAdvance(age: number, distance: number, sumR: number) {
  const reach = Math.max(0, distance - clamp(sumR * 1.04, 0.61, 1.12));
  const load = smoothstep(age, 0, 0.125);
  const run = smoothstep(age, 0.125, 0.437);
  const press = 0.09 * smoothstep(age, 0.415, 0.494) + 0.063 * smoothstep(age, 0.558, 0.655);
  return (reach * run ** 1.4 - 0.09 * load * (1 - run) + Math.min(press, reach)) * (1 - scratchExit(age));
}

// Keep some of the first twist until the reverse cut catches the far shoulder.
export function scratchTurn(age: number) {
  return 0.62 * smoothstep(age, SCRATCH_LEAD, 0.55) * (1 - smoothstep(age, 0.565, 0.66))
    - smoothstep(age, SCRATCH_HIT, 0.7) * (1 - smoothstep(age, 0.78, 1.14));
}

export class ScratchRecovery extends StrikeRecovery {
  age = 0;
  override cancel() {
    this.age = SCRATCH_END;
    super.cancel();
  }
}
