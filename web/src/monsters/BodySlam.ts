import { MathUtils, Vector3 } from "three";
import { StrikeRecovery } from "./StrikeRecovery";

const { clamp, lerp, smoothstep } = MathUtils;
const PI = Math.PI;

export const BODY_SLAM_HIT = 0.68;
export const BODY_SLAM_END = 1.72;
export const BODY_SLAM_SHOVE = 0.96;

export const BODY_SLAM_CUES = {
  crouchLaunch: 0.165,
  vaultLaunch: 0.37,
  impactCrash: BODY_SLAM_HIT,
  reboundPlant: 0.88,
  step1: 1.09,
  step2: 1.25,
  step3: 1.42,
  finalPlant: 1.58,
} as const;

export interface BodySlamPose {
  pitch: number;
  yaw: number;
  roll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  sx: number;
  sy: number;
  sz: number;
  coil: number;
  sprint: number;
  slamTuck: number;
  slamSplay: number;
  landBounce: number;
  recoilPose: number;
  brakePose: number;
  legCycle: number;
  isGallop: boolean;
  isBackpedal: boolean;
  owlWingLift: number;
  owlFlapAmp: number;
  retreat: number;
}

export interface BodySlamDefenderPose {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  sx: number;
  sy: number;
  sz: number;
  armL: number;
  armR: number;
  frontLeg: number;
  backLeg: number;
  wing: number;
}

export interface BodySlamBlur {
  strength: number;
  dirX: number;
  dirY: number;
  radial: number;
}

function pulse(t: number, a: number, b: number, c: number) {
  return smoothstep(t, a, b) * (1 - smoothstep(t, b, c));
}

function volumeScale(sy: number, zBias = 1) {
  const safeSy = clamp(sy, 0.55, 1.35);
  const invRoot = 1 / Math.sqrt(safeSy);
  const rootBias = Math.sqrt(clamp(zBias, 0.78, 1.28));
  return {
    sx: invRoot / rootBias,
    sy: safeSy,
    sz: invRoot * rootBias,
  };
}

// Four uneven, heavy backpedal steps with a slight recovery catch before the final plant.
export function bodySlamExit(age: number): number {
  if (age <= 0.94) return 0;
  if (age >= 1.59) return 1;
  return (
    0.24 * smoothstep(age, 0.94, 1.12) +
    0.3 * smoothstep(age, 1.09, 1.28) +
    0.28 * smoothstep(age, 1.26, 1.45) +
    0.18 * smoothstep(age, 1.42, 1.59)
  );
}

export function bodySlamAdvance(age: number, distance: number, sumR: number, room = 1): number {
  if (age <= 0 || age >= 1.59) return 0;
  const safeRoom = clamp(room, 0, 1);
  const run = Math.max(0, distance - clamp(sumR * 0.76, 0.44, 0.88));
  const mid = run * 0.56;

  if (age <= 0.17) {
    return -0.13 * smoothstep(age, 0, 0.17);
  }
  if (age <= 0.37) {
    const u = clamp((age - 0.17) / 0.2, 0, 1);
    return lerp(-0.13, mid, u ** 1.38);
  }
  if (age <= 0.58) {
    const u = clamp((age - 0.37) / 0.21, 0, 1);
    // Reach directly over the strike spot slightly before the hang ends so the drop is steep.
    const carry = smoothstep(u, 0, 0.88);
    return lerp(mid, run, carry);
  }
  if (age <= BODY_SLAM_HIT) {
    const u = clamp((age - 0.58) / (BODY_SLAM_HIT - 0.58), 0, 1);
    return run + 0.05 * safeRoom * u ** 2.35;
  }
  const driveU = clamp((age - BODY_SLAM_HIT) / 0.16, 0, 1);
  const drive = 0.05 + 0.21 * (1 - (1 - driveU) ** 2.35);
  return (run + drive * safeRoom) * (1 - bodySlamExit(age));
}

export function bodySlamLift(age: number, isOwl = false, gaitPhase = 0): number {
  if (age <= 0.17 || age >= 1.59) return 0;
  const gaitAbs = Math.abs(Math.sin(gaitPhase));

  if (age <= 0.37) {
    const u = clamp((age - 0.17) / 0.2, 0, 1);
    return isOwl
      ? 0.22 * smoothstep(u, 0, 0.35)
      : 0.042 * gaitAbs * smoothstep(u, 0, 0.2) * (1 - smoothstep(u, 0.85, 1));
  }
  if (age <= 0.58) {
    // Athletic vault up to 1.18m by 0.50s, then authentic 80ms apex hang-time float.
    const u = clamp((age - 0.37) / 0.21, 0, 1);
    if (u <= 0.62) {
      const climb = clamp(u / 0.62, 0, 1);
      return lerp(isOwl ? 0.22 : 0, 1.18, Math.sin(climb * PI * 0.5));
    }
    const hang = clamp((u - 0.62) / 0.38, 0, 1);
    return 1.18 + 0.032 * Math.sin(hang * PI);
  }
  if (age <= BODY_SLAM_HIT) {
    // Gravity-accelerated meteoric drop (u^2.35) straight into seismic impact!
    const u = clamp((age - 0.58) / (BODY_SLAM_HIT - 0.58), 0, 1);
    return 1.18 * (1 - u ** 2.35);
  }
  if (age <= 0.94) {
    // Brief crater compression hold (0.68-0.74s), then weighty push-up hop (0.74-0.90s).
    const u = clamp((age - 0.74) / 0.16, 0, 1);
    return 0.11 * Math.sin(u * PI);
  }
  const retreat = bodySlamExit(age);
  const stride = smoothstep(age, 0.94, 1.02) * (1 - smoothstep(age, 1.5, 1.59));
  return isOwl ? 0.16 * stride : 0.054 * Math.abs(Math.sin(PI * 4 * retreat)) * stride;
}

export function bodySlamPose(age: number, room = 1): BodySlamPose {
  if (age <= 0 || age >= BODY_SLAM_END) {
    return {
      pitch: 0,
      yaw: 0,
      roll: 0,
      headPitch: 0,
      headYaw: 0,
      headRoll: 0,
      sx: 1,
      sy: 1,
      sz: 1,
      coil: 0,
      sprint: 0,
      slamTuck: 0,
      slamSplay: 0,
      landBounce: 0,
      recoilPose: 0,
      brakePose: 0,
      legCycle: 0,
      isGallop: false,
      isBackpedal: false,
      owlWingLift: 0,
      owlFlapAmp: 0,
      retreat: age >= BODY_SLAM_END ? 1 : 0,
    };
  }

  const safeRoom = clamp(room, 0, 1);
  const coil = pulse(age, 0, 0.17, 0.25);
  const sprint = smoothstep(age, 0.17, 0.24) * (1 - smoothstep(age, 0.34, 0.4));
  const launchStretch = pulse(age, 0.36, 0.43, 0.51);
  const apexTuck = pulse(age, 0.44, 0.525, 0.595);
  const dropStretch = pulse(age, 0.585, 0.64, 0.675);
  const slamSplay = smoothstep(age, 0.54, 0.6) * (1 - smoothstep(age, 0.75, 0.88));
  // Massive ground-pancake compression peaking right at BODY_SLAM_HIT (sy ~ 0.62, sx/sz ~ 1.27).
  const pancake = smoothstep(age, 0.658, BODY_SLAM_HIT) * (1 - smoothstep(age, 0.715, 0.82));
  const pushUp = pulse(age, 0.76, 0.84, 0.96);
  const retreat = bodySlamExit(age);
  const backStride = smoothstep(age, 0.94, 1.02) * (1 - smoothstep(age, 1.48, 1.59));
  const finalSettle = pulse(age, 1.55, 1.605, 1.68);

  const sy = clamp(
    1 -
      0.25 * coil -
      0.08 * sprint +
      0.22 * launchStretch -
      0.08 * apexTuck +
      0.13 * dropStretch -
      0.38 * pancake +
      0.06 * pushUp -
      0.095 * finalSettle,
    0.62,
    1.24,
  );
  const zBias = 1 + 0.08 * sprint - 0.04 * apexTuck;
  const { sx, sz } = volumeScale(sy, zBias);

  const sway = Math.sin(PI * 4 * retreat);
  const pitch =
    0.22 * coil +
    0.26 * sprint -
    0.36 * launchStretch +
    0.08 * apexTuck +
    0.44 * pancake -
    0.15 * pushUp -
    0.16 * backStride +
    0.08 * finalSettle;
  const yaw = -0.14 * coil + 0.13 * backStride * Math.cos(PI * 4 * retreat);
  const roll = 0.08 * backStride * sway;
  const headPitch =
    0.16 * coil -
    0.1 * sprint -
    0.24 * launchStretch +
    0.22 * apexTuck +
    0.34 * pancake -
    0.08 * pushUp +
    0.12 * backStride -
    0.04 * finalSettle;
  const headYaw = -0.78 * yaw;
  const headRoll = -0.5 * roll;

  return {
    pitch,
    yaw,
    roll,
    headPitch,
    headYaw,
    headRoll,
    sx,
    sy,
    sz,
    coil,
    sprint,
    slamTuck: apexTuck,
    slamSplay,
    landBounce: 0.94 * pancake + 0.62 * finalSettle,
    recoilPose: pushUp * (0.7 + 0.3 * safeRoom),
    brakePose: 0.45 * pushUp + 0.48 * finalSettle,
    legCycle: sprint + 0.92 * backStride,
    isGallop: age >= 0.17 && age < 0.37,
    isBackpedal: age >= 0.94 && age < 1.6,
    owlWingLift: 0.78 * launchStretch + 0.35 * apexTuck,
    owlFlapAmp: 0.85 * sprint + 0.68 * backStride,
    retreat,
  };
}

export function bodySlamDefenderPose(age: number, room = 1): BodySlamDefenderPose {
  if (age < BODY_SLAM_HIT || age >= BODY_SLAM_END) {
    return {
      x: 0,
      y: 0,
      z: 0,
      pitch: 0,
      yaw: 0,
      roll: 0,
      headPitch: 0,
      headYaw: 0,
      headRoll: 0,
      sx: 1,
      sy: 1,
      sz: 1,
      armL: 0,
      armR: 0,
      frontLeg: 0,
      backLeg: 0,
      wing: 0,
    };
  }

  const safeRoom = clamp(room, 0, 1);
  const q = age - BODY_SLAM_HIT;
  // Immediate downward seismic crush on impact, followed by shockwave hop + staggered sway.
  const crush = smoothstep(q, 0, 0.03) * (1 - smoothstep(q, 0.065, 0.18));
  const bounce = pulse(q, 0.06, 0.18, 0.38);
  const catchPlant = pulse(q, 0.28, 0.42, 0.68);
  const walkBack = smoothstep(q, 0.56, 0.68) * (1 - smoothstep(q, 0.94, BODY_SLAM_END - BODY_SLAM_HIT));
  const sway = Math.sin(q * 15.5) * walkBack;

  const sy = clamp(1 - 0.34 * crush + 0.09 * bounce - 0.12 * catchPlant, 0.65, 1.12);
  const { sx, sz } = volumeScale(sy);

  return {
    x: 0.045 * Math.sin(q * 48) * crush + 0.065 * sway,
    y: Math.max(0, 0.16 * (0.45 + 0.55 * safeRoom) * bounce),
    z: 0,
    pitch: 0.28 * crush - 0.44 * bounce + 0.26 * catchPlant - 0.08 * walkBack,
    yaw: 0.22 * bounce - 0.16 * catchPlant + 0.14 * sway,
    roll: 0.18 * bounce - 0.12 * catchPlant + 0.16 * sway,
    headPitch: 0.22 * crush - 0.36 * pulse(q, 0.04, 0.2, 0.44) + 0.2 * catchPlant,
    headYaw: -0.2 * catchPlant - 0.1 * sway,
    headRoll: -0.14 * sway,
    sx,
    sy,
    sz,
    armL: 0.48 * crush - 1.15 * bounce + 0.36 * catchPlant,
    armR: 0.48 * crush - 0.85 * bounce - 0.52 * catchPlant,
    frontLeg: 0.42 * bounce - 0.35 * catchPlant,
    backLeg: -0.32 * bounce + 0.28 * catchPlant,
    wing: 0.88 * bounce + 0.28 * crush,
  };
}

export function bodySlamBlur(age: number): BodySlamBlur {
  if (age <= 0 || age >= BODY_SLAM_END) {
    return { strength: 0, dirX: 0, dirY: 0, radial: 0 };
  }
  const vaultUp = pulse(age, 0.365, 0.425, 0.5);
  const meteorDrop = smoothstep(age, 0.59, 0.665) * (1 - smoothstep(age, BODY_SLAM_HIT, 0.745));
  const craterBurst = pulse(age, 0.665, BODY_SLAM_HIT, 0.765);

  const strength = clamp(0.32 * vaultUp + 0.84 * meteorDrop + 0.35 * craterBurst, 0, 1);
  if (strength < 1e-4) return { strength: 0, dirX: 0, dirY: 0, radial: 0 };

  const dirY = clamp(0.95 * vaultUp - 1.0 * meteorDrop, -1, 1);
  const dirX = clamp(0.28 * vaultUp, -1, 1);
  const radial = clamp(0.55 * craterBurst + 0.18 * meteorDrop, 0, 1);
  return { strength, dirX, dirY, radial };
}

// Sample attacker and defender from the same strike clock across hitstop and variable FPS.
// Moves only the rendered foot vector — never mutates spawn or party home coordinates.
export class BodySlamRecovery extends StrikeRecovery {
  readonly room: number;
  private readonly home: Vector3;
  private readonly axis: Vector3;
  private age = 0;
  private returned = 0;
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
    super();
    this.home = mark.clone();
    const rawAxis = mark.clone().sub(from).setY(0);
    this.axis = rawAxis.lengthSq() > 1e-8 ? rawAxis.normalize() : new Vector3(0, 0, 1);
    const probe = mark.clone();
    let clear = 0;
    for (let i = 1; i <= 8; i++) {
      probe.copy(mark).addScaledVector(this.axis, (BODY_SLAM_SHOVE * i) / 8);
      if (blocked(probe)) break;
      clear = i;
    }
    this.room = clear / 8;
  }

  sample(strikeAge: number) {
    if (this.state !== "active" || strikeAge < BODY_SLAM_HIT) return;
    const q = strikeAge - BODY_SLAM_HIT;
    // Brief crater pin (0..0.03s), then shockwave bounce-shove out + heavy secondary skid.
    const shoveU = clamp((q - 0.03) / 0.25, 0, 1);
    const slide =
      0.8 * (1 - (1 - shoveU) ** 2.15) + 0.16 * smoothstep(q, 0.24, 0.42);
    // Defender holds braced footing while attacker starts backpedaling at 0.94s, then steps home.
    const dur = BODY_SLAM_END - BODY_SLAM_HIT;
    const returned =
      0.36 * smoothstep(q, 0.56, 0.76) +
      0.38 * smoothstep(q, 0.72, 0.91) +
      0.26 * smoothstep(q, 0.87, dur);

    this.speed =
      q > this.age
        ? (BODY_SLAM_SHOVE * this.room * (returned - this.returned)) / (q - this.age)
        : 0;

    this.foot.copy(this.home);
    if (strikeAge < BODY_SLAM_END) {
      this.foot.addScaledVector(this.axis, slide * this.room * (1 - returned));
      this.foot.y = this.ground(this.foot.x, this.foot.z);
    }

    if (this.age < 0.08 && q >= 0.08) this.dust(this.foot, this.axis, 0.78, "skid");
    if (this.age < 0.3 && q >= 0.3) this.dust(this.foot, this.axis, 0.48, "stride");
    if (this.age < 0.74 && q >= 0.74) {
      this.dust(this.foot, this.axis.clone().negate(), 0.34, "stride");
    }
    if (this.age < 0.94 && q >= 0.94) {
      this.dust(this.foot, this.axis.clone().negate(), 0.28, "stride");
    }

    this.age = q;
    this.returned = returned;
  }

  override finish() {
    if (this.state !== "active") return;
    this.foot.copy(this.home);
    this.speed = 0;
    super.finish();
  }

  override cancel() {
    if (this.state !== "active") return;
    this.foot.copy(this.home);
    this.speed = 0;
    super.cancel();
  }
}
