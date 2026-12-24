import * as THREE from "three";
import { MONSTER_SPECIES, type MonsterMove, type MonsterSpeciesId } from "@institute/shared";
import { createStylizedEnvMap } from "./PainterlyTextures";
import { createPostProcess } from "./PostProcess";
import { createValleyWorld, terrainHeight, type WorldMood } from "./ValleyWorld";
import {
  castStyleForVfx,
  createCreatureActor,
  hitStyleForVfx,
  massForSpecies,
  type CreatureActor,
} from "./CreatureActor";
import { createElementalVfx, type ElementalVfxSystem } from "./ElementalVfx";

const VFX_CASTERS: Record<MonsterMove["vfx"], { caster: MonsterSpeciesId; target: MonsterSpeciesId }> = {
  tackle: { caster: "twigkin", target: "voltkit" },
  scratch: { caster: "emberfox", target: "twigkin" },
  quick_dash: { caster: "voltkit", target: "dewshell" },
  fireball: { caster: "emberfox", target: "twigkin" },
  fireburst: { caster: "emberfox", target: "pebblit" },
  vines: { caster: "twigkin", target: "voltkit" },
  leafstorm: { caster: "twigkin", target: "dewshell" },
  bubble: { caster: "dewshell", target: "emberfox" },
  wave: { caster: "dewshell", target: "pebblit" },
  lightning: { caster: "voltkit", target: "dewshell" },
  sparkburst: { caster: "voltkit", target: "puffowl" },
  shards: { caster: "pebblit", target: "voltkit" },
  crystalburst: { caster: "pebblit", target: "emberfox" },
  frost: { caster: "snowdle", target: "emberfox" },
  iceburst: { caster: "borealux", target: "twigkin" },
  gust: { caster: "puffowl", target: "twigkin" },
  windburst: { caster: "puffowl", target: "voltkit" },
  starlight_horn: { caster: "briarstag", target: "voltkit" },
  starlight: { caster: "briarstag", target: "pebblit" },
  dragonbreath: { caster: "aetherion", target: "celestallion" },
  cometburst: { caster: "solarex", target: "astravern" },
};

export interface VfxLabHandle {
  prepareSpell: (vfx: MonsterMove["vfx"]) => Promise<void>;
  triggerAndStepTo: (vfx: MonsterMove["vfx"], targetSec: number) => void;
  stepTo: (targetSec: number) => void;
  prepareTamerRun: () => Promise<void>;
  stepTamerRun: (dtSec: number, speed?: number, airborne?: boolean, jumpVel?: number) => void;
  listVfx: () => MonsterMove["vfx"][];
}

export async function startVfxLab(canvas: HTMLCanvasElement): Promise<VfxLabHandle> {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(1);
  renderer.setSize(800, 450, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 800 / 450, 0.15, 160);
  const center = new THREE.Vector3(0, 0, -1.5);
  const camPos = new THREE.Vector3(0.4, 2.75, 5.9);
  const lookAt = new THREE.Vector3(0, 1.05, -1.5);
  camera.position.copy(camPos);
  camera.lookAt(lookAt);

  const world = createValleyWorld(scene);
  const post = createPostProcess(renderer, scene, camera);
  function applyMood(mood: WorldMood) {
    world.setMood(mood);
    world.setEnvironmentMap(createStylizedEnvMap(renderer, mood));
    post.setMood(mood);
  }
  await world.loadProps();
  applyMood("inkwellDusk");

  let shakeAmt = 0;
  let impactPulse = 0;
  const vfx: ElementalVfxSystem = createElementalVfx(scene, {
    triggerGrassBlast: (p, s, opts) => world.triggerGrassBlast(p, s, opts),
    stampScorch: (x, z, r) => world.stampScorch(x, z, r),
    stampFrost: (x, z, r) => world.stampFrost(x, z, r),
    stampNature: (x, z, r) => world.stampNature(x, z, r),
    onShake: (a) => {
      shakeAmt = Math.max(shakeAmt, a);
    },
  });
  await vfx.preloadOrb();

  const leftPos = new THREE.Vector3(-2.55, terrainHeight(-2.55, -1.5), -1.5);
  const rightPos = new THREE.Vector3(2.55, terrainHeight(2.55, -1.5), -1.5);
  world.setActorPositions(leftPos, rightPos);

  const actorCache = new Map<MonsterSpeciesId, CreatureActor>();
  async function getActor(id: MonsterSpeciesId): Promise<CreatureActor> {
    let a = actorCache.get(id);
    if (!a) {
      const sp = MONSTER_SPECIES[id];
      a = await createCreatureActor(sp.modelPath, {
        rigKind: sp.rigKind,
        targetHeight: (id === "briarstag" ? 2.05 : 1.45) * sp.scale,
        eyeLightHex: sp.accentHex,
        mass: massForSpecies(id),
      });
      a.anchor.visible = false;
      scene.add(a.anchor);
      actorCache.set(id, a);
    }
    return a;
  }

  let activeCaster: CreatureActor | null = null;
  let activeTarget: CreatureActor | null = null;
  let tamerActor: CreatureActor | null = null;
  let simTime = 0;
  let elapsed = 0;

  function stepFixed(dtTotal: number) {
    const step = 1 / 60;
    let rem = dtTotal;
    while (rem > 0.0001) {
      const d = Math.min(step, rem);
      rem -= d;
      simTime += d;
      elapsed += d;
      world.update(d, elapsed);
      vfx.update(d);
      activeCaster?.update(d, elapsed, d);
      activeTarget?.update(d, elapsed, d);
      tamerActor?.update(d, elapsed, d);
      if (activeCaster && activeTarget) {
        world.setActorPositions(activeCaster.anchor.position, activeTarget.anchor.position);
      }
      shakeAmt = Math.max(0, shakeAmt - d * 1.4);
      impactPulse = Math.max(0, impactPulse - d * 2.8);
    }
    post.setImpactPulse(impactPulse);
    camera.position.set(
      camPos.x + (shakeAmt > 0 ? Math.sin(elapsed * 55) * shakeAmt * 0.25 : 0),
      camPos.y + (shakeAmt > 0 ? Math.cos(elapsed * 48) * shakeAmt * 0.2 : 0),
      camPos.z,
    );
    camera.lookAt(lookAt);
    post.render();
  }

  async function prepareSpell(vfxName: MonsterMove["vfx"]) {
    // Flush previous VFX cleanly
    stepFixed(3.0);
    world.clearDecals();
    for (const a of actorCache.values()) a.anchor.visible = false;
    if (tamerActor) tamerActor.anchor.visible = false;
    camPos.set(0.4, 2.75, 5.9);
    lookAt.set(0, 1.05, -1.5);
    applyMood("inkwellDusk");
    impactPulse = 0;

    const pair = VFX_CASTERS[vfxName];
    activeCaster = await getActor(pair.caster);
    activeTarget = await getActor(pair.target);

    activeCaster.anchor.position.copy(leftPos);
    activeCaster.anchor.rotation.y = Math.PI / 2;
    activeCaster.anchor.visible = true;
    activeCaster.setLocomotion({ speed: 0 });

    activeTarget.anchor.position.copy(rightPos);
    activeTarget.anchor.rotation.y = -Math.PI / 2;
    activeTarget.anchor.visible = true;
    activeTarget.setLocomotion({ speed: 0 });

    // Actor eye lights change the shader cache keys; compile against composer's HDR target.
    post.withRenderTarget(() => vfx.warmup(renderer, camera));
    simTime = 0;
    stepFixed(0.05);
    // Prime the shadow pass & post-processing chain with the new light count before the first cast.
    post.render();
  }

  function triggerAndStepTo(vfxName: MonsterMove["vfx"], targetSec: number) {
    simTime = 0;
    const caster = activeCaster!;
    const target = activeTarget!;
    const from = caster.getCastOrigin();
    const to = target.getWorldCenter();
    if (vfxName === "tackle" || vfxName === "scratch" || vfxName === "quick_dash") {
      // Matches CreatureActor right = (fwdZ, 0, -fwdX); for left->right with camera at +Z, -1 sweeps camera-near.
      const flankSign: 1 | -1 | undefined = vfxName === "quick_dash" ? -1 : undefined;
      const lastStepPos = leftPos.clone();
      caster.playMeleeStrike({
        homePos: leftPos,
        targetPos: rightPos,
        kind: vfxName,
        targetRadius: target.contactRadius,
        flankSign,
        onStep: (pos, intensity, stepKind) => {
          const moveDir = pos.clone().sub(lastStepPos);
          const moved = moveDir.lengthSq() > 0.0004;
          vfx.spawnStepDust(pos, moved ? moveDir : undefined, intensity, stepKind);
          if (vfxName === "quick_dash" && moveDir.lengthSq() > 0.09) {
            vfx.spawnDashTrail(lastStepPos, pos);
          }
          lastStepPos.copy(pos);
        },
        onSubHit: (beat) => {
          vfx.spawnMeleeImpact("scratch", target.getWorldCenter(), caster.anchor.position, { beat });
          target.playAction("hit", {
            heavy: false,
            dur: 0.34,
            hitStyle: "snap",
            flashHex: 0xffe4a0,
          });
        },
        onImpact: () => {
          const defCenter = target.getWorldCenter();
          const atkCenter = caster.getWorldCenter();
          const contactPoint =
            vfxName === "tackle" ? defCenter.clone().lerp(atkCenter, 0.3) : defCenter;
          vfx.spawnMeleeImpact(vfxName, contactPoint, caster.anchor.position, {
            beat: vfxName === "scratch" ? 2 : undefined,
            flankSign,
          });
          impactPulse = 0.72;
          target.playAction("hit", {
            heavy: true,
            hitStyle: hitStyleForVfx(vfxName),
          });
          vfx.spawnDustPuff(target.anchor.position);
          const dir = rightPos.clone().sub(leftPos);
          world.triggerGrassBlast(target.anchor.position, 1.75, {
            dirX: dir.x,
            dirZ: dir.z,
            radial: vfxName === "tackle",
          });
        },
        onComplete: () => {
          vfx.spawnStepDust(leftPos, undefined, 0.65, "skid");
        },
      });
      stepFixed(targetSec);
      return;
    }
    vfx.spawnChargeAura(vfxName, caster.anchor.position, to);
    caster.playAction("cast", {
      dur: 1.05,
      triggerAt: 0.26 / 1.05, // CreatureActor uses a fraction of the cast duration.
      castStyle: castStyleForVfx(vfxName),
      onTrigger: () => {
        const dir = to.clone().sub(from);
        vfx.spawnMoveVfx(vfxName, from, to, () => {
          impactPulse = 0.72;
          target.playAction("hit", {
            heavy: true,
            hitStyle: hitStyleForVfx(vfxName),
          });
          vfx.spawnDustPuff(target.anchor.position);
          world.triggerGrassBlast(target.anchor.position, 1.75, {
            dirX: dir.x,
            dirZ: dir.z,
            radial: vfxName === "fireball" || vfxName === "fireburst",
          });
        });
      },
    });
    stepFixed(targetSec);
  }

  function stepTo(targetSec: number) {
    const delta = Math.max(0, targetSec - simTime);
    if (delta > 0) stepFixed(delta);
  }

  async function prepareTamerRun() {
    stepFixed(1.5);
    world.clearDecals();
    for (const a of actorCache.values()) a.anchor.visible = false;
    activeCaster = null;
    activeTarget = null;
    if (!tamerActor) {
      tamerActor = await createCreatureActor("/assets/monsters/tamer.glb", {
        rigKind: "tamer",
        targetHeight: 1.68,
        eyeLightHex: "#ffe09a",
      });
      scene.add(tamerActor.anchor);
    }
    const px = 0;
    const pz = -1.2;
    const py = terrainHeight(px, pz);
    tamerActor.anchor.position.set(px, py, pz);
    tamerActor.anchor.rotation.y = Math.PI * 0.42;
    tamerActor.anchor.visible = true;
    world.setActorPositions(tamerActor.anchor.position);
    applyMood("sunlitMeadow");
    impactPulse = 0;
    camPos.set(0.2, py + 1.55, 2.45);
    lookAt.set(0, py + 0.92, pz);
    tamerActor.setLocomotion({ speed: 7.4, maxSpeed: 7.6, airborne: false });
    stepFixed(0.4);
  }

  function stepTamerRun(dtSec: number, speed = 7.4, airborne = false, jumpVel = 0) {
    if (!tamerActor) return;
    tamerActor.setLocomotion({ speed, maxSpeed: 7.6, airborne, jumpVel });
    stepFixed(dtSec);
  }

  const handle: VfxLabHandle = {
    prepareSpell,
    triggerAndStepTo,
    stepTo,
    prepareTamerRun,
    stepTamerRun,
    listVfx: () => Object.keys(VFX_CASTERS) as MonsterMove["vfx"][],
  };
  (window as unknown as { __VFX_LAB__?: VfxLabHandle }).__VFX_LAB__ = handle;
  // Render initial frame
  void center;
  stepFixed(0.05);
  return handle;
}
