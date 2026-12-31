import { MathUtils, Vector3 } from "three";
import { StrikeRecovery } from "./StrikeRecovery";

const { clamp, lerp, smoothstep } = MathUtils;
const PI = Math.PI;

export const HORN_RAM_SCRAPE_1 = 0.095;
export const HORN_RAM_SCRAPE_2 = 0.215;
export const HORN_RAM_HIT = 0.62;
export const HORN_RAM_END = 1.6;
export const HORN_RAM_SHOVE = 1.08;

export const HORN_RAM_CUES = {
  scrape1: HORN_RAM_SCRAPE_1,
  scrape2: HORN_RAM_SCRAPE_2,
  chargeLaunch: 0.28,
  goreImpact: HORN_RAM_HIT,
  brakeSkid: 0.74,
  step1: 1.06,
  step2: 1.26,
  finalPlant: 1.46,
} as const;

export interface HornRamPose {
  pitch: number;
  yaw: number;
  roll: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  sx: number;
  sy: number;
  sz: number;
  pz: number;
  coil: number;
  sprint: number;
  scrapePawR: number;
  ramCrunch: number;
  brakePose: number;
  landBounce: number;
  legCycle: number;
  isGallop: boolean;
  isBackpedal: boolean;
  owlFlapAmp: number;
  retreat: number;
}

export interface HornRamDefenderPose {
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

export interface HornRamBlur {
  strength: number;
  dirX: number;
  dirY: number;
  radial: number;
}

function pulse(t: number, a: number, b: number, c: number) {
  return smoothstep(t, a, b) * (1 - smoothstep(t, b, c));
}

function volumeScale(sy: number, zBias = 1) {
  const safeSy = clamp(sy, 0.65, 1.32);
  const invRoot = 1 / Math.sqrt(safeSy);
  const rootBias = Math.sqrt(clamp(zBias, 0.75, 1.32));
  return {
    sx: invRoot / rootBias,
    sy: safeSy,
    sz: invRoot * rootBias,
  };
}

// Uneven 3-step proud return: strong first push-off, long middle stride, firm anchor plant.
export function hornRamExit(age: number): number {
  if (age <= 0.9) return 0;
  if (age >= 1.46) return 1;
  return (
    0.34 * smoothstep(age, 0.9, 1.1) +
    0.41 * smoothstep(age, 1.06, 1.3) +
    0.25 * smoothstep(age, 1.26, 1.46)
  );
}

export function hornRamAdvance(age: number, distance: number, sumR: number, room = 1): number {
  if (age <= 0 || age >= 1.46) return 0;
  const safeRoom = clamp(room, 0, 1);
  const run = Math.max(0, distance - clamp(sumR * 0.8, 0.46, 0.9));

  if (age <= 0.28) {
    // Planted weight shift onto haunches while scraping dirt twice.
    return -0.16 * smoothstep(age, 0, 0.09);
  }
  if (age <= HORN_RAM_HIT) {
    // Thundering nonlinear bull charge (u^1.65) accelerating straight into gore contact.
    const u = clamp((age - 0.28) / (HORN_RAM_HIT - 0.28), 0, 1);
    return lerp(-0.16, run, u ** 1.65);
  }
  // Drive through contact on the upward gore flick, brake into a proud skid, then 3-step back.
  const driveU = clamp((age - HORN_RAM_HIT) / 0.17, 0, 1);
  const drive = 0.36 * safeRoom * (1 - (1 - driveU) ** 2.35);
  return (run + drive) * (1 - hornRamExit(age));
}

export function hornRamLift(age: number, isOwl = false, gaitPhase = 0): number {
  if (age <= 0.28 || age >= 1.46) return 0;
  const gaitAbs = Math.abs(Math.sin(gaitPhase));

  if (age <= 0.58) {
    const u = clamp((age - 0.28) / 0.3, 0, 1);
    return isOwl
      ? 0.16 * smoothstep(u, 0, 0.25)
      : 0.048 * gaitAbs * smoothstep(u, 0, 0.18) * (1 - smoothstep(u, 0.88, 1));
  }
  if (age <= 0.9) {
    // Front-hoof heave on the upward horn-gore toss, settling smoothly into the braking skid.
    const goreHeave = pulse(age, 0.58, 0.655, 0.82);
    const owlHover = isOwl ? 0.16 * (1 - smoothstep(age, 0.82, 0.9)) : 0;
    return owlHover + 0.065 * goreHeave;
  }
  const retreat = hornRamExit(age);
  const stride = smoothstep(age, 0.9, 0.98) * (1 - smoothstep(age, 1.38, 1.46));
  return isOwl ? 0.16 * stride : 0.056 * Math.abs(Math.sin(PI * 3 * retreat)) * stride;
}

export function hornRamPose(age: number, room = 1): HornRamPose {
  if (age <= 0 || age >= HORN_RAM_END) {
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
      pz: 0,
      coil: 0,
      sprint: 0,
      scrapePawR: 0,
      ramCrunch: 0,
      brakePose: 0,
      landBounce: 0,
      legCycle: 0,
      isGallop: false,
      isBackpedal: false,
      owlFlapAmp: 0,
      retreat: age >= HORN_RAM_END ? 1 : 0,
    };
  }

  const safeRoom = clamp(room, 0, 1);
  const telegraph = smoothstep(age, 0, 0.085) * (1 - smoothstep(age, 0.27, 0.34));
  // Two distinct uneven paw scrapes: deliberate first sweep, sharper second coil sweep.
  const scrape1 = 0.86 * pulse(age, 0.055, HORN_RAM_SCRAPE_1, 0.145);
  const scrape2 = 1.0 * pulse(age, 0.17, HORN_RAM_SCRAPE_2, 0.258);
  const scrapePawR = scrape1 + scrape2;

  const sprint = smoothstep(age, 0.28, 0.36) * (1 - smoothstep(age, 0.57, 0.635));
  const gore = smoothstep(age, 0.585, 0.65) * (1 - smoothstep(age, 0.78, 0.94));
  const ramCrunch = pulse(age, 0.59, HORN_RAM_HIT, 0.675);
  const brake = pulse(age, 0.67, 0.77, 0.92);
  const retreat = hornRamExit(age);
  const backStride = smoothstep(age, 0.9, 0.98) * (1 - smoothstep(age, 1.37, 1.46));
  const settle = pulse(age, 1.44, 1.495, 1.56);

  const sy = clamp(
    1 -
      0.15 * telegraph -
      0.11 * sprint +
      0.19 * gore -
      0.08 * brake -
      0.085 * settle,
    0.78,
    1.22,
  );
  const zBias = 1 + 0.15 * sprint - 0.1 * gore + 0.04 * telegraph;
  const { sx, sz } = volumeScale(sy, zBias);

  const pitch =
    0.2 * telegraph +
    0.3 * sprint -
    0.35 * gore -
    0.1 * brake -
    0.14 * backStride +
    0.075 * settle;
  const yaw =
    -0.14 * scrapePawR +
    0.12 * gore * (0.5 + 0.5 * safeRoom) +
    0.12 * backStride * Math.cos(PI * 3 * retreat);
  const roll = -0.1 * scrapePawR + 0.08 * gore + 0.065 * backStride * Math.sin(PI * 3 * retreat);
  const headPitch =
    0.52 * telegraph +
    0.54 * sprint -
    0.58 * gore -
    0.08 * brake +
    0.08 * backStride;
  const headYaw = -0.65 * yaw;
  const headRoll = -0.45 * roll;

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
    pz: 0.09 * ramCrunch,
    coil: telegraph,
    sprint,
    scrapePawR,
    ramCrunch,
    brakePose: brake + 0.38 * settle,
    landBounce: 0.56 * settle,
    legCycle: sprint + 0.9 * backStride,
    isGallop: age >= 0.28 && age < 0.6,
    isBackpedal: age >= 0.9 && age < 1.47,
    owlFlapAmp: 0.88 * sprint + 0.66 * backStride,
    retreat,
  };
}

export function hornRamDefenderPose(age: number, room = 1): HornRamDefenderPose {
  if (age < HORN_RAM_HIT || age >= HORN_RAM_END) {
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
  const q = age - HORN_RAM_HIT;
  // Violent upward chin-lift & brief heel-lift launch on gore flick, then stumbling catch-step.
  const gorePop = smoothstep(q, 0, 0.065) * (1 - smoothstep(q, 0.14, 0.27));
  const chinWhip = pulse(q, 0.0, 0.085, 0.34);
  const touchdown = pulse(q, 0.22, 0.295, 0.48);
  const stumble = pulse(q, 0.32, 0.5, 0.86);
  const settle = smoothstep(q, 0.54, 0.72) * (1 - smoothstep(q, 0.86, HORN_RAM_END - HORN_RAM_HIT));

  const sy = clamp(1 + 0.13 * gorePop - 0.15 * touchdown - 0.06 * stumble, 0.82, 1.16);
  const { sx, sz } = volumeScale(sy);

  return {
    x: 0.06 * Math.sin(q * 18) * stumble,
    y: Math.max(0, 0.24 * (0.45 + 0.55 * safeRoom) * gorePop),
    z: 0,
    pitch: -0.52 * gorePop + 0.28 * touchdown + 0.14 * stumble - 0.06 * settle,
    yaw: 0.26 * gorePop - 0.2 * touchdown + 0.12 * Math.sin(q * 14) * stumble,
    roll: 0.18 * gorePop - 0.14 * touchdown + 0.11 * Math.sin(q * 14) * stumble,
    headPitch: -0.62 * chinWhip + 0.26 * touchdown,
    headYaw: -0.24 * touchdown,
    headRoll: -0.12 * gorePop + 0.1 * touchdown,
    sx,
    sy,
    sz,
    armL: -1.25 * gorePop + 0.42 * touchdown - 0.3 * stumble,
    armR: -0.82 * gorePop - 0.65 * touchdown + 0.25 * stumble,
    frontLeg: 0.65 * gorePop - 0.42 * touchdown,
    backLeg: -0.45 * gorePop + 0.32 * touchdown,
    wing: 0.92 * gorePop + 0.35 * stumble,
  };
}

export function hornRamBlur(age: number): HornRamBlur {
  if (age <= 0 || age >= HORN_RAM_END) {
    return { strength: 0, dirX: 0, dirY: 0, radial: 0 };
  }
  const chargePeak = smoothstep(age, 0.4, 0.59) * (1 - smoothstep(age, 0.62, 0.69));
  const goreFlick = pulse(age, 0.595, 0.635, 0.725);
  const strength = clamp(0.62 * chargePeak + 0.58 * goreFlick, 0, 1);
  if (strength < 1e-4) return { strength: 0, dirX: 0, dirY: 0, radial: 0 };

  const dirX = clamp(0.92 * chargePeak + 0.52 * goreFlick, -1, 1);
  const dirY = clamp(0.84 * goreFlick, -1, 1);
  const radial = clamp(0.45 * chargePeak + 0.3 * goreFlick, 0, 1);
  return { strength, dirX, dirY, radial };
}

// Obstacle-probed, terrain-following recovery for Horn Ram's upward-impact shove.
export class HornRamRecovery extends StrikeRecovery {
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
      probe.copy(mark).addScaledVector(this.axis, (HORN_RAM_SHOVE * i) / 8);
      if (blocked(probe)) break;
      clear = i;
    }
    this.room = clear / 8;
  }

  sample(strikeAge: number) {
    if (this.state !== "active" || strikeAge < HORN_RAM_HIT) return;
    const q = strikeAge - HORN_RAM_HIT;
    const slide =
      0.92 * (1 - (1 - Math.min(1, q / 0.28)) ** 2.15) + 0.16 * smoothstep(q, 0.24, 0.41);
    const dur = HORN_RAM_END - HORN_RAM_HIT;
    // Defender catches balance, then stumbles back onto home AFTER attacker starts retreating (0.90s).
    const returned =
      0.52 * smoothstep(q, 0.54, 0.78) + 0.48 * smoothstep(q, 0.74, dur);

    this.speed =
      q > this.age
        ? (HORN_RAM_SHOVE * this.room * (returned - this.returned)) / (q - this.age)
        : 0;

    this.foot.copy(this.home);
    if (strikeAge < HORN_RAM_END) {
      this.foot.addScaledVector(this.axis, slide * this.room * (1 - returned));
      this.foot.y = this.ground(this.foot.x, this.foot.z);
    }

    if (this.age < 0.09 && q >= 0.09) this.dust(this.foot, this.axis, 0.68, "skid");
    if (this.age < 0.27 && q >= 0.27) this.dust(this.foot, this.axis, 0.52, "stride");
    if (this.age < 0.76 && q >= 0.76) {
      this.dust(this.foot, this.axis.clone().negate(), 0.34, "stride");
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
