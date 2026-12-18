import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import type { MonsterRigKind } from "@institute/shared";
import { terrainHeight } from "./WildreachWorld";
import { computeFastBindBox, enqueueGlbDecode } from "./WorldGlbLoader";
import type { MeleeKind } from "./MoveChoreography";
import { TACKLE_END, TACKLE_HIT, stepBack, tackleAdvance, type TackleRecovery } from "./Tackle";

export type { MeleeKind };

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
  jumpHeight?: number;
  slopePitch?: number;
  slopeRoll?: number;
  inBattle?: boolean;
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
    case "tackle":
    case "scratch":
    case "quick_dash":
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
    case "scratch":
    case "quick_dash":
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
    case "craghorn":
      return 2.45;
    case "abysshell":
      return 2.4;
    case "timbermaw":
      return 2.35;
    case "elderhorn":
      return 2.1;
    case "rendmane":
      return 1.95;
    case "brimhorn":
      return 1.85;
    case "wildhowl":
      return 1.8;
    case "infernyx":
      return 1.78;
    case "pebblit":
    case "sapfang":
      return 1.72;
    case "sporemaw":
      return 1.66;
    case "grumbear":
      return 1.65;
    case "ramblewool":
      return 1.62;
    case "tideback":
      return 1.56;
    case "tuskip":
      return 1.54;
    case "briarstag":
      return 1.48;
    case "nighttalon":
    case "hollowoot":
      return 1.46;
    case "glaivewing":
      return 1.42;
    case "barklynx":
      return 1.40;
    case "nappaw":
      return 1.38;
    case "brambloon":
    case "fernwhisk":
      return 1.36;
    case "flarefang":
      return 1.32;
    case "thornkin":
      return 1.3;
    case "trailbound":
      return 1.28;
    case "gritclaw":
      return 1.24;
    case "knuckrill":
    case "saplet":
      return 1.22;
    case "dewshell":
      return 1.18;
    case "screechwing":
      return 1.16;
    case "velvetail":
    case "scuttlet":
      return 1.08;
    case "snapbud":
      return 0.98;
    case "emberfox":
      return 0.96;
    case "kelpup":
    case "barkit":
      return 0.94;
    case "galeblade":
      return 0.92;
    case "pipwool":
    case "loomcap":
      return 0.90;
    case "burrpup":
    case "wicklet":
      return 0.88;
    case "twigkin":
      return 0.86;
    case "dunecko":
      return 0.84;
    case "gullpip":
    case "gliderin":
      return 0.80;
    case "voltkit":
    case "inklet":
      return 0.78;
    case "prismite":
    case "mothwick":
      return 0.76;
    case "glimstar":
    case "wispoot":
      return 0.74;
    case "puffowl":
    case "mallowbun":
      return 0.72;
    case "cheeknut":
      return 0.68;
    default:
      return 1.0;
  }
}

export interface ActorActionOptions {
  tackle?: TackleRecovery;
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
let contactShadowUmbraCache: THREE.CanvasTexture | null = null;
let contactShadowPenumbraCache: THREE.CanvasTexture | null = null;

/** Tight darker umbra core directly beneath paws & boots (cool deep-forest #101d13) */
function getContactShadowUmbraTexture(): THREE.CanvasTexture {
  if (contactShadowUmbraCache) return contactShadowUmbraCache;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, r * 0.04, r, r, r * 0.94);
  g.addColorStop(0.0, "rgba(16, 29, 19, 0.94)");
  g.addColorStop(0.38, "rgba(16, 29, 19, 0.72)");
  g.addColorStop(0.7, "rgba(16, 29, 19, 0.22)");
  g.addColorStop(1.0, "rgba(16, 29, 19, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  contactShadowUmbraCache = tex;
  return tex;
}

/** Wider feathered ambient AO penumbra skirt around the actor's ground footprint (#101d13) */
function getContactShadowPenumbraTexture(): THREE.CanvasTexture {
  if (contactShadowPenumbraCache) return contactShadowPenumbraCache;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, r * 0.1, r, r, r * 0.98);
  g.addColorStop(0.0, "rgba(16, 29, 19, 0.52)");
  g.addColorStop(0.45, "rgba(16, 29, 19, 0.30)");
  g.addColorStop(0.78, "rgba(16, 29, 19, 0.09)");
  g.addColorStop(1.0, "rgba(16, 29, 19, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  contactShadowPenumbraCache = tex;
  return tex;
}

function loadTemplate(url: string): Promise<CachedTemplate> {
  let cached = templateCache.get(url);
  if (!cached) {
    const priority = /player_|tamer/.test(url) ? 0 : 1;
    cached = (async () => {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`Failed to fetch ${url}: ${resp.status}`);
      const buffer = await resp.arrayBuffer();
      return enqueueGlbDecode(async () => {
        const gltf = await loader.parseAsync(buffer, "");
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const box = computeFastBindBox(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        return { scene: root, size, center, minY: box.min.y };
      }, priority);
    })();
    templateCache.set(url, cached);
  }
  return cached;
}

interface FacialEyeSpec {
  /** Left eye surface center in head-bone local space (+X fwd, +Y up, -Z left) */
  lx: number;
  ly: number;
  lz: number;
  /** Eye width and height radii in unscaled GLB space */
  rx: number;
  ry: number;
  /** Outward surface normal at the left eye in head-bone local space */
  lnx: number;
  lny: number;
  lnz: number;
  /** Species-matched brow fur / skin / bark / stone color */
  lidColor: string;
  /** Subtle lower-cheek fur / skin tint for organic closed-lid blending */
  cheekColor?: string;
  /** Subtle closed-lid lash crease color */
  lashColor: string;
  /** Catchlight specular dot radius multiplier */
  glintScale?: number;
}

/** Exact eye coordinates & brow colors measured from each single-mesh Ink Studio GLB */
const FACIAL_EYE_SPECS: Record<string, FacialEyeSpec> = {
  emberfox: {
    lx: 0.254,
    ly: 0.181,
    lz: -0.126,
    rx: 0.076,
    ry: 0.068,
    lnx: 0.77,
    lny: 0.03,
    lnz: -0.64,
    lidColor: "#8b4220",
    cheekColor: "#a07650",
    lashColor: "#281108",
  },
  dewshell: {
    lx: 0.314,
    ly: 0.319,
    lz: -0.151,
    rx: 0.064,
    ry: 0.069,
    lnx: 0.89,
    lny: 0.09,
    lnz: -0.44,
    lidColor: "#267f71",
    cheekColor: "#329182",
    lashColor: "#11312b",
  },
  voltkit: {
    lx: 0.295,
    ly: 0.235,
    lz: -0.176,
    rx: 0.064,
    ry: 0.074,
    lnx: 0.91,
    lny: 0.11,
    lnz: -0.39,
    lidColor: "#b87d1a",
    cheekColor: "#c89028",
    lashColor: "#2d1a07",
  },
  twigkin: {
    lx: 0.287,
    ly: 0.197,
    lz: -0.192,
    rx: 0.058,
    ry: 0.062,
    lnx: 0.9,
    lny: 0.1,
    lnz: -0.42,
    lidColor: "#4b2618",
    cheekColor: "#583020",
    lashColor: "#1d0e09",
  },
  puffowl: {
    lx: 0.365,
    ly: 0.129,
    lz: -0.138,
    rx: 0.076,
    ry: 0.086,
    lnx: 1.0,
    lny: 0.0,
    lnz: 0.02,
    lidColor: "#3f2722",
    cheekColor: "#543830",
    lashColor: "#190f0d",
  },
  pebblit: {
    lx: 0.323,
    ly: 0.207,
    lz: -0.188,
    rx: 0.084,
    ry: 0.070,
    lnx: 0.82,
    lny: 0.31,
    lnz: -0.49,
    lidColor: "#4a5c6e",
    cheekColor: "#566a7c",
    lashColor: "#1d252e",
  },
  briarstag: {
    lx: 0.304,
    ly: 0.19,
    lz: -0.145,
    rx: 0.056,
    ry: 0.060,
    lnx: 0.53,
    lny: 0.11,
    lnz: -0.84,
    lidColor: "#6c6356",
    cheekColor: "#7a7062",
    lashColor: "#241f1a",
  },
  cheeknut: {
    lx: 0.323,
    ly: 0.274,
    lz: -0.149,
    rx: 0.074,
    ry: 0.086,
    lnx: 0.99,
    lny: 0.02,
    lnz: -0.08,
    lidColor: "#c89566",
    cheekColor: "#efe0c4",
    lashColor: "#331b12",
  },
  pipwool: {
    lx: 0.284,
    ly: 0.120,
    lz: -0.149,
    rx: 0.071,
    ry: 0.079,
    lnx: 0.86,
    lny: 0.12,
    lnz: -0.50,
    lidColor: "#e6b992",
    cheekColor: "#f0c8a4",
    lashColor: "#3d2219",
  },
  // nappaw intentionally omitted: eyes are peacefully closed by design
  burrpup: {
    lx: 0.266,
    ly: 0.230,
    lz: -0.122,
    rx: 0.066,
    ry: 0.078,
    lnx: 0.96,
    lny: 0.02,
    lnz: -0.26,
    lidColor: "#8f4e28",
    cheekColor: "#c99668",
    lashColor: "#2b160d",
  },
  mallowbun: {
    lx: 0.282,
    ly: 0.272,
    lz: -0.115,
    rx: 0.066,
    ry: 0.083,
    lnx: 0.94,
    lny: 0.16,
    lnz: -0.31,
    lidColor: "#f0dec6",
    cheekColor: "#f5c2b2",
    lashColor: "#421e19",
  },
  gritclaw: {
    lx: 0.203,
    ly: 0.107,
    lz: -0.074,
    rx: 0.046,
    ry: 0.026,
    lnx: 0.90,
    lny: 0.03,
    lnz: -0.43,
    lidColor: "#302329",
    cheekColor: "#cabcb0",
    lashColor: "#140b12",
  },
  brimhorn: {
    lx: 0.347,
    ly: -0.071,
    lz: -0.143,
    rx: 0.056,
    ry: 0.034,
    lnx: 0.64,
    lny: 0.24,
    lnz: -0.73,
    lidColor: "#3d261d",
    cheekColor: "#4d3228",
    lashColor: "#1b0c07",
  },
  galeblade: {
    lx: 0.143,
    ly: 0.076,
    lz: -0.085,
    rx: 0.054,
    ry: 0.025,
    lnx: 0.56,
    lny: -0.12,
    lnz: -0.82,
    lidColor: "#2e6b36",
    cheekColor: "#c8bfa6",
    lashColor: "#132821",
  },
  tamer: {
    lx: 0.211,
    ly: 0.17,
    lz: -0.1,
    rx: 0.044,
    ry: 0.028,
    lnx: 0.91,
    lny: 0.08,
    lnz: -0.42,
    lidColor: "#b87654",
    cheekColor: "#c58664",
    lashColor: "#2d1a12",
    glintScale: 0.17,
  },
};

function speciesKeyFromUrl(url: string): string | null {
  const m = /\/([a-z0-9_-]+)\.glb(?:$|\?)/i.exec(url);
  if (!m) return null;
  const k = m[1].toLowerCase();
  if (k === "player_boy" || k === "player_girl") return "tamer";
  return k;
}

export interface BlinkDebugState {
  blinkClosed: number;
  hasEyelids: boolean;
  shaderBlink: boolean;
  hasCatchlights: boolean;
  lidVisible: boolean;
  lidRotX: number;
  lidSweep: number;
  speciesKey: string | null;
}

export type MeleeStepKind = "launch" | "stride" | "skid";

export interface MeleeStrikeOptions {
  tackle?: TackleRecovery;
  homePos: THREE.Vector3;
  targetPos: THREE.Vector3;
  kind: MeleeKind;
  targetRadius?: number;
  flankSign?: 1 | -1;
  onStep?: (pos: THREE.Vector3, intensity: number, stepKind: MeleeStepKind) => void;
  onSubHit?: (beat: 1 | 2) => void;
  onImpact?: () => void;
  onComplete?: () => void;
}

// The game and VfxLab pass the actor's position to the charge just before playAction.
const chargedStrikes = new WeakMap<THREE.Vector3, MeleeStrikeOptions>();

export function prepareMeleeStrike(options: MeleeStrikeOptions) {
  chargedStrikes.set(options.homePos, options);
}

export interface CreatureActor {
  anchor: THREE.Group;
  motionRoot: THREE.Group;
  rigKind: ActorRigKind;
  targetHeight: number;
  readonly contactRadius: number;
  setLocomotion: (state: ActorLocomotion) => void;
  setMood: (mood: "inkwellDusk" | "sunlitMeadow" | "slateStudio") => void;
  playAction: (type: ActorActionType, opts?: ActorActionOptions) => void;
  playMeleeStrike: (opts: MeleeStrikeOptions) => void;
  cancelMelee: () => void;
  isMeleeActive: () => boolean;
  setCaptured: (captured: boolean) => void;
  setCloakAccent: (hex: string) => void;
  setHighlight: (active: boolean) => void;
  setBlinkForQa: (value: number | null) => void;
  getBlinkDebugState: () => BlinkDebugState;
  getWorldCenter: (out?: THREE.Vector3) => THREE.Vector3;
  getCastOrigin: (out?: THREE.Vector3) => THREE.Vector3;
  consumeStep: () => boolean;
  update: (dt: number, elapsed: number, rawDt?: number) => void;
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

  const rig = opts.rigKind;
  const isQuad = rig === "quadruped" || rig === "stag";

  const scale = tpl.size.y > 0.01 ? targetHeight / tpl.size.y : 1;
  const halfW = tpl.size.x * scale * 0.5;
  const halfD = tpl.size.z * scale * 0.5;
  const contactRadius = THREE.MathUtils.clamp(
    isQuad
      ? Math.min(Math.max(halfW * 0.95, halfD * 0.56), targetHeight * 0.56)
      : Math.max(halfW * 0.85, halfD * 0.72),
    0.32,
    0.85,
  );
  // Tiny turf-seat offset removes bind-pose bounding-box float so paws & boots sit flush on terrain
  const turfSeat = targetHeight * (isQuad ? 0.022 : rig === "tamer" ? 0.012 : 0.016);
  model.scale.setScalar(scale);
  model.position.set(
    -tpl.center.x * scale,
    -tpl.minY * scale - turfSeat,
    -tpl.center.z * scale,
  );

  const bones = new Map<string, BoneRef>();
  const flashStrength = { value: 0 };
  const flashTint = { value: new THREE.Color() };
  const blinkUniform = { value: 0 };
  const glintAliveUniform = { value: 1 };
  const clonedMaterials: THREE.MeshStandardMaterial[] = [];
  const emissiveMaterials: { mat: THREE.MeshStandardMaterial; baseIntensity: number }[] = [];
  const eyeMeshes: { mesh: THREE.Object3D; baseScaleY: number }[] = [];

  const speciesKey = speciesKeyFromUrl(url);
  const eyeSpec = speciesKey ? FACIAL_EYE_SPECS[speciesKey] ?? null : null;

  // First pass: register all bind-pose bones & ensure exact bind-pose world matrices before computing shader eye maps
  model.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      const b = obj as THREE.Bone;
      bones.set(b.name, {
        bone: b,
        pos: b.position.clone(),
        quat: b.quaternion.clone(),
      });
    }
  });
  model.updateMatrixWorld(true);
  const headBoneRef = bones.get("head");
  const hasShaderBlink = Boolean(eyeSpec && headBoneRef);

  const upVec = new THREE.Vector3(0, 1, 0);
  const buildEyeInvMatrix = (
    mesh: THREE.Mesh,
    spec: FacialEyeSpec,
    headBone: THREE.Bone,
    side: -1 | 1,
  ): THREE.Matrix4 => {
    // Convert head-bone bind-pose eye ellipse directly into mesh bind-pose local space!
    // Vertices in the vertex shader (`position`) stay 100% locked to this space through all head rotations & skinning.
    const headInMesh = mesh.matrixWorld.clone().invert().multiply(headBone.matrixWorld);
    const zAxis = new THREE.Vector3(
      spec.lnx,
      spec.lny,
      side < 0 ? -Math.abs(spec.lnz) : Math.abs(spec.lnz),
    ).normalize();
    const xAxis = new THREE.Vector3().crossVectors(upVec, zAxis).normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
    const depth = Math.max(spec.rx, spec.ry) * 1.15;
    const eyeInHead = new THREE.Matrix4().makeBasis(
      xAxis.clone().multiplyScalar(spec.rx * 1.24),
      yAxis.clone().multiplyScalar(spec.ry * 1.24),
      zAxis.clone().multiplyScalar(depth),
    );
    eyeInHead.setPosition(
      spec.lx,
      spec.ly,
      side < 0 ? -Math.abs(spec.lz) : Math.abs(spec.lz),
    );
    return headInMesh.multiply(eyeInHead).invert();
  };

  const lidColorUniform = {
    value: new THREE.Color(eyeSpec?.lidColor ?? "#8b4220"),
  };
  const cheekColorUniform = {
    value: new THREE.Color(eyeSpec?.cheekColor ?? eyeSpec?.lidColor ?? "#a07650"),
  };
  const lashColorUniform = {
    value: new THREE.Color(eyeSpec?.lashColor ?? "#281108"),
  };

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh || (obj as THREE.SkinnedMesh).isSkinnedMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const isEyeMesh = /eye|lid/i.test(mesh.name);
      const isGlossPart = /eye|crystal|gem|claw|horn|shell|lantern|glass/i.test(mesh.name);
      if (isEyeMesh) {
        eyeMeshes.push({ mesh, baseScaleY: mesh.scale.y });
      }
      if (!mesh.geometry.boundingBox) {
        mesh.geometry.computeBoundingBox();
      }
      const geoBox = mesh.geometry.boundingBox;
      const bindMinYUniform = { value: geoBox ? geoBox.min.y : 0 };
      const bindHeightUniform = {
        value: geoBox ? Math.max(0.01, geoBox.max.y - geoBox.min.y) : 1.0,
      };
      const eyeInvMatL =
        eyeSpec && headBoneRef
          ? buildEyeInvMatrix(mesh, eyeSpec, headBoneRef.bone, -1)
          : new THREE.Matrix4();
      const eyeInvMatR =
        eyeSpec && headBoneRef
          ? buildEyeInvMatrix(mesh, eyeSpec, headBoneRef.bone, 1)
          : new THREE.Matrix4();
      const hasEyeBlinkUniform = { value: eyeSpec && headBoneRef ? 1.0 : 0.0 };
      const eyeInvLUniform = { value: eyeInvMatL };
      const eyeInvRUniform = { value: eyeInvMatR };

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        if (!m) return m;
        const c = m.clone() as THREE.MeshStandardMaterial;
        clonedMaterials.push(c);
        const hadMap = Boolean(c.emissiveMap);
        if (hadMap) {
          c.emissive = new THREE.Color(0xffffff);
          c.emissiveIntensity = 1.45;
          emissiveMaterials.push({ mat: c, baseIntensity: 1.45 });
        }
        // Calibrate PBR response: glossy eyes/claws/crystals/shells catch vivid sky catchlights
        // while painted fur stays velvety with rich daylight contrast and warm silhouette readability.
        let isGlossyMat = isGlossPart;
        if (c.isMeshStandardMaterial) {
          isGlossyMat = isGlossPart || c.roughness < 0.45 || c.metalness > 0.22;
          if (isEyeMesh) {
            c.envMapIntensity = 1.55;
            if (!c.roughnessMap) c.roughness = Math.min(c.roughness, 0.22);
          } else if (isGlossyMat) {
            c.envMapIntensity = 1.28;
          } else {
            c.envMapIntensity = 0.54;
            if (!c.roughnessMap) c.roughness = Math.max(c.roughness, 0.72);
          }
        }
        const furDetailScaleUniform = {
          value: isEyeMesh || isGlossyMat ? 0.0 : rig === "tamer" ? 0.35 : 1.0,
        };
        // Zero-protrusion shader-based feathered eyelid blink + flush cornea catchlights +
        // velvety directional fur micro-detail & backlit rim + hit flash!
        c.customProgramCacheKey = () => "actor-hit-rim-v3";
        c.onBeforeCompile = (shader) => {
          shader.uniforms.hitStrength = flashStrength;
          shader.uniforms.hitTint = flashTint;
          shader.uniforms.uBlink = blinkUniform;
          shader.uniforms.uHasEyeBlink = hasEyeBlinkUniform;
          shader.uniforms.uEyeInvMatL = eyeInvLUniform;
          shader.uniforms.uEyeInvMatR = eyeInvRUniform;
          shader.uniforms.uLidColor = lidColorUniform;
          shader.uniforms.uCheekColor = cheekColorUniform;
          shader.uniforms.uLashColor = lashColorUniform;
          shader.uniforms.uGlintAlive = glintAliveUniform;
          shader.uniforms.uBindMinY = bindMinYUniform;
          shader.uniforms.uBindHeight = bindHeightUniform;
          shader.uniforms.uFurDetailScale = furDetailScaleUniform;

          shader.vertexShader = shader.vertexShader
            .replace(
              "#include <common>",
              `#include <common>
               varying vec3 vBindPos;
               varying vec3 vBindNormal;`,
            )
            .replace(
              "#include <begin_vertex>",
              `#include <begin_vertex>
               vBindPos = position;
               vBindNormal = normalize(normal);`,
            );

          shader.fragmentShader =
            `uniform float hitStrength;
             uniform vec3 hitTint;
             uniform float uBlink;
             uniform float uHasEyeBlink;
             uniform mat4 uEyeInvMatL;
             uniform mat4 uEyeInvMatR;
             uniform vec3 uLidColor;
             uniform vec3 uCheekColor;
             uniform vec3 uLashColor;
             uniform float uGlintAlive;
             uniform float uBindMinY;
             uniform float uBindHeight;
             uniform float uFurDetailScale;
             varying vec3 vBindPos;
             varying vec3 vBindNormal;

             struct ShaderEyeEval {
               float lidCover;
               float lashLine;
               float glintWeight;
               float vGrad;
               float radial;
               float lidStroke;
               float creaseAo;
             };

             // Zero-protrusion stylized eyelid closure with feathered outer perimeter (r in [0.74, 1.06])
             // + directional brushstroke fur variation + flush cornea catchlights directly on face mesh!
             ShaderEyeEval evalShaderEye(mat4 invMat, float blink) {
               ShaderEyeEval res;
               res.lidCover = 0.0;
               res.lashLine = 0.0;
               res.glintWeight = 0.0;
               res.vGrad = 0.5;
               res.radial = 2.0;
               res.lidStroke = 0.0;
               res.creaseAo = 0.0;

               vec3 p = (invMat * vec4(vBindPos, 1.0)).xyz;
               float r2 = p.x * p.x + p.y * p.y;
               if (r2 > 1.56 || p.z < -0.72 || p.z > 0.85) {
                 return res;
               }
               float r = sqrt(r2);
               res.radial = r;
               float frontMask = smoothstep(-0.68, -0.32, p.z) * (1.0 - smoothstep(0.55, 0.85, p.z));

               // Organic fur-tuft feathered perimeter across r in [0.74, 1.06] so lid melts into real cheek & brow fur
               float ang = atan(p.y, p.x);
               float furEdgeJitter =
                 0.024 * sin(ang * 9.0 + vBindPos.x * 36.0) +
                 0.014 * cos(ang * 13.0 - vBindPos.y * 42.0);
               float featheredMask = (1.0 - smoothstep(0.74, 1.06, r + furEdgeJitter)) * frontMask;
               float lashSocketMask = (1.0 - smoothstep(0.88, 1.12, r)) * frontMask;

               res.vGrad = clamp(p.y * 0.5 + 0.5, 0.0, 1.0);

               // Soft velvety low-frequency painterly brushstroke warmth across closed lid (zero parallel striping!)
               float archY = p.y - 0.16 * p.x * p.x;
               float softGlowA = sin(archY * 4.2 + p.x * 2.6);
               float softGlowB = cos(p.x * 5.5 - archY * 3.1 + sin(p.x * 2.4) * 0.6);
               res.lidStroke = (softGlowA * 0.62 + softGlowB * 0.38) * 0.30;

               if (blink > 0.005) {
                 float creaseV = -0.38 + 0.20 * p.x * p.x;
                 float upperEdge = mix(1.22, creaseV - 0.025, blink);
                 float lowerBlink = smoothstep(0.18, 1.0, blink);
                 float lowerEdge = mix(-1.22, creaseV + 0.035, lowerBlink);

                 float upperCover = smoothstep(upperEdge - 0.045, upperEdge + 0.045, p.y);
                 float lowerCover = 1.0 - smoothstep(lowerEdge - 0.045, lowerEdge + 0.045, p.y);
                 float rawCover = clamp(upperCover + lowerCover, 0.0, 1.0);
                 float activeBlink = smoothstep(0.005, 0.04, blink);
                 res.lidCover = featheredMask * rawCover * activeBlink;

                 float dLash = abs(p.y - (upperEdge + 0.02));
                 float lashSpan = 1.0 - smoothstep(0.60, 0.94, abs(p.x));
                 res.lashLine = (1.0 - smoothstep(0.030, 0.105, dLash)) * lashSpan * lashSocketMask * smoothstep(0.08, 0.34, blink);
                 float creaseBand = (1.0 - smoothstep(0.04, 0.28, dLash)) * smoothstep(0.02, 0.14, p.y - upperEdge);
                 res.creaseAo = creaseBand * lashSpan * featheredMask * smoothstep(0.15, 0.65, blink);
               }

               if (res.lidCover < 0.92 && p.z > -0.35) {
                 vec2 dMain = (p.xy - vec2(-0.20, 0.23)) / vec2(0.17, 0.19);
                 float mainDot = 1.0 - smoothstep(0.58, 1.0, length(dMain));
                 vec2 dSub = (p.xy - vec2(0.21, -0.20)) / vec2(0.085, 0.085);
                 float subDot = (1.0 - smoothstep(0.55, 1.0, length(dSub))) * 0.58;
                 res.glintWeight = clamp(mainDot + subDot, 0.0, 1.0) * frontMask * (1.0 - res.lidCover) * (1.0 - res.lashLine);
               }

               return res;
             }\n` +
            shader.fragmentShader
              .replace(
                "#include <map_fragment>",
                `diffuseColor.rgb = mix(diffuseColor.rgb, hitTint, .36 * hitStrength);
                 #include <map_fragment>`,
              )
              .replace(
                "#include <color_fragment>",
                `#include <color_fragment>
                 float eyeLidSuppress = 0.0;
                 float eyeGlintWeight = 0.0;
                 if (uHasEyeBlink > 0.5) {
                   ShaderEyeEval eyeL = evalShaderEye(uEyeInvMatL, uBlink);
                   ShaderEyeEval eyeR = evalShaderEye(uEyeInvMatR, uBlink);
                   bool useLeft = eyeL.lidCover >= eyeR.lidCover;
                   float lidCover = max(eyeL.lidCover, eyeR.lidCover);
                   float lashLine = max(eyeL.lashLine, eyeR.lashLine);
                   eyeGlintWeight = max(eyeL.glintWeight, eyeR.glintWeight);
                   float vGrad = useLeft ? eyeL.vGrad : eyeR.vGrad;
                   float eyeRadial = useLeft ? eyeL.radial : eyeR.radial;
                   float lidStroke = useLeft ? eyeL.lidStroke : eyeR.lidStroke;
                   float creaseAo = max(eyeL.creaseAo, eyeR.creaseAo);
                   if (lidCover > 0.001 || lashLine > 0.001) {
                     // Velvety painterly warmth across closed lid + soft cheek harmony (no fine parallel lines!)
                     vec3 lidBase = mix(uCheekColor, uLidColor, smoothstep(0.14, 0.64, vGrad));
                     float browShade = mix(0.89, 1.07, smoothstep(0.24, 0.90, vGrad));
                     vec3 paintedLid = lidBase * browShade;
                     paintedLid *= 1.0 + lidStroke * 0.045;
                     paintedLid += vec3(0.032, 0.019, 0.008) * max(0.0, lidStroke) * (0.45 + 0.55 * vGrad);
                     paintedLid *= mix(1.0, 0.80, creaseAo * 0.55);
                     // Softly blend outer lid rim tones into underlying painted brow & cream-cheek fur
                     float rimHarmony = smoothstep(0.56, 0.96, eyeRadial) * 0.36;
                     vec3 harmonizedLid = mix(paintedLid, diffuseColor.rgb * 0.96 + paintedLid * 0.08, rimHarmony);
                     diffuseColor.rgb = mix(diffuseColor.rgb, harmonizedLid, lidCover);
                     diffuseColor.rgb = mix(diffuseColor.rgb, uLashColor, lashLine * 0.94);
                     eyeLidSuppress = clamp(max(lidCover, lashLine), 0.0, 1.0);
                   }
                 }
                 // Subtle painted fur-tuft micro-albedo variation + cool micro-AO along paw/toe creases & lower folds
                 float furNormY = clamp((vBindPos.y - uBindMinY) / max(0.01, uBindHeight), 0.0, 1.0);
                 float furTuftA = sin(vBindPos.x * 64.0 + sin(vBindPos.y * 44.0 + vBindPos.z * 38.0) * 1.45);
                 float furTuftB = sin(vBindPos.y * 108.0 - vBindPos.x * 52.0 + vBindPos.z * 74.0);
                 float furTuft = furTuftA * 0.58 + furTuftB * 0.42;
                 if (uFurDetailScale > 0.01) {
                   float furLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
                   float furMask = uFurDetailScale * (1.0 - eyeLidSuppress * 0.98) * smoothstep(0.04, 0.22, furLuma);
                   vec3 furHighlight = mix(vec3(0.95, 0.93, 0.92), vec3(1.06, 1.03, 0.98), furTuft * 0.5 + 0.5);
                   diffuseColor.rgb *= mix(vec3(1.0), furHighlight, furMask * 0.62);

                   float downFold = smoothstep(0.18, -0.58, vBindNormal.y);
                   float pawZone = 1.0 - smoothstep(0.06, 0.24, furNormY);
                   float toeCrease = pawZone * (0.45 + 0.55 * smoothstep(-0.25, 0.65, -furTuftB));
                   float foldCrease = downFold * (0.50 + 0.50 * smoothstep(-0.20, 0.65, -furTuftA));
                   float microAo = clamp(max(foldCrease * 0.58, toeCrease * 0.68), 0.0, 0.72) * furMask;
                   diffuseColor.rgb *= mix(vec3(1.0), vec3(0.84, 0.87, 0.94), microAo * 0.42);
                 }`,
              )
              .replace(
                "#include <roughnessmap_fragment>",
                `#include <roughnessmap_fragment>
                 if (eyeLidSuppress > 0.001) {
                   roughnessFactor = mix(roughnessFactor, 0.88, eyeLidSuppress);
                 }`,
              )
              .replace(
                "#include <emissivemap_fragment>",
                `#include <emissivemap_fragment>
                 totalEmissiveRadiance *= (1.0 - eyeLidSuppress);
                 if (eyeGlintWeight > 0.001) {
                   totalEmissiveRadiance += vec3(1.12, 1.10, 1.02) * eyeGlintWeight * uGlintAlive * 0.72;
                 }
                 float hitEdge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
                 float detail = dot(diffuseColor.rgb, vec3(.299, .587, .114));
                 float rim = smoothstep(.08, .78, hitEdge);
                 float warmRim = smoothstep(.46, .92, hitEdge) * (0.45 + 0.55 * max(normal.y, 0.0));
                 totalEmissiveRadiance += vec3(0.062, 0.052, 0.036) * warmRim * (0.4 + 0.6 * sqrt(detail));
                 if (uFurDetailScale > 0.01) {
                   // Soft warm golden backlit velvety rim on cheek fluff, chest ruff & tail flame tips
                   float velvetMask = uFurDetailScale * smoothstep(0.45, 0.78, roughnessFactor) * (1.0 - eyeLidSuppress);
                   float tuftSheen = 0.76 + 0.24 * sin(vBindPos.x * 78.0 + vBindPos.y * 56.0 + vBindPos.z * 68.0);
                   float fluffWeight = smoothstep(0.18, 0.68, detail) * smoothstep(0.14, 0.34, furNormY);
                   float velvetEdge = smoothstep(0.34, 0.86, hitEdge) * (0.40 + 0.60 * max(normal.y, 0.0));
                   vec3 velvetGold = mix(vec3(0.072, 0.056, 0.030), diffuseColor.rgb * vec3(0.16, 0.125, 0.072) + vec3(0.028, 0.020, 0.010), 0.60);
                   totalEmissiveRadiance += velvetGold * velvetEdge * velvetMask * tuftSheen * (0.35 + 0.65 * fluffWeight);
                 }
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
  });

  // Note: intentionally NO per-actor THREE.PointLight here — adding/removing/hiding
  // dynamic PointLights changes Three.js's global numPointLights and triggers multi-second
  // synchronous full-scene shader recompilation freezes! Eye/accent glow is handled in-shader
  // via actor-hit-rim-v3 + emissive maps at zero scene-light cost.

  // Dual-layered rich soft AO contact shadow — lives in anchor (outside motionRoot) so it stays planted on terrain!
  // Layer 1: wider feathered ambient penumbra; Layer 2: tight darker umbra core directly under paws/boots.
  const contactShadowGeo = new THREE.PlaneGeometry(1, 1);
  contactShadowGeo.rotateX(-Math.PI / 2);

  const penumbraMat = new THREE.MeshBasicMaterial({
    map: getContactShadowPenumbraTexture(),
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const penumbraShadow = new THREE.Mesh(contactShadowGeo, penumbraMat);
  penumbraShadow.position.y = 0.012;
  penumbraShadow.renderOrder = 1;

  const umbraMat = new THREE.MeshBasicMaterial({
    map: getContactShadowUmbraTexture(),
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const umbraShadow = new THREE.Mesh(contactShadowGeo, umbraMat);
  umbraShadow.position.y = 0.018;
  umbraShadow.renderOrder = 2;

  const shadowBaseW = targetHeight * (isQuad ? 0.92 : rig === "ent" ? 0.8 : 0.7);
  const shadowBaseD = targetHeight * (isQuad ? 1.24 : rig === "ent" ? 0.8 : 0.7);
  penumbraShadow.scale.set(shadowBaseW * 1.34, 1, shadowBaseD * 1.34);
  umbraShadow.scale.set(shadowBaseW * 0.74, 1, shadowBaseD * 0.74);
  anchor.add(penumbraShadow, umbraShadow);

  // Quadruped individual 4-paw contact shadow footprints (FL, FR, BL, BR) for crisp daylight & slope grounding
  let pawShadowMat: THREE.MeshBasicMaterial | null = null;
  let pawShadowFL: THREE.Mesh | null = null;
  let pawShadowFR: THREE.Mesh | null = null;
  let pawShadowBL: THREE.Mesh | null = null;
  let pawShadowBR: THREE.Mesh | null = null;
  if (isQuad) {
    pawShadowMat = new THREE.MeshBasicMaterial({
      map: getContactShadowUmbraTexture(),
      transparent: true,
      opacity: 0.60,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const makePawDisc = (px: number, pz: number, sx: number, sz: number) => {
      const m = new THREE.Mesh(contactShadowGeo, pawShadowMat!);
      m.position.set(px, 0.022, pz);
      m.scale.set(sx, 1, sz);
      m.renderOrder = 2;
      return m;
    };
    const halfW = targetHeight * 0.16;
    const frontZ = targetHeight * 0.30;
    const hindZ = -targetHeight * 0.31;
    pawShadowFL = makePawDisc(halfW, frontZ, shadowBaseW * 0.27, shadowBaseD * 0.21);
    pawShadowFR = makePawDisc(-halfW, frontZ, shadowBaseW * 0.27, shadowBaseD * 0.21);
    pawShadowBL = makePawDisc(halfW, hindZ, shadowBaseW * 0.28, shadowBaseD * 0.22);
    pawShadowBR = makePawDisc(-halfW, hindZ, shadowBaseW * 0.28, shadowBaseD * 0.22);

    anchor.add(pawShadowFL, pawShadowFR, pawShadowBL, pawShadowBR);
  }

  let currentMood: "inkwellDusk" | "sunlitMeadow" | "slateStudio" = "inkwellDusk";
  let moodShadowOpacity = 0.58;
  function setMood(mood: "inkwellDusk" | "sunlitMeadow" | "slateStudio") {
    currentMood = mood;
    moodShadowOpacity =
      mood === "sunlitMeadow" ? 0.74 : mood === "slateStudio" ? 0.64 : 0.58;
  }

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
  highlightRing.renderOrder = 2;
  anchor.add(highlightRing);

  // Subtle colored scarf/cloak tint for Tamer profile identity without muddying skin tones
  function setCloakAccent(hex: string) {
    if (opts.rigKind !== "tamer") return;
    const tint = new THREE.Color(hex).lerp(new THREE.Color("#ffffff"), 0.86);
    for (const m of clonedMaterials) {
      m.color.copy(tint);
    }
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
  let strideBlend = 0;
  let accelLean = 0;
  let decelSettle = 0;
  let turnSmooth = 0;
  let bankRoll = 0;
  let gaitPhase = Math.random() * Math.PI * 2;
  let lastStepIndex = Math.floor((gaitPhase + 0.12) / PI);
  let stepPending = false;
  let wasIdle = true;
  let gallop = 0;
  let air = 0;
  let rise = 0;
  let wasAirborne = false;
  let lastAirVel = 0;
  let landImpact = 1.0;
  let landingAge = 1;
  let moving = 0;
  let legReturnBlend = 0;
  let groundPitch = 0;
  let groundRoll = 0;
  let pawOffFL = 0;
  let pawOffFR = 0;
  let pawOffBL = 0;
  let pawOffBR = 0;
  let pawYFL = 0;
  let pawYFR = 0;
  let pawYBL = 0;
  let pawYBR = 0;
  let frontPairRoll = 0;
  let hindPairRoll = 0;
  let pairGroundPitch = 0;
  let battleStance = 0;
  // Smoothed pose channels so idle <-> walk <-> sprint <-> jump <-> land <-> battle never snap
  let poseX = 0,
    poseY = 0,
    poseZ = 0;
  let posePitch = 0,
    poseYaw = 0,
    poseRoll = 0;
  let poseSx = 1,
    poseSy = 1,
    poseSz = 1;
  let poseHeadPitch = 0,
    poseHeadYaw = 0,
    poseHeadRoll = 0;

  // Organic living micro-motion state (randomized per actor so creatures never sync up!)
  const lifeSeed = Math.random() * Math.PI * 2;
  const forearmRRef = bones.get("forearmR");
  const restArmOut = forearmRRef
    ? clamp(
        Math.atan2(
          Math.abs(forearmRRef.pos.z),
          Math.max(0.05, Math.abs(forearmRRef.pos.y)),
        ),
        0.24,
        0.64,
      )
    : 0.42;
  let stanceSide = Math.random() < 0.5 ? 1 : -1;
  let stanceShift = stanceSide * (0.65 + Math.random() * 0.35);
  let stanceTimer = 3.2 + Math.random() * 4.5;
  let fidgetTimer = 2.6 + Math.random() * 4.2;
  let fidgetAge = 10;
  let fidgetKind: "shift" | "hop" | "stretch" | "ruffle" = "shift";
  let blinkTimer = 1.4 + Math.random() * 2.8;
  let blinkAge = 1.0;
  let blinkDoublePending = false;
  let qaBlinkOverride: number | null = null;
  let lastBlinkClosed = 0;
  let earTwitchTimer = 2.0 + Math.random() * 3.5;
  let earTwitchAge = 1.0;
  let earTwitchSide = 1;
  let curiosityTimer = 1.5 + Math.random() * 2.6;
  let curiosityYawTarget = 0;
  let curiosityPitchTarget = 0;
  let curiosityRollTarget = 0;
  let curiosityYaw = 0;
  let curiosityPitch = 0;
  let curiosityRoll = 0;

  let action: {
    type: ActorActionType;
    age: number;
    dur: number;
    triggerAt: number;
    castStyle: CastStyle;
    hitStyle: HitStyle;
    tackle?: TackleRecovery;
    heavy: boolean;
    onTrigger?: () => void;
  } | null = null;

  let capturedState = 0;
  let captureTarget = 0;
  const flashHold = 0.045;
  const flashRecovery = 0.095;
  let flashTimer = 0;
  let hitstopTremorAge = 0;

  let highlightTarget = 0;
  let highlightAlpha = 0;

  function pulse(t: number, start: number, peak: number, end: number): number {
    return smoothstep(t, start, peak) * (1 - smoothstep(t, peak, end));
  }

  function spring(t: number, start: number, freq: number, decay: number): number {
    const u = Math.max(0, t - start);
    return sin(freq * u) * exp(-decay * u) * (1 - smoothstep(t, 0.88, 1));
  }

  function shortestAngleDelta(from: number, to: number): number {
    const d = to - from;
    return Math.atan2(sin(d), cos(d));
  }

  function setLocomotion(state: ActorLocomotion) {
    movement = state;
  }

  type Strike = MeleeStrikeOptions & {
    age: number;
    totalDur: number;
    impactAt: number;
    subHit1At: number;
    subHit2At: number;
    subHit1Fired: boolean;
    subHit2Fired: boolean;
    impactFired: boolean;
    startYaw: number;
    targetYaw: number;
    turnBy: number;
    forward: THREE.Vector3;
    right: THREE.Vector3;
    distance: number;
    flankDir: 1 | -1;
    prevX: number;
    prevZ: number;
    gaitPhase: number;
    lastStrideIdx: number;
    cueFlags: number;
    strideLen: number;
  };
  let melee: Strike | null = null;
  const dashCoordTmp = { fwd: 0, lat: 0 };
  const dashCoordA = { fwd: 0, lat: 0 };
  const dashCoordB = { fwd: 0, lat: 0 };
  const meleeResTmp = { lift: 0, legCycle: 0, landBounce: 0 };

  function resetMeleePoseState() {
    poseX = 0;
    poseY = 0;
    poseZ = 0;
    posePitch = 0;
    poseYaw = 0;
    poseRoll = 0;
    poseSx = 1;
    poseSy = 1;
    poseSz = 1;
    poseHeadPitch = 0;
    poseHeadYaw = 0;
    poseHeadRoll = 0;
    motionRoot.position.set(0, 0, 0);
    motionRoot.scale.set(1, 1, 1);
  }

  function meleeTimings(kind: MeleeKind): [number, number, number, number] {
    switch (kind) {
      case "tackle":
        return [TACKLE_END, TACKLE_HIT, -1, -1];
      case "scratch":
        return [1.16, 0.62, 0.48, -1];
      case "quick_dash":
        return [0.98, 0.35, -1, -1];
      case "peck":
        return [1.12, 0.64, 0.38, 0.5];
      case "bite":
        return [1.1, 0.48, -1, -1];
      case "tail_whip":
        return [1.12, 0.5, -1, -1];
      case "body_slam":
        return [1.24, 0.62, -1, -1];
      case "horn_ram":
        return [1.2, 0.56, -1, -1];
      case "pounce":
        return [1.12, 0.48, -1, -1];
      case "uppercut":
        return [1.12, 0.5, -1, -1];
    }
  }

  function playMeleeStrike(options: MeleeStrikeOptions) {
    chargedStrikes.delete(anchor.position);
    if (melee?.tackle || action?.tackle) cancelMelee();
    const homePos = options.homePos.clone();
    const forward = options.targetPos.clone().sub(homePos).setY(0);
    const distance = forward.length();
    const startYaw = anchor.rotation.y;
    if (distance > 1e-4) {
      forward.divideScalar(distance);
    } else {
      forward.set(sin(startYaw), 0, cos(startYaw));
    }
    const right = new THREE.Vector3(forward.z, 0, -forward.x);
    const targetYaw = distance > 1e-4 ? Math.atan2(forward.x, forward.z) : startYaw;
    const [totalDur, impactAt, subHit1At, subHit2At] = meleeTimings(options.kind);
    const strideLen = isQuad
      ? targetHeight * 1.15
      : rig === "owl"
        ? targetHeight * 1.3
        : targetHeight * 0.85;
    melee = {
      ...options,
      homePos,
      startYaw,
      targetYaw,
      turnBy: shortestAngleDelta(startYaw, targetYaw),
      forward,
      right,
      distance,
      flankDir: options.flankSign ?? 1,
      age: 0,
      totalDur,
      impactAt,
      subHit1At,
      subHit2At,
      subHit1Fired: false,
      subHit2Fired: false,
      impactFired: false,
      prevX: homePos.x,
      prevZ: homePos.z,
      gaitPhase: 0,
      lastStrideIdx: 0,
      cueFlags: 0,
      strideLen,
    };
    action = null;
    stepPending = false;
  }

  function cancelMelee() {
    chargedStrikes.delete(anchor.position);
    if (action?.tackle) {
      action.tackle.cancel();
      action = null;
    }
    if (melee) {
      if (melee.tackle) {
        melee.tackle.cancel();
        anchor.position.copy(melee.homePos);
      }
      melee = null;
      resetMeleePoseState();
    }
  }

  function isMeleeActive(): boolean {
    return melee !== null;
  }

  function evalQuickDashCoords(
    tAge: number,
    distance: number,
    flankLat: number,
    passAdvance: number,
    sideSign: number,
    out: { fwd: number; lat: number },
  ) {
    const approachEndFwd = Math.max(0, distance - 0.15);
    const uTurnEndFwd = Math.max(0.1, distance + 0.15);
    if (tAge <= 0.1) {
      const u = clamp(tAge / 0.1, 0, 1);
      out.fwd = -0.08 * smoothstep(u, 0, 1);
      out.lat = 0;
    } else if (tAge <= 0.32) {
      const u = clamp((tAge - 0.1) / 0.22, 0, 1);
      out.fwd = lerp(-0.08, approachEndFwd, u ** 1.15);
      // sin(0.61 * PI) === 0.9409 -> curves wide past 1.0 then seamlessly hands off to 0.94 at 0.32s
      out.lat = sideSign * flankLat * sin(u * PI * 0.61);
    } else if (tAge <= 0.44) {
      const u = clamp((tAge - 0.32) / 0.12, 0, 1);
      out.fwd = lerp(approachEndFwd, passAdvance, u);
      out.lat = sideSign * flankLat * lerp(0.9409, 1.08, smoothstep(u, 0, 1));
    } else if (tAge <= 0.58) {
      const u = clamp((tAge - 0.44) / 0.14, 0, 1);
      out.fwd = lerp(passAdvance, uTurnEndFwd, smoothstep(u, 0.14, 1)) + 0.12 * sin(u * PI);
      out.lat = sideSign * flankLat * lerp(1.08, 0.65, smoothstep(u, 0, 1));
    } else if (tAge <= 0.9) {
      const u = clamp((tAge - 0.58) / 0.32, 0, 1);
      out.fwd = lerp(uTurnEndFwd, 0, smoothstep(u, 0, 1));
      out.lat = sideSign * flankLat * 0.65 * (1 - u) ** 1.25;
    } else {
      out.fwd = 0;
      out.lat = 0;
    }
  }

  function quickDashTangentYaw(
    tAge: number,
    strike: Strike,
    flankLat: number,
    passAdvance: number,
  ): number {
    const eps = 0.008;
    const t0 = clamp(tAge - eps, 0.1, 0.9);
    const t1 = clamp(tAge + eps, 0.1, 0.9);
    evalQuickDashCoords(t0, strike.distance, flankLat, passAdvance, strike.flankDir, dashCoordA);
    evalQuickDashCoords(t1, strike.distance, flankLat, passAdvance, strike.flankDir, dashCoordB);
    const dfwd = dashCoordB.fwd - dashCoordA.fwd;
    const dlat = dashCoordB.lat - dashCoordA.lat;
    const vx = strike.forward.x * dfwd + strike.right.x * dlat;
    const vz = strike.forward.z * dfwd + strike.right.z * dlat;
    if (Math.hypot(vx, vz) > 1e-5) {
      return Math.atan2(vx, vz);
    }
    return strike.targetYaw;
  }

  function poseMelee(strike: Strike, age: number) {
    const { kind, distance } = strike;
    const isOwl = rig === "owl";
    const sumR = contactRadius + (strike.targetRadius ?? 0.46);
    const sideSign = strike.flankDir;

    let fwd = 0;
    let lat = 0;
    let gaitMul = 1.0;
    let allowStrideStep = false;
    let strideIntensity = 0.65;
    let legCycle = 0;
    let landBounce = 0;
    let isGallop = false;
    let isBackpedal = false;

    // Rig & limb expression channels
    let coil = 0;
    let sprint = 0;
    let ramCrunch = 0;
    let recoilPose = 0;
    let brakePose = 0;
    let cockL = 0;
    let slashL = 0;
    let cockR = 0;
    let slashR = 0;
    let dashCock = 0;
    let dashSwipe = 0;
    let owlWingLift = 0;
    let owlFlapAmp = 0;
    let peckJabR = 0;
    let peckJabL = 0;
    let tailWhipYaw = 0;
    let tailWhipPitch = 0;
    let spinFlare = 0;
    let slamTuck = 0;
    let slamSplay = 0;
    let scrapePawR = 0;
    let pounceReach = 0;
    let tailTwitch = 0;
    let upperCockR = 0;
    let upperDriveR = 0;

    // Body pose targets
    let px = 0;
    let py = 0;
    let pz = 0;
    let bPitch = 0;
    let bYaw = 0;
    let bRoll = 0;
    let sx = 1;
    let sy = 1;
    let sz = 1;
    let hPitch = 0;
    let hYaw = 0;
    let hRoll = 0;
    let facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.14);

    // 1) Compute horizontal trajectory (fwd, lat) + facing + pose envelopes
    let ramPre = 0;
    let ramAdvance = 0;
    let strikeAdvance = 0;
    let flankLat = 0;
    let passAdvance = 0;

    if (kind === "tackle") {
      const load = smoothstep(age, 0, 0.155);
      const u = clamp((age - 0.155) / 0.315, 0, 1);
      const plant = pulse(age, 0.535, 0.676, 0.97);
      const release = smoothstep(age, 0.68, 1.08);
      fwd = tackleAdvance(age, distance, sumR, strike.tackle?.room);
      coil = load * (1 - smoothstep(age, 0.155, 0.25));
      sprint = smoothstep(age, 0.155, 0.25) * (1 - smoothstep(age, 0.46, 0.715));
      ramCrunch = pulse(age, 0.432, 0.492, 0.65);
      brakePose = plant;
      legCycle =
        smoothstep(age, 0.15, 0.2) * (1 - smoothstep(age, 0.41, 0.485)) +
        0.48 * pulse(age, 0.5, 0.575, 0.69);
      isGallop = age < TACKLE_HIT;
      allowStrideStep = age < 0.445;
      strideIntensity = 0.38 + 0.24 * u;
      bPitch = 0.23 * load + 0.24 * sprint + 0.15 * ramCrunch + 0.09 * plant - 0.23 * release;
      bYaw = -0.26 * coil + 0.29 * sprint + 0.16 * ramCrunch;
      bRoll = 0.08 * plant - 0.1 * sprint;
      hPitch = 0.17 * coil - 0.13 * sprint + 0.13 * ramCrunch - 0.12 * plant;
      hYaw = -0.8 * bYaw;
      sy = 1 - 0.13 * coil - 0.085 * sprint - 0.155 * pulse(age, 0.34, 0.47, 0.64) - 0.085 * plant;
      sx = 1 + 0.055 * coil + 0.05 * ramCrunch;
      sz = 1 + 0.04 * coil + 0.04 * sprint - 0.095 * ramCrunch;
      if (age > 0.775) {
        const gather = pulse(age, 0.775, 0.866, 0.967);
        const retreat = stepBack(age);
        const stride = smoothstep(age, 0.815, 0.914) * (1 - smoothstep(age, 1.39, 1.54));
        const brace = pulse(age, 1.43, 1.515, TACKLE_END);
        lat = 0.118 * sin(PI * retreat);
        isBackpedal = true;
        legCycle = 0.99 * stride;
        gaitMul = 0;
        bPitch += -0.22 * stride + 0.085 * brace;
        hPitch += 0.16 * stride - 0.05 * brace;
        bYaw += 0.125 * stride * cos(PI * 4 * retreat);
        hYaw = -bYaw * 0.85;
        bRoll += 0.065 * stride * sin(PI * 4 * retreat);
        sy -= 0.056 * gather + 0.063 * brace;
        brakePose += 0.36 * gather + 0.4 * brace;
        strike.gaitPhase = PI * 4 * retreat;
      }
    } else if (kind === "scratch") {
      const strikeDist = clamp(sumR + 0.06, 0.58, Math.max(0.58, distance - 0.2));
      strikeAdvance = Math.max(0, distance - strikeDist);
      const recoilPos = Math.max(0, strikeAdvance - 0.28);
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.12);

      if (age <= 0.13) {
        const u = clamp(age / 0.13, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = -0.1 * s;
        coil = s;
        bPitch = 0.16 * s;
        hPitch = -0.08 * s;
        sy = lerp(1, 0.82, s);
        sx = lerp(1, 1.09, s);
        sz = lerp(1, 1.09, s);
        pz = -0.04 * s;
        owlWingLift = 0.42 * s;
      } else if (age <= 0.36) {
        const u = clamp((age - 0.13) / 0.23, 0, 1);
        fwd = lerp(-0.1, strikeAdvance, u ** 1.2);
        sprint = smoothstep(u, 0, 0.2);
        coil = 1 - smoothstep(u, 0, 0.18);
        isGallop = true;
        legCycle = smoothstep(u, 0, 0.14);
        allowStrideStep = true;
        strideIntensity = 0.58 + 0.3 * u;
        bPitch = lerp(0.16, 0.24, sprint);
        hPitch = -0.12 * sprint;
        sy = lerp(0.82, 0.94, smoothstep(u, 0, 0.25));
        sx = lerp(1.09, 0.96, smoothstep(u, 0, 0.25));
        sz = lerp(1.09, 1.08, smoothstep(u, 0, 0.25));
        owlFlapAmp = 0.85;
      } else if (age <= 0.44) {
        const u = clamp((age - 0.36) / 0.08, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = strikeAdvance + 0.06 * s;
        brakePose = s;
        cockL = s;
        bPitch = lerp(0.24, isQuad ? -0.3 : -0.1, s);
        bYaw = lerp(0, -0.44, s);
        bRoll = lerp(0, -0.14, s);
        sy = lerp(0.94, isQuad ? 0.94 : 0.88, s);
        sx = lerp(0.96, 1.06, s);
        sz = lerp(1.08, 1.04, s);
        hPitch = isQuad ? 0.18 * s : -0.06 * s;
        hYaw = -0.68 * bYaw;
        hRoll = -0.45 * bRoll;
      } else if (age <= 0.54) {
        const u = clamp((age - 0.44) / 0.1, 0, 1);
        const whip1 = smoothstep(u, 0, 0.52);
        const hitPop = pulse(age, 0.455, 0.48, 0.53);
        fwd = strikeAdvance + 0.06 + 0.04 * hitPop;
        cockL = 1 - smoothstep(u, 0, 0.35);
        slashL = smoothstep(u, 0, 0.42) * (1 - smoothstep(u, 0.72, 1));
        cockR = smoothstep(u, 0.38, 1);
        bPitch =
          lerp(isQuad ? -0.3 : -0.1, isQuad ? 0.14 : 0.16, whip1) -
          (isQuad ? 0.28 : 0.14) * cockR;
        bYaw = lerp(-0.44, 0.52, whip1);
        bRoll = lerp(-0.14, 0.24, whip1);
        sy = 0.92 - 0.06 * hitPop;
        sx = 1.05 + 0.07 * hitPop;
        sz = 1.03 + 0.06 * hitPop;
        pz = 0.05 * hitPop;
        hPitch = isQuad ? lerp(0.18, 0.06, whip1) + 0.08 * cockR : 0.04 * whip1;
        hYaw = -0.68 * bYaw;
        hRoll = -0.45 * bRoll;
      } else if (age <= 0.69) {
        if (age <= 0.58) {
          // 40ms chamber tension before Beat 2 finisher (quadrupeds rear chest high with hind paws planted!)
          const u = clamp((age - 0.54) / 0.04, 0, 1);
          fwd = strikeAdvance + 0.06;
          cockR = 1.0;
          bPitch = lerp(isQuad ? -0.14 : 0.02, isQuad ? -0.34 : -0.12, u);
          bYaw = lerp(0.52, 0.56, u);
          bRoll = 0.24;
          sy = lerp(0.92, isQuad ? 0.95 : 0.86, u);
          sx = lerp(1.05, 1.08, u);
          sz = 1.04;
          hPitch = isQuad ? lerp(0.14, 0.22, u) : -0.08 * u;
          hYaw = -0.68 * bYaw;
          hRoll = -0.45 * bRoll;
        } else {
          // Explosive Beat 2 cross-slash finisher (R -> L) + +0.18m step-in!
          const u = clamp((age - 0.58) / 0.11, 0, 1);
          const stepIn = smoothstep(u, 0, 0.42);
          const whip2 = smoothstep(u, 0, 0.46);
          const hitPop = pulse(age, 0.59, 0.62, 0.68);
          fwd = strikeAdvance + lerp(0.06, 0.18, stepIn);
          cockR = 1 - smoothstep(u, 0, 0.32);
          slashR = smoothstep(u, 0, 0.38) * (1 - smoothstep(u, 0.76, 1));
          bPitch = lerp(isQuad ? -0.34 : -0.12, isQuad ? 0.26 : 0.22, whip2);
          bYaw = lerp(0.56, -0.58, whip2);
          bRoll = lerp(0.24, -0.28, whip2);
          sy = 0.9 - 0.08 * hitPop;
          sx = 1.06 + 0.09 * hitPop;
          sz = 1.04 + 0.09 * hitPop;
          pz = 0.08 * hitPop;
          hPitch = isQuad ? lerp(0.22, -0.04, whip2) : 0.08 * whip2;
          hYaw = -0.68 * bYaw;
          hRoll = -0.45 * bRoll;
        }
      } else if (age <= 0.77) {
        const u = clamp((age - 0.69) / 0.08, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = lerp(strikeAdvance + 0.18, recoilPos, s);
        recoilPose = sin(u * PI);
        isBackpedal = true;
        legCycle = 0.5 * s;
        bPitch = lerp(isQuad ? 0.26 : 0.22, -0.16, s);
        bYaw = lerp(-0.58, 0, s);
        bRoll = lerp(-0.28, 0, s);
        sy = lerp(0.92, 1.04, recoilPose);
        sx = lerp(1.06, 0.97, recoilPose);
        sz = lerp(1.04, 0.97, recoilPose);
        hYaw = -0.68 * bYaw;
        hRoll = -0.45 * bRoll;
        owlFlapAmp = 0.65;
      } else if (age <= 1.08) {
        const u = clamp((age - 0.77) / 0.31, 0, 1);
        fwd = lerp(recoilPos, 0, smoothstep(u, 0, 1));
        isBackpedal = true;
        legCycle = 0.92 * (1 - smoothstep(u, 0.84, 1));
        allowStrideStep = age >= 0.88;
        strideIntensity = 0.56 * (1 - 0.3 * u);
        const fade = 1 - smoothstep(u, 0.74, 1);
        const bound = age < 0.9 ? sin(((age - 0.77) / 0.13) * PI) : 0;
        bPitch = -0.14 * fade - 0.08 * bound;
        hPitch = 0.08 * fade;
        sy = 1 + 0.06 * bound - 0.04 * (1 - bound) * fade;
        owlFlapAmp = 0.72 * fade;
      } else {
        const u = clamp((age - 1.08) / 0.08, 0, 1);
        const settle = sin(u * PI);
        fwd = 0;
        landBounce = settle * 0.52;
        sy = 1 - 0.08 * settle;
        sx = 1 + 0.045 * settle;
        sz = 1 + 0.045 * settle;
        bPitch = 0.06 * settle;
      }
    } else if (kind === "quick_dash") {
      // Quick Dash: blazing curved flank sprint -> pass-through swipe -> drift U-turn -> zip-sprint return!
      flankLat = sumR * 0.76;
      passAdvance = distance + clamp(sumR * 0.65, 0.45, 0.75);
      evalQuickDashCoords(age, distance, flankLat, passAdvance, sideSign, dashCoordTmp);
      fwd = dashCoordTmp.fwd;
      lat = dashCoordTmp.lat;

      if (age <= 0.1) {
        const u = clamp(age / 0.1, 0, 1);
        const s = smoothstep(u, 0, 1);
        facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.09);
        coil = s;
        bPitch = 0.24 * s;
        hPitch = -0.14 * s;
        sy = lerp(1, 0.74, s);
        sz = lerp(1, 1.24, s);
        sx = lerp(1, 1.08, s);
        owlWingLift = 0.48 * s;
      } else if (age <= 0.32) {
        const u = clamp((age - 0.1) / 0.22, 0, 1);
        const tanYaw = quickDashTangentYaw(age, strike, flankLat, passAdvance);
        const blend = smoothstep(age, 0.1, 0.15);
        facingYaw = strike.targetYaw + shortestAngleDelta(strike.targetYaw, tanYaw) * blend;
        sprint = smoothstep(u, 0, 0.16);
        isGallop = true;
        gaitMul = 1.5;
        legCycle = 1.0;
        allowStrideStep = true;
        strideIntensity = 0.64 + 0.26 * u;
        dashCock = smoothstep(age, 0.26, 0.32);
        bPitch = 0.34 * sprint;
        bRoll = sideSign * 0.34 * smoothstep(u, 0, 0.25);
        hPitch = -0.16 * sprint;
        hRoll = -0.45 * bRoll;
        sy = lerp(0.74, 0.84, smoothstep(u, 0, 0.24));
        sz = lerp(1.24, 1.22, smoothstep(u, 0, 0.24));
        sx = 0.92;
        owlFlapAmp = 0.55;
      } else if (age <= 0.44) {
        const u = clamp((age - 0.32) / 0.12, 0, 1);
        facingYaw = quickDashTangentYaw(age, strike, flankLat, passAdvance);
        const snap = pulse(age, 0.32, 0.35, 0.43);
        dashCock = 1 - smoothstep(age, 0.32, 0.345);
        dashSwipe = pulse(age, 0.32, 0.355, 0.435);
        sprint = 1.0;
        isGallop = true;
        gaitMul = 1.45;
        legCycle = 0.95;
        allowStrideStep = true;
        strideIntensity = 0.72;
        bPitch = 0.32;
        bYaw = -sideSign * 0.38 * snap;
        bRoll = lerp(sideSign * 0.34, -sideSign * 0.16, smoothstep(u, 0.35, 1));
        hPitch = -0.14;
        hYaw = -0.62 * bYaw;
        hRoll = -0.45 * bRoll;
        sy = 0.84 + 0.08 * snap;
        sz = 1.22 - 0.16 * snap;
        sx = 0.94 + 0.14 * snap;
        owlFlapAmp = 0.48;
      } else if (age <= 0.58) {
        const u = clamp((age - 0.44) / 0.14, 0, 1);
        facingYaw = quickDashTangentYaw(age, strike, flankLat, passAdvance);
        const driftEnv = sin(u * PI);
        brakePose = driftEnv;
        gaitMul = 1.1;
        legCycle = 0.55 * (1 - 0.4 * driftEnv);
        bPitch = lerp(0.32, 0.18, u) - 0.14 * driftEnv;
        bRoll = lerp(-sideSign * 0.16, -sideSign * 0.42, smoothstep(u, 0, 0.45)) * (1 - 0.35 * smoothstep(u, 0.7, 1));
        bYaw = -sideSign * 0.18 * driftEnv;
        hPitch = -0.06;
        hYaw = -0.5 * bYaw;
        hRoll = -0.5 * bRoll;
        sy = 0.86 - 0.06 * driftEnv;
        sx = 1.04 + 0.06 * driftEnv;
        sz = 1.05;
        owlFlapAmp = 0.35;
        owlWingLift = 0.55 * driftEnv;
      } else if (age <= 0.9) {
        const u = clamp((age - 0.58) / 0.32, 0, 1);
        if (age <= 0.78) {
          facingYaw = quickDashTangentYaw(age, strike, flankLat, passAdvance);
        } else {
          const yawAt078 = quickDashTangentYaw(0.78, strike, flankLat, passAdvance);
          const whipBack = smoothstep(age, 0.78, 0.9);
          facingYaw = yawAt078 + shortestAngleDelta(yawAt078, strike.targetYaw) * whipBack;
        }
        const runFade = 1 - smoothstep(u, 0.82, 1);
        sprint = runFade;
        isGallop = true;
        gaitMul = 1.3;
        legCycle = 0.96 * runFade;
        allowStrideStep = true;
        strideIntensity = 0.6 * runFade;
        bPitch = 0.24 * runFade;
        bRoll = -sideSign * 0.24 * (1 - smoothstep(u, 0.45, 0.88));
        hPitch = -0.1 * runFade;
        hRoll = -0.45 * bRoll;
        sy = lerp(1, 0.89, runFade);
        sz = lerp(1, 1.12, runFade);
        sx = lerp(1, 0.96, runFade);
        owlFlapAmp = 0.72 * runFade;
      } else {
        const u = clamp((age - 0.9) / 0.08, 0, 1);
        const settle = sin(u * PI);
        facingYaw = strike.targetYaw;
        landBounce = settle * 0.62;
        sy = 1 - 0.11 * settle;
        sx = 1 + 0.06 * settle;
        sz = 1 + 0.06 * settle;
        bPitch = 0.1 * settle;
        hPitch = -0.05 * settle;
      }
    } else if (kind === "peck") {
      // Lightning-fast dart/swoop close -> rapid 1-2-3 woodpecker/fencer beak/pincer jab combo!
      const strikeDist = clamp(sumR + 0.08, 0.58, Math.max(0.58, distance - 0.2));
      strikeAdvance = Math.max(0, distance - strikeDist);
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.1);

      if (age <= 0.1) {
        const u = clamp(age / 0.1, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = -0.08 * s;
        coil = s;
        bPitch = 0.14 * s;
        hPitch = -0.1 * s;
        sy = lerp(1, 0.84, s);
        sx = lerp(1, 1.08, s);
        sz = lerp(1, 1.08, s);
        owlWingLift = 0.4 * s;
      } else if (age <= 0.31) {
        const u = clamp((age - 0.1) / 0.21, 0, 1);
        fwd = lerp(-0.08, strikeAdvance, u ** 1.2);
        sprint = smoothstep(u, 0, 0.2);
        coil = 1 - smoothstep(u, 0, 0.18);
        isGallop = true;
        legCycle = smoothstep(u, 0, 0.14);
        allowStrideStep = true;
        strideIntensity = 0.58 + 0.3 * u;
        bPitch = lerp(0.14, 0.22, sprint);
        hPitch = -0.14 * sprint;
        sy = lerp(0.84, 0.95, smoothstep(u, 0, 0.25));
        sx = lerp(1.08, 0.96, smoothstep(u, 0, 0.25));
        sz = lerp(1.08, 1.06, smoothstep(u, 0, 0.25));
        owlFlapAmp = 0.92;
      } else if (age <= 0.36) {
        const u = clamp((age - 0.31) / 0.05, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = strikeAdvance + 0.04 * s;
        brakePose = s;
        pz = -0.12 * s;
        bPitch = lerp(0.22, -0.14, s);
        hPitch = lerp(-0.14, -0.32, s);
        sz = lerp(1.06, 0.9, s);
        sy = lerp(0.95, 1.06, s);
      } else if (age <= 0.44) {
        // Jab 1 (onSubHit(1) at 0.38s)
        const jab1 = pulse(age, 0.36, 0.385, 0.435);
        fwd = strikeAdvance + 0.04 + 0.06 * jab1;
        pz = lerp(-0.12, 0.2, jab1);
        bPitch = lerp(-0.14, 0.24, jab1);
        hPitch = lerp(-0.32, 0.36, jab1);
        bYaw = 0.16 * jab1;
        hYaw = -0.35 * bYaw;
        sz = lerp(0.94, 1.18, jab1);
        sy = lerp(1.02, 0.92, jab1);
        sx = lerp(1.02, 0.93, jab1);
        peckJabR = jab1;
      } else if (age <= 0.56) {
        // Snappy cock-back -> Reverse-angle Jab 2 (onSubHit(2) at 0.50s)
        if (age <= 0.475) {
          const u = clamp((age - 0.44) / 0.035, 0, 1);
          fwd = strikeAdvance + 0.04;
          pz = lerp(-0.06, -0.1, u);
          bPitch = lerp(-0.14, -0.16, u);
          hPitch = lerp(-0.3, -0.34, u);
          bYaw = lerp(0, 0.1, u);
          sz = lerp(0.94, 0.92, u);
          sy = lerp(1.02, 1.04, u);
        } else {
          const jab2 = pulse(age, 0.475, 0.5, 0.555);
          fwd = strikeAdvance + 0.04 + 0.08 * jab2;
          pz = lerp(-0.1, 0.22, jab2);
          bPitch = lerp(-0.16, 0.28, jab2);
          hPitch = lerp(-0.34, 0.4, jab2);
          bYaw = -0.18 * jab2;
          hYaw = -0.35 * bYaw;
          sz = lerp(0.92, 1.2, jab2);
          sy = lerp(1.04, 0.91, jab2);
          sx = lerp(1.02, 0.92, jab2);
          peckJabL = jab2;
        }
      } else if (age <= 0.72) {
        // Deeper wind-up -> Explosive Heavy Piercing Jab 3 Finisher (onImpact at 0.64s)
        if (age <= 0.61) {
          const u = clamp((age - 0.56) / 0.05, 0, 1);
          fwd = strikeAdvance + lerp(0.04, 0, u);
          pz = lerp(-0.08, -0.18, u);
          bPitch = lerp(-0.14, -0.22, u);
          hPitch = lerp(-0.32, -0.4, u);
          sz = lerp(0.94, 0.86, u);
          sy = lerp(1.02, 1.08, u);
          sx = lerp(1.02, 1.06, u);
        } else {
          const jab3 = pulse(age, 0.61, 0.64, 0.715);
          const stepIn = smoothstep(age, 0.61, 0.645);
          const easeOut = smoothstep(age, 0.67, 0.72);
          fwd = strikeAdvance + lerp(0, 0.22, stepIn) * (1 - easeOut) + 0.1 * easeOut;
          pz = lerp(-0.18, 0.26, jab3);
          bPitch = lerp(-0.22, 0.32, jab3);
          hPitch = lerp(-0.4, 0.46, jab3);
          sz = lerp(0.86, 1.26, jab3);
          sy = lerp(1.08, 0.88, jab3);
          sx = lerp(1.06, 0.9, jab3);
          peckJabR = jab3;
          peckJabL = jab3 * 0.5;
        }
      } else if (age <= 1.04) {
        const u = clamp((age - 0.72) / 0.32, 0, 1);
        fwd = lerp(strikeAdvance + 0.1, 0, smoothstep(u, 0, 1));
        isBackpedal = true;
        legCycle = 0.9 * (1 - smoothstep(u, 0.82, 1));
        allowStrideStep = true;
        strideIntensity = 0.54 * (1 - 0.3 * u);
        const fade = 1 - smoothstep(u, 0.72, 1);
        bPitch = -0.12 * fade;
        hPitch = 0.06 * fade;
        owlFlapAmp = 0.74 * fade;
      } else {
        const u = clamp((age - 1.04) / 0.08, 0, 1);
        const settle = sin(u * PI);
        fwd = 0;
        landBounce = settle * 0.5;
        sy = 1 - 0.08 * settle;
        sx = 1 + 0.045 * settle;
        sz = 1 + 0.045 * settle;
        bPitch = 0.06 * settle;
      }
    } else if (kind === "bite") {
      // Low predatory stalk-sprint -> high jaw wind-up -> violent clamping chomp + head-shake tear!
      const biteDist = clamp(sumR + 0.04, 0.56, Math.max(0.56, distance - 0.2));
      const biteAdvance = Math.max(0, distance - biteDist);
      const recoilPos = Math.max(0, biteAdvance - 0.3);
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.12);

      if (age <= 0.13) {
        const u = clamp(age / 0.13, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = -0.12 * s;
        coil = s;
        bPitch = 0.18 * s;
        hPitch = -0.22 * s;
        sy = lerp(1, 0.82, s);
        sx = lerp(1, 1.09, s);
        sz = lerp(1, 1.09, s);
        owlWingLift = 0.38 * s;
      } else if (age <= 0.37) {
        const u = clamp((age - 0.13) / 0.24, 0, 1);
        fwd = lerp(-0.12, biteAdvance, u ** 1.2);
        sprint = smoothstep(u, 0, 0.2);
        coil = 1 - smoothstep(u, 0, 0.18);
        isGallop = true;
        legCycle = smoothstep(u, 0, 0.14);
        allowStrideStep = true;
        strideIntensity = 0.6 + 0.28 * u;
        bPitch = lerp(0.18, 0.26, sprint);
        hPitch = -0.18 * sprint;
        sy = lerp(0.82, 0.94, smoothstep(u, 0, 0.25));
        sx = lerp(1.09, 0.96, smoothstep(u, 0, 0.25));
        sz = lerp(1.09, 1.06, smoothstep(u, 0, 0.25));
        owlFlapAmp = 0.82;
      } else if (age <= 0.44) {
        // Jaw wind-up: brake plant, head rears high & wide-open
        const u = clamp((age - 0.37) / 0.07, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = biteAdvance + 0.02 * s;
        brakePose = s;
        bPitch = lerp(0.26, -0.24, s);
        hPitch = lerp(-0.18, -0.56, s);
        sy = lerp(0.94, 1.12, s);
        sz = lerp(1.06, 0.9, s);
        sx = lerp(0.96, 1.02, s);
        pz = -0.08 * s;
        owlWingLift = 0.5 * s;
      } else if (age <= 0.56) {
        // Clamping lunge-chomp (onImpact at 0.48s) + tearing head-shake hold
        const snap = smoothstep(age, 0.44, 0.48);
        const clampCrunch = pulse(age, 0.465, 0.485, 0.545);
        const tear = smoothstep(age, 0.48, 0.495) * (1 - smoothstep(age, 0.535, 0.56));
        const shake = sin((age - 0.48) * 65) * tear;
        fwd = biteAdvance + lerp(0.02, 0.2, snap);
        bPitch = lerp(-0.24, 0.3, snap);
        hPitch = lerp(-0.56, 0.42, snap);
        hYaw = 0.22 * shake;
        bRoll = 0.12 * shake;
        bYaw = 0.1 * shake;
        sz = lerp(0.9, 1.24, smoothstep(age, 0.44, 0.472)) - 0.42 * clampCrunch;
        sx = 1 + 0.18 * clampCrunch;
        sy = lerp(1.12, 0.88, snap) + 0.08 * clampCrunch;
        pz = lerp(-0.08, 0.16, snap) - 0.06 * clampCrunch;
        ramCrunch = clampCrunch;
      } else if (age <= 0.68) {
        const u = clamp((age - 0.56) / 0.12, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = lerp(biteAdvance + 0.2, recoilPos, s);
        recoilPose = sin(u * PI);
        brakePose = smoothstep(u, 0.3, 0.85);
        isBackpedal = true;
        legCycle = 0.45 * s;
        bPitch = lerp(0.3, -0.14, s);
        hPitch = lerp(0.42, -0.15, s);
        sy = lerp(0.92, 0.98, s);
        owlFlapAmp = 0.62;
      } else if (age <= 1.02) {
        const u = clamp((age - 0.68) / 0.34, 0, 1);
        fwd = lerp(recoilPos, 0, smoothstep(u, 0, 1));
        isBackpedal = true;
        legCycle = 0.88 * (1 - smoothstep(u, 0.82, 1));
        allowStrideStep = true;
        strideIntensity = 0.55 * (1 - 0.3 * u);
        const fade = 1 - smoothstep(u, 0.72, 1);
        bPitch = -0.12 * fade;
        hPitch = 0.06 * fade;
        owlFlapAmp = 0.68 * fade;
      } else {
        const u = clamp((age - 1.02) / 0.08, 0, 1);
        const settle = sin(u * PI);
        fwd = 0;
        landBounce = settle * 0.5;
        sy = 1 - 0.08 * settle;
        sx = 1 + 0.045 * settle;
        sz = 1 + 0.045 * settle;
      }
    } else if (kind === "tail_whip") {
      // Agile sprint close -> explosive 360-degree spinning pivot whip!
      const whipDist = clamp(sumR + 0.16, 0.68, Math.max(0.68, distance - 0.2));
      const whipAdvance = Math.max(0, distance - whipDist);
      const recoilPos = Math.max(0, whipAdvance - 0.18);

      if (age <= 0.12) {
        const u = clamp(age / 0.12, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = -0.1 * s;
        coil = s;
        facingYaw = strike.startYaw + strike.turnBy * s;
        sy = lerp(1, 0.84, s);
        sx = lerp(1, 1.08, s);
        sz = lerp(1, 1.08, s);
        bPitch = 0.14 * s;
      } else if (age <= 0.36) {
        const u = clamp((age - 0.12) / 0.24, 0, 1);
        fwd = lerp(-0.1, whipAdvance, u ** 1.2);
        facingYaw = strike.targetYaw;
        sprint = smoothstep(u, 0, 0.2);
        coil = 1 - smoothstep(u, 0, 0.18);
        isGallop = true;
        legCycle = smoothstep(u, 0, 0.14);
        allowStrideStep = true;
        strideIntensity = 0.58 + 0.28 * u;
        bPitch = lerp(0.14, 0.22, sprint);
        sy = lerp(0.84, 0.95, smoothstep(u, 0, 0.25));
        owlFlapAmp = 0.8;
      } else if (age <= 0.44) {
        // Plant & pre-turn wind-up (-0.48 rad)
        const u = clamp((age - 0.36) / 0.08, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = whipAdvance + 0.04 * s;
        facingYaw = strike.targetYaw - 0.48 * s;
        brakePose = s;
        bYaw = -0.22 * s;
        bRoll = -0.14 * s;
        bPitch = lerp(0.22, 0.08, s);
        sy = lerp(0.95, 0.86, s);
        sx = lerp(1, 1.08, s);
        sz = lerp(1, 1.06, s);
        tailWhipYaw = -0.75 * s;
        tailWhipPitch = 0.12 * s;
      } else if (age <= 0.62) {
        // Full 360° whip spin (rear/tail slams squarely through target at 0.50s!)
        const spinU = clamp((age - 0.44) / 0.18, 0, 1);
        const spinEase = smoothstep(spinU ** 0.62, 0, 1);
        const spinEnv = sin(spinU * PI);
        fwd = whipAdvance + 0.04 + 0.12 * spinEnv;
        facingYaw = strike.targetYaw - 0.48 + (PI * 2 + 0.48) * spinEase;
        bRoll = 0.34 * spinEnv;
        bPitch = 0.16 * spinEnv;
        bYaw = 0.24 * spinEnv;
        hYaw = -0.35 * bYaw;
        hRoll = -0.35 * bRoll;
        tailWhipYaw =
          lerp(-0.75, 1.15, smoothstep(spinU, 0, 0.35)) * (1 - smoothstep(spinU, 0.78, 1));
        tailWhipPitch = 0.25 * spinEnv;
        spinFlare = spinEnv;
        sx = 1 + 0.12 * spinEnv;
        sz = 1 + 0.12 * spinEnv;
        sy = 1 - 0.08 * spinEnv;
      } else if (age <= 0.7) {
        // Spinning skid stop facing target cleanly
        const u = clamp((age - 0.62) / 0.08, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = lerp(whipAdvance + 0.04, recoilPos, s);
        facingYaw = strike.targetYaw + PI * 2;
        brakePose = 1 - s;
        sy = 1 - 0.08 * sin(u * PI);
        sx = 1 + 0.05 * sin(u * PI);
        sz = 1 + 0.05 * sin(u * PI);
      } else if (age <= 1.04) {
        const u = clamp((age - 0.7) / 0.34, 0, 1);
        fwd = lerp(recoilPos, 0, smoothstep(u, 0, 1));
        facingYaw = strike.targetYaw;
        isBackpedal = true;
        legCycle = 0.88 * (1 - smoothstep(u, 0.82, 1));
        allowStrideStep = true;
        strideIntensity = 0.55 * (1 - 0.3 * u);
        const fade = 1 - smoothstep(u, 0.72, 1);
        bPitch = -0.1 * fade;
        owlFlapAmp = 0.68 * fade;
      } else {
        const u = clamp((age - 1.04) / 0.08, 0, 1);
        const settle = sin(u * PI);
        fwd = 0;
        facingYaw = strike.targetYaw;
        landBounce = settle * 0.5;
        sy = 1 - 0.08 * settle;
        sx = 1 + 0.045 * settle;
        sz = 1 + 0.045 * settle;
      }
    } else if (kind === "body_slam") {
      // Heavy charge -> heroic high-arc vault (lift 1.12m) with apex hang -> meteoric slam crash!
      const slamDist = clamp(sumR * 0.78, 0.48, Math.max(0.48, distance - 0.22));
      const slamAdvance = Math.max(0, distance - slamDist);
      const midAdvance = slamAdvance * 0.58;
      const recoilPos = Math.max(0, slamAdvance - 0.35);
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.13);

      if (age <= 0.14) {
        const u = clamp(age / 0.14, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = -0.12 * s;
        coil = s;
        sy = lerp(1, 0.76, s);
        sx = lerp(1, 1.16, s);
        sz = lerp(1, 1.16, s);
        bPitch = 0.18 * s;
        hPitch = 0.14 * s;
      } else if (age <= 0.34) {
        const u = clamp((age - 0.14) / 0.2, 0, 1);
        fwd = lerp(-0.12, midAdvance, u ** 1.15);
        sprint = smoothstep(u, 0, 0.22);
        coil = 1 - smoothstep(u, 0, 0.2);
        isGallop = true;
        legCycle = smoothstep(u, 0, 0.16);
        allowStrideStep = true;
        strideIntensity = 0.68 + 0.26 * u;
        bPitch = lerp(0.18, 0.26, sprint);
        sy = lerp(0.76, 0.9, smoothstep(u, 0, 0.3));
        sx = lerp(1.16, 1.04, smoothstep(u, 0, 0.3));
        sz = lerp(1.16, 1.04, smoothstep(u, 0, 0.3));
        owlFlapAmp = 0.88;
      } else if (age <= 0.54) {
        // High vault launch to 1.12m apex with weighty belly-down hang
        const u = clamp((age - 0.34) / 0.2, 0, 1);
        fwd = lerp(midAdvance, slamAdvance, smoothstep(u, 0, 1));
        bPitch = lerp(-0.35, 0.1, smoothstep(u, 0.25, 1));
        hPitch = lerp(-0.22, 0.24, smoothstep(u, 0.3, 1));
        sy = lerp(1.18, 0.94, smoothstep(u, 0.15, 0.85));
        sx = lerp(0.9, 1.06, smoothstep(u, 0.2, 0.85));
        sz = lerp(0.9, 1.06, smoothstep(u, 0.2, 0.85));
        slamTuck = smoothstep(u, 0, 0.35) * (1 - smoothstep(u, 0.65, 1));
        slamSplay = smoothstep(u, 0.55, 1);
        owlWingLift = 0.72 * (1 - u * 0.4);
      } else if (age <= 0.62) {
        // Meteoric downward slam drop (onImpact at 0.62s: massive ground-pancake squash!)
        const u = clamp((age - 0.54) / 0.08, 0, 1);
        const pancake = smoothstep(u, 0.72, 1);
        fwd = slamAdvance;
        bPitch = lerp(0.1, 0.42, smoothstep(u, 0, 0.85));
        hPitch = lerp(0.24, 0.36, smoothstep(u, 0, 0.85));
        sy = lerp(1.04, 0.64, pancake);
        sx = lerp(0.98, 1.28, pancake);
        sz = lerp(0.98, 1.28, pancake);
        slamSplay = 1.0;
        landBounce = pancake * 0.9;
      } else if (age <= 0.74) {
        // Heavy ground impact settle & bounce-off
        const u = clamp((age - 0.62) / 0.12, 0, 1);
        fwd = lerp(slamAdvance, recoilPos, smoothstep(u, 0.2, 1));
        bPitch = lerp(0.42, -0.12, smoothstep(u, 0.15, 1));
        hPitch = lerp(0.36, 0, smoothstep(u, 0.15, 1));
        sy = lerp(0.64, 1.02, smoothstep(u, 0.1, 0.75));
        sx = lerp(1.28, 0.98, smoothstep(u, 0.1, 0.75));
        sz = lerp(1.28, 0.98, smoothstep(u, 0.1, 0.75));
        slamSplay = 1 - smoothstep(u, 0.15, 0.7);
        recoilPose = sin(u * PI);
      } else if (age <= 1.14) {
        const u = clamp((age - 0.74) / 0.4, 0, 1);
        fwd = lerp(recoilPos, 0, smoothstep(u, 0, 1));
        isBackpedal = true;
        legCycle = 0.86 * (1 - smoothstep(u, 0.82, 1));
        allowStrideStep = true;
        strideIntensity = 0.74 * (1 - 0.3 * u);
        const fade = 1 - smoothstep(u, 0.74, 1);
        bPitch = -0.12 * fade;
        owlFlapAmp = 0.7 * fade;
      } else {
        const u = clamp((age - 1.14) / 0.1, 0, 1);
        const settle = sin(u * PI);
        fwd = 0;
        landBounce = settle * 0.68;
        sy = 1 - 0.12 * settle;
        sx = 1 + 0.07 * settle;
        sz = 1 + 0.07 * settle;
        bPitch = 0.08 * settle;
      }
    } else if (kind === "horn_ram") {
      // Bull dirt-scraping paw telegraph -> thundering charge -> violent upward horn-gore flick!
      const ramDist = clamp(sumR * 0.84, 0.5, Math.max(0.5, distance - 0.24));
      ramAdvance = Math.max(0, distance - ramDist);
      ramPre = Math.max(0, ramAdvance - 0.16);
      const ramPeak = ramAdvance + 0.12;
      const recoilPos = Math.max(0, ramAdvance - 0.35);
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.12);

      if (age <= 0.24) {
        // Dirt-scrape bull wind-up: planted at -0.14m, head low, right paw scrapes dirt twice!
        const s = smoothstep(age, 0, 0.07);
        fwd = -0.14 * s;
        coil = s;
        bPitch = 0.18 * s;
        hPitch = 0.46 * s;
        sy = lerp(1, 0.86, s);
        sx = lerp(1, 1.09, s);
        sz = lerp(1, 1.09, s);
        scrapePawR =
          sin(age * 28) * smoothstep(age, 0.03, 0.07) * (1 - smoothstep(age, 0.21, 0.24));
      } else if (age <= 0.52) {
        // Thundering charge (u^1.45) with head/horns dead-level & locked low!
        const u = clamp((age - 0.24) / 0.28, 0, 1);
        fwd = lerp(-0.14, ramPre, u ** 1.45);
        sprint = smoothstep(u, 0, 0.18);
        coil = 1 - smoothstep(u, 0, 0.16);
        isGallop = true;
        legCycle = 1.0;
        allowStrideStep = true;
        strideIntensity = 0.72 + 0.28 * u;
        bPitch = lerp(0.18, 0.28, sprint);
        hPitch = 0.48;
        sy = 0.88;
        sz = 1.14;
        sx = 0.96;
        owlFlapAmp = 0.86;
      } else if (age <= 0.62) {
        // Explosive horn-gore upward flick (onImpact at 0.56s)
        if (age <= 0.56) {
          fwd = lerp(ramPre, ramAdvance, smoothstep(age, 0.52, 0.56));
        } else {
          fwd = lerp(ramAdvance, ramPeak, smoothstep(age, 0.56, 0.62));
        }
        const gore = smoothstep(age, 0.535, 0.575);
        bPitch = lerp(0.28, -0.32, gore);
        hPitch = lerp(0.48, -0.54, gore);
        sy = lerp(0.88, 1.18, gore);
        sz = lerp(1.14, 0.9, gore);
        sx = lerp(0.96, 1.04, gore);
        pz = 0.08 * pulse(age, 0.52, 0.56, 0.62);
        ramCrunch = pulse(age, 0.53, 0.56, 0.6);
      } else if (age <= 0.76) {
        // Proud skidding brake & rear-settle
        const u = clamp((age - 0.62) / 0.14, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = lerp(ramPeak, recoilPos, s);
        brakePose = sin(u * PI);
        bPitch = lerp(-0.32, -0.1, s);
        hPitch = lerp(-0.54, -0.1, s);
        sy = lerp(1.18, 0.96, s);
        sx = lerp(1.04, 1.02, s);
        sz = lerp(0.9, 1.02, s);
      } else if (age <= 1.12) {
        const u = clamp((age - 0.76) / 0.36, 0, 1);
        fwd = lerp(recoilPos, 0, smoothstep(u, 0, 1));
        isBackpedal = true;
        legCycle = 0.88 * (1 - smoothstep(u, 0.82, 1));
        allowStrideStep = true;
        strideIntensity = 0.62 * (1 - 0.3 * u);
        const fade = 1 - smoothstep(u, 0.72, 1);
        bPitch = -0.1 * fade;
        hPitch = -0.08 * fade;
        owlFlapAmp = 0.68 * fade;
      } else {
        const u = clamp((age - 1.12) / 0.08, 0, 1);
        const settle = sin(u * PI);
        fwd = 0;
        landBounce = settle * 0.58;
        sy = 1 - 0.09 * settle;
        sx = 1 + 0.05 * settle;
        sz = 1 + 0.05 * settle;
      }
    } else if (kind === "pounce") {
      // Deep predator stalk crouch -> hunting pounce arc -> acrobatic backflip / vault spring-off!
      const pounceDist = clamp(sumR * 0.88, 0.54, Math.max(0.54, distance - 0.22));
      const pounceAdvance = Math.max(0, distance - pounceDist);
      const vaultEndFwd = pounceAdvance * 0.22;
      const canBackflip = actorMass <= 1.8;
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.14);

      if (age <= 0.16) {
        const u = clamp(age / 0.16, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = -0.14 * s;
        coil = s;
        sy = lerp(1, 0.72, s);
        sz = lerp(1, 1.18, s);
        sx = lerp(1, 1.08, s);
        bPitch = 0.22 * s;
        hPitch = -0.16 * s;
        tailTwitch = sin(age * 36) * 0.52 * s;
      } else if (age <= 0.48) {
        // Hunting pounce arc (onImpact at 0.48s)
        const u = clamp((age - 0.16) / 0.32, 0, 1);
        const diveContact = smoothstep(u, 0.82, 1);
        fwd = lerp(-0.14, pounceAdvance, smoothstep(u, 0, 1));
        bPitch = lerp(-0.34, 0.38, smoothstep(u, 0.18, 0.92));
        hPitch = lerp(-0.12, 0.22, smoothstep(u, 0.4, 0.92));
        sz = lerp(1.24, 0.96, diveContact);
        sy = lerp(0.96, 0.76, diveContact);
        sx = lerp(0.92, 1.18, diveContact);
        pounceReach = sin(u * PI * 0.92);
        owlWingLift = 0.58 * sin(u * PI);
      } else if (age <= 0.54) {
        // Pinning contact crunch
        const u = clamp((age - 0.48) / 0.06, 0, 1);
        fwd = pounceAdvance + 0.04 * sin(u * PI);
        bPitch = lerp(0.38, 0.24, u);
        hPitch = lerp(0.22, 0.1, u);
        sy = lerp(0.76, 0.82, u);
        sx = lerp(1.18, 1.1, u);
        sz = lerp(0.96, 1.08, u);
        ramCrunch = 1 - u;
      } else if (age <= 0.86) {
        // Acrobatic backflip spring-off (or sleek back-vault arc for heavy beasts > 1.8 mass)
        const v = clamp((age - 0.54) / 0.32, 0, 1);
        fwd = lerp(pounceAdvance, vaultEndFwd, smoothstep(v, 0, 1));
        if (canBackflip) {
          const flipEase = smoothstep(v, 0.06, 0.94);
          bPitch = 0.24 * (1 - smoothstep(v, 0, 0.12)) - PI * 2 * flipEase;
          slamTuck = sin(v * PI);
        } else {
          bPitch = -0.32 * sin(v * PI) + 0.14 * (1 - smoothstep(v, 0, 0.2));
          recoilPose = sin(v * PI);
        }
        sy = 1 + 0.1 * sin(v * PI);
        owlFlapAmp = 0.75;
      } else if (age <= 1.04) {
        const u = clamp((age - 0.86) / 0.18, 0, 1);
        fwd = lerp(vaultEndFwd, 0, smoothstep(u, 0, 1));
        isBackpedal = true;
        legCycle = 0.88 * (1 - smoothstep(u, 0.78, 1));
        allowStrideStep = true;
        strideIntensity = 0.52 * (1 - 0.3 * u);
        owlFlapAmp = 0.5 * (1 - u);
      } else {
        const u = clamp((age - 1.04) / 0.08, 0, 1);
        const settle = sin(u * PI);
        fwd = 0;
        landBounce = settle * 0.52;
        sy = 1 - 0.09 * settle;
        sx = 1 + 0.05 * settle;
        sz = 1 + 0.05 * settle;
      }
    } else if (kind === "uppercut") {
      // Boxer sprint-in -> deep dipping shoulder-cock -> explosive rising skyward uppercut!
      const upperDist = clamp(sumR + 0.06, 0.58, Math.max(0.58, distance - 0.2));
      const upperAdvance = Math.max(0, distance - upperDist);
      const recoilPos = Math.max(0, upperAdvance - 0.16);
      facingYaw = strike.startYaw + strike.turnBy * smoothstep(age, 0, 0.11);

      if (age <= 0.11) {
        const u = clamp(age / 0.11, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = -0.08 * s;
        coil = s;
        sy = lerp(1, 0.84, s);
        bPitch = 0.16 * s;
        bYaw = -0.14 * s;
        hYaw = -0.5 * bYaw;
      } else if (age <= 0.35) {
        const u = clamp((age - 0.11) / 0.24, 0, 1);
        fwd = lerp(-0.08, upperAdvance, u ** 1.2);
        sprint = smoothstep(u, 0, 0.2);
        coil = 1 - smoothstep(u, 0, 0.18);
        isGallop = true;
        legCycle = smoothstep(u, 0, 0.14);
        allowStrideStep = true;
        strideIntensity = 0.6 + 0.28 * u;
        bPitch = lerp(0.16, 0.24, sprint);
        sy = lerp(0.84, 0.94, smoothstep(u, 0, 0.25));
        owlFlapAmp = 0.82;
      } else if (age <= 0.44) {
        // Deep dip & right shoulder-cock (+0.95 down & back)
        const u = clamp((age - 0.35) / 0.09, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = upperAdvance + 0.02 * s;
        brakePose = s;
        sy = lerp(0.94, 0.74, s);
        sx = lerp(1, 1.14, s);
        sz = lerp(1, 1.14, s);
        bPitch = lerp(0.24, 0.34, s);
        bYaw = lerp(0, -0.58, s);
        bRoll = -0.18 * s;
        hYaw = -0.68 * bYaw;
        hPitch = -0.2 * s;
        hRoll = -0.45 * bRoll;
        upperCockR = s;
      } else if (age <= 0.62) {
        // Explosive skyward uppercut (onImpact at 0.50s)
        const riseU = smoothstep(age, 0.44, 0.515);
        const stepIn = smoothstep(age, 0.44, 0.51);
        fwd = upperAdvance + lerp(0.02, 0.16, stepIn);
        bPitch = lerp(0.34, -0.38, riseU);
        bYaw = lerp(-0.58, 0.62, riseU);
        bRoll = lerp(-0.18, 0.28, riseU);
        sy = lerp(0.74, 1.22, riseU);
        sx = lerp(1.14, 0.9, riseU);
        sz = lerp(1.14, 0.9, riseU);
        hPitch = lerp(-0.2, -0.14, riseU);
        hYaw = -0.58 * bYaw;
        hRoll = -0.45 * bRoll;
        upperCockR = 1 - smoothstep(age, 0.44, 0.475);
        upperDriveR =
          smoothstep(age, 0.455, 0.505) * (1 - smoothstep(age, 0.58, 0.66));
      } else if (age <= 0.74) {
        // Athletic touchdown
        const u = clamp((age - 0.62) / 0.12, 0, 1);
        const s = smoothstep(u, 0, 1);
        fwd = lerp(upperAdvance + 0.16, recoilPos, s);
        bPitch = lerp(-0.38, -0.1, s);
        bYaw = lerp(0.62, 0, s);
        bRoll = lerp(0.28, 0, s);
        sy = lerp(1.16, 0.92, s);
        sx = lerp(0.92, 1.05, s);
        sz = lerp(0.92, 1.05, s);
        hYaw = -0.58 * bYaw;
        upperDriveR = (1 - s) * 0.45;
        brakePose = sin(u * PI);
      } else if (age <= 1.04) {
        const u = clamp((age - 0.74) / 0.3, 0, 1);
        fwd = lerp(recoilPos, 0, smoothstep(u, 0, 1));
        isBackpedal = true;
        legCycle = 0.88 * (1 - smoothstep(u, 0.82, 1));
        allowStrideStep = true;
        strideIntensity = 0.56 * (1 - 0.3 * u);
        const fade = 1 - smoothstep(u, 0.72, 1);
        bPitch = -0.1 * fade;
        owlFlapAmp = 0.68 * fade;
      } else {
        const u = clamp((age - 1.04) / 0.08, 0, 1);
        const settle = sin(u * PI);
        fwd = 0;
        landBounce = settle * 0.52;
        sy = 1 - 0.09 * settle;
        sx = 1 + 0.05 * settle;
        sz = 1 + 0.05 * settle;
      }
    }

    // 2) Apply horizontal world position & advance distance-synced gaitPhase (zero moonwalking!)
    anchor.rotation.y = facingYaw;
    anchor.position
      .copy(strike.homePos)
      .addScaledVector(strike.forward, fwd)
      .addScaledVector(strike.right, lat);

    const dx = anchor.position.x - strike.prevX;
    const dz = anchor.position.z - strike.prevZ;
    const ds = Math.hypot(dx, dz);
    strike.prevX = anchor.position.x;
    strike.prevZ = anchor.position.z;
    if (ds > 1e-4) {
      strike.gaitPhase += (ds / Math.max(0.45, strike.strideLen)) * PI * 2 * gaitMul;
    }

    // 3) Compute grounded vertical lift using the freshly advanced gaitPhase
    let lift = 0;
    const gaitAbs = Math.abs(sin(strike.gaitPhase));
    if (kind === "tackle") {
      lift = (age < 0.8 ? 0.029 : 0.048) * gaitAbs * legCycle;
    } else if (kind === "scratch") {
      if (age <= 0.13) {
        lift = 0;
      } else if (age <= 0.36) {
        const u = clamp((age - 0.13) / 0.23, 0, 1);
        lift = isOwl
          ? lerp(0.06, 0.2, smoothstep(u, 0, 0.24)) + 0.04 * sin(u * PI)
          : gaitAbs * 0.048 * smoothstep(u, 0, 0.2) * (1 - smoothstep(u, 0.84, 1));
      } else if (age <= 0.44) {
        const u = clamp((age - 0.36) / 0.08, 0, 1);
        lift = isOwl ? lerp(0.2, 0.1, u) : 0;
      } else if (age <= 0.69) {
        lift = isOwl ? 0.1 + 0.04 * sin((age - 0.44) * PI * 4) : 0;
      } else if (age <= 0.77) {
        const u = clamp((age - 0.69) / 0.08, 0, 1);
        lift = isOwl ? lerp(0.1, 0.2, u) : sin(u * PI) * 0.058;
      } else if (age <= 1.08) {
        const u = clamp((age - 0.77) / 0.31, 0, 1);
        if (isOwl) {
          lift = 0.2 * (1 - smoothstep(u, 0.76, 1));
        } else if (age < 0.9) {
          const ub = clamp((age - 0.77) / 0.13, 0, 1);
          lift = sin(ub * PI) * 0.128;
        } else {
          const ut = clamp((age - 0.9) / 0.18, 0, 1);
          lift = gaitAbs * 0.038 * (1 - smoothstep(ut, 0.78, 1));
        }
      } else {
        lift = 0;
      }
    } else {
      // Quick Dash lift
      if (kind === "quick_dash") {
        if (age <= 0.1 || age >= 0.9) {
          lift = 0;
        } else if (age <= 0.44) {
          const u = clamp((age - 0.1) / 0.34, 0, 1);
          lift = isOwl
            ? lerp(0.12, 0.16, sin(u * PI))
            : gaitAbs * 0.028 * smoothstep(u, 0, 0.15);
        } else if (age <= 0.58) {
          const u = clamp((age - 0.44) / 0.14, 0, 1);
          lift = isOwl ? lerp(0.14, 0.16, sin(u * PI)) : 0.015 * (1 - sin(u * PI));
        } else {
          const u = clamp((age - 0.58) / 0.32, 0, 1);
          lift = isOwl
            ? 0.15 * (1 - smoothstep(u, 0.76, 1))
            : gaitAbs * 0.038 * (1 - smoothstep(u, 0.82, 1));
        }
      } else if (kind === "peck") {
        if (age <= 0.1 || age >= 1.04) {
          lift = 0;
        } else if (age <= 0.31) {
          const u = clamp((age - 0.1) / 0.21, 0, 1);
          lift = isOwl
            ? lerp(0.08, 0.2, smoothstep(u, 0, 0.25)) + 0.04 * sin(u * PI)
            : gaitAbs * 0.04 * smoothstep(u, 0, 0.2) * (1 - smoothstep(u, 0.85, 1));
        } else if (age <= 0.36) {
          const u = clamp((age - 0.31) / 0.05, 0, 1);
          lift = isOwl ? lerp(0.2, 0.15, u) : 0;
        } else if (age <= 0.72) {
          lift = isOwl ? 0.15 + 0.04 * (peckJabR + peckJabL) : 0;
        } else {
          const u = clamp((age - 0.72) / 0.32, 0, 1);
          lift = isOwl
            ? 0.18 * (1 - smoothstep(u, 0.76, 1))
            : gaitAbs * 0.055 * sin(u * PI);
        }
      } else if (kind === "bite") {
        if (age <= 0.13 || age >= 1.02) {
          lift = 0;
        } else if (age <= 0.37) {
          const u = clamp((age - 0.13) / 0.24, 0, 1);
          lift = isOwl
            ? lerp(0.08, 0.18, smoothstep(u, 0, 0.25)) + 0.02 * sin(u * PI)
            : gaitAbs * 0.04 * smoothstep(u, 0, 0.2) * (1 - smoothstep(u, 0.85, 1));
        } else if (age <= 0.44) {
          const u = clamp((age - 0.37) / 0.07, 0, 1);
          lift = isOwl ? lerp(0.18, 0.12, u) : 0;
        } else if (age <= 0.56) {
          lift = isOwl ? 0.1 : 0;
        } else if (age <= 0.68) {
          const u = clamp((age - 0.56) / 0.12, 0, 1);
          lift = isOwl ? lerp(0.1, 0.18, u) : sin(u * PI) * 0.045;
        } else {
          const u = clamp((age - 0.68) / 0.34, 0, 1);
          lift = isOwl
            ? 0.18 * (1 - smoothstep(u, 0.76, 1))
            : gaitAbs * 0.058 * sin(u * PI);
        }
      } else if (kind === "tail_whip") {
        if (age <= 0.12 || age >= 1.04) {
          lift = 0;
        } else if (age <= 0.36) {
          const u = clamp((age - 0.12) / 0.24, 0, 1);
          lift = isOwl
            ? lerp(0.08, 0.18, smoothstep(u, 0, 0.25)) + 0.04 * sin(u * PI)
            : gaitAbs * 0.04 * smoothstep(u, 0, 0.2) * (1 - smoothstep(u, 0.85, 1));
        } else if (age <= 0.44) {
          const u = clamp((age - 0.36) / 0.08, 0, 1);
          lift = isOwl ? lerp(0.18, 0.12, u) : 0;
        } else if (age <= 0.62) {
          const spinU = clamp((age - 0.44) / 0.18, 0, 1);
          const spinEnv = sin(spinU * PI);
          lift = (isOwl ? 0.12 : 0) + 0.08 * spinEnv;
        } else if (age <= 0.7) {
          const u = clamp((age - 0.62) / 0.08, 0, 1);
          lift = isOwl ? lerp(0.12, 0.18, u) : 0;
        } else {
          const u = clamp((age - 0.7) / 0.34, 0, 1);
          lift = isOwl
            ? 0.18 * (1 - smoothstep(u, 0.76, 1))
            : gaitAbs * 0.068 * sin(u * PI);
        }
      } else if (kind === "body_slam") {
        if (age <= 0.14 || age >= 1.14) {
          lift = 0;
        } else if (age <= 0.34) {
          const u = clamp((age - 0.14) / 0.2, 0, 1);
          lift = isOwl
            ? lerp(0.06, 0.2, smoothstep(u, 0, 0.3))
            : gaitAbs * 0.04 * smoothstep(u, 0, 0.2) * (1 - smoothstep(u, 0.85, 1));
        } else if (age <= 0.54) {
          const u = clamp((age - 0.34) / 0.2, 0, 1);
          lift = 1.12 * sin(clamp(u / 0.85, 0, 1) * PI * 0.5);
        } else if (age <= 0.62) {
          const u = clamp((age - 0.54) / 0.08, 0, 1);
          lift = 1.12 * (1 - u ** 2.2);
        } else if (age <= 0.74) {
          const u = clamp((age - 0.62) / 0.12, 0, 1);
          lift = sin(clamp((u - 0.15) / 0.85, 0, 1) * PI) * 0.14;
        } else {
          const u = clamp((age - 0.74) / 0.4, 0, 1);
          lift = isOwl
            ? 0.18 * (1 - smoothstep(u, 0.76, 1))
            : gaitAbs * 0.058 * sin(u * PI);
        }
      } else if (kind === "horn_ram") {
        if (age <= 0.24 || age >= 1.12) {
          lift = 0;
        } else if (age <= 0.52) {
          const u = clamp((age - 0.24) / 0.28, 0, 1);
          lift = isOwl
            ? lerp(0.06, 0.16, smoothstep(u, 0, 0.22))
            : gaitAbs * 0.048 * smoothstep(u, 0, 0.2) * (1 - smoothstep(u, 0.88, 1));
        } else if (age <= 0.62) {
          const gore = smoothstep(age, 0.535, 0.575);
          lift = isOwl ? 0.12 + 0.08 * gore : 0.03 * gore;
        } else if (age <= 0.76) {
          const u = clamp((age - 0.62) / 0.14, 0, 1);
          lift = isOwl ? lerp(0.2, 0.18, u) : 0.03 * (1 - u);
        } else {
          const u = clamp((age - 0.76) / 0.36, 0, 1);
          lift = isOwl
            ? 0.18 * (1 - smoothstep(u, 0.76, 1))
            : gaitAbs * 0.068 * sin(u * PI);
        }
      } else if (kind === "pounce") {
        if (age <= 0.16 || age >= 1.04) {
          lift = 0;
        } else if (age <= 0.48) {
          const u = clamp((age - 0.16) / 0.32, 0, 1);
          lift = 0.72 * sin(u * PI);
        } else if (age <= 0.54) {
          lift = 0;
        } else if (age <= 0.86) {
          const v = clamp((age - 0.54) / 0.32, 0, 1);
          lift = 0.54 * sin(v * PI);
        } else {
          const u = clamp((age - 0.86) / 0.18, 0, 1);
          lift = isOwl
            ? 0.14 * (1 - smoothstep(u, 0.7, 1))
            : gaitAbs * 0.038 * (1 - smoothstep(u, 0.78, 1));
        }
      } else if (kind === "uppercut") {
        if (age <= 0.11 || age >= 1.04) {
          lift = 0;
        } else if (age <= 0.35) {
          const u = clamp((age - 0.11) / 0.24, 0, 1);
          lift = isOwl
            ? lerp(0.08, 0.18, smoothstep(u, 0, 0.25))
            : gaitAbs * 0.04 * smoothstep(u, 0, 0.2) * (1 - smoothstep(u, 0.85, 1));
        } else if (age <= 0.44) {
          const u = clamp((age - 0.35) / 0.09, 0, 1);
          lift = isOwl ? lerp(0.18, 0.08, u) : 0;
        } else if (age <= 0.62) {
          const liftPulse = pulse(age, 0.45, 0.525, 0.64);
          lift = (isOwl ? 0.1 : 0) + 0.34 * liftPulse;
        } else if (age <= 0.74) {
          const u = clamp((age - 0.62) / 0.12, 0, 1);
          lift = isOwl ? lerp(0.24, 0.18, u) : 0.08 * (1 - u);
        } else {
          const u = clamp((age - 0.74) / 0.3, 0, 1);
          lift = isOwl
            ? 0.18 * (1 - smoothstep(u, 0.76, 1))
            : gaitAbs * 0.058 * sin(u * PI);
        }
      }
    }

    anchor.position.y = terrainHeight(anchor.position.x, anchor.position.z) + lift;

    // 4) Fire explicit launch/skid onStep cues + distance-synced stride crossings
    const fireCue = (
      bit: number,
      cueTime: number,
      intensity: number,
      stepKind: MeleeStepKind,
    ) => {
      if ((strike.cueFlags & bit) === 0 && age >= cueTime) {
        strike.cueFlags |= bit;
        strike.onStep?.(anchor.position.clone(), intensity, stepKind);
      }
    };

    if (kind === "tackle") {
      fireCue(1, 0.15, 0.86, "launch");
      fireCue(2, 0.635, 0.62, "skid");
      fireCue(4, 1.032, 0.36, "stride");
      fireCue(8, 1.19, 0.28, "stride");
      fireCue(16, 1.51, 0.39, "skid");
    } else if (kind === "scratch") {
      fireCue(1, 0.12, 0.82, "launch");
      fireCue(2, 0.37, 0.86, "skid");
      fireCue(4, 0.74, 0.76, "launch");
    } else if (kind === "quick_dash") {
      fireCue(1, 0.1, 0.92, "launch");
      fireCue(2, 0.46, 0.88, "skid");
      fireCue(4, 0.52, 0.78, "skid");
    } else if (kind === "peck") {
      fireCue(1, 0.09, 0.8, "launch");
      fireCue(2, 0.32, 0.84, "skid");
    } else if (kind === "bite") {
      fireCue(1, 0.12, 0.84, "launch");
      fireCue(2, 0.38, 0.86, "skid");
      fireCue(4, 0.62, 0.76, "skid");
    } else if (kind === "tail_whip") {
      fireCue(1, 0.11, 0.84, "launch");
      fireCue(2, 0.37, 0.86, "skid");
      fireCue(4, 0.64, 0.82, "skid");
    } else if (kind === "body_slam") {
      fireCue(1, 0.13, 0.9, "launch");
      fireCue(2, 0.35, 0.96, "launch");
      fireCue(4, 0.7, 0.92, "skid");
    } else if (kind === "horn_ram") {
      fireCue(1, 0.1, 0.78, "skid");
      fireCue(2, 0.21, 0.84, "skid");
      fireCue(4, 0.66, 0.86, "skid");
    } else if (kind === "pounce") {
      fireCue(1, 0.15, 0.92, "launch");
      fireCue(2, 0.55, 0.88, "launch");
      fireCue(4, 0.85, 0.82, "skid");
    } else if (kind === "uppercut") {
      fireCue(1, 0.1, 0.84, "launch");
      fireCue(2, 0.36, 0.86, "skid");
      fireCue(4, 0.7, 0.8, "skid");
    }

    const strideIdx = Math.floor(strike.gaitPhase / PI);
    if (strideIdx > strike.lastStrideIdx) {
      strike.lastStrideIdx = strideIdx;
      if (allowStrideStep && lift <= (isOwl ? 0.06 : 0.095)) {
        strike.onStep?.(anchor.position.clone(), strideIntensity, "stride");
      }
    }

    // 5) Write smoothed root & bone transforms (rig-specific articulation!)
    poseX = px;
    poseY = py;
    poseZ = pz;
    posePitch = bPitch;
    poseYaw = bYaw;
    poseRoll = bRoll;
    poseSx = sx;
    poseSy = sy;
    poseSz = sz;
    poseHeadPitch = hPitch;
    poseHeadYaw = hYaw;
    poseHeadRoll = hRoll;

    motionRoot.position.set(poseX, poseY, poseZ);
    motionRoot.scale.set(poseSx, poseSy, poseSz);
    motionRoot.rotation.set(0, 0, 0);
    if (bodyRef) bodyRef.bone.position.copy(bodyRef.pos);
    turn("body", posePitch, poseYaw, poseRoll);
    turn("head", poseHeadPitch, poseHeadYaw, poseHeadRoll);

    const gPhase = strike.gaitPhase;
    const gSin = sin(gPhase);
    const dirSign = isBackpedal ? -0.78 : 1.0;
    const innerSide = sideSign > 0 ? -1 : 1; // sideSign=+1 is +X (left), so inner limb toward target is R (-1)

    if (hasBone("tail")) {
      const tailPitch =
        0.38 * coil -
        0.34 * sprint +
        0.24 * recoilPose -
        0.18 * ramCrunch +
        0.16 * gSin * legCycle +
        tailWhipPitch -
        0.25 * pounceReach;
      const tailWag =
        -0.85 * poseYaw -
        0.65 * poseRoll +
        0.26 * gSin * legCycle +
        tailWhipYaw +
        tailTwitch;
      turn("tail", tailPitch, tailWag, 0);
    }

    if (hasBone("cloak")) {
      const cloakLift = 0.32 * sprint + 0.18 * recoilPose + 0.1 * Math.abs(gSin) * legCycle;
      turn("cloak", cloakLift, -0.5 * poseRoll - 0.35 * poseYaw, 0);
    }

    if (hasBone("earL") && hasBone("earR")) {
      const earPitch = -0.52 * sprint - 0.32 * coil - 0.24 * ramCrunch + 0.26 * brakePose;
      turn("earL", earPitch, 0, -0.14 * sprint + 0.1 * brakePose);
      turn("earR", earPitch, 0, 0.14 * sprint - 0.1 * brakePose);
    }

    if (hasBone("branchL") && hasBone("branchR")) {
      const bSway = 0.22 * gSin * legCycle;
      turn(
        "branchL",
        -0.36 * posePitch + bSway,
        0,
        0.26 * coil - 0.34 * ramCrunch + 0.22 * brakePose + 0.3 * poseRoll,
      );
      turn(
        "branchR",
        -0.36 * posePitch - bSway,
        0,
        -0.26 * coil + 0.34 * ramCrunch - 0.22 * brakePose + 0.3 * poseRoll,
      );
    }

    // Quadruped / Stag legs (legFL, legFR, legBL, legBR)
    if (hasBone("legFL") && hasBone("legFR") && hasBone("legBL") && hasBone("legBR")) {
      const legAmp = (isGallop ? 0.88 : 0.68) * legCycle * dirSign;
      const gallopOffset = isGallop ? 0.55 : PI;
      const backOffset = isGallop ? PI - 0.55 : 0;

      for (const side of ["L", "R"] as const) {
        const sign = side === "L" ? 1 : -1;
        const cAmt = side === "L" ? cockL : cockR;
        const sAmt = side === "L" ? slashL : slashR;
        const isInner = sign === innerSide;
        const dCock = isInner ? dashCock : 0;
        const dSwipe = isInner ? dashSwipe : 0;
        const jabAmt = side === "R" ? peckJabR : peckJabL;
        const uCock = side === "R" ? upperCockR : 0;
        const uDrive = side === "R" ? upperDriveR : 0;
        const scrape = side === "R" ? scrapePawR : 0;

        const baseFront =
          (side === "L" ? cos(gPhase) : cos(gPhase + gallopOffset)) * legAmp +
          0.42 * coil -
          0.38 * brakePose -
          0.26 * recoilPose +
          0.28 * ramCrunch +
          0.55 * slamTuck -
          0.45 * slamSplay -
          1.25 * pounceReach -
          0.65 * jabAmt +
          0.72 * scrape;
        const strikeFrontPitch =
          -1.75 * cAmt +
          0.78 * sAmt -
          1.05 * dCock +
          0.48 * dSwipe +
          0.95 * uCock -
          1.95 * uDrive;
        const strikeFrontYaw =
          -sign * 0.34 * cAmt +
          sign * 0.64 * sAmt +
          sign * 0.54 * dSwipe +
          0.25 * uCock -
          0.48 * uDrive;
        const strikeFrontRoll =
          sign * 0.56 * cAmt -
          sign * 0.44 * sAmt +
          sign * 0.46 * dCock -
          sign * 0.38 * dSwipe -
          0.35 * uCock -
          0.28 * uDrive +
          sign * 0.68 * slamSplay -
          0.18 * Math.abs(scrape);

        const strikeBlend = clamp(cAmt + sAmt + dCock + dSwipe + uCock + uDrive, 0, 1);
        const fPitch = lerp(baseFront, strikeFrontPitch, strikeBlend);
        turn("legF" + side, fPitch, strikeFrontYaw, strikeFrontRoll);

        const baseBack =
          (side === "L" ? cos(gPhase + PI) : cos(gPhase + backOffset)) * legAmp -
          0.48 * coil +
          0.32 * brakePose +
          0.32 * ramCrunch +
          0.34 * (cockL + cockR + slashL + slashR) * 0.5 -
          0.55 * slamTuck +
          0.45 * slamSplay +
          0.85 * pounceReach;
        turn("legB" + side, baseBack, 0, sign * (0.14 * brakePose + 0.62 * slamSplay));
      }
    }

    // Biped / Ent / Owl legs (legL, legR)
    if (!articulated && hasBone("legL") && hasBone("legR")) {
      const legAmp = (isOwl ? 0.42 : isGallop ? 0.86 : 0.68) * legCycle * dirSign;
      const slashStance = clamp(cockL + slashL + cockR + slashR + upperCockR + upperDriveR, 0, 1);
      for (const side of ["L", "R"] as const) {
        const sign = side === "L" ? 1 : -1;
        if (isOwl) {
          const talonRake =
            (side === "L" ? slashL : slashR) * -0.68 +
            (sign === innerSide ? dashSwipe * -0.58 : 0) +
            ramCrunch * -0.52 -
            0.95 * pounceReach -
            0.45 * slamSplay +
            (side === "R" ? 0.55 * scrapePawR - 0.85 * upperDriveR : 0);
          const talonTuck = 0.42 * sprint - 0.24 * recoilPose + 0.48 * slamTuck;
          turn("leg" + side, talonTuck + talonRake + sign * gSin * legAmp * 0.4, 0, sign * 0.45 * slamSplay);
        } else {
          const baseLeg =
            sign * gSin * legAmp -
            0.3 * coil +
            sign * 0.24 * slashStance +
            sign * 0.22 * brakePose +
            (kind === "tackle" ? sign * 0.52 * pulse(age, 0.39, 0.482, 0.65) : 0) +
            0.18 * recoilPose -
            0.62 * slamTuck +
            0.38 * slamSplay +
            0.65 * pounceReach;
          turn("leg" + side, baseLeg, 0, sign * (0.12 * (brakePose + slashStance) + 0.55 * slamSplay));
        }
      }
    }

    // Biped / Ent / Dual-rig arms (armL, armR)
    if (!articulated && hasBone("armL") && hasBone("armR")) {
      const armPump = (isGallop ? 0.84 : 0.64) * legCycle * dirSign;
      for (const side of ["L", "R"] as const) {
        const sign = side === "L" ? 1 : -1;
        const cAmt = side === "L" ? cockL : cockR;
        const sAmt = side === "L" ? slashL : slashR;
        const isInner = sign === innerSide;
        const dCock = isInner ? dashCock : 0;
        const dSwipe = isInner ? dashSwipe : 0;
        const jabAmt = side === "R" ? peckJabR : peckJabL;
        const uCock = side === "R" ? upperCockR : 0;
        const uDrive = side === "R" ? upperDriveR : 0;
        const uCounter = side === "L" ? upperDriveR : 0;
        const scrape = side === "R" ? scrapePawR : 0;

        // Counter-arm sweep during tackle ram & quick dash sprint
        const aeroTuck =
          kind === "tackle" || kind === "horn_ram"
            ? 0.62 * (sprint + ramCrunch)
            : kind === "quick_dash"
              ? 0.56 * sprint
              : 0;
        const basePitch =
          -sign * gSin * armPump +
          0.36 * coil +
          aeroTuck -
          0.32 * brakePose -
          0.25 * spinFlare -
          0.45 * slamTuck -
          0.35 * slamSplay -
          1.35 * pounceReach +
          0.65 * scrape +
          0.48 * uCounter;
        const strikePitch =
          -1.36 * cAmt +
          0.64 * sAmt -
          1.08 * dCock +
          0.52 * dSwipe -
          1.15 * jabAmt +
          0.95 * uCock -
          1.95 * uDrive;
        const strikeYaw =
          -sign * 0.32 * cAmt +
          sign * 0.6 * sAmt +
          sign * 0.58 * dSwipe +
          0.25 * uCock -
          0.48 * uDrive;
        const strikeRoll =
          sign * 0.58 * cAmt -
          sign * 0.48 * sAmt +
          sign * 0.5 * dCock -
          sign * 0.44 * dSwipe -
          sign * 0.15 * jabAmt -
          0.35 * uCock -
          0.28 * uDrive +
          sign * (0.95 * spinFlare + 0.72 * slamSplay + 0.35 * uCounter);

        const strikeBlend = clamp(cAmt + sAmt + dCock + dSwipe + jabAmt + uCock + uDrive, 0, 1);
        const relaxRoll = -sign * 0.18 * (1 - clamp(strikeBlend + spinFlare + slamSplay, 0, 1));
        turn(
          "arm" + side,
          kind === "tackle"
            ? lerp(basePitch, -0.92 + sign * 0.27, pulse(age, 0.31, 0.46, 0.735))
            : lerp(basePitch, strikePitch, strikeBlend),
          strikeYaw,
          relaxRoll + strikeRoll,
        );
      }
    }

    // Owl wings & dual-rig wings (wingL, wingR — e.g. Puffowl, Galeblade, Glaivewing)
    if (hasBone("wingL") && hasBone("wingR")) {
      const hasArmsToo = hasBone("armL") && hasBone("armR");
      const flapBeat = sin(gPhase * 1.15) * owlFlapAmp;
      const peckFlare = clamp(peckJabR + peckJabL, 0, 1);
      for (const side of ["L", "R"] as const) {
        const sign = side === "L" ? 1 : -1;
        const cAmt = side === "L" ? cockL : cockR;
        const sAmt = side === "L" ? slashL : slashR;
        const isInner = sign === innerSide;
        const dCock = isInner ? dashCock : 0;
        const dSwipe = isInner ? dashSwipe : 0;
        const uCock = side === "R" ? upperCockR : 0;
        const uDrive = side === "R" ? upperDriveR : 0;
        const strikeBlend = clamp(cAmt + sAmt + dCock + dSwipe + uCock + uDrive, 0, 1);

        if (isOwl || !hasArmsToo) {
          // Primary owl wing choreography: swoop beats, wing-slash, peck thrust flare, spin & uppercut
          const basePitch =
            0.24 * sprint +
            0.34 * ramCrunch -
            0.18 * recoilPose +
            0.48 * peckFlare -
            0.35 * slamTuck;
          const baseFlap =
            -0.18 * (1 - sprint - owlFlapAmp) +
            0.38 * sprint +
            owlWingLift +
            flapBeat +
            0.55 * peckFlare +
            0.85 * spinFlare +
            0.95 * slamSplay -
            0.42 * slamTuck +
            0.65 * pounceReach;
          const slashPitch =
            -1.16 * cAmt +
            0.58 * sAmt -
            0.95 * dCock +
            0.46 * dSwipe +
            0.95 * uCock -
            1.95 * uDrive;
          const slashYaw =
            -sign * 0.26 * cAmt +
            sign * 0.56 * sAmt +
            sign * 0.52 * dSwipe +
            0.25 * uCock -
            0.45 * uDrive;
          const slashRoll =
            sign *
            (0.86 * cAmt -
              0.58 * sAmt +
              0.72 * dCock -
              0.52 * dSwipe -
              0.42 * uCock +
              0.88 * uDrive);
          turn(
            "wing" + side,
            lerp(basePitch, slashPitch, strikeBlend),
            slashYaw,
            lerp(sign * baseFlap, slashRoll, strikeBlend),
          );
        } else {
          // Dual-rig winged biped (Galeblade / Glaivewing): wings flare wide on chamber, spin, slam & uppercut!
          const wingFlare =
            0.34 * coil +
            0.52 * (cockL + cockR) +
            0.38 * (slashL + slashR) +
            0.42 * dashSwipe +
            0.28 * brakePose +
            0.55 * peckFlare +
            0.82 * spinFlare +
            0.85 * slamSplay +
            0.65 * upperDriveR +
            0.5 * pounceReach +
            0.22 * sin(gPhase) * legCycle;
          const wingPitch =
            0.26 * sprint -
            0.24 * (cockL + cockR) +
            0.3 * ramCrunch +
            0.36 * peckFlare;
          turn("wing" + side, wingPitch, -sign * 0.25 * sAmt, sign * (wingFlare - 0.12));
        }
      }
    }

    gallop = isGallop ? 1 : 0;
    meleeResTmp.lift = lift;
    meleeResTmp.legCycle = legCycle;
    meleeResTmp.landBounce = landBounce;
    return meleeResTmp;
  }

  function playAction(type: ActorActionType, actionOpts: ActorActionOptions = {}) {
    const charged = chargedStrikes.get(anchor.position);
    if (charged) {
      chargedStrikes.delete(anchor.position);
      if (type === "cast" && actionOpts.castStyle === "lunge") {
        playMeleeStrike({
          ...charged,
          onImpact: actionOpts.onTrigger ?? charged.onImpact,
        });
        return;
      }
    }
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
      dur: actionOpts.tackle ? TACKLE_END - TACKLE_HIT : actionOpts.dur ?? d,
      triggerAt: actionOpts.triggerAt ?? trig,
      castStyle: actionOpts.castStyle ?? "lob",
      hitStyle: actionOpts.hitStyle ?? "push",
      tackle: actionOpts.tackle,
      heavy: Boolean(actionOpts.heavy),
      onTrigger: actionOpts.onTrigger,
    };
    if (type === "hit") {
      flashTimer = flashHold + flashRecovery;
      const element = anchor.parent?.userData.spellHitTint;
      flashTint.value.setHex(actionOpts.flashHex ?? 0xffe1a1);
      if (typeof element === "number") flashTint.value.lerp(new THREE.Color(element), 0.82);

      // Instant frame-0 impact crunch pose (zero lag; ready immediately for hitstop freeze-frame!)
      hitstopTremorAge = 0;
      const heavyBody = actorMass >= 1.4;
      const invMass = clamp(actorMass ** -1.2, 0.56, 1.5);
      const h = (action.heavy ? 1.32 : 0.94) * invMass;
      const style = action.hitStyle;
      const comp = heavyBody ? 0.26 : 0.2;
      const squashSy = action.tackle ? 0.89 : clamp(1 - comp * (action.heavy ? 1.15 : 1.0), 0.68, 0.82);
      const spread = 1 / Math.sqrt(squashSy);

      poseX = 0;
      poseY = 0;
      poseZ = action.tackle ? 0 : -Math.max(0.08 * h, style === "crush" ? 0.12 * h : 0.14 * h);
      posePitch = style === "crush" ? 0.22 * h : -0.18 * h;
      poseYaw = heavyBody ? 0.2 : style === "snap" ? 0.14 * h : 0.08 * h;
      poseRoll = 0.08 * h;
      poseSx = spread;
      poseSy = squashSy;
      poseSz = spread;
      poseHeadPitch = style === "crush" ? 0.16 * h : -0.14 * h;
      poseHeadYaw = -0.12 * h;
      poseHeadRoll = -0.06 * h;

      motionRoot.position.set(poseX, poseY, poseZ);
      motionRoot.scale.set(poseSx, poseSy, poseSz);
      if (bodyRef) {
        bodyRef.bone.position.copy(bodyRef.pos);
        turn("body", posePitch, poseYaw, poseRoll);
      }
      turn("head", poseHeadPitch, poseHeadYaw, poseHeadRoll);

      flashStrength.value = action.tackle ? 0.48 : 1;
      lastBlinkClosed = qaBlinkOverride ?? 0.88;
      blinkUniform.value = lastBlinkClosed;
    }
  }

  function setCaptured(captured: boolean) {
    captureTarget = captured ? 1 : 0;
  }

  function setHighlight(active: boolean) {
    highlightTarget = active ? 1 : 0;
  }

  function setBlinkForQa(value: number | null) {
    qaBlinkOverride = value === null ? null : clamp(value, 0, 1);
    if (qaBlinkOverride !== null) {
      lastBlinkClosed = qaBlinkOverride;
      blinkUniform.value = qaBlinkOverride;
    }
  }

  function getBlinkDebugState(): BlinkDebugState {
    return {
      blinkClosed: Number(lastBlinkClosed.toFixed(3)),
      hasEyelids: hasShaderBlink,
      shaderBlink: hasShaderBlink,
      hasCatchlights: hasShaderBlink,
      lidVisible: hasShaderBlink && lastBlinkClosed > 0.02,
      lidRotX: hasShaderBlink ? Number(lerp(-0.92, 0.44, lastBlinkClosed).toFixed(3)) : 0,
      lidSweep: hasShaderBlink ? Number(lastBlinkClosed.toFixed(3)) : 0,
      speciesKey,
    };
  }

  function getWorldCenter(out = new THREE.Vector3()): THREE.Vector3 {
    anchor.updateMatrixWorld(true);
    out.set(0, targetHeight * 0.52, 0);
    anchor.localToWorld(out);
    return out;
  }

  const castFwdTmp = new THREE.Vector3();
  const castUpTmp = new THREE.Vector3();

  function getCastOrigin(out = new THREE.Vector3()): THREE.Vector3 {
    // The snout can cross the target center during contact, reversing the hit normal.
    if (melee) return getWorldCenter(out);
    anchor.updateMatrixWorld(true);
    if (headBoneRef) {
      headBoneRef.bone.getWorldPosition(out);
      // Across all species GLBs, head-bone local +X points straight out the snout/nose and +Y is up
      castFwdTmp.set(1, 0, 0).transformDirection(headBoneRef.bone.matrixWorld);
      castUpTmp.set(0, 1, 0).transformDirection(headBoneRef.bone.matrixWorld);
      castFwdTmp.y = clamp(castFwdTmp.y, -0.2, 0.36);
      if (castFwdTmp.lengthSq() > 1e-5) {
        castFwdTmp.normalize();
      } else {
        castFwdTmp.set(Math.sin(anchor.rotation.y), 0, Math.cos(anchor.rotation.y));
      }

      if (rig === "tamer") {
        out.addScaledVector(castFwdTmp, targetHeight * 0.32);
        out.addScaledVector(castUpTmp, -targetHeight * 0.14);
      } else {
        // Place cast origin cleanly IN FRONT OF snout/mouth so breath & spells never cover the caster's face!
        const eyeClearance = eyeSpec ? (eyeSpec.lx + eyeSpec.rx * 3.4) * scale : 0;
        const snoutOffset = Math.max(
          targetHeight * (isQuad ? 0.43 : 0.38),
          eyeClearance,
        );
        const mouthUp = eyeSpec
          ? (eyeSpec.ly - eyeSpec.ry * 0.9) * scale
          : targetHeight * 0.04;
        out.addScaledVector(castFwdTmp, snoutOffset);
        out.addScaledVector(castUpTmp, mouthUp);
      }
      out.y = Math.max(out.y, anchor.position.y + targetHeight * 0.24);
      return out;
    }
    out.set(0, targetHeight * 0.62, targetHeight * 0.45);
    anchor.localToWorld(out);
    return out;
  }

  const articulated = rig === "tamer" && hasBone("forearmL") && hasBone("forearmR") && hasBone("shinL") && hasBone("shinR");

  function update(dt: number, elapsed: number, rawDt = dt) {
    const strike = melee;
    if (strike) {
      const next = strike.age + dt;
      strike.age = next;

      // Sample exact sub-hit and impact frames in chronological order even if a slow frame overshoots.
      let res = meleeResTmp;
      let lastSampled = -1;
      if (strike.subHit1At > 0 && !strike.subHit1Fired && next >= strike.subHit1At) {
        strike.subHit1Fired = true;
        res = poseMelee(strike, strike.subHit1At);
        lastSampled = strike.subHit1At;
        strike.onSubHit?.(1);
      }
      if (strike.subHit2At > 0 && !strike.subHit2Fired && next >= strike.subHit2At) {
        strike.subHit2Fired = true;
        res = poseMelee(strike, strike.subHit2At);
        lastSampled = strike.subHit2At;
        strike.onSubHit?.(2);
      }
      if (!strike.impactFired && next >= strike.impactAt) {
        strike.impactFired = true;
        res = poseMelee(strike, strike.impactAt);
        lastSampled = strike.impactAt;
        strike.onImpact?.();
      }
      if (lastSampled < 0 || next > lastSampled + 0.015) {
        res = poseMelee(strike, next);
      }

      strike.tackle?.sample(next);
      lastBlinkClosed = qaBlinkOverride ?? 0;
      gaitPhase = strike.gaitPhase;
      updateAppearance(
        dt,
        elapsed,
        res.lift,
        res.lift > 0.08,
        res.legCycle,
        res.landBounce,
        0,
      );
      if (strike.age >= strike.totalDur && melee === strike) {
        melee = null;
        anchor.position.set(
          strike.homePos.x,
          terrainHeight(strike.homePos.x, strike.homePos.z),
          strike.homePos.z,
        );
        anchor.rotation.y = strike.targetYaw;
        resetMeleePoseState();
        strike.onComplete?.();
        strike.tackle?.finish();
      }
      return;
    }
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
      jumpHeight = 0,
      slopePitch = 0,
      slopeRoll = 0,
      inBattle = false,
    } = movement;

    const targetSpeedNorm = cur?.tackle
      ? clamp(cur.tackle.speed / 4.75, 0, 1)
      : maxSpeed > 0 ? clamp(speed / maxSpeed, 0, 1) : 0;
    const prevSpeedNorm = speedNorm;
    // Responsive start-up, weighty deceleration ease into idle
    speedNorm = damp(speedNorm, targetSpeedNorm, targetSpeedNorm > speedNorm ? 10.5 : 8.5, dt);
    const speedDelta = (targetSpeedNorm - prevSpeedNorm) / Math.max(dt, 0.012);
    // Expressive forward sprint-burst launch lean & braking deceleration weight transfer
    const accelTarget = !airborne ? clamp(speedDelta * 0.095, -0.2, 0.28) : 0;
    accelLean = damp(accelLean, accelTarget, 8.8, dt);
    if (prevSpeedNorm > 0.36 && targetSpeedNorm < 0.16 && !airborne) {
      decelSettle = Math.max(decelSettle, clamp((prevSpeedNorm - targetSpeedNorm) * 0.98, 0, 0.88));
    }
    decelSettle = damp(decelSettle, 0, 6.2, dt);

    turnSmooth = damp(turnSmooth, clamp(turnRate, -5, 5), 11, dt);
    bankRoll = damp(
      bankRoll,
      clamp(-turnSmooth * 0.16 * (0.25 + 0.75 * speedNorm), -0.28, 0.28),
      10,
      dt,
    );
    groundPitch = damp(groundPitch, slopePitch, 11, dt);
    groundRoll = damp(groundRoll, slopeRoll, 11, dt);
    battleStance = damp(battleStance, inBattle && !cur ? 1 : 0, 7.5, dt);

    strideBlend = damp(strideBlend, smoothstep(speedNorm, 0.04, 0.96), 9.5, dt);
    gallop = damp(gallop, smoothstep(speedNorm, 0.5, 0.98), 7.5, dt);
    air = damp(air, airborne ? 1 : 0, 18, dt);
    rise = damp(rise, smoothstep(jumpVel, -2, 2), 16, dt);
    if (airborne) {
      lastAirVel = Math.min(lastAirVel, jumpVel);
    }
    if (wasAirborne && !airborne) {
      landingAge = 0;
      landImpact = clamp(Math.abs(lastAirVel) / 6.2, 0.45, 1.25);
      lastAirVel = 0;
    } else {
      landingAge += dt;
    }
    wasAirborne = airborne;
    const landBounce = spring(landingAge, 0, 26, 10.5) * landImpact;
    moving = damp(moving, smoothstep(speedNorm, 0.03, 0.24), 11, dt);
    const running = moving * (1 - air);

    // Smooth 0.18s leg stride-to-idle return & planted stance unwinding on stops
    const stopTarget = smoothstep(speedNorm, 0.03, 0.22) * (1 - air);
    const legLambda = stopTarget < legReturnBlend ? 16.5 : 13.0; // ~95% settled in 0.18s (3 / 16.5)
    legReturnBlend = damp(legReturnBlend, stopTarget, legLambda, dt);

    // Advance gait phase cleanly while moving; smoothly unwind to nearest planted step (k*PI) when stopping
    const gaitSpeed =
      speedNorm > 0.04
        ? rig === "biped" || rig === "ent"
          ? 5.6 + strideBlend * 8.4
          : 4.6 + strideBlend * 9.0
        : 0;
    if (gaitSpeed > 0) {
      gaitPhase += dt * gaitSpeed;
    } else if (!airborne) {
      const nearestPlant = Math.round(gaitPhase / PI) * PI;
      gaitPhase = damp(gaitPhase, nearestPlant, 16.5, dt);
    }

    // Subtle grounded pivot shuffle when turning in place
    const turnPivot = clamp(Math.abs(turnSmooth) * 0.26, 0, 0.42) * (1 - running) * (1 - air);
    if (turnPivot > 0.04 && gaitSpeed === 0) {
      gaitPhase += dt * turnPivot * 6.5;
    }
    const legCycle = Math.max(legReturnBlend, turnPivot * 0.52);

    // Tie foot-plant trigger directly to peak downward stride (beat*beat minimum at gaitPhase = k*PI)
    const stepPhase = Math.floor((gaitPhase + 0.12) / PI);
    const isIdleNow = speedNorm < 0.12 || airborne;
    if (isIdleNow) {
      stepPending = false;
      lastStepIndex = stepPhase;
    } else if (wasIdle) {
      lastStepIndex = stepPhase;
    } else if (stepPhase !== lastStepIndex) {
      lastStepIndex = stepPhase;
      if (running > 0.28) stepPending = true;
    }
    wasIdle = isIdleNow;
    const loco = running + air;
    const idle = (cur ? smoothstep(t, 0.78, 1) : 1) * (1 - loco);

    // Organic living micro-motion: lively blink cadence, ear-twitches & curious head glances
    blinkTimer -= dt;
    if (blinkAge < 0.16) blinkAge += dt;
    if (blinkTimer <= 0) {
      blinkAge = 0;
      if (blinkDoublePending) {
        blinkDoublePending = false;
        blinkTimer = 2.6 + Math.random() * 3.4;
      } else if (Math.random() < 0.22) {
        blinkDoublePending = true;
        blinkTimer = 0.21;
      } else {
        blinkTimer = 2.2 + Math.random() * 3.6;
      }
    }
    const naturalBlink =
      blinkAge < 0.14
        ? smoothstep(blinkAge, 0.0, 0.042) * (1 - smoothstep(blinkAge, 0.068, 0.14))
        : 0;
    // Instant instinctive wince blink on frame-0 hit contact!
    const hitWince = type === "hit" ? (1 - smoothstep(t, 0.18, 0.44)) * 0.88 : 0;
    const blinkClosed = qaBlinkOverride !== null ? qaBlinkOverride : Math.max(naturalBlink, hitWince);
    lastBlinkClosed = blinkClosed;

    earTwitchTimer -= dt;
    if (earTwitchAge < 0.36) earTwitchAge += dt;
    if (earTwitchTimer <= 0) {
      earTwitchAge = 0;
      earTwitchSide = Math.random() < 0.5 ? 1 : -1;
      earTwitchTimer = 2.8 + Math.random() * 4.4;
    }
    const earFlick =
      earTwitchAge < 0.32
        ? sin(earTwitchAge * 28) * exp(-earTwitchAge * 9.5) * 0.22 * (1 - air)
        : 0;

    curiosityTimer -= dt;
    if (curiosityTimer <= 0) {
      curiosityTimer = 2.4 + Math.random() * 3.2;
      if (Math.random() < 0.3) {
        curiosityYawTarget = 0;
        curiosityPitchTarget = 0;
        curiosityRollTarget = 0;
      } else {
        curiosityYawTarget = (Math.random() * 2 - 1) * 0.22;
        curiosityPitchTarget = (Math.random() * 2 - 1) * 0.075;
        curiosityRollTarget = (Math.random() * 2 - 1) * 0.085;
      }
    }
    curiosityYaw = damp(curiosityYaw, curiosityYawTarget * idle, 4.2, dt);
    curiosityPitch = damp(curiosityPitch, curiosityPitchTarget * idle, 4.2, dt);
    curiosityRoll = damp(curiosityRoll, curiosityRollTarget * idle, 4.2, dt);

    // Contrapposto weight shift & per-creature idle fidgets so nobody stands identically!
    stanceTimer -= dt;
    if (stanceTimer <= 0) {
      stanceSide = -stanceSide;
      stanceTimer = 4.2 + Math.random() * 4.8;
    }
    const stanceTarget =
      idle * (1 - battleStance * 0.72) * stanceSide * (0.72 + 0.28 * sin(elapsed * 0.55 + lifeSeed));
    stanceShift = damp(stanceShift, stanceTarget, 2.1, dt);

    fidgetTimer -= dt;
    if (fidgetAge < 2.0) fidgetAge += dt;
    if (fidgetTimer <= 0) {
      fidgetTimer = 4.0 + Math.random() * 5.2;
      if (idle > 0.75 && !cur && battleStance < 0.3) {
        fidgetAge = 0;
        const r = Math.random();
        fidgetKind =
          rig === "owl"
            ? r < 0.55
              ? "ruffle"
              : "hop"
            : rig === "tamer"
              ? r < 0.5
                ? "shift"
                : "stretch"
              : r < 0.38
                ? "hop"
                : r < 0.72
                  ? "stretch"
                  : "shift";
      }
    }
    const fidgetEnv =
      fidgetAge < 1.15
        ? smoothstep(fidgetAge, 0.0, 0.22) * (1 - smoothstep(fidgetAge, 0.65, 1.15)) * idle
        : 0;
    const fidgetHop =
      fidgetKind === "hop" && fidgetAge < 0.62
        ? Math.sin((fidgetAge / 0.62) * PI) * 0.14 * idle * (1 - battleStance)
        : 0;
    const fidgetStretch = fidgetKind === "stretch" ? fidgetEnv : 0;
    const fidgetRuffle =
      fidgetKind === "ruffle" && fidgetAge < 0.85
        ? Math.sin(fidgetAge * 26) * fidgetEnv
        : 0;

    const phase = elapsed * 2.35 + lifeSeed * 0.35 + (rig === "tamer" ? 0 : 1.1);
    const breath = sin(phase) * idle;
    const follow = sin(phase - 0.55) * idle;
    const breathShoulder = sin(phase - 0.32) * idle;

    let x = 0,
      y = fidgetHop - 0.014 * fidgetStretch,
      z = 0;
    let pitch =
        0.028 * breath +
        (rig === "tamer" ? 0.028 * idle : 0.02 * idle) -
        0.075 * fidgetStretch,
      yaw =
        (rig === "tamer" ? 0.115 : 0.095) * stanceShift +
        0.024 * sin(elapsed * 0.88 + lifeSeed) * idle,
      roll =
        (rig === "tamer" ? 0.048 : 0.042) * stanceShift +
        0.018 * sin(elapsed * 0.72 + lifeSeed) * idle;
    let sx = 1 + 0.009 * breath - 0.02 * fidgetStretch,
      sy = 1 + 0.015 * breath + 0.032 * fidgetStretch + 0.05 * (fidgetHop > 0.01 ? 1 : 0),
      sz = 1 + 0.009 * breath - 0.02 * fidgetStretch;
    let headPitch =
        0.048 * follow +
        curiosityPitch +
        0.024 * blinkClosed * idle -
        0.06 * fidgetStretch,
      headYaw =
        sin(elapsed * 1.12 + lifeSeed * 0.5) * 0.075 * idle +
        curiosityYaw -
        (rig === "tamer" ? 0.075 : 0.055) * stanceShift,
      headRoll =
        curiosityRoll +
        0.032 * sin(elapsed * 0.82 + lifeSeed) * idle -
        0.038 * stanceShift;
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
        // High athletic leap + forceful downward stomp compression (zero negative y ground-sink!)
        const leap = pulse(t, 0.02, cue * 0.66, cue);
        const stomp = pulse(t, cue * 0.84, cue + 0.04, 0.68);
        y = Math.max(0, 0.56 * leap);
        z = -0.14 * leap + 0.44 * stomp;
        pitch += -0.28 * leap + 0.44 * stomp + 0.08 * settle;
        sy += 0.18 * leap - 0.3 * stomp - 0.05 * settle;
        sx += -0.09 * leap + 0.24 * stomp;
        sz += -0.09 * leap + 0.24 * stomp;
        headPitch += -0.24 * leap + 0.34 * stomp;
        actionArmL = -1.35 * leap + 0.95 * stomp;
        actionArmR = -1.35 * leap + 0.95 * stomp;
        actionWing = 1.0 * leap - 1.05 * stomp;
        actionFrontLeg = -0.45 * leap + 0.55 * stomp;
        actionBackLeg = 0.42 * leap - 0.35 * stomp;
      } else if (style === "channel") {
        // Front legs brace heroically in place at cue while chest rears & drives sustained elemental force!
        const charge = pulse(t, 0, cue * 0.66, cue);
        const sustain = pulse(t, cue * 0.64, cue + 0.04, 0.82);
        const jitter = sustain * 0.032 * sin(cur!.age * 64);
        z = -0.32 * charge + 0.32 * sustain - 0.06 * sustain * sin(cur!.age * 26);
        y = 0.15 * charge + 0.14 * sustain;
        pitch += -0.34 * charge + 0.22 * sustain + jitter + 0.08 * settle;
        sy += 0.14 * charge - 0.05 * sustain - 0.05 * settle;
        sx += -0.06 * charge + 0.09 * sustain;
        sz += -0.06 * charge + 0.1 * sustain;
        headPitch += -0.32 * charge + 0.16 * sustain;
        actionArmL = -1.35 * charge - 0.75 * sustain;
        actionArmR = -1.35 * charge - 0.75 * sustain;
        actionWing = 1.1 * charge - 1.15 * sustain;
        actionFrontLeg = -0.46 * sustain;
        actionBackLeg = 0.42 * sustain;
      } else if (style === "lunge") {
        // Deep grounded squash coil -> rear legs drive forward explosively, horns/head lower heroically!
        const recoil = pulse(t, 0.56, 0.72, 0.94);
        z = -0.38 * coil + 1.05 * surge - 0.14 * recoil;
        y = Math.max(0, 0.16 * surge);
        pitch += 0.28 * coil + 0.12 * surge + 0.1 * recoil + 0.06 * settle;
        yaw += -0.26 * coil + 0.32 * surge;
        sy += -0.24 * coil + 0.1 * surge - 0.08 * recoil - 0.05 * settle;
        sx += 0.16 * coil - 0.07 * surge + 0.06 * recoil;
        sz += 0.16 * coil + 0.22 * surge;
        headPitch += -0.18 * coil + 0.38 * surge;
        actionArmL = -0.45 * coil - 1.2 * surge;
        actionArmR = 0.72 * coil - 1.35 * surge;
        actionWing = 0.65 * coil - 1.1 * surge;
        actionFrontLeg = 0.35 * coil - 0.6 * surge;
        actionBackLeg = -0.45 * coil + 0.78 * surge;
      } else {
        // Snappy athletic projectile heave + weighty recoil follow-through recovery step (grounded, zero sink!)
        const followBack = pulse(t, 0.52, 0.68, 0.92);
        z = -0.34 * coil + 0.72 * surge - 0.14 * followBack;
        y = Math.max(0, 0.22 * surge);
        pitch += 0.3 * coil - 0.3 * surge + 0.11 * followBack + 0.08 * settle;
        yaw += -0.26 * coil + 0.34 * surge;
        sy += -0.19 * coil + 0.14 * surge - 0.08 * followBack - 0.06 * settle;
        sx += 0.13 * coil - 0.07 * surge + 0.05 * followBack;
        sz += 0.13 * coil + 0.13 * surge;
        headPitch += -0.24 * coil + 0.26 * surge;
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
      // Instant frame-0 impact crunch (0.00-0.035s peak) + immediate knockback recoil peaking at t=0.18-0.24!
      const heavyBody = actorMass >= 1.4;
      const invMass = clamp(actorMass ** -1.2, 0.56, 1.5);
      const age = cur!.age;
      const crunch = 1 - smoothstep(age, 0.035, 0.15);
      const h = (cur!.heavy ? 1.32 : 0.94) * invMass;
      const style = cur!.hitStyle;
      const contact = 1 - smoothstep(t, 0.04, 0.18);
      const headDelay = pulse(t, 0.04, 0.22, 0.62); // Crisp head whiplash lag behind torso!
      const wob = spring(t, 0.44, 26, 6.2);

      if (style === "crush") {
        // Immediate downward compression crunch + crisp outward rebound skid (feet never sink below ground!)
        const crushEnv = Math.max(crunch, pulse(t, 0.0, 0.12, 0.3));
        const rebound = pulse(t, 0.0, 0.24, 0.76);
        x = 0.07 * h * sin(age * 160) * contact;
        y = Math.max(0, 0.16 * h * pulse(t, 0.06, 0.26, 0.72));
        z = -0.12 * h * crunch - 0.56 * h * rebound;
        pitch += 0.22 * h * crushEnv - 0.32 * h * rebound + 0.14 * wob;
        roll += 0.12 * h * rebound - 0.06 * wob;
        sx = sz = 1 + 0.24 * h * crushEnv - 0.05 * rebound;
        sy = 1 - 0.26 * h * crushEnv + 0.08 * rebound;
        headPitch += 0.16 * h * crushEnv - 0.38 * h * headDelay;
        actionArmL = 0.45 * crushEnv - 0.72 * h * rebound;
        actionArmR = 0.45 * crushEnv - 0.72 * h * rebound;
        actionWing = 0.9 * h * rebound;
      } else if (style === "snap") {
        // Fast high-chest piercing whiplash snap-back + immediate knockback!
        const snap = pulse(t, 0.0, 0.18, 0.6);
        x = 0.08 * h * sin(age * 185) * contact;
        y = 0.22 * h * snap;
        z = -0.14 * h * crunch - 0.58 * h * snap;
        pitch += -0.18 * h * crunch - 0.4 * h * snap + 0.16 * wob;
        yaw += 0.14 * h * crunch + 0.22 * h * snap;
        roll += 0.08 * h * crunch + 0.16 * h * snap - 0.07 * wob;
        sx = sz = 1 + 0.18 * crunch;
        sy = 1 - 0.2 * crunch + 0.1 * snap;
        headPitch += -0.14 * h * crunch - 0.5 * h * headDelay;
        actionArmL = -0.82 * h * snap;
        actionArmR = -0.52 * h * snap;
        actionWing = 0.95 * h * snap;
      } else if (style === "channel") {
        // Immediate impact flinch shivers building into a heavy backward shove!
        const flinch = Math.max(crunch * 0.7, pulse(t, 0.0, 0.2, 0.52));
        const shove = pulse(t, 0.02, 0.24, 0.78);
        const buzz = flinch * sin(age * 68);
        x = 0.075 * h * buzz;
        y = 0.12 * h * shove;
        z = -0.14 * h * crunch - 0.2 * h * flinch - 0.52 * h * shove;
        pitch += (-0.18 * flinch - 0.32 * shove + 0.08 * buzz) * h + 0.14 * wob;
        roll += (0.14 * shove + 0.06 * buzz) * h - 0.06 * wob;
        sx = sz = 1 + 0.18 * crunch;
        sy = 1 - 0.2 * crunch;
        headPitch += -0.14 * h * crunch - 0.42 * h * headDelay;
        actionArmL = -0.65 * h * (flinch * 0.5 + shove);
        actionArmR = -0.65 * h * (flinch * 0.5 + shove);
        actionWing = 0.8 * h * shove;
      } else if (cur!.tackle) {
        const slip = pulse(age, 0, 0.092, 0.31),
          catchStep = pulse(age, 0.15, 0.31, 0.59);
        x = 0.038 * slip;
        y = 0;
        z = 0;
        pitch += -0.47 * slip + 0.315 * catchStep;
        yaw += 0.29 * slip - 0.16 * catchStep;
        roll += 0.14 * slip - 0.13 * catchStep;
        headPitch += -0.28 * pulse(age, 0.025, 0.125, 0.29) + 0.23 * pulse(age, 0.2, 0.36, 0.61);
        headYaw -= 0.22 * catchStep;
        sx = sz = 1 + 0.06 * crunch + 0.055 * catchStep;
        sy = 1 - 0.1 * crunch - 0.15 * catchStep;
        actionArmL = -1.38 * slip + 0.38 * catchStep;
        actionArmR = -0.55 * slip - 0.9 * catchStep;
        actionWing = 0.7 * slip;
        actionFrontLeg = 0.55 * slip;
        actionBackLeg = -0.38 * slip;
      } else {
        // "push": immediate grounded impact crunch -> brisk backward slide peaking at t=0.22!
        const slide = pulse(t, 0.0, 0.22, 0.76);
        x = 0.06 * h * sin(age * 150) * contact;
        y = 0.1 * h * pulse(t, 0.04, 0.24, 0.68);
        z = -0.14 * h * crunch - 0.68 * h * slide;
        pitch += -0.18 * h * crunch - 0.32 * h * slide + 0.18 * wob;
        roll += 0.08 * h * crunch + 0.18 * h * slide - 0.09 * wob;
        sx = sz = 1 + 0.2 * crunch;
        sy = 1 - 0.22 * crunch;
        headPitch += -0.14 * h * crunch - 0.36 * h * headDelay;
        actionArmL = -0.7 * h * slide;
        actionArmR = -0.7 * h * slide;
        actionWing = 0.88 * h * slide;
        actionFrontLeg = 0.48 * h * crunch - 0.35 * h * slide;
        actionBackLeg = -0.38 * h * crunch + 0.38 * h * slide;
      }
      // Enforce crisp frame-0..35ms compressed impact crunch with volume preservation
      const compression = heavyBody ? 0.26 : 0.2;
      const targetSy = cur!.tackle ? 0.89 : clamp(1 - compression * (cur!.heavy ? 1.15 : 1.0), 0.68, 0.82);
      sy = Math.min(sy, lerp(1, targetSy, crunch));
      const targetSpread = 1 / Math.sqrt(Math.max(0.65, sy));
      sx = Math.max(sx, lerp(1, targetSpread, crunch));
      sz = Math.max(sz, lerp(1, targetSpread, crunch));
      if (heavyBody) {
        yaw += 0.2 * crunch - 0.1 * pulse(age, 0.08, 0.18, 0.36);
        headYaw -= 0.12 * crunch;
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

    // Locomotion bounce, weight transfer, battle poise & terrain-aware foot grounding compensation
    const beat = sin(gaitPhase);
    const bounce = cos(2 * gaitPhase);
    const settleLean = decelSettle * (1 - running * 0.72) * (1 - air);
    const slopeMag = Math.hypot(groundPitch, groundRoll);
    const footHalfSpan = targetHeight * (isQuad ? 0.38 : 0.22);
    // Seat motionRoot subtly on steep hills so downhill/uphill paws & boots stay firmly planted
    const slopeSeatY =
      -clamp(Math.sin(slopeMag) * footHalfSpan * 0.58, 0, 0.14) * (1 - air);
    // Grounded, alert battle stance poise (expressed via sy crouch & leg bend — NEVER negative y sink!)
    const battlePulse = battleStance * sin(elapsed * 3.1 + lifeSeed * 0.5);
    y += slopeSeatY - Math.max(0, accelLean) * 0.11 - settleLean * 0.028;
    pitch +=
      groundPitch * (1 - air) +
      settleLean * 0.21 +
      accelLean * 0.68 +
      battleStance * (isQuad ? 0.055 : 0.035) +
      battlePulse * 0.018;
    roll += groundRoll * (1 - air) + bankRoll + battleStance * 0.014 * sin(elapsed * 1.9 + lifeSeed);
    headPitch -= battleStance * 0.055 + accelLean * 0.22;
    sy -= 0.15 * landBounce + 0.058 * settleLean + battleStance * (isQuad ? 0.048 : 0.036);
    sx += 0.075 * landBounce + 0.028 * settleLean + battleStance * 0.024;
    sz += 0.075 * landBounce + 0.028 * settleLean + battleStance * 0.024;

    if (rig === "tamer") {
      // Grounded stance foot contact with smooth hip bounce, lively stride & subtle counter-twist
      y +=
        legCycle * (articulated ? 0.052 * beat * beat - 0.018 : 0.042 * Math.abs(beat) - 0.014) -
        0.022 * settleLean;
      pitch +=
        running *
          (articulated
            ? 0.09 + 0.16 * strideBlend + 0.08 * gallop
            : 0.1 + 0.14 * strideBlend) +
        air * lerp(0.12, -0.14, rise);
      yaw += (articulated ? 0.165 : 0.09) * beat * legCycle * (0.48 + 0.52 * strideBlend);
      roll += (articulated ? 0.068 : 0.038) * beat * legCycle * (0.48 + 0.52 * strideBlend);
      if (articulated) headPitch -= 0.72 * pitch;
    } else if (isQuad) {
      const rock = running * lerp(0.055 * beat, 0.175 * cos(gaitPhase), gallop);
      y += legCycle * lerp(0.032 * bounce - 0.01, 0.038 + 0.068 * bounce, gallop);
      pitch += rock + air * lerp(0.16, -0.25, rise);
      yaw += 0.09 * beat * legCycle * (1 - gallop * 0.65);
      roll += 0.05 * beat * legCycle * (1 - gallop * 0.5);
    } else if (rig === "owl") {
      y += legCycle * (0.048 + 0.075 * Math.abs(beat)) + air * 0.08;
      pitch += running * (0.1 + 0.08 * strideBlend);
      roll += 0.125 * beat * legCycle;
      yaw += 0.08 * beat * legCycle;
    } else {
      // Biped / Ent (Twigkin, Dewshell, Voltkit, Pebblit) springy, bouncy Pokémon-style stride!
      y += legCycle * (0.028 + 0.054 * Math.abs(beat) - 0.012);
      roll += 0.135 * beat * legCycle;
      yaw += 0.105 * beat * legCycle;
      pitch += running * (0.085 + 0.08 * strideBlend);
    }

    if (inBattle && !airborne) {
      y = Math.max(slopeSeatY, y);
    }

    // Smooth pose cross-fading (fast 65 lambda for early hit reaction so recoil never lags!)
    const poseLambda = type === "hit" && cur!.age < 0.14 ? 65 : cur ? 28 : 14;
    poseX = damp(poseX, x, poseLambda, dt);
    poseY = damp(poseY, y, poseLambda, dt);
    poseZ = damp(poseZ, z, poseLambda, dt);
    posePitch = damp(posePitch, pitch, poseLambda, dt);
    poseYaw = damp(poseYaw, yaw, poseLambda, dt);
    poseRoll = damp(poseRoll, roll, poseLambda, dt);
    poseSx = damp(poseSx, sx, poseLambda, dt);
    poseSy = damp(poseSy, sy, poseLambda, dt);
    poseSz = damp(poseSz, sz, poseLambda, dt);
    poseHeadPitch = damp(poseHeadPitch, headPitch, poseLambda, dt);
    poseHeadYaw = damp(poseHeadYaw, headYaw, poseLambda, dt);
    poseHeadRoll = damp(poseHeadRoll, headRoll, poseLambda, dt);

    motionRoot.position.set(poseX, poseY, poseZ);
    if (type === "hit" && rawDt > dt * 2) {
      hitstopTremorAge += rawDt;
      motionRoot.position.x =
        poseX + sin(hitstopTremorAge * 170) * 0.038 * (cur!.heavy ? 1.3 : 0.9);
    }
    motionRoot.scale.set(poseSx, poseSy, poseSz);
    motionRoot.rotation.set(0, 0, 0);

    if (bodyRef) {
      bodyRef.bone.position.copy(bodyRef.pos);
      bodyRef.bone.position.y += 0.015 * breath;
      turn("body", posePitch, poseYaw, poseRoll);
    }

    // Head & facial tracking (leads smoothly into turns and focuses crisply in battle)
    turn(
      "head",
      poseHeadPitch - 0.03 * idle,
      poseHeadYaw + 0.12 * turnSmooth,
      poseHeadRoll - 0.38 * bankRoll,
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

    // Ears (Emberfox, Voltkit) — breathing sway + independent lively ear-twitch!
    if (hasBone("earL") && hasBone("earR")) {
      const earBase =
        running * (-0.32 * gallop) +
        air * lerp(0.15, -0.35, rise) +
        0.05 * blinkClosed * idle;
      const twitchL = earTwitchSide > 0 ? earFlick : earFlick * 0.25;
      const twitchR = earTwitchSide < 0 ? earFlick : earFlick * 0.25;
      turn("earL", earBase + 0.065 * follow + twitchL, 0, 0.055 * breathShoulder + twitchL * 0.7);
      turn("earR", earBase + 0.065 * follow + twitchR, 0, -0.055 * breathShoulder - twitchR * 0.7);
    }

    // Twigkin branches sway joyfully!
    if (hasBone("branchL") && hasBone("branchR")) {
      const sway = 0.075 * sin(phase * 1.3) + 0.14 * legCycle * sin(gaitPhase);
      turn("branchL", sway * 0.6, 0, sway + 0.03 * breathShoulder + (type === "cheer" ? 0.18 : 0));
      turn("branchR", -sway * 0.6, 0, -sway - 0.03 * breathShoulder - (type === "cheer" ? 0.18 : 0));
    }

    // Owl wings fold comfortably at rest, ruffle during fidgets, and beat briskly when hopping!
    if (hasBone("wingL") && hasBone("wingR")) {
      const restFold = -0.24 * (1 - air);
      const flap =
        restFold +
        idle * (0.08 * sin(phase * 1.5) + 0.04 * breathShoulder + 0.24 * fidgetRuffle) +
        legCycle * (0.28 + 0.62 * sin(gaitPhase * 1.7)) +
        air * (0.35 + 0.72 * sin(elapsed * 16)) +
        actionWing;
      turn("wingL", 0.14 * running + 0.06 * idle, 0, flap);
      turn("wingR", 0.14 * running + 0.06 * idle, 0, -flap);
    }

    if (articulated) {
      // Natural contrapposto idle stance (NO A-pose!) + fluid articulated walk/sprint cycle!
      // Lower arms dynamically out of the sculpted A-pose using restArmOut measured from the GLB rig.
      const stride = legCycle * (0.32 + 0.62 * strideBlend);
      const pump = legCycle * (0.38 + 0.68 * strideBlend);
      const reach = type === "throw" ? smoothstep(t, 0.42, 0.86) : 1;
      const slopeKnee = clamp(Math.abs(groundPitch) * 0.34 + Math.abs(groundRoll) * 0.22, 0, 0.24) * (1 - air);
      const relaxedWeight = idle * (1 - legCycle);
      for (const side of ["L", "R"]) {
        const sign = side === "L" ? 1 : -1;
        const swing = sign * beat;
        const recovery = Math.max(0, sign * sin(gaitPhase - 0.86));
        const slopeSideKnee = clamp(sign * groundRoll * 0.28, 0, 0.18) * (1 - air);

        // Relaxed contrapposto leg pose at rest: subtle weight shift, both boots firmly planted!
        const isRelaxedLeg = clamp(-sign * stanceShift, 0, 1);
        const idleKnee = relaxedWeight * (0.04 + 0.09 * isRelaxedLeg);
        const idleHipPitch = relaxedWeight * (-0.045 * isRelaxedLeg + 0.02 * (1 - isRelaxedLeg));
        const idleHipRoll = -sign * relaxedWeight * (0.02 + 0.022 * isRelaxedLeg);

        const knee =
          idleKnee +
          legCycle * (0.1 + (0.42 + 0.76 * strideBlend) * recovery) +
          air * (side === "L" ? 0.94 : 0.54) +
          0.32 * Math.max(0, landBounce) +
          0.16 * settleLean +
          slopeKnee +
          slopeSideKnee;
        turn(
          "leg" + side,
          idleHipPitch +
            swing * stride -
            0.42 * knee -
            pitch * legCycle -
            groundPitch * 0.28 * (1 - air) -
            air * (0.32 - sign * 0.27),
          sign * relaxedWeight * (0.045 + 0.04 * isRelaxedLeg),
          idleHipRoll,
        );
        turn("shin" + side, clamp(knee, 0, 1.24));

        const actionPitch = side === "L" ? actionArmL : actionArmR;
        // Gentle, natural hanging elbow curve at rest (NO stiff A-pose, NO zombie arms!), deepening into walk/sprint pump
        const idleElbow = relaxedWeight * (0.11 + 0.04 * (side === "R" ? 1 : 0.6) + 0.025 * sin(phase + sign));
        const walkBend = legCycle * (0.34 + 0.68 * strideBlend + 0.22 * swing) + air * 0.53;
        const bend = idleElbow + walkBend;
        const elbow = side === "R" ? bend * reach + throwBend : bend;
        // Relaxed shoulder hang: -sign * armDrop lowers both armL and armR cleanly down beside the torso!
        const armDrop = lerp(restArmOut * 0.80, restArmOut * 0.68, legCycle) * (1 - air * 0.65);
        const idleArmPitch =
          relaxedWeight *
          (0.025 - 0.025 * isRelaxedLeg + 0.022 * sin(phase - 0.4 + sign * 0.6));
        const armRoll =
          -sign * armDrop +
          sign * (0.018 * breathShoulder + 0.03 * fidgetStretch + 0.26 * air);
        turn(
          "arm" + side,
          idleArmPitch + (-swing * pump + 0.34 * walkBend) * reach + actionPitch + 0.03 * follow,
          0,
          armRoll,
        );
        turn(
          "forearm" + side,
          -clamp(elbow, 0, 1.42),
          0,
          -sign * relaxedWeight * 0.06,
        );
      }
    } else if (hasBone("armL") && hasBone("armR")) {
      // Biped Wildlings (Twigkin, Dewshell, Voltkit, Pebblit): relax arms cleanly inward from A-pose!
      const armSwing = legCycle * (0.76 + 0.3 * gallop) * beat;
      const relaxIn = 0.22 * (1 - air * 0.7);
      const idleAsymL = idle * (-0.09 + 0.05 * sin(phase + 0.4) - 0.08 * Math.max(0, stanceShift));
      const idleAsymR = idle * (-0.09 + 0.05 * sin(phase - 0.8) - 0.08 * Math.max(0, -stanceShift));
      turn(
        "armL",
        idleAsymL - armSwing + actionArmL + 0.07 * follow,
        0,
        -relaxIn + 0.038 * breathShoulder + 0.09 * legCycle + 0.14 * fidgetStretch,
      );
      turn(
        "armR",
        idleAsymR + armSwing + actionArmR + 0.07 * follow,
        0,
        relaxIn - 0.038 * breathShoulder - 0.09 * legCycle - 0.14 * fidgetStretch,
      );
    }

    // Quadruped individual 4-paw terrain sampling for flush slope leg articulation & paw shadows
    if (isQuad && currentMood !== "slateStudio" && !airborne) {
      const aYaw = anchor.rotation.y;
      const fwdX = Math.sin(aYaw);
      const fwdZ = Math.cos(aYaw);
      const rightX = Math.cos(aYaw);
      const rightZ = -Math.sin(aYaw);
      const ax = anchor.position.x;
      const ay = anchor.position.y;
      const az = anchor.position.z;
      const frontSpan = targetHeight * 0.3;
      const hindSpan = targetHeight * 0.31;
      const halfWidth = targetHeight * 0.16;

      const dFL = clamp(
        terrainHeight(ax + fwdX * frontSpan + rightX * halfWidth, az + fwdZ * frontSpan + rightZ * halfWidth) - ay,
        -0.34,
        0.34,
      );
      const dFR = clamp(
        terrainHeight(ax + fwdX * frontSpan - rightX * halfWidth, az + fwdZ * frontSpan - rightZ * halfWidth) - ay,
        -0.34,
        0.34,
      );
      const dBL = clamp(
        terrainHeight(ax - fwdX * hindSpan + rightX * halfWidth, az - fwdZ * hindSpan + rightZ * halfWidth) - ay,
        -0.34,
        0.34,
      );
      const dBR = clamp(
        terrainHeight(ax - fwdX * hindSpan - rightX * halfWidth, az - fwdZ * hindSpan - rightZ * halfWidth) - ay,
        -0.34,
        0.34,
      );

      pawOffFL = damp(pawOffFL, clamp(dFL * 0.68, -0.26, 0.26), 14, dt);
      pawOffFR = damp(pawOffFR, clamp(dFR * 0.68, -0.26, 0.26), 14, dt);
      pawOffBL = damp(pawOffBL, clamp(-dBL * 0.62, -0.24, 0.24), 14, dt);
      pawOffBR = damp(pawOffBR, clamp(-dBR * 0.62, -0.24, 0.24), 14, dt);

      pawYFL = damp(pawYFL, dFL, 15, dt);
      pawYFR = damp(pawYFR, dFR, 15, dt);
      pawYBL = damp(pawYBL, dBL, 15, dt);
      pawYBR = damp(pawYBR, dBR, 15, dt);

      const fAvg = (dFL + dFR) * 0.5;
      const hAvg = (dBL + dBR) * 0.5;
      frontPairRoll = damp(
        frontPairRoll,
        clamp(Math.atan2(dFR - dFL, Math.max(0.1, halfWidth * 2)), -0.42, 0.42),
        14,
        dt,
      );
      hindPairRoll = damp(
        hindPairRoll,
        clamp(Math.atan2(dBR - dBL, Math.max(0.1, halfWidth * 2)), -0.42, 0.42),
        14,
        dt,
      );
      pairGroundPitch = damp(
        pairGroundPitch,
        clamp(-Math.atan2(fAvg - hAvg, Math.max(0.2, frontSpan + hindSpan)), -0.45, 0.45),
        14,
        dt,
      );
    } else if (isQuad) {
      pawOffFL = damp(pawOffFL, 0, 14, dt);
      pawOffFR = damp(pawOffFR, 0, 14, dt);
      pawOffBL = damp(pawOffBL, 0, 14, dt);
      pawOffBR = damp(pawOffBR, 0, 14, dt);
      pawYFL = damp(pawYFL, 0, 14, dt);
      pawYFR = damp(pawYFR, 0, 14, dt);
      pawYBL = damp(pawYBL, 0, 14, dt);
      pawYBR = damp(pawYBR, 0, 14, dt);
      frontPairRoll = damp(frontPairRoll, 0, 14, dt);
      hindPairRoll = damp(hindPairRoll, 0, 14, dt);
      pairGroundPitch = damp(pairGroundPitch, 0, 14, dt);
    }

    // Quadruped legs (legFL/FR/BL/BR) + natural idle paw stagger + expressive stride!
    if (hasBone("legFL") && hasBone("legFR") && hasBone("legBL") && hasBone("legBR")) {
      const swing = 0.74 * (0.3 + 0.7 * strideBlend);
      const grounded = 1 - air;
      const idleRest = idle * (1 - legCycle) * (1 - battleStance * 0.65);
      // Natural asymmetric idle stance so quadrupeds don't look like frozen toy statues
      const idleFL = idleRest * (-0.11 * Math.max(0, stanceShift) + 0.04 * Math.max(0, -stanceShift) - 0.12 * fidgetStretch);
      const idleFR = idleRest * (-0.11 * Math.max(0, -stanceShift) + 0.04 * Math.max(0, stanceShift) - 0.12 * fidgetStretch);
      const idleBL = idleRest * (0.08 * Math.max(0, stanceShift) + 0.09 * fidgetStretch);
      const idleBR = idleRest * (0.08 * Math.max(0, -stanceShift) + 0.09 * fidgetStretch);
      // Front legs brace downhill & lift slightly uphill; hind legs drive uphill & tuck slightly downhill
      const slopeFront = -groundPitch * 0.42 * grounded;
      const slopeBack = -groundPitch * 0.34 * grounded;
      const slopeRollL = clamp(groundRoll * 0.34, -0.22, 0.22) * grounded;
      const slopeRollR = -slopeRollL;
      const battleFrontBrace = battleStance * 0.11;
      const battleBackBrace = -battleStance * 0.09;
      const fL = idleFL + cos(gaitPhase) * swing * legCycle + air * -0.45 + actionFrontLeg + slopeFront + pawOffFL * grounded + battleFrontBrace;
      const fR = idleFR + cos(gaitPhase + lerp(PI, 0.45, gallop)) * swing * legCycle + air * -0.35 + actionFrontLeg + slopeFront + pawOffFR * grounded + battleFrontBrace;
      const bL = idleBL + cos(gaitPhase + PI) * swing * legCycle + air * 0.42 + actionBackLeg + slopeBack + pawOffBL * grounded + battleBackBrace;
      const bR = idleBR + cos(gaitPhase + lerp(0, PI - 0.45, gallop)) * swing * legCycle + air * 0.38 + actionBackLeg + slopeBack + pawOffBR * grounded + battleBackBrace;
      turn("legFL", fL, 0, slopeRollL);
      turn("legFR", fR, 0, slopeRollR);
      turn("legBL", bL, 0, slopeRollL * 0.85);
      turn("legBR", bR, 0, slopeRollR * 0.85);
    }

    // Biped legs (legL/legR for Twigkin, Dewshell, Voltkit, Pebblit, Puffowl) + natural idle stagger!
    if (!articulated && hasBone("legL") && hasBone("legR")) {
      const swing = (rig === "tamer" ? 0.78 : 0.64) * (0.28 + 0.72 * strideBlend);
      const grounded = 1 - air;
      const idleRest = idle * (1 - legCycle);
      const slopeLeg = -groundPitch * 0.36 * grounded;
      const sideRoll = clamp(groundRoll * 0.26, -0.18, 0.18) * grounded;
      const idleStaggerL = idleRest * (-0.08 * Math.max(0, stanceShift) + 0.03);
      const idleStaggerR = idleRest * (-0.08 * Math.max(0, -stanceShift) + 0.03);
      const battleStaggerL = battleStance * (1 - legCycle) * -0.1;
      const battleStaggerR = battleStance * (1 - legCycle) * 0.1;
      const stagger = cur?.tackle
        ? 0.84 * pulse(cur.age, 0.005, 0.091, 0.21) - 0.66 * pulse(cur.age, 0.13, 0.237, 0.37)
          + 0.27 * pulse(cur.age, 0.3, 0.4, 0.59)
        : 0;
      turn("legL", idleStaggerL + battleStaggerL + beat * swing * legCycle + air * 0.28 + slopeLeg + stagger, 0, sideRoll + 0.16 * Math.abs(stagger));
      turn("legR", idleStaggerR + battleStaggerR - beat * swing * legCycle + air * -0.22 + slopeLeg - stagger, 0, -sideRoll - 0.12 * Math.abs(stagger));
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

    updateAppearance(dt, elapsed, jumpHeight, airborne, legCycle, landBounce, settleLean);
  }

  function updateAppearance(
    dt: number, elapsed: number, jumpHeight: number, airborne: boolean,
    legCycle: number, landBounce: number, settleLean: number,
  ) {
    const blinkClosed = lastBlinkClosed;
    flashTimer = Math.max(0, flashTimer - dt);
    const flash = smoothstep(flashTimer, 0, flashRecovery) ** 2;
    flashStrength.value = action?.tackle ? 0.48 * flash : flash;
    // Lively emissive pulse & brief natural blink dip (zero dynamic scene PointLights!)
    for (const em of emissiveMaterials) {
      em.mat.emissiveIntensity =
        em.baseIntensity * (1 - 0.26 * blinkClosed + 0.06 * sin(elapsed * 4.8 + lifeSeed));
    }
    for (const emesh of eyeMeshes) {
      emesh.mesh.scale.y = emesh.baseScaleY * (1 - 0.9 * blinkClosed);
    }

    // Update zero-protrusion shader eyelid closure & flush cornea catchlight shimmer directly on face mesh!
    blinkUniform.value = blinkClosed;
    const glintAlive =
      (0.9 + 0.1 * sin(elapsed * 4.2 + lifeSeed * 1.7)) * (capturedState < 0.9 ? 1 : 0);
    glintAliveUniform.value = glintAlive;

    // Capture Orb absorption spin/shrink
    const capRate = captureTarget > capturedState ? 6.5 : 4.5;
    capturedState = lerp(capturedState, captureTarget, Math.min(1, dt * capRate));
    motionRoot.visible = capturedState < 0.98;
    motionRoot.position.y += capturedState * 0.85;
    motionRoot.rotation.y = capturedState * PI * 3;
    motionRoot.scale.multiplyScalar(Math.max(0.001, 1 - capturedState));

    // Dual-layered grounded soft AO contact shadow — stays flush on terrain, shrinks/softens smoothly with lift!
    const liftHeight = Math.max(0, poseY + jumpHeight);
    const captureVis = 1 - capturedState;
    const shadowFade = clamp(1 - liftHeight * 0.34 - air * 0.14, 0.18, 1.0) * captureVis;
    const umbraShrink =
      clamp(1 - liftHeight * 0.2 - air * 0.12, 0.44, 1.0) * (1 - capturedState * 0.65);
    const penumbraSpread =
      (1 + liftHeight * 0.12) * clamp(1 - liftHeight * 0.08, 0.68, 1.05) * (1 - capturedState * 0.65);
    const landSpread = 1 + 0.09 * Math.max(0, landBounce) + 0.04 * settleLean;

    penumbraShadow.position.set(poseX * 0.72, 0.012 - jumpHeight, poseZ * 0.72);
    penumbraShadow.rotation.set(groundPitch * 0.85, 0, groundRoll * 0.85);
    penumbraShadow.scale.set(
      shadowBaseW * 1.34 * penumbraSpread * landSpread,
      1,
      shadowBaseD * 1.34 * penumbraSpread * landSpread,
    );
    penumbraMat.opacity = moodShadowOpacity * 0.62 * shadowFade;
    penumbraShadow.visible = penumbraMat.opacity > 0.015;

    umbraShadow.position.set(poseX * 0.78, 0.018 - jumpHeight, poseZ * 0.78);
    umbraShadow.rotation.set(groundPitch * 0.88, 0, groundRoll * 0.88);
    umbraShadow.scale.set(
      shadowBaseW * 0.74 * umbraShrink * landSpread,
      1,
      shadowBaseD * 0.74 * umbraShrink * landSpread,
    );
    umbraMat.opacity = moodShadowOpacity * 1.0 * shadowFade;
    umbraShadow.visible = umbraMat.opacity > 0.015;

    if (pawShadowFL && pawShadowFR && pawShadowBL && pawShadowBR && pawShadowMat) {
      const strideFL = 0.08 * cos(gaitPhase) * legCycle;
      const strideFR = 0.08 * cos(gaitPhase + lerp(PI, 0.45, gallop)) * legCycle;
      const strideBL = 0.08 * cos(gaitPhase + PI) * legCycle;
      const strideBR = 0.08 * cos(gaitPhase + lerp(0, PI - 0.45, gallop)) * legCycle;
      const frontSpan = targetHeight * 0.30;
      const hindSpan = targetHeight * 0.31;
      const halfW = targetHeight * 0.16;
      const useLocalSlope = currentMood !== "slateStudio" && !airborne;
      const fPitch = useLocalSlope ? pairGroundPitch * 0.92 : groundPitch * 0.9;
      const fRoll = useLocalSlope ? frontPairRoll : groundRoll * 0.9;
      const hRoll = useLocalSlope ? hindPairRoll : groundRoll * 0.9;

      const pawW = shadowBaseW * 0.27 * umbraShrink * landSpread;
      const pawDF = shadowBaseD * 0.21 * umbraShrink * landSpread;
      const pawDB = shadowBaseD * 0.22 * umbraShrink * landSpread;

      pawShadowFL.position.set(
        poseX * 0.82 + halfW,
        (useLocalSlope ? pawYFL : 0) + 0.022 - jumpHeight,
        poseZ * 0.82 + frontSpan + strideFL,
      );
      pawShadowFL.rotation.set(fPitch, 0, fRoll);
      pawShadowFL.scale.set(pawW, 1, pawDF);

      pawShadowFR.position.set(
        poseX * 0.82 - halfW,
        (useLocalSlope ? pawYFR : 0) + 0.022 - jumpHeight,
        poseZ * 0.82 + frontSpan + strideFR,
      );
      pawShadowFR.rotation.set(fPitch, 0, fRoll);
      pawShadowFR.scale.set(pawW, 1, pawDF);

      pawShadowBL.position.set(
        poseX * 0.82 + halfW,
        (useLocalSlope ? pawYBL : 0) + 0.022 - jumpHeight,
        poseZ * 0.82 - hindSpan + strideBL,
      );
      pawShadowBL.rotation.set(fPitch, 0, hRoll);
      pawShadowBL.scale.set(pawW * 1.04, 1, pawDB);

      pawShadowBR.position.set(
        poseX * 0.82 - halfW,
        (useLocalSlope ? pawYBR : 0) + 0.022 - jumpHeight,
        poseZ * 0.82 - hindSpan + strideBR,
      );
      pawShadowBR.rotation.set(fPitch, 0, hRoll);
      pawShadowBR.scale.set(pawW * 1.04, 1, pawDB);

      const pawBoost = currentMood === "sunlitMeadow" ? 0.90 : 0.84;
      pawShadowMat.opacity = clamp(moodShadowOpacity * pawBoost * shadowFade, 0, 0.85);
      const showPaws = pawShadowMat.opacity > 0.02;
      pawShadowFL.visible = showPaws;
      pawShadowFR.visible = showPaws;
      pawShadowBL.visible = showPaws;
      pawShadowBR.visible = showPaws;
    }

    // Selection/aim ring pulse
    highlightAlpha = damp(highlightAlpha, highlightTarget, 10, dt);
    highlightRing.visible = highlightAlpha > 0.02;
    highlightRing.position.y = 0.04 - jumpHeight;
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
    cancelMelee();
    for (const m of clonedMaterials) m.dispose();
    contactShadowGeo.dispose();
    penumbraMat.dispose();
    umbraMat.dispose();
    pawShadowMat?.dispose();
    ringGeo.dispose();
    ringMat.dispose();
  }

  return {
    anchor,
    motionRoot,
    rigKind: rig,
    targetHeight,
    contactRadius,
    setLocomotion,
    setMood,
    playAction,
    playMeleeStrike,
    cancelMelee,
    isMeleeActive,
    setCaptured,
    setCloakAccent,
    setHighlight,
    setBlinkForQa,
    getBlinkDebugState,
    getWorldCenter,
    getCastOrigin,
    consumeStep,
    update,
    dispose,
  };
}
