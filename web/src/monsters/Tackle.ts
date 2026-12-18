import { MathUtils, Vector3 } from "three";

const { smoothstep, clamp } = MathUtils;
export const TACKLE_HIT = 0.47;
export const TACKLE_END = 1.62;
const SHOVE = 1.173;

export function stepBack(age: number) {
  // Four planted steps, with slightly more ground covered by the middle pair.
  return age >= 1.53
    ? 1
    : 0.27 * smoothstep(age, 0.85, 1.035) +
        0.32 * smoothstep(age, 0.98, 1.2) +
        0.25 * smoothstep(age, 1.145, 1.37) +
        0.16 * smoothstep(age, 1.32, 1.53);
}

export function tackleAdvance(age: number, distance: number, sumR: number, room = 1) {
  const run = Math.max(0, distance - clamp(sumR * 0.56, 0.34, 0.59));
  if (age < TACKLE_HIT) {
    const load = smoothstep(age, 0, 0.155);
    const u = clamp((age - 0.155) / 0.315, 0, 1);
    return -0.105 * load + (run + 0.105) * u ** 1.61;
  }
  const drive = clamp((age - TACKLE_HIT) / 0.215, 0, 1);
  return (run + 0.395 * room * (1 - (1 - drive) ** 2.5)) * (1 - stepBack(age));
}

// Sample both actors from the strike clock, regardless of actor update order or hitstop.
// Only the rendered foot moves. Never write through to a wild spawn or party position.
export class TackleRecovery {
  readonly room: number;
  private readonly home: Vector3;
  private readonly axis: Vector3;
  private age = 0;
  private returned = 0;
  private state: "active" | "finished" | "cancelled" = "active";
  private pending?: () => void;
  speed = 0;

  constructor(
    from: Vector3,
    mark: Vector3,
    private readonly foot: Vector3,
    private readonly ground: (x: number, z: number) => number,
    blocked: (probe: Vector3) => boolean,
    private readonly dust: (
      pos: Vector3,
      dir: Vector3,
      strength: number,
      kind: "skid" | "stride",
    ) => void,
  ) {
    this.home = mark.clone();
    this.axis = mark.clone().sub(from).setY(0).normalize();
    // Probe once per attack, not per frame. Scale the attacker's drive by the same clearance.
    const probe = mark.clone();
    let clear = 0;
    for (let i = 1; i <= 8; i++) {
      probe.copy(mark).addScaledVector(this.axis, (SHOVE * i) / 8);
      if (blocked(probe)) break;
      clear = i;
    }
    this.room = clear / 8;
  }

  sample(strikeAge: number) {
    if (this.state !== "active" || strikeAge < TACKLE_HIT) return;
    const q = strikeAge - TACKLE_HIT;
    const slide =
      1.035 * (1 - (1 - Math.min(1, q / 0.295)) ** 2.08) + 0.138 * smoothstep(q, 0.23, 0.386);
    const returned =
      0.55 * smoothstep(q, 0.658, 0.917) + 0.45 * smoothstep(q, 0.852, TACKLE_END - TACKLE_HIT);
    this.speed =
      q > this.age ? (SHOVE * this.room * (returned - this.returned)) / (q - this.age) : 0;
    this.foot.copy(this.home);
    if (strikeAge < TACKLE_END) {
      this.foot.addScaledVector(this.axis, slide * this.room * (1 - returned));
      this.foot.y = this.ground(this.foot.x, this.foot.z);
    }
    if (this.age < 0.125 && q >= 0.125) this.dust(this.foot, this.axis, 0.62, "skid");
    if (this.age < 0.282 && q >= 0.282) this.dust(this.foot, this.axis, 0.43, "stride");
    if (this.age < 0.907 && q >= 0.907)
      this.dust(this.foot, this.axis.clone().negate(), 0.32, "stride");
    this.age = q;
    this.returned = returned;
  }

  // A wall-clock KO/UI timer can expire while simulation time is paused or slowed.
  afterReturn(next: () => void) {
    if (this.state === "finished") next();
    else if (this.state === "active") this.pending = next;
  }

  finish() {
    if (this.state !== "active") return;
    this.foot.copy(this.home);
    this.speed = 0;
    this.state = "finished";
    const next = this.pending;
    this.pending = undefined;
    next?.();
  }

  cancel() {
    if (this.state !== "active") return;
    this.foot.copy(this.home);
    this.speed = 0;
    this.state = "cancelled";
    this.pending = undefined;
  }
}
