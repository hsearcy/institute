import { MathUtils } from "three";

const { clamp, lerp, smoothstep } = MathUtils;
const PI = Math.PI;

export const POUNCE_HIT = 0.5;
export const POUNCE_SPRING = 0.59;
export const POUNCE_END = 1.24;
export const POUNCE_HEAVY_MASS = 1.8;

export const POUNCE_CUES = {
  leapLaunch: 0.2,
  pinImpact: POUNCE_HIT,
  springKick: POUNCE_SPRING,
  landingSkid: 0.93,
  step1: 1.04,
  finalPlant: 1.16,
} as const;

export interface PouncePose {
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
  pounceReach: number;
  tailTwitch: number;
  ramCrunch: number;
  slamTuck: number;
  recoilPose: number;
  brakePose: number;
  landBounce: number;
  legCycle: number;
  isBackpedal: boolean;
  isBackflip: boolean;
  owlWingLift: number;
  owlFlapAmp: number;
  retreat: number;
}

export interface PounceDefenderPose {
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

export interface PounceBlur {
  strength: number;
  dirX: number;
  dirY: number;
  radial: number;
}

function pulse(t: number, a: number, b: number, c: number) {
  return smoothstep(t, a, b) * (1 - smoothstep(t, b, c));
}

function volumeScale(sy: number, zBias = 1) {
  const safeSy = clamp(sy, 0.65, 1.3);
  const invRoot = 1 / Math.sqrt(safeSy);
  const rootBias = Math.sqrt(clamp(zBias, 0.72, 1.38));
  return {
    sx: invRoot / rootBias,
    sy: safeSy,
    sz: invRoot * rootBias,
  };
}

// Two crisp short steps from the crouched landing spot back onto the exact starting mark.
export function pounceExit(age: number): number {
  if (age <= 0.98) return 0;
  if (age >= 1.16) return 1;
  return 0.58 * smoothstep(age, 0.98, 1.09) + 0.42 * smoothstep(age, 1.07, 1.16);
}

export function pounceAdvance(age: number, distance: number, sumR: number): number {
  if (age <= 0 || age >= 1.16) return 0;
  const reach = Math.max(0, distance - clamp(sumR * 0.86, 0.5, 1.15));
  const pinPress = Math.min(0.05, Math.max(0, distance - reach));
  const vaultEnd = reach * 0.24;

  if (age <= 0.2) {
    // Fast stalk sink followed by coiled stillness while haunches load.
    return -0.15 * smoothstep(age, 0, 0.12);
  }
  if (age <= POUNCE_HIT) {
    // Ballistic predator launch: explosive takeoff decelerating slightly into the dive contact.
    const u = clamp((age - 0.2) / (POUNCE_HIT - 0.2), 0, 1);
    const arc = 0.4 * smoothstep(u, 0, 1) + 0.6 * u ** 0.88;
    return lerp(-0.15, reach, arc);
  }
  if (age <= POUNCE_SPRING) {
    // Pinning crunch press without ever crossing the defender's mark.
    const u = clamp((age - POUNCE_HIT) / (POUNCE_SPRING - POUNCE_HIT), 0, 1);
    return reach + pinPress * Math.sin(u * PI);
  }
  if (age <= 0.93) {
    // Spring-loaded kick-off arc back to crouched landing zone.
    const v = clamp((age - POUNCE_SPRING) / (0.93 - POUNCE_SPRING), 0, 1);
    return lerp(reach, vaultEnd, smoothstep(v, 0, 1));
  }
  return vaultEnd * (1 - pounceExit(age));
}

export function pounceLift(age: number, mass = 1, isOwl = false, gaitPhase = 0): number {
  if (age <= 0.2 || age >= 1.16) return 0;
  if (age <= POUNCE_HIT) {
    // Ballistic predator leap peaking just before mid-flight and diving onto target at 0.50s.
    const u = clamp((age - 0.2) / (POUNCE_HIT - 0.2), 0, 1);
    const peak = mass > POUNCE_HEAVY_MASS ? 0.66 : 0.78;
    return peak * Math.sin(u * PI) * (0.92 + 0.16 * (1 - u));
  }
  if (age <= POUNCE_SPRING) {
    return 0;
  }
  if (age <= 0.93) {
    const v = clamp((age - POUNCE_SPRING) / (0.93 - POUNCE_SPRING), 0, 1);
    const arcHeight = mass > POUNCE_HEAVY_MASS ? 0.44 : 0.62;
    return arcHeight * Math.sin(v * PI);
  }
  const stride = smoothstep(age, 0.98, 1.03) * (1 - smoothstep(age, 1.11, 1.16));
  return isOwl ? 0.13 * stride : 0.036 * Math.abs(Math.sin(gaitPhase)) * stride;
}

export function pouncePose(age: number, mass = 1): PouncePose {
  const canBackflip = mass <= POUNCE_HEAVY_MASS;
  if (age <= 0 || age >= POUNCE_END) {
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
      pounceReach: 0,
      tailTwitch: 0,
      ramCrunch: 0,
      slamTuck: 0,
      recoilPose: 0,
      brakePose: 0,
      landBounce: 0,
      legCycle: 0,
      isBackpedal: false,
      isBackflip: false,
      owlWingLift: 0,
      owlFlapAmp: 0,
      retreat: age >= POUNCE_END ? 1 : 0,
    };
  }

  const stalk = smoothstep(age, 0, 0.115) * (1 - smoothstep(age, 0.195, 0.25));
  const leapU = age >= 0.2 && age <= POUNCE_HIT ? clamp((age - 0.2) / (POUNCE_HIT - 0.2), 0, 1) : 0;
  const inLeap = age > 0.2 && age <= POUNCE_HIT;
  const leapEnv = inLeap ? Math.sin(leapU * PI) : 0;
  const pinCrunch = smoothstep(age, 0.47, POUNCE_HIT) * (1 - smoothstep(age, 0.56, 0.62));
  const inVault = age > POUNCE_SPRING && age <= 0.93;
  const vaultV = inVault ? clamp((age - POUNCE_SPRING) / (0.93 - POUNCE_SPRING), 0, 1) : 0;
  const vaultEnv = inVault ? Math.sin(vaultV * PI) : 0;
  const landSquash = pulse(age, 0.905, 0.95, 1.03);
  const retreat = pounceExit(age);
  const backStride = smoothstep(age, 0.98, 1.03) * (1 - smoothstep(age, 1.11, 1.16));
  const settle = pulse(age, 1.135, 1.17, 1.215);

  const sy = clamp(
    1 -
      0.26 * stalk -
      0.08 * leapEnv -
      0.27 * pinCrunch +
      (canBackflip ? 0.08 : 0.05) * vaultEnv -
      0.21 * landSquash -
      0.06 * settle,
    0.72,
    1.16,
  );
  const zBias = 1 + 0.18 * stalk + 0.26 * leapEnv - 0.08 * pinCrunch - 0.06 * vaultEnv;
  const { sx, sz } = volumeScale(sy, zBias);

  const leapFadeOut = 1 - smoothstep(age, 0.47, POUNCE_HIT);
  let pitch = 0.24 * stalk + 0.38 * pinCrunch + 0.16 * landSquash - 0.12 * backStride + 0.06 * settle;
  if (inLeap) {
    pitch += lerp(-0.38, 0.4, smoothstep(leapU, 0.14, 0.92)) * smoothstep(leapU, 0, 0.12) * leapFadeOut;
  } else if (inVault) {
    if (canBackflip) {
      const flipEase = smoothstep(vaultV, 0.06, 0.94);
      pitch += -PI * 2 * flipEase;
    } else {
      pitch += -0.34 * vaultEnv;
    }
  }

  const headPitch =
    -0.2 * stalk +
    (inLeap ? lerp(-0.16, 0.24, smoothstep(leapU, 0.35, 0.92)) * smoothstep(leapU, 0, 0.12) * leapFadeOut : 0) +
    0.24 * pinCrunch -
    0.1 * landSquash +
    0.08 * backStride;

  const yaw = 0.1 * backStride * Math.sin(PI * 2 * retreat);
  const roll = 0.06 * backStride * Math.sin(PI * 2 * retreat);

  return {
    pitch,
    yaw,
    roll,
    headPitch,
    headYaw: -0.7 * yaw,
    headRoll: -0.5 * roll,
    sx,
    sy,
    sz,
    coil: stalk,
    pounceReach: inLeap ? Math.sin(leapU * PI * 0.92) : 0,
    tailTwitch: stalk * Math.sin(age * 38) * 0.54,
    ramCrunch: pinCrunch,
    slamTuck: canBackflip ? vaultEnv : 0,
    recoilPose: canBackflip ? 0 : vaultEnv,
    brakePose: 0.72 * landSquash + 0.35 * settle,
    landBounce: 0.72 * landSquash + 0.42 * settle,
    legCycle: 0.85 * backStride,
    isBackpedal: age >= 0.98 && age < 1.17,
    isBackflip: canBackflip && inVault,
    owlWingLift: 0.62 * leapEnv,
    owlFlapAmp: 0.78 * vaultEnv + 0.48 * backStride,
    retreat,
  };
}

// Defender is pinned downward and slightly forward on contact, pushed back when attacker
// kicks off at POUNCE_SPRING, then braces and steps cleanly back to exact 0 mark by POUNCE_END.
export function pounceDefenderPose(age: number): PounceDefenderPose {
  if (age < POUNCE_HIT || age >= POUNCE_END) {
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

  const pin = smoothstep(age, POUNCE_HIT, 0.53) * (1 - smoothstep(age, POUNCE_SPRING, 0.665));
  const kickBack = smoothstep(age, POUNCE_SPRING, 0.72) * (1 - smoothstep(age, 0.86, 1.15));
  const brace = pulse(age, 0.78, 0.93, 1.19);
  const recover = smoothstep(age, 0.96, POUNCE_END);
  const stay = 1 - smoothstep(age, 1.16, POUNCE_END);

  const sy = clamp(1 - 0.32 * pin - 0.11 * brace, 0.67, 1.06);
  const { sx, sz } = volumeScale(sy);

  return {
    x: (0.04 * Math.sin((age - POUNCE_HIT) * 52) * pin - 0.045 * brace * (1 - recover)) * stay,
    y: 0,
    z: (0.065 * pin - 0.3 * kickBack) * stay,
    pitch: (0.34 * pin - 0.36 * kickBack + 0.22 * brace) * stay,
    yaw: (0.14 * kickBack - 0.12 * brace) * stay,
    roll: (0.12 * kickBack - 0.1 * brace) * stay,
    headPitch: (0.26 * pin - 0.32 * kickBack + 0.18 * brace) * stay,
    headYaw: -0.18 * brace * stay,
    headRoll: -0.1 * kickBack * stay,
    sx: lerp(1, sx, stay),
    sy: lerp(1, sy, stay),
    sz: lerp(1, sz, stay),
    armL: (0.45 * pin - 0.92 * kickBack + 0.32 * brace) * stay,
    armR: (0.45 * pin - 0.68 * kickBack - 0.48 * brace) * stay,
    frontLeg: (0.3 * pin + 0.42 * kickBack - 0.46 * brace) * stay,
    backLeg: (-0.25 * pin - 0.34 * kickBack + 0.32 * brace) * stay,
    wing: (0.35 * pin + 0.78 * kickBack) * stay,
  };
}

export function pounceBlur(age: number): PounceBlur {
  if (age <= 0 || age >= POUNCE_END) {
    return { strength: 0, dirX: 0, dirY: 0, radial: 0 };
  }
  const leap = smoothstep(age, 0.22, 0.38) * (1 - smoothstep(age, POUNCE_HIT, 0.56));
  const dive = smoothstep(age, 0.36, 0.48) * (1 - smoothstep(age, POUNCE_HIT, 0.55));
  const springBack = pulse(age, POUNCE_SPRING, 0.7, 0.88);
  const strength = clamp(0.76 * leap + 0.36 * springBack, 0, 1);
  if (strength < 1e-4) return { strength: 0, dirX: 0, dirY: 0, radial: 0 };

  const dirX = clamp(0.84 * leap - 0.78 * springBack, -1, 1);
  const dirY = clamp(0.45 * (leap - dive) - 0.68 * dive + 0.38 * springBack, -1, 1);
  const radial = clamp(0.32 * dive + 0.16 * springBack, 0, 1);
  return { strength, dirX, dirY, radial };
}
