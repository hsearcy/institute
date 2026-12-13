import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import type { MonsterRigKind } from "@institute/shared";

const loader = new GLTFLoader();
const qTmp = new THREE.Quaternion();
const eTmp = new THREE.Euler();

type ActorRigKind = MonsterRigKind | "tamer";

export interface ActorLocomotion {
  speed?: number;
  maxSpeed?: number;
  turnRate?: number;
  airborne?: boolean;
  jumpVel?: number;
  slopePitch?: number;
  slopeRoll?: number;
}

export type ActorActionType = "cast" | "throw" | "hit" | "cheer";
export type CastStyle = "lob" | "slam" | "channel" | "lunge";
export type HitStyle = "push" | "crush" | "snap" | "channel";

export function castStyleForVfx(vfx: string): CastStyle {
  switch (vfx) {
    case "wave":
    case "crystalburst":
    case "vines":
      return "slam";
    case "fireburst":
    case "lightning":
    case "starlight":
    case "leafstorm":
    case "windburst":
      return "channel";
    case "starlight_horn":
    case "gust":
      return "lunge";
    default:
      return "lob";
  }
}

export function hitStyleForVfx(vfx: string): HitStyle {
  switch (vfx) {
    case "fireball":
    case "shards":
    case "crystalburst":
      return "crush";
    case "starlight_horn":
    case "sparkburst":
    case "gust":
      return "snap";
    case "fireburst":
    case "lightning":
    case "leafstorm":
    case "starlight":
      return "channel";
    default:
      return "push";
  }
}

export function massForSpecies(speciesId: string): number {
  switch (speciesId) {
    case "pebblit":
      return 1.72;
    case "briarstag":
      return 1.48;
    case "dewshell":
      return 1.18;
    case "emberfox":
      return 0.96;
    case "twigkin":
      return 0.86;
    case "voltkit":
      return 0.78;
    case "puffowl":
      return 0.72;
    default:
      return 1.0;
  }
}

export interface ActorActionOptions {
  dur?: number;
  triggerAt?: number;
  castStyle?: CastStyle;
  hitStyle?: HitStyle;
  heavy?: boolean;
  flashHex?: number;
  onTrigger?: () => void;
}

interface BoneRef {
  bone: THREE.Bone;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}

interface CachedTemplate {
  scene: THREE.Object3D;
  size: THREE.Vector3;
  center: THREE.Vector3;
  minY: number;
}

const templateCache = new Map<string, Promise<CachedTemplate>>();

function loadTemplate(url: string): Promise<CachedTemplate> {
  let cached = templateCache.get(url);
  if (!cached) {
    cached = loader.loadAsync(url).then((gltf) => {
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      return { scene: root, size, center, minY: box.min.y };
    });
    templateCache.set(url, cached);
  }
  return cached;
}

export interface CreatureActor {
  anchor: THREE.Group;
  motionRoot: THREE.Group;
  rigKind: ActorRigKind;
  targetHeight: number;
  setLocomotion: (state: ActorLocomotion) => void;
  playAction: (type: ActorActionType, opts?: ActorActionOptions) => void;
  setCaptured: (captured: boolean) => void;
  setCloakAccent: (hex: string) => void;
  setHighlight: (active: boolean) => void;
  getWorldCenter: (out?: THREE.Vector3) => THREE.Vector3;
  getCastOrigin: (out?: THREE.Vector3) => THREE.Vector3;
  consumeStep: () => boolean;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export async function createCreatureActor(
  url: string,
  opts: {
    rigKind: ActorRigKind;
    targetHeight?: number;
    position?: THREE.Vector3;
    yaw?: number;
    eyeLightHex?: string;
    cloakHex?: string;
    mass?: number;
  },
): Promise<CreatureActor> {
  const targetHeight = opts.targetHeight ?? 1.5;
  const actorMass = Math.max(0.55, opts.mass ?? 1.0);
  const anchor = new THREE.Group();
  if (opts.position) anchor.position.copy(opts.position);
  anchor.rotation.y = opts.yaw ?? 0;

  const motionRoot = new THREE.Group();
  anchor.add(motionRoot);

  const tpl = await loadTemplate(url);
  const model = SkeletonUtils.clone(tpl.scene);
  motionRoot.add(model);

  const scale = tpl.size.y > 0.01 ? targetHeight / tpl.size.y : 1;
  model.scale.setScalar(scale);
  model.position.set(
    -tpl.center.x * scale,
    -tpl.minY * scale,
    -tpl.center.z * scale,
  );

  const bones = new Map<string, BoneRef>();
  const flashStrength = { value: 0 };
  const flashTint = { value: new THREE.Color() };
  const clonedMaterials: THREE.MeshStandardMaterial[] = [];

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh || (obj as THREE.SkinnedMesh).isSkinnedMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        if (!m) return m;
        const c = m.clone() as THREE.MeshStandardMaterial;
        clonedMaterials.push(c);
        const hadMap = Boolean(c.emissiveMap);
        if (hadMap) {
          c.emissive = new THREE.Color(0xffffff);
          c.emissiveIntensity = 1.45;
        }
        // Tint before the color map so the flash preserves painted markings.
        c.customProgramCacheKey = () => "actor-hit-rim";
        c.onBeforeCompile = (shader) => {
          shader.uniforms.hitStrength = flashStrength;
          shader.uniforms.hitTint = flashTint;
          shader.fragmentShader = "uniform float hitStrength; uniform vec3 hitTint;\n" +
            shader.fragmentShader.replace(
              "#include <map_fragment>",
              `diffuseColor.rgb = mix(diffuseColor.rgb, hitTint, .36 * hitStrength);
               #include <map_fragment>`,
            ).replace(
              "#include <emissivemap_fragment>",
              `#include <emissivemap_fragment>
               float hitEdge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
               float detail = dot(diffuseColor.rgb, vec3(.299, .587, .114));
               float rim = smoothstep(.08, .78, hitEdge);
               vec3 hot = mix(vec3(1., .94, .84), hitTint, .18 + .46 * rim);
               float relief = .012 + .39 * sqrt(detail) + .19 * rim * smoothstep(.0, .08, detail);
               totalEmissiveRadiance += hot * (1.55 * hitStrength * relief);`,
            );
        };
        c.needsUpdate = true;
        return c;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    }
    if ((obj as THREE.Bone).isBone) {
      const b = obj as THREE.Bone;
      bones.set(b.name, {
        bone: b,
        pos: b.position.clone(),
        quat: b.quaternion.clone(),
      });
    }
  });

  // Subtle warm eye/lantern bounce light
  const eyeLight = new THREE.PointLight(
    new THREE.Color(opts.eyeLightHex ?? "#ffcf78"),
    1.05,
    3.2,
    2,
  );
  eyeLight.position.set(0, targetHeight * 0.58, 0.48);
  motionRoot.add(eyeLight);

  // Selection/target ring under feet (shown during target aim or starter inspect)
  const ringGeo = new THREE.RingGeometry(0.55, 0.72, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(opts.eyeLightHex ?? "#ffe17d"),
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const highlightRing = new THREE.Mesh(ringGeo, ringMat);
  highlightRing.position.y = 0.04;
  anchor.add(highlightRing);

  // Subtle colored scarf/cloak tint for Tamer profile identity without muddying skin tones
  function setCloakAccent(hex: string) {
    if (opts.rigKind !== "tamer") return;
    const tint = new THREE.Color(hex).lerp(new THREE.Color("#ffffff"), 0.86);
    for (const m of clonedMaterials) {
      m.color.copy(tint);
    }
    eyeLight.color.set(hex);
  }
  if (opts.cloakHex) setCloakAccent(opts.cloakHex);

  const { sin, cos, PI, exp } = Math;
  const { smoothstep, lerp, clamp, damp } = THREE.MathUtils;

  const bodyRef = bones.get("body");
  const hasBone = (name: string) => bones.has(name);

  function turn(name: string, pitch: number, yaw = 0, roll = 0) {
    const ref = bones.get(name);
    if (!ref) return;
    if (name === "body") {
      qTmp.setFromEuler(eTmp.set(pitch, yaw, roll, "YXZ"));
      ref.bone.quaternion.copy(qTmp).multiply(ref.quat);
    } else {
      ref.bone.quaternion.setFromEuler(eTmp.set(roll, yaw, -pitch, "YZX"));
    }
  }

  let movement: ActorLocomotion = {};
  let speedNorm = 0;
  let turnSmooth = 0;
  let bankRoll = 0;
  let gaitPhase = Math.random() * Math.PI * 2;
  let lastStepIndex = Math.floor(gaitPhase / PI);
  let stepPending = false;
  let gallop = 0;
  let air = 0;
  let rise = 0;
  let wasAirborne = false;
  let landingAge = 1;
  let moving = 0;
  let groundPitch = 0;
  let groundRoll = 0;

  let action: {
    type: ActorActionType;
    age: number;
    dur: number;
    triggerAt: number;
    castStyle: CastStyle;
    hitStyle: HitStyle;
    heavy: boolean;
    onTrigger?: () => void;
  } | null = null;

  let capturedState = 0;
  let captureTarget = 0;
  const flashHold = 0.045;
  const flashRecovery = 0.095;
  let flashTimer = 0;

  let highlightTarget = 0;
  let highlightAlpha = 0;

  function pulse(t: number, start: number, peak: number, end: number): number {
    return smoothstep(t, start, peak) * (1 - smoothstep(t, peak, end));
  }

  function spring(t: number, start: number, freq: number, decay: number): number {
    const u = Math.max(0, t - start);
    return sin(freq * u) * exp(-decay * u) * (1 - smoothstep(t, 0.88, 1));
  }

  function setLocomotion(state: ActorLocomotion) {
    movement = state;
  }

  function playAction(type: ActorActionType, actionOpts: ActorActionOptions = {}) {
    const defaultDur: Record<ActorActionType, [number, number]> = {
      cast: [1.05, 0.38],
      throw: [0.82, 0.34],
      hit: [actionOpts.heavy ? 0.86 : 0.7, 0.25],
      cheer: [0.92, 0.35],
    };
    const [d, trig] = defaultDur[type];
    action = {
      type,
      age: 0,
      dur: actionOpts.dur ?? d,
      triggerAt: actionOpts.triggerAt ?? trig,
      castStyle: actionOpts.castStyle ?? "lob",
      hitStyle: actionOpts.hitStyle ?? "push",
      heavy: Boolean(actionOpts.heavy),
      onTrigger: actionOpts.onTrigger,
    };
    if (type === "hit") {
      flashTimer = flashHold + flashRecovery;
      const element = anchor.parent?.userData.spellHitTint;
      flashTint.value.setHex(actionOpts.flashHex ?? 0xffe1a1);
      if (typeof element === "number") flashTint.value.lerp(new THREE.Color(element), 0.82);
    }
  }

  function setCaptured(captured: boolean) {
    captureTarget = captured ? 1 : 0;
  }

  function setHighlight(active: boolean) {
    highlightTarget = active ? 1 : 0;
  }

  function getWorldCenter(out = new THREE.Vector3()): THREE.Vector3 {
    anchor.updateMatrixWorld(true);
    out.set(0, targetHeight * 0.52, 0);
    anchor.localToWorld(out);
    return out;
  }

  function getCastOrigin(out = new THREE.Vector3()): THREE.Vector3 {
    anchor.updateMatrixWorld(true);
    out.set(0, targetHeight * 0.62, targetHeight * 0.45);
    anchor.localToWorld(out);
    return out;
  }

  const rig = opts.rigKind;
  const articulated = rig === "tamer" && hasBone("forearmL") && hasBone("forearmR") && hasBone("shinL") && hasBone("shinR");
  const isQuad = rig === "quadruped" || rig === "stag";

  function update(dt: number, elapsed: number) {
    const cur = action;
    if (cur) cur.age += dt;
    const t = cur ? Math.min(1, cur.age / cur.dur) : 0;
    const type = cur?.type;

    const {
      speed = 0,
      maxSpeed = rig === "tamer" ? 6.8 : 6.0,
      turnRate = 0,
      airborne = false,
      jumpVel = 0,
      slopePitch = 0,
      slopeRoll = 0,
    } = movement;

    speedNorm = damp(speedNorm, maxSpeed > 0 ? clamp(speed / maxSpeed, 0, 1) : 0, 10, dt);
    turnSmooth = damp(turnSmooth, clamp(turnRate, -5, 5), 12, dt);
    bankRoll = damp(
      bankRoll,
      clamp(-turnSmooth * 0.14 * speedNorm, -0.28, 0.28),
      11,
      dt,
    );
    groundPitch = damp(groundPitch, slopePitch, 11, dt);
    groundRoll = damp(groundRoll, slopeRoll, 11, dt);
    const gaitSpeed = rig === "biped" || rig === "ent" ? 5.8 + speedNorm * 8.6 : 4.8 + speedNorm * 9.2;
    gaitPhase += dt * gaitSpeed;
    gallop = damp(gallop, smoothstep(speedNorm, 0.55, 1), 9, dt);
    air = damp(air, airborne ? 1 : 0, 18, dt);
    rise = damp(rise, smoothstep(jumpVel, -2, 2), 16, dt);
    landingAge = wasAirborne && !airborne ? 0 : landingAge + dt;
    wasAirborne = airborne;
    const landBounce = spring(landingAge, 0, 26, 11);
    moving = damp(moving, smoothstep(speedNorm, 0, 0.2), 18, dt);
    const running = moving * (1 - air);
    const stepIndex = Math.floor(gaitPhase / PI);
    if (stepIndex !== lastStepIndex) {
      lastStepIndex = stepIndex;
      if (running > 0.28 && !airborne) stepPending = true;
    }
    const loco = running + air;
    const idle = (cur ? smoothstep(t, 0.78, 1) : 1) * (1 - loco);

    const phase = elapsed * 2.4 + (rig === "tamer" ? 0 : 1.1);
    const breath = sin(phase) * idle;
    const follow = sin(phase - 0.55) * idle;

    let x = 0,
      y = 0,
      z = 0;
    let pitch = 0.024 * breath,
      yaw = 0,
      roll = 0;
    let sx = 1,
      sy = 1,
      sz = 1;
    let headPitch = 0.045 * follow,
      headYaw = sin(elapsed * 1.15) * 0.08 * idle,
      headRoll = 0;
    let actionArmL = 0,
      actionArmR = 0,
      throwBend = 0,
      actionWing = 0,
      actionFrontLeg = 0,
      actionBackLeg = 0;

    if (type === "cast") {
      const cue = clamp(cur!.triggerAt, 0.24, 0.5);
      const style = cur!.castStyle;
      const coil = pulse(t, 0, cue * 0.72, cue);
      const surge = pulse(t, cue * 0.72, cue + 0.05, 0.72);
      const settle = spring(t, 0.62, 26, 7);

      if (style === "slam") {
        // High athletic leap + forceful downward stomp compression!
        const leap = pulse(t, 0.02, cue * 0.66, cue);
        const stomp = pulse(t, cue * 0.84, cue + 0.04, 0.68);
        y = 0.66 * leap - 0.18 * stomp;
        z = -0.14 * leap + 0.44 * stomp;
        pitch += -0.28 * leap + 0.38 * stomp + 0.08 * settle;
        sy += 0.18 * leap - 0.26 * stomp - 0.05 * settle;
        sx += -0.09 * leap + 0.2 * stomp;
        sz += -0.09 * leap + 0.2 * stomp;
        headPitch += -0.24 * leap + 0.32 * stomp;
        actionArmL = -1.35 * leap + 0.95 * stomp;
        actionArmR = -1.35 * leap + 0.95 * stomp;
        actionWing = 1.0 * leap - 1.05 * stomp;
        actionFrontLeg = -0.45 * leap + 0.55 * stomp;
        actionBackLeg = 0.42 * leap - 0.35 * stomp;
      } else if (style === "channel") {
        // Front legs brace against recoil while chest rears & drives sustained elemental force!
        const charge = pulse(t, 0, cue * 0.74, cue + 0.02);
        const sustain = pulse(t, cue * 0.78, cue + 0.14, 0.8);
        const jitter = sustain * 0.04 * sin(cur!.age * 68);
        z = -0.36 * charge + 0.56 * sustain - 0.1 * sustain * sin(cur!.age * 28);
        y = 0.16 * charge + 0.18 * sustain;
        pitch += -0.36 * charge + 0.3 * sustain + jitter + 0.08 * settle;
        sy += 0.15 * charge - 0.06 * sustain - 0.05 * settle;
        sx += -0.06 * charge + 0.1 * sustain;
        sz += -0.06 * charge + 0.12 * sustain;
        headPitch += -0.36 * charge + 0.28 * sustain;
        actionArmL = -1.35 * charge - 0.75 * sustain;
        actionArmR = -1.35 * charge - 0.75 * sustain;
        actionWing = 1.1 * charge - 1.15 * sustain;
        actionFrontLeg = -0.52 * sustain;
        actionBackLeg = 0.46 * sustain;
      } else if (style === "lunge") {
        // Deep crouched coil -> rear legs drive forward explosively, shoulders thrust!
        z = -0.38 * coil + 1.02 * surge;
        y = -0.18 * coil + 0.22 * surge;
        pitch += 0.32 * coil - 0.24 * surge + 0.08 * settle;
        yaw += -0.28 * coil + 0.38 * surge;
        sy += -0.18 * coil + 0.12 * surge - 0.05 * settle;
        sx += 0.14 * coil - 0.08 * surge;
        sz += 0.14 * coil + 0.2 * surge;
        headPitch += -0.24 * coil + 0.16 * surge;
        actionArmL = -0.45 * coil - 1.2 * surge;
        actionArmR = 0.72 * coil - 1.35 * surge;
        actionWing = 0.65 * coil - 1.1 * surge;
        actionFrontLeg = 0.35 * coil - 0.6 * surge;
        actionBackLeg = -0.45 * coil + 0.78 * surge;
      } else {
        // Snappy athletic projectile heave + follow-through recovery step
        z = -0.3 * coil + 0.66 * surge;
        y = -0.12 * coil + 0.28 * surge;
        pitch += 0.26 * coil - 0.3 * surge + 0.08 * settle;
        yaw += -0.24 * coil + 0.32 * surge;
        sy += -0.13 * coil + 0.14 * surge - 0.06 * settle;
        sx += 0.1 * coil - 0.07 * surge;
        sz += 0.1 * coil + 0.12 * surge;
        headPitch += -0.22 * coil + 0.24 * surge;
        actionArmL = -0.6 * coil - 1.0 * surge;
        actionArmR = -0.85 * coil - 1.2 * surge;
        actionWing = 0.8 * coil - 0.95 * surge;
        actionFrontLeg = -0.42 * surge;
        actionBackLeg = 0.45 * surge;
      }
    } else if (type === "throw") {
      const cue = clamp(cur!.triggerAt, 0.24, 0.46);
      const wind = pulse(t, 0, cue * 0.75, cue);
      const whip = pulse(t, cue * 0.75, cue + 0.04, 0.7);
      yaw = -0.35 * wind + 0.42 * whip;
      pitch += -0.12 * wind + 0.18 * whip;
      z = -0.1 * wind + 0.2 * whip;
      throwBend = 1.35 * wind;
      actionArmR = 1.25 * wind - 1.45 * whip;
      actionArmL = -0.25 * wind + 0.4 * whip;
    } else if (type === "hit") {
      // Weight- & direction-dependent hit reactions!
      // Light creatures fly/rotate further; heavy rock/stag creatures brace & skid short.
      const heavyBody = actorMass >= 1.4;
      const invMass = clamp(actorMass ** -1.2, 0.56, 1.5);
      const age = cur!.age;
      const braceHold = smoothstep(age, 0, 0.033) * (1 - smoothstep(age, 0.067, 0.16));
      const release = smoothstep(age, 0.067, 0.133);
      const h = (cur!.heavy ? 1.32 : 0.94) * invMass;
      const style = cur!.hitStyle;
      const contact = 1 - smoothstep(t, 0.04, 0.18);
      const headDelay = pulse(t, 0.07, 0.26, 0.66); // 30-50ms head whiplash lag behind torso!
      const wob = spring(t, 0.48, 26, 6.2);

      if (style === "crush") {
        // Downward vertical compression FIRST, then outward rebound skid!
        const crush = pulse(t, 0.0, 0.14, 0.34);
        const rebound = pulse(t, 0.16, 0.42, 0.78);
        x = 0.07 * h * sin(cur!.age * 160) * contact;
        y = -0.16 * h * crush + 0.18 * h * rebound;
        z = -0.18 * h * crush - 0.56 * h * rebound;
        pitch += 0.24 * h * crush - 0.32 * h * rebound + 0.14 * wob;
        roll += 0.12 * h * rebound - 0.06 * wob;
        sx = sz = 1 + 0.24 * h * crush - 0.06 * rebound;
        sy = 1 - 0.26 * h * crush + 0.1 * rebound;
        headPitch += 0.18 * h * crush - 0.38 * h * headDelay;
        actionArmL = 0.45 * crush - 0.72 * h * rebound;
        actionArmR = 0.45 * crush - 0.72 * h * rebound;
        actionWing = 0.9 * h * rebound;
      } else if (style === "snap") {
        // Fast high-chest piercing whiplash snap-back + sharp vertical pop!
        const snap = pulse(t, 0.02, 0.18, 0.62);
        x = 0.08 * h * sin(cur!.age * 185) * contact;
        y = 0.24 * h * snap;
        z = -0.62 * h * snap;
        pitch += -0.44 * h * snap + 0.16 * wob;
        yaw += 0.22 * h * snap;
        roll += 0.16 * h * snap - 0.07 * wob;
        sx = sz = 1 + 0.14 * contact;
        sy = 1 - 0.14 * contact + 0.12 * snap;
        headPitch -= 0.52 * h * headDelay;
        actionArmL = -0.82 * h * snap;
        actionArmR = -0.52 * h * snap;
        actionWing = 0.95 * h * snap;
      } else if (style === "channel") {
        // Multi-pulse flinch shivers building into a heavy backward shove!
        const flinch = pulse(t, 0.0, 0.26, 0.55);
        const shove = pulse(t, 0.2, 0.46, 0.82);
        const buzz = flinch * sin(cur!.age * 62);
        x = 0.075 * h * buzz;
        y = 0.14 * h * shove;
        z = -0.22 * h * flinch - 0.58 * h * shove;
        pitch += (-0.16 * flinch - 0.34 * shove + 0.08 * buzz) * h + 0.14 * wob;
        roll += (0.14 * shove + 0.06 * buzz) * h - 0.06 * wob;
        sx = sz = 1 + 0.14 * h * contact;
        sy = 1 - 0.16 * h * contact;
        headPitch -= 0.42 * h * headDelay;
        actionArmL = -0.65 * h * (flinch * 0.5 + shove);
        actionArmR = -0.65 * h * (flinch * 0.5 + shove);
        actionWing = 0.8 * h * shove;
      } else {
        // "push" (Tide Surge / Root Snap): initial grounded brace compression -> backward slide + late stagger!
        const brace = pulse(t, 0.0, 0.15, 0.36);
        const slide = pulse(t, 0.1, 0.42, 0.82);
        x = 0.06 * h * sin(cur!.age * 150) * contact;
        y = -0.08 * h * brace + 0.12 * h * slide;
        z = -0.78 * h * slide;
        pitch += -0.14 * h * brace - 0.34 * h * slide + 0.18 * wob;
        roll += 0.18 * h * slide - 0.09 * wob;
        sx = sz = 1 + 0.18 * h * brace;
        sy = 1 - 0.18 * h * brace;
        headPitch -= 0.36 * h * headDelay;
        actionArmL = -0.7 * h * slide;
        actionArmR = -0.7 * h * slide;
        actionWing = 0.88 * h * slide;
        actionFrontLeg = 0.52 * h * brace - 0.35 * h * slide;
        actionBackLeg = -0.42 * h * brace + 0.38 * h * slide;
      }
      // Keep feet planted through contact. Heavy bodies take more strain in the torso.
      z *= release;
      y *= release;
      const compression = heavyBody ? 0.29 : 0.17;
      sy = lerp(sy, 1 - compression, braceHold);
      sx = sz = lerp(sx, 1 / Math.sqrt(1 - compression), braceHold);
      if (heavyBody) {
        yaw += 0.23 * braceHold - 0.12 * pulse(age, 0.09, 0.19, 0.38);
        headYaw -= 0.14 * braceHold;
      }
    } else if (type === "cheer") {
      const hop1 = pulse(t, 0.05, 0.25, 0.48);
      const hop2 = pulse(t, 0.48, 0.68, 0.92);
      y = 0.34 * hop1 + 0.26 * hop2;
      pitch -= 0.14 * (hop1 + hop2);
      sy += 0.1 * (hop1 + hop2);
      sx = sz = 1 - 0.05 * (hop1 + hop2);
      actionArmL = -1.1 * (hop1 + hop2);
      actionArmR = -1.1 * (hop1 + hop2);
      actionWing = 0.65 * sin(t * PI * 6);
    }

    // Locomotion bounce & body lean
    const beat = sin(gaitPhase);
    const bounce = cos(2 * gaitPhase);
    pitch += groundPitch * (1 - air);
    roll += groundRoll * (1 - air) + bankRoll;
    sy -= 0.14 * landBounce;
    sx += 0.07 * landBounce;
    sz += 0.07 * landBounce;

    if (rig === "tamer") {
      y += running * (articulated ? 0.075 * beat * beat - 0.032 : 0.045 + 0.055 * Math.abs(beat));
      pitch += running * (articulated ? 0.20 + 0.16 * gallop : 0.15 + 0.13 * gallop) + air * lerp(0.12, -0.14, rise);
      yaw += (articulated ? 0.14 : 0.08) * beat * running;
      roll += (articulated ? 0.06 : 0.03) * beat * running;
      if (articulated) headPitch -= 0.7 * pitch;
    } else if (isQuad) {
      const rock = running * lerp(0.035 * beat, 0.16 * cos(gaitPhase), gallop);
      y += running * lerp(0.03 * bounce, 0.06 + 0.08 * bounce, gallop);
      pitch += rock + air * lerp(0.16, -0.25, rise);
      yaw += 0.07 * beat * running * (1 - gallop);
    } else if (rig === "owl") {
      y += running * (0.06 + 0.08 * Math.abs(beat)) + air * 0.08;
      pitch += running * 0.14;
      roll += 0.1 * beat * running;
    } else {
      // Ent (Twigkin) cheerful root-stomp waddle
      y += running * (0.04 + 0.05 * Math.abs(beat));
      roll += 0.12 * beat * running;
      pitch += running * 0.08;
    }

    motionRoot.position.set(x, y, z);
    motionRoot.scale.set(sx, sy, sz);
    motionRoot.rotation.set(0, 0, 0);

    if (bodyRef) {
      bodyRef.bone.position.copy(bodyRef.pos);
      bodyRef.bone.position.y += 0.015 * breath;
      turn("body", pitch, yaw, roll);
    }

    // Head & facial tracking
    turn(
      "head",
      headPitch - 0.03 * idle,
      headYaw + 0.1 * turnSmooth,
      headRoll - 0.35 * bankRoll,
    );

    // Tail wag
    if (hasBone("tail")) {
      const tailWag =
        idle * 0.34 * sin(phase * 1.45) +
        running * 0.28 * sin(gaitPhase - 1.1) -
        0.75 * bankRoll;
      const tailPitch =
        idle * 0.12 * sin(phase * 1.2) + running * (0.16 * sin(gaitPhase) - 0.2 * gallop);
      turn("tail", tailPitch, tailWag, 0);
    }

    // Cloak flutter (Tamer) — natural trailing billow without sticking out stiffly
    if (hasBone("cloak")) {
      const cloakLift =
        0.04 * sin(phase * 1.1) +
        running * (0.14 + 0.17 * gallop + 0.08 * sin(gaitPhase * 2 - 0.5)) +
        air * 0.26;
      turn("cloak", cloakLift, -0.35 * bankRoll + 0.08 * beat * running, 0);
    }

    // Ears (Emberfox, Voltkit)
    if (hasBone("earL") && hasBone("earR")) {
      const earBase = running * (-0.32 * gallop) + air * lerp(0.15, -0.35, rise);
      turn("earL", earBase + 0.06 * follow, 0, 0.05 * follow);
      turn("earR", earBase + 0.06 * follow, 0, -0.05 * follow);
    }

    // Twigkin branches sway joyfully!
    if (hasBone("branchL") && hasBone("branchR")) {
      const sway = 0.07 * sin(phase * 1.3) + 0.14 * running * sin(gaitPhase);
      turn("branchL", sway * 0.6, 0, sway + (type === "cheer" ? 0.18 : 0));
      turn("branchR", -sway * 0.6, 0, -sway - (type === "cheer" ? 0.18 : 0));
    }

    // Owl wings flap!
    if (hasBone("wingL") && hasBone("wingR")) {
      const flap =
        idle * 0.12 * sin(phase * 1.6) +
        running * 0.58 * sin(gaitPhase * 1.6) +
        air * 0.72 * sin(elapsed * 16) +
        actionWing;
      turn("wingL", 0.12 * running, 0, flap);
      turn("wingR", 0.12 * running, 0, -flap);
    }

    if (articulated) {
      // The heel lifts after toe-off and extends before the next footfall.
      const stride = running * (0.26 + 0.58 * speedNorm);
      const pump = running * (0.34 + 0.58 * speedNorm);
      const reach = type === "throw" ? smoothstep(t, 0.42, 0.86) : 1;
      for (const side of ["L", "R"]) {
        const sign = side === "L" ? 1 : -1;
        const swing = sign * beat;
        const recovery = Math.max(0, sign * sin(gaitPhase - 0.86));
        const knee = running * (0.09 + (0.36 + 0.76 * speedNorm) * recovery)
          + air * (side === "L" ? 0.94 : 0.54) + 0.32 * Math.max(0, landBounce);
        turn("leg" + side, swing * stride - 0.42 * knee - pitch * running - air * (0.32 - sign * 0.27));
        turn("shin" + side, clamp(knee, 0, 1.22));

        const actionPitch = side === "L" ? actionArmL : actionArmR;
        const bend = running * (0.26 + 0.65 * speedNorm + 0.19 * swing) + air * 0.53;
        const elbow = side === "R" ? bend * reach + throwBend : bend;
        turn("arm" + side, (-swing * pump + 0.36 * bend) * reach + actionPitch + 0.05 * follow,
          0, sign * (0.05 - 0.08 * running + 0.29 * air));
        turn("forearm" + side, -clamp(elbow, 0, 1.39));
      }
    } else if (hasBone("armL") && hasBone("armR")) {
      const armSwing = running * (0.68 + 0.25 * gallop) * beat;
      turn("armL", -armSwing + actionArmL + 0.08 * follow, 0, 0.12 + 0.08 * running);
      turn("armR", armSwing + actionArmR + 0.08 * follow, 0, -0.12 - 0.08 * running);
    }

    // Quadruped legs (legFL/FR/BL/BR) + combat bracing & hind-leg lunge drive!
    if (hasBone("legFL") && hasBone("legFR") && hasBone("legBL") && hasBone("legBR")) {
      const swing = 0.62 * (0.3 + 0.7 * speedNorm);
      const fL = cos(gaitPhase) * swing * running + air * -0.45 + actionFrontLeg;
      const fR = cos(gaitPhase + lerp(PI, 0.45, gallop)) * swing * running + air * -0.35 + actionFrontLeg;
      const bL = cos(gaitPhase + PI) * swing * running + air * 0.42 + actionBackLeg;
      const bR = cos(gaitPhase + lerp(0, PI - 0.45, gallop)) * swing * running + air * 0.38 + actionBackLeg;
      turn("legFL", fL, 0, 0);
      turn("legFR", fR, 0, 0);
      turn("legBL", bL, 0, 0);
      turn("legBR", bR, 0, 0);
    }

    // Biped legs (legL/legR for Tamer, Twigkin, Puffowl)
    if (!articulated && hasBone("legL") && hasBone("legR")) {
      const swing = (rig === "tamer" ? 0.75 : 0.48) * (0.25 + 0.75 * speedNorm);
      turn("legL", beat * swing * running + air * 0.28, 0, 0);
      turn("legR", -beat * swing * running + air * -0.22, 0, 0);
    }

    // Fire action trigger callback at peak frame
    if (cur) {
      if (cur.onTrigger && t >= cur.triggerAt) {
        const cb = cur.onTrigger;
        cur.onTrigger = undefined;
        cb();
      }
      if (t >= 1) {
        action = null;
      }
    }

    flashTimer = Math.max(0, flashTimer - dt);
    const flash = smoothstep(flashTimer, 0, flashRecovery) ** 2;
    flashStrength.value = flash;
    eyeLight.intensity = 1.0 + 0.16 * sin(phase) + 4.5 * flash;

    // Capture Orb absorption spin/shrink
    const capRate = captureTarget > capturedState ? 6.5 : 4.5;
    capturedState = lerp(capturedState, captureTarget, Math.min(1, dt * capRate));
    motionRoot.visible = capturedState < 0.98;
    motionRoot.position.y += capturedState * 0.85;
    motionRoot.rotation.y = capturedState * PI * 3;
    motionRoot.scale.multiplyScalar(Math.max(0.001, 1 - capturedState));

    // Selection/aim ring pulse
    highlightAlpha = damp(highlightAlpha, highlightTarget, 10, dt);
    highlightRing.visible = highlightAlpha > 0.02;
    ringMat.opacity = highlightAlpha * (0.55 + 0.25 * sin(elapsed * 5.2));
    const ringScale = 1 + 0.07 * sin(elapsed * 4.0);
    highlightRing.scale.set(ringScale, ringScale, 1);
  }

  function consumeStep(): boolean {
    if (!stepPending) return false;
    stepPending = false;
    return true;
  }

  function dispose() {
    for (const m of clonedMaterials) m.dispose();
    ringGeo.dispose();
    ringMat.dispose();
  }

  return {
    anchor,
    motionRoot,
    rigKind: rig,
    targetHeight,
    setLocomotion,
    playAction,
    setCaptured,
    setCloakAccent,
    setHighlight,
    getWorldCenter,
    getCastOrigin,
    consumeStep,
    update,
    dispose,
  };
}
