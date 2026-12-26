import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  MONSTER_SPECIES,
  type MonsterSpeciesId,
  type ProblemVisual,
  type WorkshopSceneCue,
} from "@institute/shared";
import {
  createCreatureActor,
  massForSpecies,
  type CreatureActor,
} from "./CreatureActor";
import { createNpcActor, type NpcActor } from "./NpcActor";
import { enqueueGlbDecode } from "./WorldGlbLoader";

const WORKSHOP_GLB_URL = "/assets/world/workshop-interior.glb";
const FLOOR_Y = 0.015;
const workshopGltfLoader = new GLTFLoader();
let workshopRoomCache: Promise<THREE.Group | null> | null = null;

/**
 * Loads workshop-interior.glb preserving its exact authored world-space
 * coordinates (floor top Y = 0.000, rug top Y = 0.015, chalkboard slate
 * center at (0, 2.65, -4.1035)).
 */
function loadWorkshopInteriorGlb(): Promise<THREE.Group | null> {
  if (workshopRoomCache) return workshopRoomCache;
  workshopRoomCache = (async () => {
    try {
      const resp = await fetch(WORKSHOP_GLB_URL);
      if (!resp.ok) return null;
      const buffer = await resp.arrayBuffer();
      return await enqueueGlbDecode(async () => {
        const gltf = await workshopGltfLoader.parseAsync(buffer, "");
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const lightsToRemove: THREE.Object3D[] = [];
        root.traverse((obj) => {
          if ((obj as THREE.Light).isLight) {
            lightsToRemove.push(obj);
            return;
          }
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : [mesh.material];
            for (const m of mats) {
              if (m && "envMapIntensity" in m) {
                (m as THREE.MeshStandardMaterial).envMapIntensity = 0.65;
              }
            }
          }
        });
        for (const l of lightsToRemove) l.parent?.remove(l);
        return root;
      }, 0);
    } catch {
      return null;
    }
  })();
  return workshopRoomCache;
}

interface StagedWildling {
  speciesId: MonsterSpeciesId;
  actor: CreatureActor;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  startYaw: number;
  targetYaw: number;
  moveDelay: number;
  moveTime: number;
  moveDuration: number;
  hopArc: number;
  targetScale: number;
  currentScale: number;
}

interface WildlingSlot {
  speciesId: MonsterSpeciesId;
  pos: THREE.Vector3;
  yaw: number;
  hopArc: number;
  hopDelay: number;
  scaleMul: number;
}

function resolveSpeciesId(
  rawId: string | undefined,
  fallbackId?: string,
): MonsterSpeciesId {
  if (rawId && rawId in MONSTER_SPECIES) {
    return rawId as MonsterSpeciesId;
  }
  if (fallbackId && fallbackId in MONSTER_SPECIES) {
    return fallbackId as MonsterSpeciesId;
  }
  return "emberfox";
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerpAngle(a: number, b: number, t: number): number {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + diff * t;
}

/**
 * Dedicated 3D interior room for Professor Ares's Field Workshop.
 * Hosts either the sculpted workshop-interior.glb or a cozy procedural
 * timber-and-rug room fallback, Professor Ares herself, and live 3D
 * Wildling actors that hop, group, fill ten-frames, and trot away in
 * sync with every I Do / We Do / You Do scene cue.
 */
export class WorkshopRoom {
  readonly group = new THREE.Group();

  private readonly fallbackRoom = new THREE.Group();
  private readonly lightsGroup = new THREE.Group();
  private readonly ringsGroup = new THREE.Group();
  private readonly actorsGroup = new THREE.Group();

  private roomModel: THREE.Group | null = null;
  private ares: NpcActor | null = null;
  private lanternLeft: THREE.PointLight | null = null;
  private lanternRight: THREE.PointLight | null = null;
  private chalkCanvas: HTMLCanvasElement;
  private chalkCtx: CanvasRenderingContext2D;
  private chalkTexture: THREE.CanvasTexture;
  private chalkMesh: THREE.Mesh;

  // Giant 3D Standing Teaching Clock on the Workshop rug for clock lessons
  private clockGroup = new THREE.Group();
  private clockHourPivot = new THREE.Group();
  private clockMinutePivot = new THREE.Group();
  private clockFaceCanvas: HTMLCanvasElement | null = null;
  private clockFaceCtx: CanvasRenderingContext2D | null = null;
  private clockFaceTexture: THREE.CanvasTexture | null = null;
  private clockFaceRoman = false;
  private clockTargetHourAngle = 0;
  private clockTargetMinuteAngle = 0;
  private clockCurrentHourAngle = 0;
  private clockCurrentMinuteAngle = 0;
  private clockVisible = false;

  private staged: StagedWildling[] = [];
  private pool = new Map<MonsterSpeciesId, CreatureActor[]>();
  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];
  private ringGeos: THREE.BufferGeometry[] = [];
  private ringMats: THREE.Material[] = [];
  private highlightBeacons: Array<{ obj: THREE.Object3D; baseY: number }> = [];

  private elapsed = 0;
  private cueSeq = 0;
  private disposed = false;
  private conceptMode = false;

  private readonly camBasePos = new THREE.Vector3(0, 5.15, 9.45);
  private readonly camBaseLook = new THREE.Vector3(0, 0.72, -0.55);
  private readonly lookScratch = new THREE.Vector3();

  constructor() {
    this.group.name = "workshop_room_root";
    this.fallbackRoom.name = "workshop_fallback_room";
    this.lightsGroup.name = "workshop_lights";
    this.ringsGroup.name = "workshop_rings";
    this.actorsGroup.name = "workshop_actors";
    // Keep staged Wildlings & floor rings clear of the bottom-left portrait and dialogue banner
    this.ringsGroup.position.set(0.32, 0, -0.45);
    this.actorsGroup.position.set(0.32, 0, -0.45);

    this.buildFallbackRoom();
    this.buildLights();
    this.buildTeachingClock();

    // Dynamic 3D Chalkboard slate overlay aligned precisely with workshop-interior.glb
    this.chalkCanvas = document.createElement("canvas");
    this.chalkCanvas.width = 1024;
    this.chalkCanvas.height = 436;
    this.chalkCtx = this.chalkCanvas.getContext("2d")!;
    this.chalkTexture = new THREE.CanvasTexture(this.chalkCanvas);
    this.chalkTexture.colorSpace = THREE.SRGBColorSpace;
    this.chalkTexture.anisotropy = 4;

    const chalkGeo = this.trackGeo(new THREE.PlaneGeometry(4.24, 1.8));
    // Unlit MeshBasicMaterial keeps chalk crisp and prevents UnrealBloomPass glare
    const chalkMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.chalkTexture,
      }),
    );
    this.chalkMesh = new THREE.Mesh(chalkGeo, chalkMat);
    this.chalkMesh.name = "workshop_dynamic_chalkboard";
    this.chalkMesh.position.set(0, 2.65, -4.095);
    this.setChalkboard("Field Workshop", "Let's Explore!", "With Professor Ares");

    this.group.add(
      this.fallbackRoom,
      this.chalkMesh,
      this.clockGroup,
      this.lightsGroup,
      this.ringsGroup,
      this.actorsGroup,
    );
  }

  private buildTeachingClock(): void {
    this.clockGroup.name = "workshop_giant_clock";
    this.clockGroup.visible = false;
    this.clockGroup.position.set(0.15, FLOOR_Y, -0.35);

    const oakMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5c3721,
        roughness: 0.72,
        metalness: 0.08,
      }),
    );
    const brassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8f6626,
        roughness: 0.58,
        metalness: 0.45,
      }),
    );
    const hourHandMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xb82920,
      }),
    );
    const minuteHandMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x1d5bbf,
      }),
    );

    // Carved wooden easel base resting cleanly on the rug
    const baseBar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.2, 0.14, 0.42)),
      oakMat,
    );
    baseBar.position.set(0, 0.07, 0.06);
    baseBar.castShadow = true;
    baseBar.receiveShadow = true;
    this.clockGroup.add(baseBar);

    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 1.55, 0.14));
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, oakMat);
      leg.position.set(side * 0.88, 0.72, 0.0);
      leg.rotation.z = side * 0.22;
      leg.rotation.x = -0.18;
      leg.castShadow = true;
      this.clockGroup.add(leg);
    }
    const backProp = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.14, 1.85, 0.14)),
      oakMat,
    );
    backProp.position.set(0, 0.88, -0.58);
    backProp.rotation.x = 0.42;
    this.clockGroup.add(backProp);

    // Tilted dial assembly facing squarely up toward the elevated Workshop camera
    const dialRig = new THREE.Group();
    dialRig.position.set(0, 1.62, -0.04);
    dialRig.rotation.x = -0.36;
    this.clockGroup.add(dialRig);

    const R = 1.38;

    // Warm oak drum casing behind the dial
    const casing = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(R + 0.12, R + 0.14, 0.22, 48)),
      oakMat,
    );
    casing.rotation.x = Math.PI / 2;
    casing.position.z = -0.12;
    casing.castShadow = true;
    dialRig.add(casing);

    // Brushed brass outer bezel ring
    const bezel = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(R + 0.04, 0.075, 16, 56)),
      brassMat,
    );
    bezel.position.z = 0.01;
    dialRig.add(bezel);

    // High-DPI 1024x1024 ivory clock dial with crisp numbers 1..12 (or Roman numerals) and 60 minute ticks
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    this.clockFaceCanvas = canvas;
    this.clockFaceCtx = canvas.getContext("2d")!;
    this.clockFaceTexture = new THREE.CanvasTexture(canvas);
    this.clockFaceTexture.colorSpace = THREE.SRGBColorSpace;
    this.clockFaceTexture.anisotropy = 4;
    this.redrawClockDial(false);

    // Unlit MeshBasicMaterial on warm parchment dial avoids HDR specular blowouts & bloom glare
    const faceMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(R, 48)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          map: this.clockFaceTexture,
        }),
      ),
    );
    faceMesh.position.z = 0.005;
    dialRig.add(faceMesh);

    // 3D Short Hour Hand (crimson-red, unmistakable!)
    this.clockHourPivot.position.set(0, 0, 0.048);
    const hourBar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.115, 0.76, 0.03)),
      hourHandMat,
    );
    hourBar.position.set(0, 0.27, 0);
    const hourTip = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.095, 0.2, 4)),
      hourHandMat,
    );
    hourTip.position.set(0, 0.72, 0);
    hourTip.rotation.y = Math.PI / 4;
    this.clockHourPivot.add(hourBar, hourTip);
    dialRig.add(this.clockHourPivot);

    // 3D Long Minute Hand (deep frontier teal)
    this.clockMinutePivot.position.set(0, 0, 0.082);
    const minBar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.072, 1.12, 0.026)),
      minuteHandMat,
    );
    minBar.position.set(0, 0.42, 0);
    const minTip = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.068, 0.18, 4)),
      minuteHandMat,
    );
    minTip.position.set(0, 1.04, 0);
    minTip.rotation.y = Math.PI / 4;
    this.clockMinutePivot.add(minBar, minTip);
    dialRig.add(this.clockMinutePivot);

    // Center brass cap pin
    const centerCap = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.105, 0.115, 0.09, 24)),
      brassMat,
    );
    centerCap.rotation.x = Math.PI / 2;
    centerCap.position.set(0, 0, 0.095);
    dialRig.add(centerCap);
  }

  private redrawClockDial(roman: boolean): void {
    const ctx = this.clockFaceCtx;
    const canvas = this.clockFaceCanvas;
    if (!ctx || !canvas || !this.clockFaceTexture) return;
    this.clockFaceRoman = roman;
    const cx = 512;
    const cy = 512;
    const rad = 486;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Warm parchment tone (luminance well below Bloom threshold) so numerals & hands stay razor-sharp
    const grad = ctx.createRadialGradient(cx, cy - 60, 40, cx, cy, rad);
    grad.addColorStop(0, "#d8cfb8");
    grad.addColorStop(0.82, "#cdc1a4");
    grad.addColorStop(1, "#baa986");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();

    // Subtle inner decorative compass ring
    ctx.strokeStyle = "rgba(42, 114, 108, 0.22)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.56, 0, Math.PI * 2);
    ctx.stroke();

    // 60 minute ticks + 12 bold hour ticks
    for (let m = 0; m < 60; m++) {
      const a = (m / 60) * Math.PI * 2 - Math.PI / 2;
      const isHour = m % 5 === 0;
      const rIn = isHour ? rad * 0.855 : rad * 0.905;
      const rOut = rad * 0.955;
      ctx.strokeStyle = isHour ? "#3b2618" : "rgba(59, 38, 24, 0.45)";
      ctx.lineWidth = isHour ? 11 : 4.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.stroke();
    }

    const romans = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
    ctx.fillStyle = "#2b1c12";
    ctx.font = roman
      ? "800 66px 'Georgia', serif"
      : "800 84px 'Fredoka', 'Nunito', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let h = 1; h <= 12; h++) {
      const a = (h / 12) * Math.PI * 2 - Math.PI / 2;
      const rNum = rad * 0.725;
      ctx.fillText(roman ? romans[h - 1] : String(h), cx + Math.cos(a) * rNum, cy + Math.sin(a) * rNum + 3);
    }
    this.clockFaceTexture.needsUpdate = true;
  }

  /** Switch between kid math rug staging and clean concept/Field Atlas studio staging. */
  setConceptMode(enabled: boolean): void {
    if (this.disposed) return;
    this.conceptMode = enabled;
    if (enabled) {
      this.clearRings();
      this.ringsGroup.visible = false;
      this.clockVisible = false;
      this.clockGroup.visible = false;
      this.actorsGroup.visible = true;
    } else {
      this.ringsGroup.visible = !this.clockVisible;
      this.clockGroup.visible = this.clockVisible;
      this.actorsGroup.visible = !this.clockVisible;
    }
  }

  /** Show or hide the giant 3D standing teaching clock on the Workshop rug. */
  setVisual(visual?: ProblemVisual): void {
    if (this.disposed) return;
    if (this.conceptMode) {
      this.clockVisible = false;
      this.clockGroup.visible = false;
      this.ringsGroup.visible = false;
      this.actorsGroup.visible = true;
      return;
    }
    if (visual && visual.kind === "clock_face") {
      if (Boolean(visual.roman) !== this.clockFaceRoman) {
        this.redrawClockDial(Boolean(visual.roman));
      }
      const wasHidden = !this.clockVisible;
      this.clockVisible = true;
      this.clockGroup.visible = true;
      // Hide staged Wildlings & rings while the giant 3D clock owns the stage
      this.actorsGroup.visible = false;
      this.ringsGroup.visible = false;

      const minNorm = ((visual.minute % 60) + 60) % 60;
      const hrNorm = ((visual.hour % 12) + 12) % 12;
      this.clockTargetMinuteAngle = -(minNorm / 60) * Math.PI * 2;
      this.clockTargetHourAngle = -((hrNorm + minNorm / 60) / 12) * Math.PI * 2;

      if (wasHidden) {
        this.clockCurrentHourAngle = this.clockTargetHourAngle;
        this.clockCurrentMinuteAngle = this.clockTargetMinuteAngle;
        this.clockHourPivot.rotation.z = this.clockCurrentHourAngle;
        this.clockMinutePivot.rotation.z = this.clockCurrentMinuteAngle;
      }
    } else {
      this.clockVisible = false;
      this.clockGroup.visible = false;
      this.actorsGroup.visible = true;
      this.ringsGroup.visible = true;
    }
  }

  setChalkboard(title: string, equation?: string, subline?: string): void {
    const ctx = this.chalkCtx;
    const w = this.chalkCanvas.width;
    const h = this.chalkCanvas.height;

    // Matching teal-charcoal slate base (#1f3e3f) with subtle chalkboard radial vignette
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, w * 0.62);
    bg.addColorStop(0, "#244748");
    bg.addColorStop(1, "#1a3536");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle chalk-dust smudge texture so it feels authentically hand-drawn
    ctx.save();
    ctx.fillStyle = "rgba(255, 249, 232, 0.035)";
    for (let i = 0; i < 18; i++) {
      const rx = ((i * 197) % (w - 80)) + 40;
      const ry = ((i * 131) % (h - 60)) + 30;
      ctx.beginPath();
      ctx.ellipse(rx, ry, 48 + (i % 4) * 18, 12 + (i % 3) * 6, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Soft hand-drawn chalk frame corners
    ctx.strokeStyle = "rgba(242, 214, 150, 0.34)";
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 18, w - 40, h - 36);

    const safeTitle = (title || "Field Workshop").replace(/[\u2014\u2013]/g, " ").trim();
    const safeEq = (equation || "").replace(/[\u2014\u2013]/g, " ").trim();
    const safeSub = (subline || "").replace(/[\u2014\u2013]/g, " ").trim();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Top topic / strategy banner in warm chalk gold
    ctx.fillStyle = "#f7d98b";
    ctx.font = "700 38px 'Fredoka', 'Trebuchet MS', sans-serif";
    ctx.fillText(safeTitle.slice(0, 42), w * 0.5, 76, w - 96);

    // Hand-drawn chalk underline beneath title
    ctx.strokeStyle = "rgba(247, 217, 139, 0.55)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.22, 114);
    ctx.lineTo(w * 0.78, 114);
    ctx.stroke();

    // Main equation / callout hero text in bright warm chalk ivory
    if (safeEq) {
      const eqSize = safeEq.length > 22 ? 56 : safeEq.length > 14 ? 72 : 92;
      ctx.fillStyle = "#fff9e8";
      ctx.font = `700 ${eqSize}px 'Fredoka', 'Trebuchet MS', sans-serif`;
      ctx.fillText(safeEq.slice(0, 48), w * 0.5, safeSub ? 236 : 254, w - 88);
    }

    // Bottom strategy / hint line in soft seafoam chalk
    if (safeSub) {
      ctx.fillStyle = "#bfece2";
      ctx.font = "600 32px 'Nunito', 'Trebuchet MS', sans-serif";
      ctx.fillText(safeSub.slice(0, 56), w * 0.5, safeEq ? 356 : 248, w - 96);
    }

    this.chalkTexture.needsUpdate = true;
  }

  async init(): Promise<void> {
    if (this.disposed) return;

    // Spawn Professor Ares standing warmly on the left near the chalkboard
    this.ares = createNpcActor({
      kind: "prof_ares",
      position: new THREE.Vector3(-3.4, 0, -2.2),
      yaw: 0.56,
    });
    this.ares.setAlert("none");
    this.group.add(this.ares.anchor);

    // Load sculpted interior GLB preserving exact authored room & chalkboard coordinates
    void loadWorkshopInteriorGlb().then((tpl) => {
      if (!tpl || this.disposed) return;
      const inst = tpl.clone(true);
      inst.name = "workshop_interior_glb";
      inst.position.set(0, 0, 0);
      this.roomModel = inst;
      this.group.add(inst);
      this.fallbackRoom.visible = false;
    });
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private buildLights(): void {
    // Soft warm overhead fill & key light for cozy interior readability
    const keyLight = new THREE.DirectionalLight(0xffe7bf, 1.65);
    keyLight.position.set(2.2, 6.0, 4.4);
    keyLight.target.position.set(0, 0.8, -0.5);
    this.lightsGroup.add(keyLight, keyLight.target);

    const hemi = new THREE.HemisphereLight(0xfff1d8, 0x734e31, 0.92);
    this.lightsGroup.add(hemi);

    const ambient = new THREE.AmbientLight(0xffe7c6, 0.38);
    this.lightsGroup.add(ambient);

    // Soft golden lantern accents flanking the chalkboard
    this.lanternLeft = new THREE.PointLight(0xffb85c, 2.2, 11, 1.5);
    this.lanternLeft.position.set(-2.85, 3.1, -4.0);
    this.lightsGroup.add(this.lanternLeft);

    this.lanternRight = new THREE.PointLight(0xffb85c, 2.2, 11, 1.5);
    this.lanternRight.position.set(2.85, 3.1, -4.0);
    this.lightsGroup.add(this.lanternRight);
  }

  private buildFallbackRoom(): void {
    const woodFloorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8b5d3b,
        roughness: 0.78,
        metalness: 0.04,
      }),
    );
    const darkBeamMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4d311f,
        roughness: 0.82,
        metalness: 0.06,
      }),
    );
    const plasterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf0e1c4,
        roughness: 0.9,
        metalness: 0.02,
      }),
    );
    const rugOuterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd9b37c,
        roughness: 0.92,
        metalness: 0.0,
      }),
    );
    const rugInnerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x266366,
        roughness: 0.94,
        metalness: 0.0,
      }),
    );
    const rugCenterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xead8b5,
        roughness: 0.94,
        metalness: 0.0,
      }),
    );
    const slateMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x243b34,
        roughness: 0.85,
        metalness: 0.04,
      }),
    );
    const brassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc98b34,
        roughness: 0.36,
        metalness: 0.65,
      }),
    );
    const lanternGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff0be,
        emissive: 0xffb347,
        emissiveIntensity: 1.5,
        roughness: 0.25,
      }),
    );

    // Timber floor
    const floor = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(18, 15)),
      woodFloorMat,
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.fallbackRoom.add(floor);

    // Subtle floor plank accent strips
    const plankGeo = this.trackGeo(new THREE.BoxGeometry(17.6, 0.01, 0.06));
    for (let z = -4.5; z <= 5.5; z += 1.0) {
      const seam = new THREE.Mesh(plankGeo, darkBeamMat);
      seam.position.set(0, 0.002, z);
      this.fallbackRoom.add(seam);
    }

    // Layered woven frontier rug in the staging area
    const rugOuter = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(4.65, 4.7, 0.02, 48)),
      rugOuterMat,
    );
    rugOuter.scale.set(1.12, 1, 0.62);
    rugOuter.position.set(0, 0.006, 0.2);
    rugOuter.receiveShadow = true;
    this.fallbackRoom.add(rugOuter);

    const rugBand = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(4.25, 4.25, 0.022, 48)),
      rugInnerMat,
    );
    rugBand.scale.set(1.12, 1, 0.62);
    rugBand.position.set(0, 0.007, 0.2);
    rugBand.receiveShadow = true;
    this.fallbackRoom.add(rugBand);

    const rugCenter = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(3.85, 3.85, 0.024, 48)),
      rugCenterMat,
    );
    rugCenter.scale.set(1.12, 1, 0.62);
    rugCenter.position.set(0, 0.008, 0.2);
    rugCenter.receiveShadow = true;
    this.fallbackRoom.add(rugCenter);

    // Back wall + side walls + warm timber wainscot
    const backWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(16.5, 6.2, 0.3)),
      plasterMat,
    );
    backWall.position.set(0, 3.1, -4.75);
    backWall.receiveShadow = true;
    this.fallbackRoom.add(backWall);

    const wainscot = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(16.2, 1.35, 0.14)),
      darkBeamMat,
    );
    wainscot.position.set(0, 0.675, -4.56);
    this.fallbackRoom.add(wainscot);

    const sideWallGeo = this.trackGeo(new THREE.BoxGeometry(0.3, 6.2, 14));
    const leftWall = new THREE.Mesh(sideWallGeo, plasterMat);
    leftWall.position.set(-7.6, 3.1, 1.6);
    const rightWall = new THREE.Mesh(sideWallGeo, plasterMat);
    rightWall.position.set(7.6, 3.1, 1.6);
    this.fallbackRoom.add(leftWall, rightWall);

    // Vertical & horizontal timber columns framing the wall
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 6.2, 0.34));
    for (const px of [-5.8, -3.2, 3.2, 5.8]) {
      const post = new THREE.Mesh(postGeo, darkBeamMat);
      post.position.set(px, 3.1, -4.52);
      this.fallbackRoom.add(post);
    }
    const headerBeam = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(16.5, 0.38, 0.44)),
      darkBeamMat,
    );
    headerBeam.position.set(0, 5.45, -4.5);
    this.fallbackRoom.add(headerBeam);

    // Framed Frontier Chalkboard on the center back wall (matches GLB chalkboard position)
    const boardFrame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.62, 2.16, 0.14)),
      darkBeamMat,
    );
    boardFrame.position.set(0, 2.65, -4.19);
    this.fallbackRoom.add(boardFrame);

    const boardSlate = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.32, 1.87, 0.14)),
      slateMat,
    );
    boardSlate.position.set(0, 2.65, -4.18);
    this.fallbackRoom.add(boardSlate);

    const chalkTray = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.5, 0.12, 0.28)),
      darkBeamMat,
    );
    chalkTray.position.set(0, 1.56, -4.08);
    this.fallbackRoom.add(chalkTray);

    // Hanging brass lanterns near x = +-2.85, y = 3.1, z = -4.0
    const rodGeo = this.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 8));
    const capGeo = this.trackGeo(new THREE.ConeGeometry(0.24, 0.22, 8));
    const bulbGeo = this.trackGeo(new THREE.CylinderGeometry(0.15, 0.13, 0.32, 10));
    for (const lx of [-2.85, 2.85]) {
      const rod = new THREE.Mesh(rodGeo, brassMat);
      rod.position.set(lx, 4.35, -4.0);
      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(lx, 3.32, -4.0);
      const bulb = new THREE.Mesh(bulbGeo, lanternGlowMat);
      bulb.position.set(lx, 3.08, -4.0);
      this.fallbackRoom.add(rod, cap, bulb);
    }

    // Cozy field study bookshelf on the right back corner
    const shelfBack = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.75, 2.7, 0.55)),
      darkBeamMat,
    );
    shelfBack.position.set(4.65, 1.35, -4.12);
    this.fallbackRoom.add(shelfBack);

    const bookColors = [0xc94f3d, 0x2f877e, 0xd89f34, 0x5c7f43, 0x735287];
    const bookGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.34, 0.34));
    for (let row = 0; row < 3; row++) {
      const sy = 0.65 + row * 0.72;
      for (let b = 0; b < 5; b++) {
        const bMat = this.trackMat(
          new THREE.MeshStandardMaterial({
            color: bookColors[(row * 3 + b) % bookColors.length],
            roughness: 0.75,
          }),
        );
        const book = new THREE.Mesh(bookGeo, bMat);
        book.position.set(4.12 + b * 0.24, sy, -3.98);
        this.fallbackRoom.add(book);
      }
    }
  }

  private clearRings(): void {
    while (this.ringsGroup.children.length > 0) {
      this.ringsGroup.remove(this.ringsGroup.children[0]);
    }
    for (const g of this.ringGeos) g.dispose();
    for (const m of this.ringMats) m.dispose();
    this.ringGeos = [];
    this.ringMats = [];
    this.highlightBeacons = [];
  }

  private addFloorRing(
    x: number,
    z: number,
    radius: number,
    colorHex: number,
    opacity = 0.72,
    highlighted = false,
  ): void {
    const thickness = highlighted ? 0.17 : 0.08;
    const inner = Math.max(0.15, radius - thickness);
    const ringGeo = new THREE.RingGeometry(inner, radius, 44);
    const ringMat = new THREE.MeshBasicMaterial({
      color: highlighted ? 0xffc422 : colorHex,
      transparent: true,
      opacity: highlighted ? 0.96 : opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fillGeo = new THREE.CircleGeometry(inner, 40);
    const fillMat = new THREE.MeshBasicMaterial({
      color: highlighted ? 0xffd24a : colorHex,
      transparent: true,
      opacity: highlighted ? 0.34 : opacity * 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ringGeos.push(ringGeo, fillGeo);
    this.ringMats.push(ringMat, fillMat);

    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, FLOOR_Y + (highlighted ? 0.008 : 0.004), z);

    const fill = new THREE.Mesh(fillGeo, fillMat);
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(x, FLOOR_Y + (highlighted ? 0.005 : 0.002), z);

    this.ringsGroup.add(fill, ring);

    if (highlighted) {
      // Dark rim halo around the gold ring so it pops crisply against the sage & gold rug
      const rimGeo = new THREE.RingGeometry(radius, radius + 0.055, 44);
      const rimMat = new THREE.MeshBasicMaterial({
        color: 0x3b2618,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.ringGeos.push(rimGeo);
      this.ringMats.push(rimMat);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.x = -Math.PI / 2;
      rim.position.set(x, FLOOR_Y + 0.007, z);
      this.ringsGroup.add(rim);

      // Bouncing 3D downward gold arrow beacon hovering above the highlighted group
      const beacon = new THREE.Group();
      const arrowFillMat = new THREE.MeshBasicMaterial({ color: 0xf5b924 });
      const arrowRimMat = new THREE.MeshBasicMaterial({ color: 0x3b2618 });
      const headGeo = new THREE.ConeGeometry(0.28, 0.36, 4);
      const headRimGeo = new THREE.ConeGeometry(0.32, 0.4, 4);
      const shaftGeo = new THREE.BoxGeometry(0.16, 0.32, 0.16);
      const shaftRimGeo = new THREE.BoxGeometry(0.21, 0.36, 0.21);
      this.ringGeos.push(headGeo, headRimGeo, shaftGeo, shaftRimGeo);
      this.ringMats.push(arrowFillMat, arrowRimMat);

      const headRim = new THREE.Mesh(headRimGeo, arrowRimMat);
      headRim.rotation.x = Math.PI;
      headRim.rotation.y = Math.PI / 4;
      headRim.position.set(0, -0.01, -0.02);

      const head = new THREE.Mesh(headGeo, arrowFillMat);
      head.rotation.x = Math.PI;
      head.rotation.y = Math.PI / 4;
      head.position.set(0, 0, 0.01);

      const shaftRim = new THREE.Mesh(shaftRimGeo, arrowRimMat);
      shaftRim.position.set(0, 0.31, -0.02);

      const shaft = new THREE.Mesh(shaftGeo, arrowFillMat);
      shaft.position.set(0, 0.31, 0.01);

      beacon.add(headRim, shaftRim, head, shaft);
      const baseY = 1.95;
      beacon.position.set(x, baseY, z);
      this.ringsGroup.add(beacon);
      this.highlightBeacons.push({ obj: beacon, baseY });
    }
  }

  private addTenFrameMarkers(
    originX: number,
    originZ: number,
    cellW: number,
    cellD: number,
    filledCount: number,
    completed: boolean,
  ): void {
    const borderHex = completed ? 0xf6c343 : 0x3bb8a8;
    const frameW = cellW * 5 + 0.24;
    const frameD = cellD * 2 + 0.24;
    const frameCenterX = originX + cellW * 2;
    const frameCenterZ = originZ + cellD * 0.5;

    // Outer ten-frame border
    const outerGeo = new THREE.PlaneGeometry(frameW, frameD);
    const outerMat = new THREE.MeshBasicMaterial({
      color: borderHex,
      transparent: true,
      opacity: completed ? 0.22 : 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ringGeos.push(outerGeo);
    this.ringMats.push(outerMat);
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(frameCenterX, FLOOR_Y + 0.002, frameCenterZ);
    this.ringsGroup.add(outer);

    // 10 crisp cell rings so open slots visibly invite Wildlings to hop in
    for (let i = 0; i < 10; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      const cx = originX + col * cellW;
      const cz = originZ + row * cellD;
      const isFilled = i < filledCount;
      this.addFloorRing(
        cx,
        cz,
        0.33,
        isFilled ? (completed ? 0xf5bd38 : 0x31b3a2) : 0xfff0c2,
        isFilled ? 0.78 : 0.55,
      );
    }
  }

  private computeGridPositions(
    count: number,
    centerX: number,
    centerZ: number,
    maxCols: number,
    spacingX: number,
    spacingZ: number,
    stagger = false,
  ): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    if (count <= 0) return out;
    const cols = Math.min(maxCols, count);
    const rows = Math.ceil(count / cols);
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const rowCount =
        row === rows - 1 ? count - row * cols : cols;
      // Brick-stagger equal-length rows so front Wildlings never hide back Wildlings
      const staggerX =
        stagger && rows > 1 && rowCount === cols
          ? (row % 2 === 0 ? -0.18 : 0.18) * spacingX
          : 0;
      const x = centerX + (col - (rowCount - 1) / 2) * spacingX + staggerX;
      const z = centerZ + (row - (rows - 1) / 2) * spacingZ;
      out.push(new THREE.Vector3(x, FLOOR_Y, z));
    }
    return out;
  }

  private buildSlotsForCue(
    cue: WorkshopSceneCue,
    partnerSpeciesId?: string,
  ): WildlingSlot[] {
    this.clearRings();
    const slots: WildlingSlot[] = [];
    const groups = cue.groups ?? [];
    const mode = cue.mode;
    const action = cue.action ?? "idle";

    if (this.conceptMode) {
      // Clean Field Atlas concept staging: Professor Ares + 1 attentive lead partner beside the desk.
      this.ringsGroup.visible = false;
      const companionSpecies = resolveSpeciesId(
        partnerSpeciesId,
        groups[0]?.speciesId,
      );
      slots.push({
        speciesId: companionSpecies,
        pos: new THREE.Vector3(-1.75, FLOOR_Y, -1.55),
        yaw: 0.34,
        hopArc: 0.32,
        hopDelay: 0,
        scaleMul: 1.0,
      });
      return slots;
    }

    if (mode === "chalkboard") {
      // 1 to 2 friendly helper Wildlings beside Professor Ares while chalkboard takes focus
      const sp0 = resolveSpeciesId(groups[0]?.speciesId, partnerSpeciesId);
      slots.push({
        speciesId: sp0,
        pos: new THREE.Vector3(-1.8, FLOOR_Y, -1.45),
        yaw: 0.24,
        hopArc: 0.45,
        hopDelay: 0,
        scaleMul: 1.0,
      });
      if (groups.length > 1 || (groups[0]?.count ?? 0) > 1) {
        const sp1 = resolveSpeciesId(
          groups[1]?.speciesId ?? groups[0]?.speciesId,
          partnerSpeciesId,
        );
        slots.push({
          speciesId: sp1,
          pos: new THREE.Vector3(2.2, FLOOR_Y, -1.35),
          yaw: -0.28,
          hopArc: 0.45,
          hopDelay: 0.12,
          scaleMul: 0.95,
        });
      }
      return slots;
    }

    if (mode === "make_ten") {
      const g1 = groups[0];
      const g2 = groups[1];
      const sp1 = resolveSpeciesId(g1?.speciesId, partnerSpeciesId);
      const sp2 = resolveSpeciesId(g2?.speciesId ?? g1?.speciesId, partnerSpeciesId);
      const c1 = Math.min(10, Math.max(0, g1?.count ?? 0));
      const c2 = Math.min(12, Math.max(0, g2?.count ?? 0));
      const openSlots = Math.max(0, 10 - c1);
      const shift =
        action === "move_to_ten"
          ? Math.min(c2, cue.shiftCount ?? openSlots)
          : 0;

      const cellW = 0.86;
      const cellD = 1.12;
      const originX = -3.35;
      const originZ = -0.45;

      this.addTenFrameMarkers(
        originX,
        originZ,
        cellW,
        cellD,
        c1 + shift,
        c1 + shift >= 10,
      );

      // Group 1 in the ten-frame slots 0 .. c1 - 1
      for (let i = 0; i < c1; i++) {
        const col = i % 5;
        const row = Math.floor(i / 5);
        slots.push({
          speciesId: sp1,
          pos: new THREE.Vector3(
            originX + col * cellW,
            FLOOR_Y,
            originZ + row * cellD,
          ),
          yaw: 0.08,
          hopArc: 0.32,
          hopDelay: i * 0.03,
          scaleMul: 1.0,
        });
      }

      // First `shift` Wildlings from Group 2 arc-hop across into open ten-frame slots!
      for (let i = 0; i < shift; i++) {
        const slotIdx = c1 + i;
        const col = slotIdx % 5;
        const row = Math.floor(slotIdx / 5);
        slots.push({
          speciesId: sp2,
          pos: new THREE.Vector3(
            originX + col * cellW,
            FLOOR_Y,
            originZ + row * cellD,
          ),
          yaw: 0.04,
          hopArc: 1.35,
          hopDelay: 0.08 + i * 0.14,
          scaleMul: 1.0,
        });
      }

      // Remaining Group 2 Wildlings stay cleanly on the right side
      const rem = Math.max(0, c2 - shift);
      if (rem > 0) {
        this.addFloorRing(2.45, 0.12, 1.48, 0xf2a93b, 0.65);
        const rightPositions = this.computeGridPositions(
          rem,
          2.45,
          0.12,
          3,
          0.86,
          0.86,
        );
        rightPositions.forEach((p, idx) => {
          slots.push({
            speciesId: sp2,
            pos: p,
            yaw: -0.14,
            hopArc: 0.35,
            hopDelay: idx * 0.04,
            scaleMul: 1.0,
          });
        });
      }
      return slots;
    }

    if (mode === "add_join") {
      const g1 = groups[0];
      const g2 = groups[1];
      const sp1 = resolveSpeciesId(g1?.speciesId, partnerSpeciesId);
      const sp2 = resolveSpeciesId(g2?.speciesId ?? g1?.speciesId, partnerSpeciesId);
      const c1 = Math.max(0, g1?.count ?? 0);
      const c2 = Math.max(0, g2?.count ?? 0);
      const total = c1 + c2;

      if (action === "join_together") {
        this.addFloorRing(0, 0.15, Math.min(3.4, 1.55 + total * 0.12), 0x45c47a, 0.72);
        const maxCols = total <= 5 ? total : 5;
        const spX = total > 10 ? 0.94 : 1.06;
        const spZ = total > 10 ? 1.08 : 1.16;
        const united = this.computeGridPositions(total, 0, 0.05, maxCols, spX, spZ, true);
        for (let i = 0; i < total; i++) {
          slots.push({
            speciesId: i < c1 ? sp1 : sp2,
            pos: united[i],
            yaw: 0,
            hopArc: 0.85,
            hopDelay: (i % 5) * 0.06,
            scaleMul: 1.0,
          });
        }
      } else {
        const hiLeft = action === "highlight_left";
        const hiRight = action === "highlight_right";
        this.addFloorRing(
          -1.95,
          0.15,
          1.65,
          hiRight ? 0x3b6360 : 0x35b3a6,
          hiRight ? 0.28 : 0.65,
          hiLeft,
        );
        this.addFloorRing(
          1.95,
          0.15,
          1.65,
          hiLeft ? 0x3b6360 : 0xe89b3c,
          hiLeft ? 0.28 : 0.65,
          hiRight,
        );
        const leftPts = this.computeGridPositions(
          c1,
          -2.1,
          0.05,
          c1 <= 3 ? c1 : c1 <= 6 ? 3 : 4,
          0.96,
          1.14,
          true,
        );
        const rightPts = this.computeGridPositions(
          c2,
          2.05,
          0.05,
          c2 <= 3 ? c2 : c2 <= 6 ? 3 : 4,
          0.96,
          1.14,
          true,
        );
        leftPts.forEach((p, idx) => {
          slots.push({
            speciesId: sp1,
            pos: p,
            yaw: 0.18,
            hopArc: 0.4,
            hopDelay: idx * 0.04,
            scaleMul: 1.0,
          });
        });
        rightPts.forEach((p, idx) => {
          slots.push({
            speciesId: sp2,
            pos: p,
            yaw: -0.18,
            hopArc: 0.4,
            hopDelay: idx * 0.04,
            scaleMul: 1.0,
          });
        });
      }
      return slots;
    }

    if (mode === "take_away") {
      // Flatten all Wildlings (respecting stay/leave roles if present)
      const stayingList: MonsterSpeciesId[] = [];
      const leavingList: MonsterSpeciesId[] = [];
      const hasExplicitLeave = groups.some((g) => g.role === "leave");

      if (hasExplicitLeave) {
        for (const g of groups) {
          const sp = resolveSpeciesId(g.speciesId, partnerSpeciesId);
          const list = g.role === "leave" ? leavingList : stayingList;
          for (let i = 0; i < g.count; i++) list.push(sp);
        }
      } else {
        const all: MonsterSpeciesId[] = [];
        for (const g of groups) {
          const sp = resolveSpeciesId(g.speciesId, partnerSpeciesId);
          for (let i = 0; i < g.count; i++) all.push(sp);
        }
        const leaveCount =
          action === "walk_away"
            ? Math.min(all.length, cue.shiftCount ?? 0)
            : 0;
        const stayCount = Math.max(0, all.length - leaveCount);
        stayingList.push(...all.slice(0, stayCount));
        leavingList.push(...all.slice(stayCount));
      }

      if (action === "walk_away" && leavingList.length > 0) {
        this.addFloorRing(-0.9, 0.15, 2.25, 0x35b3a6, 0.72);
        const stayPts = this.computeGridPositions(
          stayingList.length,
          -0.9,
          0.05,
          stayingList.length <= 4 ? stayingList.length : 4,
          1.0,
          1.14,
          true,
        );
        stayingList.forEach((sp, i) => {
          slots.push({
            speciesId: sp,
            pos: stayPts[i],
            yaw: 0.06,
            hopArc: 0.3,
            hopDelay: i * 0.03,
            scaleMul: 1.0,
          });
        });

        // Leaving Wildlings trot/hop off toward the right edge of the rug
        const leavePts = this.computeGridPositions(
          leavingList.length,
          3.95,
          -0.1,
          2,
          0.84,
          1.02,
          true,
        );
        leavingList.forEach((sp, i) => {
          slots.push({
            speciesId: sp,
            pos: leavePts[i],
            yaw: Math.PI * 0.42,
            hopArc: 0.72,
            hopDelay: 0.06 + i * 0.1,
            scaleMul: 0.82,
          });
        });
      } else {
        const combined = [...stayingList, ...leavingList];
        this.addFloorRing(0, 0.15, Math.min(3.3, 1.55 + combined.length * 0.12), 0x35b3a6, 0.65);
        const pts = this.computeGridPositions(
          combined.length,
          0,
          0.05,
          combined.length <= 5 ? combined.length : 5,
          1.02,
          1.14,
          true,
        );
        combined.forEach((sp, i) => {
          slots.push({
            speciesId: sp,
            pos: pts[i],
            yaw: 0,
            hopArc: 0.35,
            hopDelay: i * 0.03,
            scaleMul: 1.0,
          });
        });
      }
      return slots;
    }

    if (mode === "equal_groups" || mode === "fair_share") {
      const groupCount = Math.max(
        1,
        Math.min(6, cue.groupCount ?? Math.max(1, groups.length)),
      );
      const ringColors = [
        0x33b5a6, 0xf0a83a, 0x52c46b, 0xe87461, 0x7a8fe8, 0xd48ad8,
      ];

      // Build per-hoop member lists
      const buckets: MonsterSpeciesId[][] = Array.from(
        { length: groupCount },
        () => [],
      );
      if (groups.length === groupCount) {
        groups.forEach((g, idx) => {
          const sp = resolveSpeciesId(g.speciesId, partnerSpeciesId);
          for (let i = 0; i < g.count; i++) buckets[idx].push(sp);
        });
      } else {
        // Distribute evenly across groupCount hoops (great for fair_share & repeated groups)
        const all: MonsterSpeciesId[] = [];
        for (const g of groups) {
          const sp = resolveSpeciesId(g.speciesId, partnerSpeciesId);
          for (let i = 0; i < g.count; i++) all.push(sp);
        }
        all.forEach((sp, i) => {
          buckets[i % groupCount].push(sp);
        });
      }

      const cols = groupCount <= 3 ? groupCount : Math.ceil(groupCount / 2);
      const rows = Math.ceil(groupCount / cols);
      const hoopSpacingX = cols === 1 ? 0 : cols === 2 ? 3.5 : 2.65;
      const hoopSpacingZ = rows === 1 ? 0 : 2.15;
      const hoopRadius = groupCount <= 3 ? 1.18 : 0.96;

      for (let gIdx = 0; gIdx < groupCount; gIdx++) {
        const row = Math.floor(gIdx / cols);
        const col = gIdx % cols;
        const rowCount =
          row === rows - 1 ? groupCount - row * cols : cols;
        const cx = (col - (rowCount - 1) / 2) * hoopSpacingX;
        const cz = 0.1 + (row - (rows - 1) / 2) * hoopSpacingZ;
        this.addFloorRing(
          cx,
          cz,
          hoopRadius,
          ringColors[gIdx % ringColors.length],
          0.76,
        );

        const members = buckets[gIdx];
        const innerPts = this.computeGridPositions(
          members.length,
          cx,
          cz,
          members.length <= 2 ? members.length : members.length <= 4 ? 2 : 3,
          members.length > 4 ? 0.68 : 0.8,
          0.86,
          true,
        );
        innerPts.forEach((p, idx) => {
          slots.push({
            speciesId: members[idx],
            pos: p,
            yaw: cx < -0.5 ? 0.14 : cx > 0.5 ? -0.14 : 0,
            hopArc: action === "split_groups" ? 1.05 : 0.42,
            hopDelay: gIdx * 0.08 + idx * 0.04,
            scaleMul: 1.0,
          });
        });
      }
      return slots;
    }

    if (mode === "compare") {
      const g1 = groups[0];
      const g2 = groups[1];
      const sp1 = resolveSpeciesId(g1?.speciesId, partnerSpeciesId);
      const sp2 = resolveSpeciesId(g2?.speciesId ?? g1?.speciesId, partnerSpeciesId);
      const c1 = Math.max(0, g1?.count ?? 0);
      const c2 = Math.max(0, g2?.count ?? 0);

      this.addFloorRing(-2.1, 0.15, 1.65, 0x35b3a6, 0.78);
      this.addFloorRing(2.1, 0.15, 1.65, 0xeb9b34, 0.78);

      const leftPts = this.computeGridPositions(
        c1,
        -2.1,
        0.05,
        c1 <= 3 ? c1 : c1 <= 6 ? 3 : 4,
        0.96,
        1.14,
        true,
      );
      const rightPts = this.computeGridPositions(
        c2,
        2.1,
        0.05,
        c2 <= 3 ? c2 : c2 <= 6 ? 3 : 4,
        0.96,
        1.14,
        true,
      );
      leftPts.forEach((p, i) => {
        slots.push({
          speciesId: sp1,
          pos: p,
          yaw: 0.22,
          hopArc: 0.4,
          hopDelay: i * 0.04,
          scaleMul: 1.0,
        });
      });
      rightPts.forEach((p, i) => {
        slots.push({
          speciesId: sp2,
          pos: p,
          yaw: -0.22,
          hopArc: 0.4,
          hopDelay: i * 0.04,
          scaleMul: 1.0,
        });
      });
      return slots;
    }

    // Default: "count" — if 2+ distinct clusters are provided (e.g. Cluster and Count),
    // stage them in clearly separated left & right glowing floor rings!
    const nonEmptyGroups = groups.filter((g) => g.count > 0);
    if (nonEmptyGroups.length >= 2) {
      const g1 = nonEmptyGroups[0];
      const g2 = nonEmptyGroups[1];
      const sp1 = resolveSpeciesId(g1.speciesId, partnerSpeciesId);
      const sp2 = resolveSpeciesId(g2.speciesId, partnerSpeciesId);
      const c1 = g1.count;
      const c2 = g2.count;
      const r1 = Math.min(1.9, Math.max(0.95, 0.72 + Math.sqrt(c1) * 0.44));
      const r2 = Math.min(1.9, Math.max(0.95, 0.72 + Math.sqrt(c2) * 0.44));

      const hiLeft = action === "highlight_left";
      const hiRight = action === "highlight_right";
      this.addFloorRing(
        -2.15,
        0.05,
        r1,
        hiRight ? 0x3b6360 : 0x35b3a6,
        hiRight ? 0.28 : 0.72,
        hiLeft,
      );
      this.addFloorRing(
        2.15,
        0.05,
        r2,
        hiLeft ? 0x3b6360 : 0xe89b3c,
        hiLeft ? 0.28 : 0.72,
        hiRight,
      );

      const leftPts = this.computeGridPositions(
        c1,
        -2.15,
        0.05,
        c1 <= 3 ? c1 : c1 <= 6 ? 3 : c1 <= 10 ? 5 : 4,
        c1 > 6 ? 0.82 : 0.96,
        1.1,
        true,
      );
      const rightPts = this.computeGridPositions(
        c2,
        2.15,
        0.05,
        c2 <= 3 ? c2 : c2 <= 6 ? 3 : c2 <= 10 ? 5 : 4,
        c2 > 6 ? 0.82 : 0.96,
        1.1,
        true,
      );
      const hop = action === "split_groups" ? 0.75 : 0.4;
      leftPts.forEach((p, idx) => {
        slots.push({
          speciesId: sp1,
          pos: p,
          yaw: 0.16,
          hopArc: hop,
          hopDelay: idx * 0.04,
          scaleMul: 1.0,
        });
      });
      rightPts.forEach((p, idx) => {
        slots.push({
          speciesId: sp2,
          pos: p,
          yaw: -0.16,
          hopArc: hop,
          hopDelay: 0.08 + idx * 0.04,
          scaleMul: 1.0,
        });
      });
      return slots;
    }

    // Single group "count" — friendly semi-circle for <= 5, or neat staggered rows of 5 for larger sets
    const all: MonsterSpeciesId[] = [];
    for (const g of groups) {
      const sp = resolveSpeciesId(g.speciesId, partnerSpeciesId);
      for (let i = 0; i < g.count; i++) all.push(sp);
    }
    if (all.length === 0) {
      all.push(resolveSpeciesId(undefined, partnerSpeciesId));
    }

    if (all.length <= 5) {
      const span = Math.min(4.6, (all.length - 1) * 1.25);
      all.forEach((sp, i) => {
        const t = all.length === 1 ? 0.5 : i / (all.length - 1);
        const x = (t - 0.5) * span;
        const arcZ = 0.25 + Math.cos((t - 0.5) * Math.PI) * 0.55;
        slots.push({
          speciesId: sp,
          pos: new THREE.Vector3(x, FLOOR_Y, arcZ),
          yaw: -x * 0.08,
          hopArc: 0.45,
          hopDelay: i * 0.06,
          scaleMul: 1.0,
        });
      });
    } else {
      const pts = this.computeGridPositions(
        all.length,
        0,
        0.05,
        5,
        all.length > 12 ? 1.0 : 1.14,
        all.length > 15 ? 1.02 : 1.16,
        true,
      );
      all.forEach((sp, i) => {
        slots.push({
          speciesId: sp,
          pos: pts[i],
          yaw: 0,
          hopArc: 0.42,
          hopDelay: (i % 5) * 0.04,
          scaleMul: 1.0,
        });
      });
    }
    return slots;
  }

  private targetScaleForCount(total: number): number {
    if (total <= 4) return 0.94;
    if (total <= 8) return 0.86;
    if (total <= 14) return 0.78;
    return 0.72;
  }

  private async acquireActor(speciesId: MonsterSpeciesId): Promise<CreatureActor> {
    const cached = this.pool.get(speciesId);
    if (cached && cached.length > 0) {
      const reused = cached.pop()!;
      reused.anchor.visible = true;
      return reused;
    }
    const sp = MONSTER_SPECIES[speciesId];
    const actor = await createCreatureActor(sp.modelPath, {
      rigKind: sp.rigKind,
      targetHeight: 1.05,
      position: new THREE.Vector3(0, FLOOR_Y, 0),
      yaw: 0,
      eyeLightHex: sp.accentHex,
      mass: massForSpecies(speciesId),
    });
    actor.setMood("sunlitMeadow");
    this.actorsGroup.add(actor.anchor);
    return actor;
  }

  private releaseActor(speciesId: MonsterSpeciesId, actor: CreatureActor): void {
    actor.anchor.visible = false;
    const list = this.pool.get(speciesId) ?? [];
    list.push(actor);
    this.pool.set(speciesId, list);
  }

  async applySceneCue(
    cue: WorkshopSceneCue,
    partnerSpeciesId?: string,
  ): Promise<void> {
    if (this.disposed) return;
    const seq = ++this.cueSeq;
    const slots = this.buildSlotsForCue(cue, partnerSpeciesId);
    const baseScale = this.targetScaleForCount(slots.length);

    // Group currently staged actors by species so matching Wildlings smoothly hop
    // from their current spot to their new spot without disappearing!
    const reusable = new Map<MonsterSpeciesId, StagedWildling[]>();
    for (const s of this.staged) {
      const list = reusable.get(s.speciesId) ?? [];
      list.push(s);
      reusable.set(s.speciesId, list);
    }

    const nextStaged: StagedWildling[] = [];

    for (const slot of slots) {
      const existingList = reusable.get(slot.speciesId);
      const reused =
        existingList && existingList.length > 0 ? existingList.shift()! : null;

      if (reused) {
        const startPos = reused.actor.anchor.position.clone();
        const dist = startPos.distanceTo(slot.pos);
        nextStaged.push({
          speciesId: slot.speciesId,
          actor: reused.actor,
          startPos,
          targetPos: slot.pos.clone(),
          startYaw: reused.actor.anchor.rotation.y,
          targetYaw: slot.yaw,
          moveDelay: dist > 0.08 ? slot.hopDelay : 0,
          moveTime: 0,
          moveDuration: dist > 0.08 ? THREE.MathUtils.clamp(0.42 + dist * 0.11, 0.45, 0.92) : 0.01,
          hopArc: dist > 0.08 ? slot.hopArc : 0,
          targetScale: baseScale * slot.scaleMul,
          currentScale: reused.currentScale,
        });
      } else {
        const actor = await this.acquireActor(slot.speciesId);
        if (this.disposed || seq !== this.cueSeq) {
          this.releaseActor(slot.speciesId, actor);
          return;
        }
        // Gentle drop-in hop from slightly above the rug
        const startPos = new THREE.Vector3(
          slot.pos.x,
          FLOOR_Y + 0.02,
          slot.pos.z - 0.35,
        );
        actor.anchor.position.copy(startPos);
        actor.anchor.rotation.y = slot.yaw;
        const initScale = baseScale * slot.scaleMul;
        actor.anchor.scale.setScalar(initScale);

        nextStaged.push({
          speciesId: slot.speciesId,
          actor,
          startPos,
          targetPos: slot.pos.clone(),
          startYaw: slot.yaw,
          targetYaw: slot.yaw,
          moveDelay: slot.hopDelay,
          moveTime: 0,
          moveDuration: 0.44,
          hopArc: Math.max(0.38, slot.hopArc * 0.65),
          targetScale: initScale,
          currentScale: initScale,
        });
      }
    }

    // Release any leftover actors back to the pool
    for (const [spId, leftovers] of reusable.entries()) {
      for (const item of leftovers) {
        this.releaseActor(spId, item.actor);
      }
    }

    this.staged = nextStaged;

    if (cue.action === "cheer") {
      this.playCheer();
    }
  }

  playCheer(): void {
    if (this.disposed) return;
    this.ares?.playEmote("cheer");
    for (const item of this.staged) {
      item.actor.playAction("cheer");
    }
  }

  playWave(): void {
    if (this.disposed) return;
    this.ares?.playEmote("wave");
  }

  update(dt: number, camera: THREE.PerspectiveCamera): void {
    if (this.disposed) return;
    this.elapsed += dt;

    // Gentle living camera framing showing Professor Ares, chalkboard, and full rug stage
    const swayX = Math.sin(this.elapsed * 0.36) * 0.14;
    const swayY = Math.cos(this.elapsed * 0.48) * 0.05;
    camera.position.set(
      this.camBasePos.x + swayX,
      this.camBasePos.y + swayY,
      this.camBasePos.z,
    );
    this.lookScratch.copy(this.camBaseLook);
    camera.lookAt(this.lookScratch);

    // Subtle cozy lantern flicker
    if (this.lanternLeft) {
      this.lanternLeft.intensity =
        2.15 +
        Math.sin(this.elapsed * 5.1) * 0.14 +
        Math.sin(this.elapsed * 11.3) * 0.06;
    }
    if (this.lanternRight) {
      this.lanternRight.intensity =
        2.15 +
        Math.cos(this.elapsed * 4.7) * 0.14 +
        Math.sin(this.elapsed * 10.7 + 1.1) * 0.06;
    }

    // Gently bob any active cluster highlight arrow beacon
    for (const b of this.highlightBeacons) {
      b.obj.position.y = b.baseY + Math.sin(this.elapsed * 4.6) * 0.14;
    }

    // Smoothly sweep the 3D teaching clock hands when visible
    if (this.clockVisible) {
      const t = 1 - Math.exp(-9 * dt);
      this.clockCurrentHourAngle = lerpAngle(
        this.clockCurrentHourAngle,
        this.clockTargetHourAngle,
        t,
      );
      this.clockCurrentMinuteAngle = lerpAngle(
        this.clockCurrentMinuteAngle,
        this.clockTargetMinuteAngle,
        t,
      );
      this.clockHourPivot.rotation.z = this.clockCurrentHourAngle;
      this.clockMinutePivot.rotation.z = this.clockCurrentMinuteAngle;
    }

    // Update Professor Ares looking warmly toward the rug / camera
    if (this.ares) {
      this.ares.update(dt, this.elapsed, camera.position);
    }

    // Smooth parabolic hopping & scale interpolation for staged Wildlings
    for (const item of this.staged) {
      item.currentScale = THREE.MathUtils.damp(
        item.currentScale,
        item.targetScale,
        9,
        dt,
      );
      item.actor.anchor.scale.setScalar(item.currentScale);

      if (item.moveDelay > 0) {
        item.moveDelay = Math.max(0, item.moveDelay - dt);
        item.actor.setLocomotion({ speed: 0, airborne: false });
      } else if (item.moveTime < item.moveDuration) {
        item.moveTime = Math.min(item.moveDuration, item.moveTime + dt);
        const rawT = item.moveDuration > 0 ? item.moveTime / item.moveDuration : 1;
        const eased = easeInOutCubic(rawT);
        const arcY = Math.sin(rawT * Math.PI) * item.hopArc;

        item.actor.anchor.position.lerpVectors(
          item.startPos,
          item.targetPos,
          eased,
        );
        item.actor.anchor.position.y = FLOOR_Y + arcY;
        item.actor.anchor.rotation.y = lerpAngle(
          item.startYaw,
          item.targetYaw,
          eased,
        );
        item.actor.setLocomotion({
          speed: rawT < 0.96 ? 3.2 : 0,
          maxSpeed: 4.5,
          airborne: arcY > 0.14,
          jumpHeight: arcY,
        });
      } else {
        item.actor.anchor.position.copy(item.targetPos);
        item.actor.anchor.rotation.y = item.targetYaw;
        item.actor.setLocomotion({ speed: 0, airborne: false });
      }

      item.actor.update(dt, this.elapsed);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cueSeq += 1;

    if (this.ares) {
      this.group.remove(this.ares.anchor);
      this.ares.dispose();
      this.ares = null;
    }

    for (const item of this.staged) {
      this.actorsGroup.remove(item.actor.anchor);
      item.actor.dispose();
    }
    this.staged = [];

    for (const list of this.pool.values()) {
      for (const actor of list) {
        this.actorsGroup.remove(actor.anchor);
        actor.dispose();
      }
    }
    this.pool.clear();

    this.clearRings();

    if (this.roomModel) {
      this.group.remove(this.roomModel);
      this.roomModel = null;
    }

    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    this.chalkTexture.dispose();
    this.clockFaceTexture?.dispose();
    this.clockFaceTexture = null;
    this.disposableGeos = [];
    this.disposableMats = [];
  }
}
