import { AnimationClip, Euler, LoopOnce, MathUtils, Quaternion, type AnimationAction, type AnimationMixer, type Object3D } from 'three';
import type { HeroWalkCycle } from './heroLocomotion';

const LOCOMOTION = ['idle', 'walk', 'run'] as const;

export type ActorClipRoles = {
  /** Bones that an upper-body action owns while the legs keep their gait. */
  upperBone: RegExp;
  /** Clips that play once over the whole body; the legs stop. */
  fullBody: readonly string[];
  /** Clips that play once and, while moving, take only the upper body. */
  upperBody: readonly string[];
  /** One-shots that keep their last pose until another action plays. */
  held: readonly string[];
};
export const HERO_CLIP_ROLES: ActorClipRoles = {
  upperBone: /^(Waist|Spine0\d|Neck|Head|[LR]_(Clavicle|Upperarm|Forearm|Hand))/,
  fullBody: ['dodge', 'hit', 'hit-side', 'hit-heavy', 'knockdown', 'victory', 'cast-throw', 'cast-raise', 'cast-thrust'],
  upperBody: ['cleave', 'cast'],
  held: ['knockdown'],
};
const FADE_IN = .12, FADE_OUT = .2;
const IDLE_VARIANT_AFTER = 9;

export type HeroGait = { walk?: HeroWalkCycle; run?: HeroWalkCycle };
type Shot = { name: string; action: AnimationAction; upper: boolean; age: number; hold: boolean; interruptedAt?: number };

function subclip(clip: AnimationClip, upper: boolean, upperBone: RegExp): AnimationClip {
  const tracks = clip.tracks.filter(track => upperBone.test(track.name.split('.')[0]!) === upper);
  return new AnimationClip(`${clip.name}:${upper ? 'upper' : 'lower'}`, clip.duration, tracks);
}

/** Natural ground speed of a measured in-place cycle, metres per second. */
export function gaitSpeed(cycle?: HeroWalkCycle): number {
  return cycle && cycle.duration > 0 ? cycle.strideDistance / cycle.duration : 0;
}

/** Idle/walk/run weights for a ground speed. Weights always sum to one. */
export function locomotionWeights(speed: number, walkSpeed: number, runSpeed: number): Record<typeof LOCOMOTION[number], number> {
  if (walkSpeed <= 0 || speed <= .02) return { idle: 1, walk: 0, run: 0 };
  if (speed <= walkSpeed || runSpeed <= walkSpeed) {
    const walk = Math.min(1, speed / walkSpeed);
    return { idle: 1 - walk, walk, run: 0 };
  }
  const run = Math.min(1, (speed - walkSpeed) / (runSpeed - walkSpeed));
  return { idle: 0, walk: 1 - run, run };
}

/**
 * Speed-blended locomotion with one-shot actions layered on top. Walk and run
 * share one gait phase, so feet stay planted through the blend. An upper-body
 * shot (cast, cleave) over a moving hero keeps the legs in their gait.
 */
export class HeroAnimator {
  private readonly lower = new Map<string, AnimationAction>();
  private readonly upper = new Map<string, AnimationAction>();
  private readonly full = new Map<string, AnimationAction>();
  private readonly shotUpper = new Map<string, AnimationAction>();
  private shot?: Shot;
  private outgoing?: Shot & { weight: number };
  private phase = 0;
  private cycles = 0;
  private blendSpeed = 0;
  private readonly gait: HeroGait;
  private readonly pose = new Map<string, { joint: Object3D; base: Quaternion }>();
  private readonly angles = new Euler();
  private readonly rotation = new Quaternion();
  private clock = 0;
  private bank = 0;
  private drag = 0;
  private speed = 0;
  private idleTime = 0;
  private variant?: AnimationAction;
  readonly walkSpeed: number;
  readonly runSpeed: number;
  readonly approachSpeed: number;
  private readonly fullBody: Set<string>;
  private readonly upperBody: Set<string>;
  private readonly held: Set<string>;

  constructor(private readonly mixer: AnimationMixer, clips: readonly AnimationClip[], gait: HeroGait, roles: ActorClipRoles = HERO_CLIP_ROLES, private readonly kind = 'hero') {
    const root = mixer.getRoot() as Object3D;
    for (const name of ['Spine01', 'Spine02', 'Spine', 'Chest', 'Head', 'UpperArmL', 'UpperArmR', 'TripoCape1', 'TripoCape2', 'TripoCape3']) {
      const joint = root.getObjectByName(name);
      if (joint) this.pose.set(name, { joint, base: joint.quaternion.clone() });
    }
    this.gait = gait;
    this.fullBody = new Set(roles.fullBody); this.upperBody = new Set(roles.upperBody); this.held = new Set(roles.held);
    const byName = new Map(clips.map(clip => [clip.name.toLowerCase(), clip]));
    for (const [name, clip] of byName) {
      const full = mixer.clipAction(clip); full.setEffectiveWeight(0).play(); full.enabled = false; this.full.set(name, full);
      if ((LOCOMOTION as readonly string[]).includes(name)) {
        for (const [map, upper] of [[this.lower, false], [this.upper, true]] as const) {
          const action = mixer.clipAction(subclip(clip, upper, roles.upperBone)); action.setEffectiveWeight(0).play(); action.enabled = false; map.set(name, action);
        }
      }
      if (this.upperBody.has(name)) {
        const action = mixer.clipAction(subclip(clip, true, roles.upperBone)); action.setEffectiveWeight(0).play(); action.enabled = false; this.shotUpper.set(name, action);
      }
    }
    // Locomotion and the idle variant keep their own time; one-shots are re-timed on play.
    for (const action of [...this.lower.values(), ...this.upper.values()]) action.setEffectiveTimeScale(0);
    this.walkSpeed = gaitSpeed(gait.walk);
    // Preserve the encounter director's approach speed independently of clip cadence.
    this.approachSpeed = this.full.has('run') ? Math.max(gaitSpeed(gait.run) / (gait.run?.cycles ?? 1), this.walkSpeed * 1.6) : this.walkSpeed;
    this.runSpeed = this.full.has('run') ? Math.max(gaitSpeed(gait.run), this.walkSpeed * 1.6) : this.walkSpeed;
  }

  /** Starts idle and gait at an offset so a crowd does not move in step. */
  desync(seconds: number): void {
    this.clock = seconds;
    this.cycles = this.phase = ((seconds % 1) + 1) % 1;
    for (const map of [this.lower, this.upper]) {
      const idle = map.get('idle'); if (idle) idle.time = seconds % idle.getClip().duration;
    }
  }

  has(name: string): boolean { return this.full.has(name); }
  get clips(): string[] { return [...this.full.keys()]; }
  /** Highest-priority visible state, for diagnostics and tests. */
  get current(): string {
    if (this.shot) return this.shot.name;
    if (this.variant) return 'idle-look';
    const weights = locomotionWeights(this.speed, this.walkSpeed, this.runSpeed);
    return (Object.entries(weights).sort((a, b) => b[1] - a[1])[0]![0]);
  }
  get busy(): boolean { return !!this.shot && !this.shot.hold && this.shot.age < this.shot.action.getClip().duration; }

  /** Plays a one-shot. `hold` keeps its last pose until another action plays. */
  play(name: string, options: { hold?: boolean } = {}): boolean {
    if (!this.full.has(name)) return false;
    const upper = this.upperBody.has(name) && this.speed > .2 && this.shotUpper.has(name);
    const action = upper ? this.shotUpper.get(name)! : this.full.get(name)!;
    if (this.outgoing) { this.outgoing.action.setEffectiveWeight(0); this.outgoing.action.enabled = false; }
    this.outgoing = this.shot && this.shot.action !== action ? { ...this.shot, weight: this.shot.action.weight } : undefined;
    action.reset().setEffectiveTimeScale(1).setEffectiveWeight(0); action.enabled = true; action.clampWhenFinished = true;
    action.setLoop(LoopOnce, 1); action.play();
    this.shot = { name, action, upper, age: 0, hold: !!options.hold || this.held.has(name) };
    this.endVariant();
    return true;
  }

  /** Releases a held one-shot (knockdown, victory) back to locomotion. */
  release(): void { if (this.shot) this.shot.hold = false; }

  /** The player moves on before a one-shot ends: fade it out into the gait now. */
  interrupt(): void {
    const shot = this.shot; if (!shot) return;
    shot.hold = false;
    shot.interruptedAt ??= shot.age;
    shot.age = Math.max(shot.age, shot.action.getClip().duration - FADE_OUT);
  }

  /** Restores a saved state after a model swap. */
  restore(name: string, time: number): void {
    if (this.fullBody.has(name) || this.upperBody.has(name)) { if (this.play(name)) { this.shot!.age = time; this.shot!.action.time = time; } }
  }

  get time(): number { return this.shot?.action.time ?? this.phase; }
  /** Gait cycle position, 0 to 1; the feet land near 0 and .5. */
  get gaitPhase(): number { return this.phase; }

  update(delta: number, speed: number, turn = 0): void {
    this.speed = speed;
    const shot = this.shot;
    let shotWeight = 0;
    if (shot) {
      shot.age += delta;
      const duration = shot.action.getClip().duration;
      const fadeOut = shot.hold ? 1 : Math.min(1, Math.max(0, (duration - shot.age) / FADE_OUT));
      const blend = Math.min(1, (shot.interruptedAt ?? shot.age) / FADE_IN) * fadeOut;
      shotWeight = blend * blend * (3 - 2 * blend);
      if (!shot.hold && shot.age >= duration) { shot.action.setEffectiveWeight(0); shot.action.enabled = false; this.shot = undefined; shotWeight = 0; }
    }
    this.blendSpeed += (speed - this.blendSpeed) * (1 - Math.exp(-delta * (speed > this.blendSpeed ? 22 : 15)));
    const weights = locomotionWeights(this.blendSpeed, this.walkSpeed, this.runSpeed);
    // Distance advances a stride, not a second of clip time. The run contains two strides.
    const walk = this.gait.walk?.strideDistance ?? 0;
    const run = this.gait.run?.strideDistance ?? walk;
    const stride = walk + (run - walk) * weights.run;
    if (speed > .02 && stride > 0) {
      const rate = speed / stride;
      this.cycles += delta * (rate > 2 ? Math.sqrt(2 * rate) : rate);
      this.phase = this.cycles % 1;
    }
    this.updateIdleVariant(delta, weights.idle === 1 && !this.shot);
    const variantWeight = this.variant ? Math.min(1, this.idleTime / 0.6, (this.variant.getClip().duration - this.variant.time) / .6) : 0;
    // Carry the previous attack through the start of a hit or death reaction.
    const previous = this.outgoing;
    const carry = previous && shot ? previous.weight * Math.max(0, 1 - shot.age / FADE_IN) : 0;
    if (previous) {
      const w = Math.min(carry, 1 - shotWeight);
      previous.action.setEffectiveWeight(w);
      previous.action.enabled = w > 0;
      if (!carry) this.outgoing = undefined;
    }
    const arms = 1 - shotWeight - (previous?.action.weight ?? 0);
    const legs = 1 - (shot?.upper ? 0 : shotWeight) - (previous?.upper ? 0 : previous?.action.weight ?? 0);
    for (let i = 0; i < LOCOMOTION.length; i++) {
      const name = LOCOMOTION[i]!;
      const weight = weights[name] * (name === 'idle' ? 1 - variantWeight : 1);
      const lowerAction = this.lower.get(name);
      if (lowerAction) {
        const w = weight * legs;
        lowerAction.setEffectiveWeight(w);
        lowerAction.enabled = w > 0;
        if (name !== 'idle') {
          if (w > 0) {
            const cycle = this.gait[name];
            const time = this.cycles / (cycle?.cycles ?? 1) + (cycle?.contact ?? 0);
            lowerAction.time = (time % 1) * lowerAction.getClip().duration;
          }
        } else lowerAction.time = (lowerAction.time + delta) % lowerAction.getClip().duration;
      }
      const upperAction = this.upper.get(name);
      if (upperAction) {
        const w = weight * arms;
        upperAction.setEffectiveWeight(w);
        upperAction.enabled = w > 0;
        if (name !== 'idle') {
          if (w > 0) {
            const cycle = this.gait[name];
            const time = this.cycles / (cycle?.cycles ?? 1) + (cycle?.contact ?? 0);
            upperAction.time = (time % 1) * upperAction.getClip().duration;
          }
        } else upperAction.time = (upperAction.time + delta) % upperAction.getClip().duration;
      }
    }
    if (this.variant) { const w = variantWeight * arms; this.variant.setEffectiveWeight(w); this.variant.enabled = w > 0; }
    if (shot && this.shot) { shot.action.setEffectiveWeight(shotWeight); shot.action.enabled = shotWeight > 0 || shot.age === 0; }
    // Three can skip writing an unchanged track. Remove last frame's offsets first.
    for (const { joint, base } of this.pose.values()) joint.quaternion.copy(base);
    this.mixer.update(delta);
    for (const { joint, base } of this.pose.values()) base.copy(joint.quaternion);
    this.followThrough(delta, turn, weights.idle, shotWeight);
  }

  private bend(name: string, pitch: number, yaw: number, roll: number): void {
    const part = this.pose.get(name);
    if (part) part.joint.quaternion.multiply(this.rotation.setFromEuler(this.angles.set(pitch, yaw, roll)));
  }

  private followThrough(delta: number, turn: number, idle: number, shot: number): void {
    this.clock += delta;
    const heavy = this.kind.includes('guardian'), hero = this.kind === 'hero';
    this.bank += (MathUtils.clamp(turn / Math.max(.001, delta * 6), -1, 1) - this.bank) * (1 - Math.exp(-delta * 11));
    this.drag += (this.bank - this.drag) * (1 - Math.exp(-delta * 5));
    const free = 1 - shot, move = (1 - idle) * free, stride = this.phase * Math.PI * 2;
    const breath = Math.sin(this.clock * (heavy ? 1.72 : hero ? 2.32 : 2.86));
    const sway = Math.sin(this.clock * 1.36 + .58 * breath);
    const lean = this.bank * free, twist = Math.sin(stride + .45) * move;
    const pulse = Math.sin(2 * stride - .7) * move;
    if (hero) {
      // The native rig faces -Z in spine space. The head leads, the cloth trails.
      this.bend('Spine01', -.065 * move + .023 * breath * idle * free, .07 * twist, .15 * lean);
      this.bend('Spine02', .026 * pulse, .13 * lean + .03 * sway * idle * free, -.04 * twist);
      this.bend('Head', .038 * move, .17 * lean + .09 * sway * idle * free, -.06 * lean);
      this.bend('TripoCape1', .043 * pulse, -.17 * this.drag * free, 0);
      this.bend('TripoCape2', .055 * Math.sin(2 * stride - 1.5) * move, -.23 * this.drag * free, .041 * breath * free);
      this.bend('TripoCape3', .08 * Math.sin(2 * stride - 2.4) * move, -.16 * this.drag * free, .055 * sway * free);
    } else {
      const shield = this.kind === 'revenant', load = heavy ? .105 : shield ? .045 : .082;
      const guard = free * (load + .032 * breath * idle);
      this.bend('Spine', guard + pulse * (heavy ? .067 : .036), .09 * twist, -.095 * lean + .04 * sway * idle * free);
      this.bend('Chest', -.35 * guard, .11 * lean + (shield ? -.19 : .055 * sway) * free, .032 * twist);
      this.bend('Head', -.64 * guard, (.14 * sway * idle + (shield ? .13 : 0)) * free + .12 * lean, -.04 * sway * free);
      this.bend('UpperArmL', (shield ? -.38 : -.09) * free + .07 * twist, .04 * breath * free, -.07 * free);
      this.bend('UpperArmR', -.14 * free - .08 * twist, -.05 * breath * free, .085 * free);
    }
  }

  private updateIdleVariant(delta: number, idle: boolean): void {
    if (!idle) { this.endVariant(); this.idleTime = 0; return; }
    this.idleTime += delta;
    if (this.variant) {
      if (this.variant.time >= this.variant.getClip().duration - .05) { this.endVariant(); this.idleTime = 0; }
      return;
    }
    const look = this.full.get('idle-look');
    if (look && this.idleTime > IDLE_VARIANT_AFTER) {
      look.reset().setEffectiveTimeScale(1).setEffectiveWeight(0).setLoop(LoopOnce, 1); look.enabled = true; look.clampWhenFinished = true; look.play();
      this.variant = look; this.idleTime = 0;
    }
  }

  private endVariant(): void { if (this.variant) { this.variant.setEffectiveWeight(0); this.variant.enabled = false; this.variant = undefined; } }

  dispose(root: Object3D): void { this.mixer.stopAllAction(); this.mixer.uncacheRoot(root); }
}
