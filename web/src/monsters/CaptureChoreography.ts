/**
 * Pure, deterministic, clock-sampled physics and choreography for the Capture Orb
 * throw, absorption vortex, gravity bounces, escalating wiggles, catch lock,
 * breakout, and Wildling target poses.
 *
 * All functions are stateless, drift-free across 8-144 FPS, preserve exact volume
 * (sx * sy * sz === 1 within 1e-12), enforce y >= 0, and sanitize non-finite inputs.
 */

const PI = Math.PI;
const TAU = PI * 2;

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Exact tamer throw release timestamp (s) on the canonical throw clock. */
export const TAMER_THROW_RELEASE = 0.34;
/** Exact tamer throw end timestamp (s) when the tamer returns to neutral 0 mark. */
export const TAMER_THROW_END = 0.96;

/** Capture Orb canonical phase timestamps and physics metrics. */
export const CAPTURE_THROW_END = 0.62;
export const CAPTURE_THROW_APEX = 2.18;
export const CAPTURE_ABSORB_END = 1.24;
export const CAPTURE_HOVER_HEIGHT = 1.55;
export const CAPTURE_BOUNCE_1_AT = 1.44;
export const CAPTURE_BOUNCE_2_AT = 1.62;
export const CAPTURE_BOUNCE_3_AT = 1.74;
export const CAPTURE_DROP_END = 1.9;
export const CAPTURE_WIGGLE_CYCLE = 1.0;
export const CAPTURE_CATCH_HOLD = 0.35;
export const CAPTURE_CATCH_POP_DURATION = 0.38;
export const CAPTURE_BREAKOUT_DURATION = 0.26;

// ---------------------------------------------------------------------------
// Shared Pure Math Helpers
// ---------------------------------------------------------------------------

function finiteOr(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(x: number, edge0: number, edge1: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function smootherstep(x: number, edge0: number, edge1: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function pulse(t: number, a: number, b: number, c: number): number {
  return smoothstep(t, a, b) * (1 - smoothstep(t, b, c));
}

function volumeScale(sy: number, zBias = 1): { sx: number; sy: number; sz: number } {
  const safeSy = clamp(finiteOr(sy, 1), 0.55, 1.48);
  const invRoot = 1 / Math.sqrt(safeSy);
  const rootBias = Math.sqrt(clamp(finiteOr(zBias, 1), 0.72, 1.38));
  return {
    sx: invRoot / rootBias,
    sy: safeSy,
    sz: invRoot * rootBias,
  };
}

function cleanZero(v: number): number {
  return v === 0 ? 0 : v;
}

function sanitizeVec3(v: Vec3Like | null | undefined): Vec3Like {
  if (!v) return { x: 0, y: 0, z: 0 };
  return {
    x: finiteOr(v.x, 0),
    y: finiteOr(v.y, 0),
    z: finiteOr(v.z, 0),
  };
}

function lerpColorHex(a: number, b: number, t: number): number {
  const u = clamp(t, 0, 1);
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(lerp(ar, br, u));
  const g = Math.round(lerp(ag, bg, u));
  const bl = Math.round(lerp(ab, bb, u));
  return (r << 16) | (g << 8) | bl;
}

// ---------------------------------------------------------------------------
// 1. Athletic Tamer Throw
// ---------------------------------------------------------------------------

export interface TamerThrowPose {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
  sx: number;
  sy: number;
  sz: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  armL: number;
  armR: number;
  throwBend: number;
  frontLeg: number;
  backLeg: number;
  landBounce: number;
}

export function neutralTamerThrowPose(): TamerThrowPose {
  return {
    x: 0,
    y: 0,
    z: 0,
    pitch: 0,
    yaw: 0,
    roll: 0,
    sx: 1,
    sy: 1,
    sz: 1,
    headPitch: 0,
    headYaw: 0,
    headRoll: 0,
    armL: 0,
    armR: 0,
    throwBend: 0,
    frontLeg: 0,
    backLeg: 0,
    landBounce: 0,
  };
}

/**
 * Sample the athletic pitcher-style Capture Orb throw pose on the tamer's clock.
 *
 * - 0.00..0.24s: Coiled pitcher anticipation step-back & hip wind-up.
 * - 0.24..0.50s: Explosive torso uncoil, forward stride-in & arm whip snap at 0.34s
 *                with volume-preserving stretch.
 * - 0.50..0.72s: Athletic follow-through torso twist & front-foot brake plant.
 * - 0.72..0.96s: Composed recovery returning to exact neutral 0 mark at TAMER_THROW_END.
 */
export function tamerThrowPose(age: number, dur = TAMER_THROW_END): TamerThrowPose {
  const safeDur = Number.isFinite(dur) && dur > 0 ? dur : TAMER_THROW_END;
  if (!Number.isFinite(age) || age <= 0 || age >= safeDur) {
    return neutralTamerThrowPose();
  }

  // Map custom duration cleanly onto the canonical [0, TAMER_THROW_END] timeline.
  const t = (age / safeDur) * TAMER_THROW_END;

  // Phase envelopes (all C1 smooth and vanish cleanly at t = 0 and t = TAMER_THROW_END)
  const windLoad = smoothstep(t, 0.0, 0.175) * (1 - smoothstep(t, 0.225, 0.305));
  const releaseSnap = pulse(t, 0.245, TAMER_THROW_RELEASE, 0.465);
  const strideDrive = smoothstep(t, 0.24, 0.355) * (1 - smoothstep(t, 0.64, 0.91));
  const followTwist = smoothstep(t, 0.295, 0.405) * (1 - smoothstep(t, 0.66, 0.93));
  const brakePlant = pulse(t, 0.46, 0.575, 0.745);
  const recoverStep = pulse(t, 0.72, 0.835, TAMER_THROW_END);

  // Root displacement: step back on wind-up, explosive stride-in on release,
  // planted follow-through, then composed step home.
  const x = 0.055 * windLoad - 0.048 * followTwist + 0.014 * recoverStep;
  const y = Math.max(0, 0.072 * pulse(t, 0.245, 0.34, 0.495));
  const z = -0.19 * windLoad + 0.28 * strideDrive - 0.03 * brakePlant - 0.015 * recoverStep;

  // Torso coil -> explosive uncoil -> follow-through twist -> neutral square-up
  const pitch = -0.17 * windLoad + 0.27 * releaseSnap + 0.18 * brakePlant + 0.05 * recoverStep;
  const yaw = -0.62 * windLoad + 0.34 * releaseSnap + 0.32 * followTwist;
  const roll = -0.14 * windLoad + 0.19 * releaseSnap + 0.08 * brakePlant;

  // Volume-preserving squash-and-stretch: coiled crouch -> release stretch -> brake squash
  const syRaw =
    1 -
    0.115 * windLoad +
    0.135 * releaseSnap -
    0.095 * brakePlant -
    0.032 * recoverStep;
  const zBias = 1 - 0.05 * windLoad + 0.09 * releaseSnap - 0.03 * brakePlant;
  const { sx, sy, sz } = volumeScale(syRaw, zBias);

  // Eyes stay locked onto the Wildling target across the torso wind-up and follow-through
  const headPitch = 0.12 * windLoad - 0.16 * releaseSnap - 0.08 * brakePlant;
  const headYaw = -0.78 * yaw;
  const headRoll = -0.58 * roll;

  // Pitcher arm mechanics: right throwing arm cocks high-back then whips sharply through 0.34s;
  // left guide arm aims toward target on coil then pulls back into the hip for torque.
  const armR = 1.38 * windLoad - 1.66 * releaseSnap - 0.48 * brakePlant;
  const armL = -0.58 * windLoad + 0.64 * releaseSnap + 0.28 * followTwist;
  const throwBend = Math.max(
    0,
    1.46 * windLoad + 0.22 * pulse(t, 0.27, 0.315, 0.375) + 0.24 * brakePlant,
  );

  // Athletic pitcher leg loading -> front stride brake -> clean recovery
  const frontLeg = -0.24 * windLoad + 0.56 * strideDrive + 0.22 * brakePlant;
  const backLeg = 0.48 * windLoad - 0.46 * strideDrive - 0.12 * brakePlant;

  // Front-foot brake plant & recovery step pulse for grounded contact shadow
  const landBounce = clamp(0.72 * brakePlant + 0.26 * recoverStep, 0, 1);

  return {
    x,
    y,
    z,
    pitch,
    yaw,
    roll,
    sx,
    sy,
    sz,
    headPitch,
    headYaw,
    headRoll,
    armL,
    armR,
    throwBend,
    frontLeg,
    backLeg,
    landBounce,
  };
}

// ---------------------------------------------------------------------------
// 2. Capture Orb Physics & Suspense Timeline
// ---------------------------------------------------------------------------

export type CaptureOrbPhase =
  | "throw"
  | "absorb"
  | "drop"
  | "bounce1"
  | "bounce2"
  | "bounce3"
  | "settle"
  | "wiggle"
  | "catch_hold"
  | "catch_lock"
  | "breakout";

export interface CaptureTimeline {
  willCatch: boolean;
  wiggleCount: 1 | 2 | 3;
  hoverHeight: number;
  throwEnd: number;
  absorbEnd: number;
  bounce1At: number;
  bounce2At: number;
  bounce3At: number;
  dropEnd: number;
  wiggleStarts: readonly number[];
  wiggleEnd: number;
  clickAt: number | null;
  resultAt: number;
  duration: number;
}

export interface CaptureOrbBlur {
  strength: number;
  radial: number;
}

export interface CaptureOrbImpactPulse {
  amount: number;
  tintHex: number;
}

export interface CaptureOrbSample {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  sx: number;
  sy: number;
  sz: number;
  shadowScale: number;
  shadowOpacity: number;
  lightColor: number;
  lightPower: number;
  phase: CaptureOrbPhase;
  wiggleIndex: 0 | 1 | 2 | 3;
  blur: CaptureOrbBlur;
  impactPulse: CaptureOrbImpactPulse;
}

const COLOR_ORB_CYAN = 0x78f4e8;
const COLOR_ORB_VORTEX = 0x9cfcf4;
const COLOR_ORB_GOLD_SOFT = 0xf2ea88;
const COLOR_ORB_GOLD = 0xffe46a;
const COLOR_ORB_AMBER = 0xffc34d;
const COLOR_ORB_BREAKOUT = 0xff6b4a;

/**
 * Compute deterministic phase timestamps for a Capture Orb sequence.
 */
export function computeCaptureTimeline(
  willCatch: boolean,
  wiggleCount?: number,
): CaptureTimeline {
  const defaultWiggles = willCatch ? 3 : 2;
  const rawWiggles = Number.isFinite(wiggleCount) ? Math.round(wiggleCount!) : defaultWiggles;
  const clampedWiggles = clamp(rawWiggles, 1, 3) as 1 | 2 | 3;

  const throwEnd = CAPTURE_THROW_END;
  const absorbEnd = CAPTURE_ABSORB_END;
  const bounce1At = CAPTURE_BOUNCE_1_AT;
  const bounce2At = CAPTURE_BOUNCE_2_AT;
  const bounce3At = CAPTURE_BOUNCE_3_AT;
  const dropEnd = CAPTURE_DROP_END;

  const wiggleStarts: number[] = [];
  for (let i = 0; i < clampedWiggles; i++) {
    wiggleStarts.push(Number((dropEnd + i * CAPTURE_WIGGLE_CYCLE).toFixed(4)));
  }
  const wiggleEnd = Number((dropEnd + clampedWiggles * CAPTURE_WIGGLE_CYCLE).toFixed(4));

  const clickAt = willCatch ? Number((wiggleEnd + CAPTURE_CATCH_HOLD).toFixed(4)) : null;
  const resultAt = willCatch
    ? Number((clickAt! + CAPTURE_CATCH_POP_DURATION).toFixed(4))
    : Number((wiggleEnd + CAPTURE_BREAKOUT_DURATION).toFixed(4));
  const duration = willCatch
    ? Number((resultAt + 0.06).toFixed(4))
    : Number((resultAt + 0.08).toFixed(4));

  return {
    willCatch: Boolean(willCatch),
    wiggleCount: clampedWiggles,
    hoverHeight: CAPTURE_HOVER_HEIGHT,
    throwEnd,
    absorbEnd,
    bounce1At,
    bounce2At,
    bounce3At,
    dropEnd,
    wiggleStarts,
    wiggleEnd,
    clickAt,
    resultAt,
    duration,
  };
}

/**
 * Compute grounded contact shadow scale and opacity from orb altitude above ground
 * and vertical squash factor.
 */
function computeOrbShadow(
  altitude: number,
  sy: number,
): { shadowScale: number; shadowOpacity: number } {
  const safeAlt = Math.max(0, finiteOr(altitude, 0));
  const safeSy = clamp(finiteOr(sy, 1), 0.65, 1.4);
  const altFactor = 1 / (1 + 0.34 * safeAlt);
  const footprintSpread = 1 / Math.sqrt(safeSy);
  const shadowScale = clamp(altFactor * lerp(1, footprintSpread, altFactor), 0.32, 1.35);
  const groundTouch = 1 - smoothstep(safeAlt, 0, 0.18);
  const impactDarken = Math.max(0, (1 - safeSy) * 0.48) * groundTouch;
  const shadowOpacity = clamp(0.14 + 0.48 * altFactor * altFactor + impactDarken, 0.12, 0.84);
  return { shadowScale, shadowOpacity };
}

/**
 * Sample the full Capture Orb physics, rotation, volume-preserving squash-and-stretch,
 * grounded shadow, lighting, motion blur, and impact pulse at clock time `sec`.
 */
export function sampleCaptureOrb(
  sec: number,
  timeline: CaptureTimeline,
  fromPosInput: Vec3Like,
  landPosInput: Vec3Like,
): CaptureOrbSample {
  const fromPos = sanitizeVec3(fromPosInput);
  const landPos = sanitizeVec3(landPosInput);
  const hoverHeight = finiteOr(timeline.hoverHeight, CAPTURE_HOVER_HEIGHT);
  const hoverY = landPos.y + hoverHeight;
  const t = clamp(finiteOr(sec, 0), 0, timeline.duration);

  let x = landPos.x;
  let y = landPos.y;
  let z = landPos.z;
  let rotX = 0;
  let rotY = 0;
  let rotZ = 0;
  let syRaw = 1;
  let zBias = 1;
  let lightColor = COLOR_ORB_CYAN;
  let lightPower = 1.5;
  let phase: CaptureOrbPhase = "settle";
  let wiggleIndex: 0 | 1 | 2 | 3 = 0;
  let blurStrength = 0;
  let blurRadial = 0;
  let pulseAmount = 0;
  let pulseTint = COLOR_ORB_CYAN;

  if (t < timeline.throwEnd) {
    // Phase 1 (0.00..0.62s): Uneven fast launch with hang-time apex (2.18m),
    // forward spin, and subtle aerodynamic velocity stretch.
    phase = "throw";
    const u = clamp(t / timeline.throwEnd, 0, 1);
    const horizU = 1 - (1 - u) ** 1.38;
    const s = Math.sin(PI * u);
    // Broadened apex plateau: exact max = 1.0 at u = 0.5 with prolonged hang-time
    // around u in [0.38, 0.62] and finite smooth derivatives at 0 and 1.
    const hangArc = s * (1 + 0.45 * s * (1 - s));

    x = lerp(fromPos.x, landPos.x, horizU);
    z = lerp(fromPos.z, landPos.z, horizU);
    const baseY = lerp(fromPos.y, hoverY, horizU);
    y = Math.max(Math.min(fromPos.y, landPos.y), baseY + CAPTURE_THROW_APEX * hangArc);

    // 2 crisp forward flips decelerating cleanly to exact 2*TAU (0 mod TAU) at arrival
    const spinU = 1 - (1 - u) ** 1.45;
    rotX = (spinU * 0.72 + smootherstep(u, 0, 1) * 0.28) * (TAU * 2);
    rotZ = Math.sin(PI * u) * 0.26 * (1 - smoothstep(u, 0.78, 1));

    // Aerodynamic velocity stretch on launch, subtly relaxing into apex & arrival
    syRaw = 1 + 0.085 * pulse(u, 0.02, 0.16, 0.48) - 0.045 * pulse(u, 0.58, 0.82, 0.99);
    zBias = 1 + 0.12 * pulse(u, 0.0, 0.17, 0.56);

    lightColor = COLOR_ORB_CYAN;
    lightPower = 3.6 + 1.1 * pulse(u, 0.0, 0.2, 0.7);
    blurStrength = 0.34 * pulse(u, 0.0, 0.16, 0.48);
    blurRadial = 0.18;
  } else if (t < timeline.absorbEnd) {
    // Phase 2 (0.62..1.24s): Crisp upward recoil pop as beam opens ->
    // magnetic vortex hover bob + radiant spin.
    phase = "absorb";
    const span = Math.max(1e-4, timeline.absorbEnd - timeline.throwEnd);
    const u = clamp((t - timeline.throwEnd) / span, 0, 1);

    const recoilPop = pulse(u, 0.0, 0.14, 0.34);
    const vortexEnv = smoothstep(u, 0.15, 0.3) * (1 - smoothstep(u, 0.85, 1.0));
    const bob = Math.sin(u * PI * 4.0) * 0.08 * vortexEnv;

    x = landPos.x;
    z = landPos.z;
    y = hoverY + 0.26 * recoilPop + bob;

    // 2 full radiant vortex spins finishing cleanly upright (2*TAU === 0 mod TAU)
    rotY = smootherstep(u, 0, 1) * (TAU * 2);
    rotX = -0.22 * recoilPop;
    rotZ = Math.sin(u * PI * 3.0) * 0.08 * vortexEnv;

    // Beam-open stretch -> magnetic contraction pulse -> neutral before drop
    syRaw =
      1 +
      0.11 * pulse(u, 0.0, 0.12, 0.28) -
      0.065 * pulse(u, 0.26, 0.56, 0.88);
    zBias = 1;

    lightColor = lerpColorHex(COLOR_ORB_CYAN, COLOR_ORB_VORTEX, Math.sin(PI * u));
    lightPower = 5.4 + 2.6 * Math.sin(PI * u);
    blurStrength = 0.24 * pulse(u, 0.03, 0.2, 0.56);
    blurRadial = 0.85;
    pulseAmount = 0.28 * pulse(u, 0.0, 0.1, 0.32);
    pulseTint = COLOR_ORB_VORTEX;
  } else if (t < timeline.dropEnd) {
    // Phase 3 (1.24..1.90s): True quadratic gravity fall (u^2.25) ->
    // Bounce 1 (0.56m apex, sy=0.72 squash) -> Bounce 2 (0.19m apex, sy=0.84) ->
    // micro-settle Bounce 3 (0.045m) -> dead-still breath-hold!
    const d = t - timeline.absorbEnd; // 0.00..0.66s
    const b1 = timeline.bounce1At - timeline.absorbEnd; // 0.20
    const b2 = timeline.bounce2At - timeline.absorbEnd; // 0.38
    const b3 = timeline.bounce3At - timeline.absorbEnd; // 0.50
    const settleStart = 0.6;

    let h = 0;
    if (d < b1) {
      phase = "drop";
      const u = clamp(d / b1, 0, 1);
      h = hoverHeight * (1 - u ** 2.25);
      // Aerodynamic vertical fall stretch transitioning smoothly into Bounce 1 squash (sy = 0.72 at d = b1)
      const fallStretch = 0.09 * pulse(d, 0.02, 0.135, 0.178);
      const squash1In = -0.28 * smoothstep(d, 0.176, b1);
      syRaw = 1 + fallStretch + squash1In;
      blurStrength = 0.22 * pulse(u, 0.45, 0.82, 1.0);
      blurRadial = 0.08;
      lightColor = COLOR_ORB_CYAN;
      lightPower = 2.8 + 1.2 * smoothstep(u, 0.75, 1);
    } else if (d < b2) {
      phase = "bounce1";
      const dwell = 0.014;
      if (d > b1 + dwell) {
        const arcU = clamp((d - (b1 + dwell)) / (b2 - (b1 + dwell)), 0, 1);
        h = 0.56 * 4 * arcU * (1 - arcU);
      } else {
        h = 0;
      }
      const squash1Out = -0.28 * (1 - smoothstep(d, b1, b1 + 0.042));
      const rebound1 = 0.08 * pulse(d, b1 + 0.028, b1 + 0.072, b1 + 0.125);
      const squash2In = -0.16 * smoothstep(d, b2 - 0.022, b2);
      syRaw = 1 + squash1Out + rebound1 + squash2In;
      lightColor = COLOR_ORB_CYAN;
      lightPower = 2.4 + 1.6 * (1 - smoothstep(d, b1, b1 + 0.06));
      pulseAmount = 0.16 * pulse(d, b1, b1 + 0.015, b1 + 0.06);
      pulseTint = COLOR_ORB_CYAN;
    } else if (d < b3) {
      phase = "bounce2";
      const dwell = 0.01;
      if (d > b2 + dwell) {
        const arcU = clamp((d - (b2 + dwell)) / (b3 - (b2 + dwell)), 0, 1);
        h = 0.19 * 4 * arcU * (1 - arcU);
      } else {
        h = 0;
      }
      const squash2Out = -0.16 * (1 - smoothstep(d, b2, b2 + 0.036));
      const rebound2 = 0.045 * pulse(d, b2 + 0.026, b2 + 0.056, b2 + 0.092);
      const squash3In = -0.07 * smoothstep(d, b3 - 0.018, b3);
      syRaw = 1 + squash2Out + rebound2 + squash3In;
      lightColor = COLOR_ORB_CYAN;
      lightPower = 2.1 + 1.0 * (1 - smoothstep(d, b2, b2 + 0.05));
    } else if (d < settleStart) {
      phase = "bounce3";
      const dwell = 0.006;
      const hopEnd = 0.586;
      if (d > b3 + dwell && d < hopEnd) {
        const arcU = clamp((d - (b3 + dwell)) / (hopEnd - (b3 + dwell)), 0, 1);
        h = 0.045 * 4 * arcU * (1 - arcU);
      } else {
        h = 0;
      }
      const squash3Out = -0.07 * (1 - smoothstep(d, b3, b3 + 0.032));
      const microSettle = -0.025 * pulse(d, 0.578, 0.589, settleStart);
      syRaw = 1 + squash3Out + microSettle;
      lightColor = COLOR_ORB_CYAN;
      lightPower = 1.9 + 0.45 * (1 - smoothstep(d, b3, b3 + 0.04));
    } else {
      // Dead-still breath-hold before Wiggle 1
      phase = "settle";
      h = 0;
      syRaw = 1;
      lightColor = COLOR_ORB_CYAN;
      lightPower = 1.55;
    }

    x = landPos.x;
    z = landPos.z;
    y = landPos.y + Math.max(0, h);
  } else if (t < timeline.wiggleEnd) {
    // Phase 4 (1.90s + 1.00s per cycle): Escalating 1-3 wiggles with tense
    // dead-still silence between rocks!
    phase = "wiggle";
    const phaseSec = t - timeline.dropEnd;
    const rawIdx = Math.min(timeline.wiggleCount - 1, Math.floor(phaseSec / CAPTURE_WIGGLE_CYCLE));
    wiggleIndex = (rawIdx + 1) as 1 | 2 | 3;
    const cycleSec = phaseSec - rawIdx * CAPTURE_WIGGLE_CYCLE;

    if (wiggleIndex === 1) {
      // Wiggle 1 (0..0.44s): Crisp asymmetric tilt-and-snap rock, then dead silence
      if (cycleSec < 0.44) {
        const leanL = pulse(cycleSec, 0.0, 0.13, 0.25);
        const snapR = pulse(cycleSec, 0.19, 0.29, 0.42);
        const catchSq = pulse(cycleSec, 0.34, 0.39, 0.44);
        const tilt = 0.48 * leanL - 0.29 * snapR;
        rotZ = tilt;
        x = landPos.x - tilt * 0.16;
        y = landPos.y + Math.max(0, 0.042 * leanL + 0.02 * snapR);
        syRaw = 1 + 0.04 * leanL - 0.055 * catchSq;
        const glow = clamp(Math.abs(tilt) / 0.48, 0, 1);
        lightColor = lerpColorHex(COLOR_ORB_CYAN, COLOR_ORB_GOLD_SOFT, glow);
        lightPower = 1.6 + 3.2 * glow;
      } else {
        lightColor = COLOR_ORB_CYAN;
        lightPower = 1.45;
      }
    } else if (wiggleIndex === 2) {
      // Wiggle 2 (0..0.50s): Pre-tug + stronger lean + genuine micro-hop + landing squash
      if (cycleSec < 0.5) {
        const preTug = pulse(cycleSec, 0.0, 0.065, 0.125);
        const bigLean = pulse(cycleSec, 0.095, 0.21, 0.35);
        const hopEnv = pulse(cycleSec, 0.12, 0.22, 0.325);
        const counterRock = pulse(cycleSec, 0.31, 0.395, 0.49);
        const landSq = pulse(cycleSec, 0.305, 0.345, 0.42);

        const tilt = -0.22 * preTug + 0.65 * bigLean - 0.36 * counterRock;
        rotZ = tilt;
        rotX = 0.1 * bigLean;
        x = landPos.x - tilt * 0.18;
        y = landPos.y + Math.max(0, 0.145 * hopEnv + 0.024 * counterRock);
        syRaw = 1 + 0.075 * hopEnv - 0.115 * landSq;
        const glow = clamp(Math.abs(tilt) / 0.62, 0, 1);
        lightColor = lerpColorHex(COLOR_ORB_CYAN, COLOR_ORB_GOLD, glow);
        lightPower = 1.7 + 4.4 * glow;
        pulseAmount = 0.12 * pulse(cycleSec, 0.14, 0.21, 0.32);
        pulseTint = COLOR_ORB_GOLD;
      } else {
        lightColor = COLOR_ORB_CYAN;
        lightPower = 1.4;
      }
    } else {
      // Wiggle 3 (0..0.56s): High-tension double-tug rock with escalating hop & latch slam!
      if (cycleSec < 0.56) {
        const tug1 = pulse(cycleSec, 0.0, 0.11, 0.215);
        const midSnap = pulse(cycleSec, 0.17, 0.235, 0.305);
        const tug2 = pulse(cycleSec, 0.26, 0.37, 0.49);
        const hop1 = pulse(cycleSec, 0.04, 0.115, 0.195);
        const hop2 = pulse(cycleSec, 0.29, 0.375, 0.465);
        const slamSq = pulse(cycleSec, 0.445, 0.49, 0.555);

        const tilt = 0.68 * tug1 - 0.45 * midSnap + 0.82 * tug2;
        rotZ = tilt;
        rotX = 0.14 * tug1 + 0.22 * tug2 - 0.08 * midSnap;
        x = landPos.x - tilt * 0.19;
        z = landPos.z + 0.055 * tug2;
        y = landPos.y + Math.max(0, 0.12 * hop1 + 0.195 * hop2);
        syRaw = 1 + 0.065 * hop1 + 0.105 * hop2 - 0.145 * slamSq;
        const glow = clamp(Math.abs(tilt) / 0.78, 0, 1);
        lightColor = lerpColorHex(COLOR_ORB_GOLD, COLOR_ORB_AMBER, glow);
        lightPower = 1.9 + 5.6 * glow;
        blurStrength = 0.16 * pulse(cycleSec, 0.28, 0.37, 0.47);
        blurRadial = 0.65;
        pulseAmount = 0.2 * pulse(cycleSec, 0.3, 0.375, 0.48);
        pulseTint = COLOR_ORB_AMBER;
      } else {
        lightColor = COLOR_ORB_CYAN;
        lightPower = 1.35;
      }
    }
  } else if (timeline.willCatch) {
    // Phase 5A (Catch Click & Lock Pop):
    // 0.35s breath-hold -> mechanical lock compression (sy=0.80) ->
    // joyful golden pop (sy=1.18) -> settled locked gleam (resultAt).
    const clickAt = timeline.clickAt!;
    if (t < clickAt) {
      phase = "catch_hold";
      x = landPos.x;
      y = landPos.y;
      z = landPos.z;
      syRaw = 1;
      lightColor = COLOR_ORB_CYAN;
      lightPower = 1.25;
    } else {
      phase = "catch_lock";
      const c = t - clickAt;
      const popSpan = Math.max(1e-4, timeline.resultAt - clickAt);
      if (t < timeline.resultAt) {
        // Exact mechanical lock compression hitting sy = 0.80 at c = 0.06s,
        // springing smoothly to joyful golden pop sy = 1.18 at c = 0.19s,
        // settling cleanly to exact 1.0 by resultAt (c = popSpan).
        if (c < 0.06) {
          syRaw = lerp(1, 0.8, smoothstep(c, 0, 0.06));
        } else if (c < 0.19) {
          syRaw = lerp(0.8, 1.18, smoothstep(c, 0.06, 0.19));
        } else if (c < 0.31) {
          syRaw = lerp(1.18, 0.96, smoothstep(c, 0.19, 0.31));
        } else {
          syRaw = lerp(0.96, 1.0, smoothstep(c, 0.31, popSpan));
        }

        const popHop = pulse(c, 0.08, 0.19, 0.32);
        y = landPos.y + Math.max(0, 0.16 * popHop);
        rotZ = 0.12 * Math.sin((c / popSpan) * PI * 2) * popHop;

        const gleamEnv = smoothstep(c, 0.0, 0.08);
        lightColor = lerpColorHex(COLOR_ORB_CYAN, COLOR_ORB_GOLD, gleamEnv);
        lightPower = 3.2 + 4.8 * pulse(c, 0.02, 0.16, popSpan);
        blurStrength = 0.18 * pulse(c, 0.08, 0.18, 0.3);
        blurRadial = 0.9;
        pulseAmount = 0.55 * pulse(c, 0.03, 0.16, 0.35);
        pulseTint = COLOR_ORB_GOLD;
      } else {
        // Settled locked gleam at and after resultAt
        x = landPos.x;
        y = landPos.y;
        z = landPos.z;
        syRaw = 1;
        lightColor = COLOR_ORB_GOLD;
        lightPower = 3.2;
      }
    }
  } else {
    // Phase 5B (Breakout): Violent tremor -> explosive pop open (resultAt).
    phase = "breakout";
    const b = t - timeline.wiggleEnd;
    const tremorEnd = 0.18;
    const burstSpan = Math.max(1e-4, CAPTURE_BREAKOUT_DURATION - tremorEnd);

    if (b < tremorEnd) {
      const ramp = smoothstep(b, 0, 0.04);
      const u = clamp(b / tremorEnd, 0, 1);
      const amp = ramp * (0.35 + 0.65 * u);
      const jitterX = Math.sin(b * 92) * 0.055 * amp;
      const jitterZ = Math.cos(b * 78) * 0.04 * amp;
      x = landPos.x + jitterX;
      z = landPos.z + jitterZ;
      y = landPos.y + Math.max(0, 0.035 * Math.abs(Math.sin(b * 64)) * amp);
      rotZ = Math.sin(b * 96) * 0.34 * amp;
      rotX = Math.cos(b * 82) * 0.18 * amp;
      // Pressure swell followed by crisp pre-burst compression right at tremorEnd
      syRaw = 1 + 0.14 * pulse(u, 0.1, 0.55, 0.85) - 0.16 * smoothstep(u, 0.72, 1.0);
      lightColor = lerpColorHex(COLOR_ORB_AMBER, COLOR_ORB_BREAKOUT, u);
      lightPower = 3.2 + 4.4 * u;
      blurStrength = 0.24 * u;
      blurRadial = 0.82;
      pulseAmount = 0.22 * u;
      pulseTint = COLOR_ORB_BREAKOUT;
    } else {
      const u = clamp((b - tremorEnd) / burstSpan, 0, 1);
      const postFade = 1 - smoothstep(b, CAPTURE_BREAKOUT_DURATION, timeline.duration - timeline.wiggleEnd);
      const popEnv = smoothstep(u, 0, 0.85);
      const residual = 1 - smoothstep(u, 0, 0.45);
      x = landPos.x + Math.sin(b * 92) * 0.055 * residual;
      z = landPos.z + Math.cos(b * 78) * 0.04 * residual;
      y =
        landPos.y +
        Math.max(0, 0.035 * Math.abs(Math.sin(b * 64)) * residual + 0.3 * popEnv);
      rotZ = Math.sin(b * 96) * 0.34 * residual;
      rotX = Math.cos(b * 82) * 0.18 * residual;
      // Explosive pop expansion from compressed sy=0.84 up to sy=1.28 at resultAt
      syRaw = lerp(0.84, 1.28, smoothstep(u, 0, 1));
      lightColor = COLOR_ORB_BREAKOUT;
      lightPower = (7.6 + 1.8 * popEnv) * Math.max(0.25, postFade);
      blurStrength = lerp(0.24, 0.46, popEnv) * postFade;
      blurRadial = lerp(0.82, 0.92, popEnv);
      pulseAmount = lerp(0.22, 0.62, popEnv) * postFade;
      pulseTint = COLOR_ORB_BREAKOUT;
    }
  }

  const { sx, sy, sz } = volumeScale(syRaw, zBias);
  const altitude = Math.max(0, y - landPos.y);
  const { shadowScale, shadowOpacity } = computeOrbShadow(altitude, sy);

  return {
    x: cleanZero(x),
    y: cleanZero(y),
    z: cleanZero(z),
    rotX: cleanZero(rotX),
    rotY: cleanZero(rotY),
    rotZ: cleanZero(rotZ),
    sx,
    sy,
    sz,
    shadowScale,
    shadowOpacity,
    lightColor,
    lightPower,
    phase,
    wiggleIndex,
    blur: {
      strength: clamp(blurStrength, 0, 1),
      radial: clamp(blurRadial, 0, 1),
    },
    impactPulse: {
      amount: clamp(pulseAmount, 0, 1),
      tintHex: pulseTint,
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Wildling Capture Absorption & Breakout Pose
// ---------------------------------------------------------------------------

export type CaptureTargetMode = "absorb" | "breakout";

export interface CaptureTargetPose {
  y: number;
  pitch: number;
  yaw: number;
  roll: number;
  sx: number;
  sy: number;
  sz: number;
  visScale: number;
  headPitch: number;
  armSpread: number;
  landBounce: number;
}

export function neutralCaptureTargetPose(visScale = 1): CaptureTargetPose {
  return {
    y: 0,
    pitch: 0,
    yaw: 0,
    roll: 0,
    sx: 1,
    sy: 1,
    sz: 1,
    visScale: clamp(finiteOr(visScale, 1), 0, 1),
    headPitch: 0,
    armSpread: 0,
    landBounce: 0,
  };
}

/**
 * Sample the Wildling's choreography during Capture Orb vortex absorption or breakout.
 *
 * - "absorb" (0..1): Startled micro-brace -> swirling upward vortex pull-stretch
 *   rising into the hovering orb beam -> smooth `visScale` collapse to 0 by progress = 1.
 * - "breakout" (0..1): Explosive spring-out from orb -> brief airborne pop (y > 0) ->
 *   cushioned volume-preserving landing squash (sy ~ 0.74) -> defiant shake-off &
 *   square-up settling to exact neutral 0 mark at progress = 1.
 */
export function captureTargetPose(
  progress: number,
  mode: CaptureTargetMode,
): CaptureTargetPose {
  const p = clamp(finiteOr(progress, 0), 0, 1);

  if (mode === "absorb") {
    if (p <= 0) return neutralCaptureTargetPose(1);

    const brace = pulse(p, 0.0, 0.11, 0.24);
    const pull = smoothstep(p, 0.18, 0.64);
    const vortex = smoothstep(p, 0.22, 0.96);

    const y = Math.max(0, 1.48 * smootherstep(p, 0.2, 0.96));
    const syRaw = 1 - 0.14 * brace + 0.42 * pull;
    const { sx, sy, sz } = volumeScale(syRaw, 1);

    const pitch = -0.15 * brace - 0.28 * pull;
    const yaw = vortex ** 1.45 * PI * 3.5;
    const roll = Math.sin(p * PI * 5.0) * 0.18 * pull * (1 - smoothstep(p, 0.86, 1.0));
    const headPitch = -0.44 * brace - 0.34 * pull;
    const armSpread = clamp(0.55 * brace + 0.88 * pull, 0, 1.4);
    const visScale = clamp(1 - smootherstep(p, 0.42, 1.0), 0, 1);
    const landBounce = clamp(0.36 * brace, 0, 1);

    return {
      y,
      pitch,
      yaw,
      roll,
      sx,
      sy,
      sz,
      visScale,
      headPitch,
      armSpread,
      landBounce,
    };
  }

  // mode === "breakout"
  if (p >= 1) return neutralCaptureTargetPose(1);

  // Rapid emergence from the burst orb
  const visScale = clamp(smootherstep(p, 0.0, 0.2), 0, 1);

  // Explosive spring-out & brief airborne pop landing cleanly at p = 0.44
  const landAt = 0.44;
  const y = p < landAt ? Math.max(0, 0.58 * Math.sin(PI * (p / landAt))) : 0;

  // Phase envelopes (all vanish cleanly at p = 1)
  const springStretch = pulse(p, 0.02, 0.18, 0.4);
  const landSquash = pulse(p, 0.4, 0.49, 0.65);
  const shakeEnv = pulse(p, 0.58, 0.75, 0.96);
  const squareUp = pulse(p, 0.64, 0.76, 0.94);

  // Volume-preserving stretch on spring-out, cushioned landing squash (sy ~ 0.74 at p=0.49),
  // subtle proud rebound, settling to exact 1.0 at p = 1.
  const syRaw = 1 + 0.24 * springStretch - 0.26 * landSquash + 0.06 * squareUp;
  const { sx, sy, sz } = volumeScale(syRaw, 1 + 0.06 * springStretch);

  const pitch = -0.26 * springStretch + 0.25 * landSquash - 0.08 * squareUp;
  const shakeWave = Math.sin((p - 0.58) * PI * 6.5);
  const yaw = 0.24 * springStretch + 0.34 * shakeWave * shakeEnv;
  const roll = -0.1 * springStretch + 0.16 * Math.sin((p - 0.58) * PI * 6.5 + 0.5) * shakeEnv;
  const headPitch = -0.22 * springStretch + 0.14 * landSquash - 0.22 * shakeEnv;
  const armSpread = clamp(1.05 * springStretch + 0.35 * landSquash + 0.46 * shakeEnv, 0, 1.4);
  const landBounce = clamp(0.86 * landSquash + 0.18 * squareUp, 0, 1);

  return {
    y,
    pitch,
    yaw,
    roll,
    sx,
    sy,
    sz,
    visScale,
    headPitch,
    armSpread,
    landBounce,
  };
}
