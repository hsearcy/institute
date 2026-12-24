import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import type { NpcVisualKind } from "@institute/shared";
import { createContactShadowTexture } from "./PainterlyTextures";
import { computeFastBindBox, enqueueGlbDecode, enqueueWorldMount } from "./WorldGlbLoader";

export type { NpcVisualKind };

const npcGltfLoader = new GLTFLoader();
interface NpcGlbTemplate {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  baseHeight: number;
  minY: number;
  centerX: number;
  centerZ: number;
}
const npcGlbCache = new Map<string, Promise<NpcGlbTemplate | null>>();

export const NPC_GLB_PATHS: Record<NpcVisualKind, string> = {
  prof_ares: "/assets/npcs/prof_ares.glb",
  rival_flint: "/assets/npcs/rival_flint.glb",
  rival_briar: "/assets/npcs/rival_briar.glb",
  warden_rowan: "/assets/npcs/warden_rowan.glb",
  warden_mara: "/assets/npcs/warden_mara.glb",
  merchant_pippa: "/assets/npcs/merchant_pippa.glb",
  stray_bram: "/assets/npcs/stray_bram.glb",
  stray_trix: "/assets/npcs/stray_trix.glb",
  stray_grunt: "/assets/npcs/stray_grunt.glb",
  scout_rookie: "/assets/npcs/trail_scout.glb",
  hiker: "/assets/npcs/trail_scout.glb",
  sailor: "/assets/npcs/harbor_sailor.glb",
  villager: "/assets/npcs/harbor_sailor.glb",
  // Hero / Warden / Boss / Friendly Town NPCs
  warden_kael: "/assets/npcs/warden_kael.glb",
  forgemaster_torin: "/assets/npcs/forgemaster_torin.glb",
  warden_astrid: "/assets/npcs/warden_astrid.glb",
  captain_rook: "/assets/npcs/captain_rook.glb",
  miller_hale: "/assets/npcs/miller_hale.glb",
  camp_cook: "/assets/npcs/camp_cook.glb",
  old_sal: "/assets/npcs/old_sal.glb",
  keeper_soren: "/assets/npcs/keeper_soren.glb",
  sketcher_pip: "/assets/npcs/sketcher_pip.glb",
  prospector_dara: "/assets/npcs/prospector_dara.glb",
  smith_tavi: "/assets/npcs/smith_tavi.glb",
  astronomer_soren: "/assets/npcs/astronomer_soren.glb",
  guide_freya: "/assets/npcs/guide_freya.glb",
  // Zone 1 Meadow Trainers
  forager_female: "/assets/npcs/forager_female.glb",
  hiker_female: "/assets/npcs/hiker_female.glb",
  bridgekeeper_owen: "/assets/npcs/bridgekeeper_owen.glb",
  apprentice_meadow_f: "/assets/npcs/apprentice_meadow_f.glb",
  apprentice_meadow_m: "/assets/npcs/apprentice_meadow_m.glb",
  // Zone 2 Driftglass Coast Trainers
  fisher_kid: "/assets/npcs/fisher_kid.glb",
  sailor_female: "/assets/npcs/sailor_female.glb",
  coastal_officer_f: "/assets/npcs/coastal_officer_f.glb",
  watcher_coastal_m: "/assets/npcs/watcher_coastal_m.glb",
  // Zone 3 Whispering Canopy Trainers
  canopy_climber_f: "/assets/npcs/canopy_climber_f.glb",
  botanist_mae: "/assets/npcs/botanist_mae.glb",
  scout_bramble: "/assets/npcs/scout_bramble.glb",
  collector_orlo: "/assets/npcs/collector_orlo.glb",
  canopy_ranger_m: "/assets/npcs/canopy_ranger_m.glb",
  // Zone 4 Cindersteppe Basin Trainers
  canyon_scout_m: "/assets/npcs/canyon_scout_m.glb",
  mesa_climber_f: "/assets/npcs/mesa_climber_f.glb",
  forge_guard_m: "/assets/npcs/forge_guard_m.glb",
  forge_apprentice_f: "/assets/npcs/forge_apprentice_f.glb",
  // Zone 5 Frostspire Peaks Trainers
  alpine_scout_m: "/assets/npcs/alpine_scout_m.glb",
  alpine_hiker_f: "/assets/npcs/alpine_hiker_f.glb",
  keeper_halvor: "/assets/npcs/keeper_halvor.glb",
  guard_valen: "/assets/npcs/guard_valen.glb",
  star_apprentice_f: "/assets/npcs/star_apprentice_f.glb",
  // Zone 6 Starfall Citadel NPCs & Trainers
  archivist_celeste: "/assets/npcs/archivist_celeste.glb",
  cloudsmith_orin: "/assets/npcs/cloudsmith_orin.glb",
  sage_aurelia: "/assets/npcs/sage_aurelia.glb",
  sage_vesper: "/assets/npcs/sage_vesper.glb",
  knight_callum: "/assets/npcs/knight_callum.glb",
  acolyte_iris: "/assets/npcs/acolyte_iris.glb",
  acolyte_cyrus: "/assets/npcs/acolyte_cyrus.glb",
};

function loadNpcGlbTemplate(url: string): Promise<NpcGlbTemplate | null> {
  const existing = npcGlbCache.get(url);
  if (existing) return existing;
  const p = (async () => {
    try {
      const resp = await fetch(url);
      if (!resp.ok) return null;
      const buffer = await resp.arrayBuffer();
      const priority = /prof_ares|merchant_pippa/.test(url) ? 0 : 2;
      return await enqueueGlbDecode(async () => {
        const gltf = await npcGltfLoader.parseAsync(buffer, "");
        const scene = gltf.scene;
        scene.updateMatrixWorld(true);
        const lights: THREE.Object3D[] = [];
        scene.traverse((obj) => {
          if ((obj as THREE.Light).isLight) {
            lights.push(obj);
            return;
          }
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.castShadow = true;
            m.receiveShadow = true;
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            for (const mat of mats) {
              if (mat && "envMapIntensity" in mat) {
                (mat as THREE.MeshStandardMaterial).envMapIntensity = 0.65;
              }
            }
          }
        });
        for (const l of lights) l.parent?.remove(l);
        const box = computeFastBindBox(scene);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        return {
          scene,
          animations: gltf.animations ?? [],
          baseHeight: Math.max(0.2, size.y),
          minY: box.min.y,
          centerX: center.x,
          centerZ: center.z,
        };
      }, priority);
    } catch {
      return null;
    }
  })();
  npcGlbCache.set(url, p);
  return p;
}

type Alert = "none" | "quest" | "battle" | "talk" | "done";
type Emote = "wave" | "taunt" | "cheer" | "shock";

export interface NpcActor {
  readonly anchor: THREE.Group;
  readonly kind: NpcVisualKind;
  readonly targetHeight: number;
  setAlert: (kind: Alert) => void;
  setFacing: (yaw: number) => void;
  setWalking: (walking: boolean) => void;
  playEmote: (emote: Emote) => void;
  update: (dt: number, elapsed: number, lookAtPos?: THREE.Vector3) => void;
  dispose: () => void;
}

const cream = 0xffedc7, ink = 0x34313a, leather = 0x743f2a, dark = 0x452b25;
const gold = 0xffbb42, brass = 0xc77b31, teal = 0x17525a, plum = 0x743c77;
const navy = 0x243960, slate = 0x374258, red = 0xe33739;
const sides = [-1, 1];
const pi = Math.PI;

type Style = {
  height: number;
  skin: number;
  hair: number;
  coat: number;
  accent: number;
  smile: "warm" | "smirk" | "bold" | "laugh";
};

const styles: Record<NpcVisualKind, Style> = {
  prof_ares:            { height: 1.92, skin: 0xdca361, hair: 0x42251a, coat: cream,    accent: leather,  smile: "warm" },
  rival_flint:          { height: 1.70, skin: 0xe8a46d, hair: 0x2e2531, coat: slate,    accent: red,      smile: "smirk" },
  rival_briar:          { height: 1.70, skin: 0xe7a875, hair: 0x88391e, coat: slate,    accent: red,      smile: "smirk" },
  stray_grunt:          { height: 1.76, skin: 0xd68c56, hair: 0x322037, coat: teal,     accent: plum,     smile: "bold" },
  stray_bram:           { height: 1.84, skin: 0xd48b56, hair: 0x502434, coat: teal,     accent: 0x993f70, smile: "laugh" },
  stray_trix:           { height: 1.78, skin: 0xffbc90, hair: 0xae642c, coat: 0x216568, accent: plum,     smile: "smirk" },
  warden_rowan:         { height: 1.88, skin: 0xc2814b, hair: 0x642e19, coat: 0x628337, accent: 0xc9db54, smile: "warm" },
  warden_mara:          { height: 1.90, skin: 0xb76d43, hair: 0x351f28, coat: navy,     accent: 0x24cec6, smile: "laugh" },
  merchant_pippa:       { height: 1.78, skin: 0xefaa75, hair: 0x8b4128, coat: 0x497872, accent: 0xd96239, smile: "laugh" },
  scout_rookie:         { height: 1.72, skin: 0xf6b780, hair: 0x563124, coat: 0x719563, accent: 0xffa431, smile: "bold" },
  hiker:                { height: 1.72, skin: 0xc88554, hair: 0x703821, coat: 0x3f6860, accent: 0xe9972c, smile: "warm" },
  sailor:               { height: 1.72, skin: 0x975434, hair: 0x282035, coat: cream,    accent: navy,     smile: "laugh" },
  villager:             { height: 1.72, skin: 0xeeaa72, hair: 0xc47033, coat: 0x945244, accent: 0x76ab92, smile: "warm" },
  // Hero / Warden / Boss / Friendly Town NPCs
  warden_kael:          { height: 1.88, skin: 0xd99e68, hair: 0x3b2a22, coat: 0x2d5e48, accent: gold,     smile: "warm" },
  forgemaster_torin:    { height: 1.90, skin: 0xc88652, hair: 0x5d4a44, coat: 0x4b332d, accent: 0xef5d34, smile: "laugh" },
  warden_astrid:        { height: 1.84, skin: 0xf1bfa0, hair: 0xd9e4f2, coat: 0x2e4a7d, accent: 0x7be0ff, smile: "warm" },
  captain_rook:         { height: 1.90, skin: 0xc98b5b, hair: 0x262130, coat: 0x2b2438, accent: 0x8e3b7a, smile: "smirk" },
  miller_hale:          { height: 1.76, skin: 0xe0a272, hair: 0xc8c0b4, coat: 0x9e744e, accent: cream,    smile: "warm" },
  camp_cook:            { height: 1.78, skin: 0xd99864, hair: 0x5c3622, coat: cream,    accent: 0xc85532, smile: "laugh" },
  old_sal:              { height: 1.78, skin: 0xc48254, hair: 0xcfd6de, coat: 0x2a4e6b, accent: 0xe8aa38, smile: "laugh" },
  keeper_soren:         { height: 1.80, skin: 0xd69b6c, hair: 0x4b3326, coat: 0x3a6449, accent: 0xeab642, smile: "warm" },
  sketcher_pip:         { height: 1.70, skin: 0xf0b688, hair: 0x8f4c2c, coat: 0x5b7c65, accent: 0xe68443, smile: "laugh" },
  prospector_dara:      { height: 1.74, skin: 0xc68255, hair: 0x3a241d, coat: 0x9c5534, accent: 0xe9a93c, smile: "bold" },
  smith_tavi:           { height: 1.72, skin: 0xdf9f6c, hair: 0x45281f, coat: 0x6e4432, accent: 0xe86c36, smile: "laugh" },
  astronomer_soren:     { height: 1.78, skin: 0xe5b18c, hair: 0x748299, coat: 0x293f66, accent: 0x7ac7f5, smile: "warm" },
  guide_freya:          { height: 1.76, skin: 0xf0bc98, hair: 0xb96a35, coat: 0x3c6978, accent: 0xd96846, smile: "warm" },
  // Zone 1 Meadow Trainers
  forager_female:       { height: 1.72, skin: 0xdfa06e, hair: 0x5b3422, coat: 0x5a854d, accent: 0xe79e3b, smile: "warm" },
  hiker_female:         { height: 1.72, skin: 0xeab080, hair: 0x754128, coat: 0x4e755c, accent: 0xd96b38, smile: "bold" },
  bridgekeeper_owen:    { height: 1.80, skin: 0xcf8e5d, hair: 0x4a2f22, coat: 0x4f684e, accent: brass,    smile: "warm" },
  apprentice_meadow_f:  { height: 1.70, skin: 0xf0b586, hair: 0x6b3e26, coat: 0x5c8b49, accent: 0xc9db54, smile: "bold" },
  apprentice_meadow_m:  { height: 1.74, skin: 0xdba06e, hair: 0x3d2820, coat: 0x517d45, accent: 0xc9db54, smile: "bold" },
  // Zone 2 Driftglass Coast Trainers
  fisher_kid:           { height: 1.66, skin: 0xe8aa78, hair: 0x5e3b24, coat: 0x3d7a8a, accent: 0xf0b43c, smile: "laugh" },
  sailor_female:        { height: 1.72, skin: 0xd99968, hair: 0x2d2438, coat: cream,    accent: navy,     smile: "bold" },
  coastal_officer_f:    { height: 1.74, skin: 0xc68255, hair: 0x2c2233, coat: navy,     accent: 0x24cec6, smile: "bold" },
  watcher_coastal_m:    { height: 1.74, skin: 0xd49464, hair: 0x4a3126, coat: 0x355e73, accent: 0xe6a638, smile: "warm" },
  // Zone 3 Whispering Canopy Trainers
  canopy_climber_f:     { height: 1.72, skin: 0xe5a87a, hair: 0x4d2d22, coat: 0x396e52, accent: 0xf0b429, smile: "bold" },
  botanist_mae:         { height: 1.72, skin: 0xedb488, hair: 0x6d3b27, coat: 0x4c7c58, accent: 0xc9db54, smile: "warm" },
  scout_bramble:        { height: 1.68, skin: 0xdc9f6e, hair: 0x5c3624, coat: 0x4e6e3e, accent: 0xd97442, smile: "laugh" },
  collector_orlo:       { height: 1.74, skin: 0xd29362, hair: 0x46322b, coat: 0x3c5266, accent: 0xf0b429, smile: "warm" },
  canopy_ranger_m:      { height: 1.78, skin: 0xc98b5b, hair: 0x382820, coat: 0x2f5a44, accent: 0xe2aa3b, smile: "bold" },
  // Zone 4 Cindersteppe Basin Trainers
  canyon_scout_m:       { height: 1.74, skin: 0xcf8d5b, hair: 0x3b251e, coat: 0x9a5436, accent: 0xe89b34, smile: "bold" },
  mesa_climber_f:       { height: 1.72, skin: 0xd89766, hair: 0x33201b, coat: 0xa64f32, accent: 0xf0b844, smile: "bold" },
  forge_guard_m:        { height: 1.80, skin: 0xc27e4f, hair: 0x2c2226, coat: 0x4e3c3c, accent: 0xef5d34, smile: "bold" },
  forge_apprentice_f:   { height: 1.72, skin: 0xe4a574, hair: 0x592b20, coat: 0x5c3b36, accent: 0xf27d38, smile: "bold" },
  // Zone 5 Frostspire Peaks Trainers
  alpine_scout_m:       { height: 1.76, skin: 0xe6b28c, hair: 0x5c4230, coat: 0x3a6482, accent: 0x7ad0f5, smile: "bold" },
  alpine_hiker_f:       { height: 1.72, skin: 0xf0be9c, hair: 0x8d4e2d, coat: 0x416e8a, accent: 0xe68452, smile: "warm" },
  keeper_halvor:        { height: 1.84, skin: 0xe2ad86, hair: 0x7d8a9c, coat: 0x335370, accent: 0x99d9f8, smile: "warm" },
  guard_valen:          { height: 1.82, skin: 0xdca580, hair: 0x3c485e, coat: 0x2c436b, accent: 0x73c4f5, smile: "bold" },
  star_apprentice_f:    { height: 1.70, skin: 0xf0bf9e, hair: 0x453b63, coat: 0x354d82, accent: 0x9be4ff, smile: "warm" },
  // Zone 6 Starfall Citadel NPCs & Trainers
  archivist_celeste:    { height: 1.78, skin: 0xe8b594, hair: 0xd9dfeb, coat: 0x3a3b6e, accent: 0xe6b84c, smile: "warm" },
  cloudsmith_orin:      { height: 1.84, skin: 0xc98a5b, hair: 0x4a3d42, coat: 0x46516d, accent: 0xf0b842, smile: "laugh" },
  sage_aurelia:         { height: 1.80, skin: 0xd99c6b, hair: 0xc97b32, coat: 0xc88d32, accent: 0xfff0b8, smile: "warm" },
  sage_vesper:          { height: 1.80, skin: 0xeec0a4, hair: 0xbac4de, coat: 0x3c346b, accent: 0x9fa8f7, smile: "warm" },
  knight_callum:        { height: 1.86, skin: 0xd89f74, hair: 0x39334d, coat: 0x4b427a, accent: 0xeec45c, smile: "bold" },
  acolyte_iris:         { height: 1.70, skin: 0xf0bd99, hair: 0x7d4c8c, coat: 0x484d82, accent: 0xf2c65a, smile: "warm" },
  acolyte_cyrus:        { height: 1.74, skin: 0xd99f72, hair: 0x313b5c, coat: 0x3b4875, accent: 0x8ad4ff, smile: "bold" },
};

function canvasMap(size: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d")!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function faceMap(kind: NpcVisualKind) {
  const { skin, smile } = styles[kind];
  const smug = smile === "smirk", laugh = smile === "laugh";
  const fierce = smug || smile === "bold";
  const lashes = [
    "prof_ares",
    "rival_briar",
    "stray_trix",
    "warden_mara",
    "warden_astrid",
    "merchant_pippa",
    "prospector_dara",
    "guide_freya",
    "forager_female",
    "hiker_female",
    "apprentice_meadow_f",
    "sailor_female",
    "coastal_officer_f",
    "canopy_climber_f",
    "botanist_mae",
    "mesa_climber_f",
    "forge_apprentice_f",
    "alpine_hiker_f",
    "star_apprentice_f",
    "archivist_celeste",
    "sage_aurelia",
    "sage_vesper",
    "acolyte_iris",
  ].includes(kind);
  return canvasMap(256, c => {
    const oval = (color: string | CanvasGradient, x: number, y: number, w: number, h: number) => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, w, h, 0, 0, pi * 2);
      c.fill();
    };
    const stroke = (color: string, width: number, path: string) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke(new Path2D(path));
    };
    const fill = (color: string, path: string) => {
      c.fillStyle = color;
      c.fill(new Path2D(path));
    };
    const brown = "#361c19";
    c.fillStyle = "#" + skin.toString(16);
    c.fillRect(0, 0, 256, 256);
    const shade = c.createLinearGradient(0, 75, 0, 235);
    shade.addColorStop(0, "#8a361b66");
    shade.addColorStop(0.34, "#ffdd8e16");
    shade.addColorStop(1, "#932b1838");
    c.fillStyle = shade;
    c.fillRect(0, 0, 256, 256);
    c.lineCap = "round";
    for (const side of sides) {
      c.save();
      c.translate(128 + side * 36, 139);
      c.scale(side, 1);
      const blush = c.createRadialGradient(10, 17, 0, 10, 17, 24);
      blush.addColorStop(0, "#f35336a8");
      blush.addColorStop(1, "#ed3d2700");
      oval(blush, 10, 17, 24, 15);
      if (kind === "scout_rookie" || kind === "rival_briar" || kind === "villager") {
        for (const x of [1, 9, 17]) oval("#873321aa", x, x === 9 ? 15 : 18, 1.7, 1.3);
      }
      if (smug && side === 1) c.rotate(-0.14);
      stroke(brown, 5.8, fierce ? "M-14 -19 Q4 -28 14 -26" : "M-14 -23 Q1 -30 14 -22");
      if (fierce) c.rotate(-0.16);
      oval("#fff1d5", 0, 0, 15, 12);
      oval("#351918", -1, 0, 11.8, 13.4);
      const iris = c.createLinearGradient(0, -8, 0, 12);
      iris.addColorStop(0, "#241520");
      iris.addColorStop(1, kind === "warden_mara" || kind === "rival_briar" ? "#49d8bc" : "#e58b29");
      oval(iris, -1, 0, 10, 12);
      oval("#21131b", -1, -2, 7, 9);
      stroke("#2c1718", 4.4, "M-15 -2 Q-11 -16 1 -14 Q12 -14 16 -5");
      if (lashes) fill("#281419", "M6 -13 Q16 -9 22 -15 Q20 -6 14 -4Z");
      oval("white", -1 - side * 4, -6, 4.3, 4.5);
      oval("#fff4c7", -1 + side * 5, 4, 2, 2);
      c.restore();
    }
    oval("#b4502e99", 128, 155, 5, 2.8);
    oval("#ffdc93", 127, 153, 3, 1.5);
    c.translate(128, 171);
    if (smug) c.rotate(-0.19);
    if (smile === "bold") {
      stroke(brown, 3.2, "M-14 1 Q1 4 13 -2");
    } else {
      c.scale(laugh ? 1.28 : 1, laugh ? 1.4 : smug ? 0.7 : 1);
      fill("#692722", "M-19 -4 Q0 2 19 -4 Q1 19 -19 -4");
      fill("#ff8b74", "M-8 5 Q0 1 8 5 Q0 10 -8 5");
      fill("#fff5da", "M-16 -3 Q0 1 16 -3 Q9 5 -12 1");
      stroke(brown, 2.8, "M-19 -4 Q0 2 19 -4");
    }
  });
}

function badgeMap(talk: boolean, battle: boolean) {
  return canvasMap(128, c => {
    const disc = (x: number, y: number, r: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, pi * 2);
      c.fill();
    };
    if (talk) {
      disc(64, 64, 25, "#5735248a");
      disc(64, 62, 21, "#fff7dced");
      return;
    }
    disc(64, 65, 58, "#602817");
    disc(64, 63, 54, "#fff1a9");
    disc(64, 64, 49, "#ffa122");
    disc(64, 61, 46, battle ? "#db3820" : "#ffd64a");
    c.font = "900 93px sans-serif";
    c.textAlign = "center";
    c.fillStyle = battle ? "#fff5ac" : "#843803";
    c.fillText(battle ? "!" : "?", 64, 96);
    disc(31, 26, 6, "#fffbe1");
  });
}

function makeMaterials() {
  const paint = canvasMap(128, c => {
    c.fillStyle = "#f7f1eb";
    c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 950; i++) {
      c.fillStyle = i % 3 ? "#ffffff64" : "#905f3916";
      c.beginPath();
      c.ellipse(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 7, 1.6, -0.5, 0, 2 * pi);
      c.fill();
    }
  });
  const sprite = (map: THREE.Texture) => new THREE.SpriteMaterial({ map, depthWrite: false, toneMapped: false });
  return {
    cloth: new THREE.MeshStandardMaterial({ map: paint, vertexColors: true, roughness: 0.84, envMapIntensity: 0.54 }),
    shadow: new THREE.MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.78 }),
    emerald: new THREE.MeshStandardMaterial({ color: 0x79ff87, emissive: 0x26de85, emissiveIntensity: 1.2 }),
    battle: sprite(badgeMap(false, true)),
    quest: sprite(badgeMap(false, false)),
    talk: sprite(badgeMap(true, false)),
  };
}

const sphere = new THREE.SphereGeometry(1, 10, 8);
const detail = new THREE.SphereGeometry(1, 8, 6);
const box = new THREE.BoxGeometry();
const disc = new THREE.PlaneGeometry().rotateX(-pi / 2);
const face = new THREE.SphereGeometry(1, 40, 24);
// The first half of Three's longitude range spans the forward (+Z) hemisphere.
const uv = face.getAttribute("uv");
for (let i = 0; i < uv.count; i++) uv.setX(i, Math.min(1, uv.getX(i) * 2));

type Point = [number, number, number];

// Bake the pieces on each rigid joint into a single indexed, vertex-painted mesh.
class Part {
  pieces: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, roll = 0, pitch = 0, yaw = 0) {
    const pos = geo.getAttribute("position");
    const rgb = new THREE.Color(color);
    const colors = new Float32Array(pos.count * 3);
    const normal = geo.getAttribute("normal");
    for (let i = 0; i < pos.count; i++) {
      const light = 0.94 + 0.21 * normal.getY(i) + 0.07 * normal.getZ(i);
      colors[3 * i] = rgb.r * light;
      colors[3 * i + 1] = rgb.g * light;
      colors[3 * i + 2] = rgb.b * light;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, "YXZ")));
    this.pieces.push(geo.translate(x, y, z));
  }

  oval(color: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, roll = 0, pitch = 0, yaw = 0) {
    const shape = Math.max(rx, ry, rz) < 0.1 ? detail : sphere;
    this.add(shape.clone().scale(rx, ry, rz), color, x, y, z, roll, pitch, yaw);
  }

  block(color: number, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0, pitch = 0, yaw = 0) {
    this.add(box.clone().scale(w, h, d), color, x, y, z, roll, pitch, yaw);
  }

  tube(color: number, x: number, y: number, z: number, top: number, bottom: number, h: number, depth = 1, roll = 0, pitch = 0) {
    this.add(new THREE.CylinderGeometry(top, bottom, h, 12).scale(1, 1, depth), color, x, y, z, roll, pitch);
  }

  // Tapered flowing locks, leaves and folds, with a broad ridge along the curve.
  lock(color: number, start: Point, bend: Point, end: Point, width: number, depth = width * 0.58) {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(...start), new THREE.Vector3(...bend), new THREE.Vector3(...end),
    );
    const geo = new THREE.PlaneGeometry(1, 1, 6, 6);
    const pos = geo.getAttribute("position");
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, p = curve.getPoint(t), tangent = curve.getTangent(t);
      const across = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();
      const out = new THREE.Vector3().crossVectors(tangent, across);
      const radius = [0.28, 0.87, 1, 0.94, 0.7, 0.38, 0.015][i];
      for (let j = 0; j <= 6; j++) {
        const a = -j * pi / 3;
        const v = p.clone().addScaledVector(across, Math.cos(a) * width * radius)
          .addScaledVector(out, Math.sin(a) * depth * radius);
        pos.setXYZ(i * 7 + j, v.x, v.y, v.z);
      }
    }
    geo.computeVertexNormals();
    this.add(geo, color, 0, 0, 0);
  }

  finish() {
    return mergeGeometries(this.pieces);
  }
}

function crown(p: Part, x: number, y: number, z: number) {
  p.block(brass, x, y - 0.021, z, 0.14, 0.034, 0.019, -0.22);
  p.block(gold, x, y - 0.011, z + 0.006, 0.14, 0.028, 0.019, -0.22);
  for (const s of [-1, 0, 1]) {
    p.tube(gold, x + 0.051 * s, y + 0.021 - 0.011 * s, z, 0.005, 0.033, s ? 0.069 : 0.093, 0.5, -0.22 - 0.4 * s);
  }
  p.oval(cream, x + 0.012, y + 0.062, z, 0.012, 0.012, 0.012);
}

function flower(p: Part, x: number, y: number, z: number, color: number) {
  for (let j = 0; j < 5; j++) {
    const a = j * 2 * pi / 5;
    p.oval(color, x - 0.033 * Math.sin(a), y + 0.033 * Math.cos(a), z, 0.021, 0.036, 0.02, a);
  }
  p.oval(gold, x, y, z + 0.015, 0.026, 0.026, 0.02);
}

function headwear(kind: NpcVisualKind, { hair, skin, accent, coat }: Style) {
  const p = new Part();
  const prof = kind === "prof_ares", bram = kind === "stray_bram", trix = kind === "stray_trix";
  const mara = kind === "warden_mara", rowan = kind === "warden_rowan";
  const hat = ["stray_grunt", "stray_trix", "warden_mara", "merchant_pippa", "scout_rookie", "hiker", "sailor"].includes(kind);
  const long = prof || mara || kind === "rival_briar" || kind === "merchant_pippa";
  const shine = new THREE.Color(hair).lerp(new THREE.Color(0xffb664), 0.1).getHex();
  p.oval(hair, 0, 0.032, -0.099, 0.364, 0.348, 0.277);
  p.oval(hair, 0, 0.203, -0.005, 0.358, 0.195, 0.327);
  for (const s of sides) {
    p.oval(skin, s * 0.322, -0.075, 0, 0.065, 0.081, 0.049);
    p.oval(0xb45b40, s * 0.342, -0.071, 0.038, 0.028, 0.046, 0.014);
    if (long || trix) p.oval(gold, s * 0.347, -0.134, 0.034, 0.018, 0.022, 0.017);
    p.lock(hair, [0.21 * s, 0.23, 0.1], [0.37 * s, 0.09, 0.114], [0.29 * s, -0.141, 0.101], 0.074);
    if (long) {
      p.lock(hair, [s * 0.253, 0.15, 0.14], [s * 0.34, 0, 0.13], [s * 0.26, -0.139, 0.163], 0.055);
      p.lock(hair, [s * 0.28, -0.075, 0.143], [s * 0.22, -0.16, 0.202], [s * 0.316, -0.251, 0.148], 0.034);
    }
    if (mara) {
      for (let j = 0; j < 3; j++) {
        p.oval(hair, s * (0.255 + j * 0.03), -0.145 - j * 0.09, -0.15, 0.145, 0.196, 0.144, -s * 0.42);
        p.lock(shine, [s * 0.32, -0.1, -0.05], [s * 0.27, -0.29, -0.01], [s * 0.45, -0.34, -0.017], 0.05);
      }
    }
    const part = prof ? 0.055 : -0.015;
    const length = prof && s === -1 ? 0.414 : 0.358;
    p.lock(hair, [part, 0.302, 0.172], [s * 0.176, 0.234, 0.32], [s * length, 0.038, 0.137], 0.111, 0.082);
    p.lock(hair, [part, 0.27, 0.206], [s * 0.165, 0.093, 0.354], [s * length, 0.058, 0.173], 0.069, 0.052);
    p.lock(shine, [part, 0.278, 0.255], [s * 0.15, 0.147, 0.38], [s * (length - 0.05), 0.088, 0.219], 0.016, 0.011);
  }
  if (hat) {
    for (const piece of p.pieces) piece.scale(1, 0.898, 0.924);
  }
  if (prof) {
    p.oval(dark, 0.21, 0.276, -0.215, 0.183, 0.174, 0.17);
    for (let i = 0; i < 6; i++) {
      const a = i * pi / 3;
      p.oval(i % 2 ? hair : shine, 0.208 + 0.102 * Math.cos(a), 0.282 + 0.106 * Math.sin(a), -0.222,
        0.094, 0.114, 0.166, a - 0.32);
    }
    p.lock(hair, [0.29, 0.34, -0.21], [0.456, 0.367, -0.19], [0.403, 0.158, -0.187], 0.043);
  } else if (kind === "rival_briar") {
    p.oval(accent, -0.241, 0.231, -0.21, 0.122, 0.114, 0.12);
    for (let i = 0; i < 3; i++) {
      p.lock(i === 1 ? shine : hair, [-0.244, 0.24, -0.202], [-0.48, 0.474 - 0.13 * i, -0.38],
        [-0.643 + 0.083 * i, 0.04 - 0.127 * i, -0.403], 0.119, 0.113);
    }
  } else if (kind === "rival_flint" || bram || rowan || kind === "villager") {
    for (let j = -2; j <= 2; j++) {
      p.lock(j === 1 ? shine : hair, [j * 0.091, 0.219, 0.015], [j * 0.116, 0.339, 0.081],
        [0.171 + j * 0.123, (rowan ? 0.426 : 0.485) - j * j * 0.058, 0.058], 0.095, 0.101);
    }
    p.lock(hair, [0.068, 0.283, 0.18], [0.123, 0.199, 0.326], [-0.053, 0.038, 0.32], 0.085);
    if (bram) {
      for (const piece of p.pieces) piece.scale(1, 1, 0.934);
      p.tube(accent, 0, 0.179, 0, 0.379, 0.396, 0.116, 0.98, -0.08);
      crown(p, 0.039, 0.172, 0.387);
    }
    if (rowan) {
      p.tube(0x78822d, 0, 0.212, 0, 0.366, 0.373, 0.058, 1, -0.07);
      for (let i = -4; i <= 4; i++) {
        const x = Math.sin(i * 0.35) * 0.365, z = Math.cos(i * 0.35) * 0.372;
        p.oval(i % 2 ? accent : 0x639438, x, 0.238 - x * 0.08, z, 0.041, 0.1, 0.029, i % 2 ? 0.78 : -0.78);
        if (!(i % 3)) flower(p, x, 0.205 - x * 0.08, z + 0.027, 0xffda56);
      }
    }
  } else if (kind === "stray_grunt") {
    p.oval(coat, 0, 0.078, -0.123, 0.419, 0.422, 0.332);
    p.oval(coat, 0, 0.217, -0.018, 0.403, 0.226, 0.389);
    p.tube(accent, 0, 0.18, 0, 0.414, 0.42, 0.123, 0.92, 0.082);
    for (const s of sides) p.oval(coat, s * 0.351, -0.075, 0, 0.096, 0.265, 0.197, s * 0.106);
  } else if (trix || mara) {
    const color = trix ? accent : navy, edge = trix ? 0xc77891 : gold;
    const tilt = trix ? -0.245 : 0.07;
    p.oval(color, 0, 0.296, 0, 0.417, 0.198, 0.355, tilt);
    p.oval(color, 0, 0.211, 0, 0.5, 0.066, 0.44, tilt);
    for (const s of sides) {
      const angle = -s * (trix ? 0.17 : 0.39) + tilt;
      p.oval(color, s * 0.22, 0.288 + s * tilt * 0.22, 0.293, 0.295, 0.128, 0.089, angle);
      p.oval(edge, s * 0.225, 0.386 + s * tilt * 0.22, 0.316, 0.28, 0.028, 0.062, angle);
    }
    if (mara) {
      p.lock(accent, [-0.202, 0.32, 0.373], [-0.304, 0.534, 0.334], [-0.557, 0.529, 0.205], 0.074);
      p.lock(0xa3fff1, [-0.213, 0.322, 0.386], [-0.319, 0.506, 0.4], [-0.55, 0.524, 0.211], 0.012);
      p.oval(gold, -0.209, 0.312, 0.382, 0.041, 0.041, 0.028);
    } else crown(p, 0, 0.309, 0.383);
  } else if (kind === "sailor") {
    p.tube(cream, 0, 0.318, 0, 0.39, 0.341, 0.189, 0.96, -0.12);
    p.tube(accent, 0, 0.221, 0, 0.365, 0.373, 0.092, 0.97, -0.12);
    p.oval(gold, 0, 0.229, 0.366, 0.034, 0.034, 0.021);
  } else {
    const straw = kind === "merchant_pippa", color = straw ? 0xefbb5e : kind === "hiker" ? accent : coat;
    const brim = straw ? 0.551 : 0.47;
    p.tube(color, 0, 0.327, 0, 0.279, 0.366, 0.236, 0.95, 0.062);
    p.tube(color, 0, 0.202, 0, brim - 0.031, brim, 0.047, 0.94, 0.062);
    p.tube(straw ? accent : leather, 0, 0.269, 0, 0.342, 0.37, 0.072, 0.96, 0.062);
    if (straw) flower(p, -0.25, 0.268, 0.267, cream);
    else p.block(gold, 0, 0.266, 0.353, 0.072, 0.05, 0.021, 0.062);
  }
  return p.finish();
}

function satchel(p: Part, color: number, large: boolean) {
  const x = large ? 0.408 : 0.287, y = large ? 0.574 : 0.607, w = large ? 0.372 : 0.249;
  p.block(dark, x, y, 0.126, w, w * 0.81, 0.158, 0.075);
  p.block(color, x, y + 0.041, 0.156, w + 0.012, w * 0.465, 0.132, 0.075);
  p.block(dark, x, y, 0.231, 0.049, 0.155, 0.018, 0.075);
  p.block(gold, x, y - 0.015, 0.245, 0.064, 0.052, 0.016, 0.075);
  p.block(leather, x, y - 0.015, 0.255, 0.039, 0.028, 0.01, 0.075);
  if (!large) {
    for (let j = 0; j < 2; j++) {
      const a = -0.32 - j * 0.36, mx = x + 0.059 + j * 0.069;
      p.tube(0xffd894, mx, 0.782, 0.11, 0.038, 0.035, 0.291, 1, a);
      p.tube(brass, mx, 0.782, 0.11, 0.039, 0.039, 0.026, 1, a);
      p.tube(0xa35e35, mx - 0.145 * Math.sin(a), 0.782 + 0.145 * Math.cos(a), 0.11, 0.022, 0.022, 0.004, 1, a);
    }
  }
}

function outfit(kind: NpcVisualKind, { coat, accent, skin }: Style) {
  const p = new Part();
  const prof = kind === "prof_ares", mara = kind === "warden_mara";
  const rival = kind.startsWith("rival"), rogue = kind.startsWith("stray");
  const rowan = kind === "warden_rowan", pippa = kind === "merchant_pippa";
  const shirt = prof ? ink : rogue ? 0x36263e : cream;
  const trim = prof ? 0xc89456 : mara ? gold : accent;
  p.tube(skin, 0, 1.155, 0, 0.104, 0.104, 0.212);
  p.tube(shirt, 0, 0.9, 0, 0.207, 0.172, 0.43, 0.742);
  p.oval(coat, 0, 1.053, -0.007, 0.266, 0.111, 0.145);
  p.oval(shirt, 0, 1.038, 0.053, 0.161, 0.106, 0.119);
  const long = prof || mara || rowan;
  const hem = long ? 0.378 : 0.597;
  const radius = long ? 0.293 : 0.236;
  for (const s of sides) {
    p.oval(coat, 0.146 * s, 0.921, 0, 0.097, 0.232, 0.148, -0.166 * s);
    p.block(coat, s * 0.132, 0.913, 0.109, 0.124, 0.352, 0.062, -0.102 * s);
    p.block(trim, s * 0.065, 0.87, 0.151, 0.019, 0.237, 0.031, -s * 0.178);
    if (long || rival) {
      p.lock(trim, [s * 0.164, 1.14, 0.07], [s * 0.113, 1.037, 0.18], [s * 0.034, 0.861, 0.184], 0.061, 0.036);
      p.lock(prof ? 0xfff3ce : accent, [s * 0.137, 1.143, 0.097], [s * 0.094, 1.038, 0.201],
        [s * 0.036, 0.883, 0.187], 0.043, 0.028);
      p.block(trim, s * 0.136, 1.037, 0.173, 0.107, 0.055, 0.035, s * 0.573);
    }
    if (rival || kind === "villager") {
      p.block(rival ? red : leather, s * 0.145, 0.862, 0.15, 0.121, 0.171, 0.039, -0.09 * s);
      p.block(dark, s * 0.145, 0.937, 0.174, 0.119, 0.026, 0.013, -0.09 * s);
    }
    for (const y of [0.816, 0.936]) p.oval(gold, 0.102 * s, y, 0.179, 0.017, 0.018, 0.012);
    if (prof) {
      p.block(0xd6aa76, s * 0.178, 0.554, 0.136, 0.119, 0.141, 0.053, -s * 0.104, 0, s * 0.55);
      p.block(cream, s * 0.178, 0.572, 0.147, 0.11, 0.125, 0.052, -s * 0.104, 0, s * 0.55);
      for (const y of [0.47, 0.611]) p.oval(brass, s * 0.093, y, 0.189, 0.019, 0.021, 0.017);
    }
  }
  const skirt = (color: number, top: number, bottom: number, y: number, h: number) => {
    const gap = rowan ? 0 : 0.258;
    const geo = new THREE.CylinderGeometry(top, bottom, h, 20, 1, false, gap, 2 * pi - 2 * gap);
    p.add(geo.scale(1, 1, 0.714), color, 0, y, 0);
  };
  skirt(coat, 0.209, radius, (hem + 0.774) / 2, 0.774 - hem);
  skirt(trim, radius - 0.002, radius + 0.002, hem + 0.008, 0.018);
  p.tube(dark, 0, 0.746, 0, 0.226, 0.229, 0.086, 0.76);
  p.block(gold, 0, 0.749, 0.183, 0.115, 0.08, 0.027);
  p.block(leather, 0, 0.749, 0.199, 0.077, 0.045, 0.014);
  p.block(gold, 0.033, 0.749, 0.21, 0.052, 0.012, 0.009);
  if (prof || kind === "stray_bram") {
    const strap = prof ? accent : leather;
    p.block(strap, 0.067, 0.873, 0.196, 0.066, 0.581, 0.029, 0.759, -0.096);
    p.block(strap, 0.067, 0.873, -0.133, 0.066, 0.581, 0.029, 0.759);
    p.block(strap, -0.157, 1.117, 0.018, 0.068, 0.032, 0.213);
    p.block(strap, -0.137, 1.089, 0.144, 0.069, 0.032, 0.105, 0.47, 0.72);
    p.block(strap, -0.137, 1.09, -0.107, 0.069, 0.032, 0.082, 0.47, -0.72);
    p.block(strap, 0.269, 0.666, 0, 0.068, 0.049, 0.298, 0.759);
    p.block(brass, -0.062, 1.008, 0.202, 0.081, 0.036, 0.02, 0.759);
    satchel(p, prof ? accent : leather, !prof);
  }
  if (prof) {
    p.tube(ink, 0, 1.142, 0, 0.132, 0.148, 0.129);
    p.tube(0x484044, 0, 1.171, 0, 0.145, 0.146, 0.04);
  } else if (rowan || kind === "stray_trix") {
    p.tube(coat, 0, 1.072, 0, 0.137, 0.329, 0.175, 0.75);
    for (let j = -4; j <= 4; j++) {
      const a = j * 0.4;
      p.lock(rowan ? (j % 2 ? 0x527b37 : 0x78a342) : accent,
        [0.114 * Math.sin(a), 1.129, 0.093 * Math.cos(a)],
        [0.317 * Math.sin(a), 1.046, 0.226 * Math.cos(a)],
        [0.372 * Math.sin(a), 0.84 + 0.022 * Math.abs(j), 0.219 * Math.cos(a)], 0.098, 0.041);
    }
    p.tube(rowan ? 0x507032 : accent, 0, 0.832, -0.157, 0.192, 0.409, 0.587, 0.328);
    if (rowan) flower(p, 0, 1, 0.223, accent);
  } else if (pippa) {
    p.block(accent, 0, 0.91, 0.169, 0.241, 0.321, 0.05);
    p.tube(accent, 0, 0.598, 0.02, 0.219, 0.284, 0.355, 0.762);
    p.block(0xffb36a, 0, 0.594, 0.213, 0.194, 0.094, 0.036);
    for (const s of sides) p.block(accent, s * 0.12, 1.076, 0.102, 0.04, 0.173, 0.064, -0.35 * s, -0.63);
  } else if (!mara) {
    const sailor = kind === "sailor";
    p.tube(accent, 0, 1.111, 0, 0.147, 0.211, 0.109, 0.938, -0.104);
    p.lock(accent, [-0.067, 1.111, 0.147], [0.048, 1.041, 0.207], [0.038, 0.941, 0.201], 0.124, 0.046);
    if (sailor) {
      for (const y of [1.087, 1.121]) p.tube(cream, 0, y, 0, 0.843 - y * 0.59, 0.851 - y * 0.59, 0.014, 0.94, -0.104);
      p.lock(red, [0, 1.029, 0.246], [-0.028, 0.945, 0.219], [0, 0.834, 0.213], 0.045);
    }
    if (rival || rogue) {
      for (const h of [0.921, 1.113]) p.lock(accent, [-0.115, 1.101, -0.119], [-0.336, 1.164, -0.144], [-0.465, h, -0.178], 0.069);
    }
  }
  if (rogue) crown(p, 0.007, 1.028, 0.255);
  if (kind === "hiker") {
    p.block(accent, 0, 0.896, -0.252, 0.557, 0.594, 0.289);
    p.tube(0xc76e29, 0, 1.173, -0.248, 0.107, 0.107, 0.747, 1, pi / 2);
    for (const s of sides) {
      p.block(leather, s * 0.168, 0.941, 0.138, 0.06, 0.404, 0.058, -s * 0.186);
      p.tube(dark, s * 0.214, 1.173, -0.248, 0.111, 0.111, 0.063, 1, pi / 2);
      p.block(accent, s * 0.3, 0.803, -0.229, 0.121, 0.258, 0.232);
    }
  }
  return p.finish();
}

function legs(kind: NpcVisualKind, { skin }: Style) {
  const p = new Part();
  const bare = kind === "warden_rowan";
  if (bare) {
    p.tube(leather, 0.35, 0.703, 0.237, 0.034, 0.024, 1.406);
    p.tube(brass, 0.35, 1.32, 0.237, 0.045, 0.04, 0.069);
    p.lock(0x608431, [0.35, 1.38, 0.237], [0.431, 1.487, 0.237], [0.587, 1.465, 0.237], 0.055);
  }
  p.oval(ink, 0, 0.65, 0, 0.196, 0.144, 0.135);
  for (const s of sides) {
    const x = (kind === "stray_bram" ? 0.208 : 0.126) * s;
    p.tube(ink, x * 0.835, 0.453, 0, 0.109, 0.076, 0.417, 1.06, s * (Math.abs(x) - 0.09) * 1.7);
    p.tube(bare ? skin : leather, x, 0.184, 0, 0.085, 0.077, 0.256);
    p.tube(bare ? ink : dark, x, 0.286, 0, 0.111, 0.105, 0.066);
    p.oval(bare ? skin : dark, x, 0.074, 0.052, 0.099, 0.074, 0.148);
    if (bare) {
      for (let j = -1; j <= 1; j++) p.oval(skin, x + 0.051 * j, 0.037, 0.171, 0.036, 0.034, 0.054);
    } else {
      p.tube(0x302124, x, 0.022, 0.049, 0.103, 0.106, 0.044, 1.504);
      p.tube(dark, x, 0.142, 0, 0.09, 0.094, 0.039);
      p.block(brass, x + s * 0.03, 0.147, 0.088, 0.052, 0.035, 0.015);
    }
  }
  return p.finish();
}

function arms(kind: NpcVisualKind, { skin, coat, accent }: Style) {
  const upper = new Part(), lower = new Part();
  const short = kind === "prof_ares" || kind === "warden_rowan" || kind === "stray_bram" || kind.startsWith("rival");
  const sleeve = kind.startsWith("rival") || kind === "villager" ? cream : coat;
  upper.oval(sleeve, 0, -0.037, 0, 0.095, 0.114, 0.096);
  upper.tube(sleeve, 0, -0.147, 0, 0.091, 0.074, 0.199);
  upper.oval(short ? skin : sleeve, 0, -0.245, 0, 0.073, 0.072, 0.073);
  if (short) {
    upper.tube(sleeve, 0, -0.212, 0, 0.099, 0.103, 0.073);
    upper.tube(kind === "prof_ares" ? 0xd9bd89 : accent, 0, -0.241, 0, 0.103, 0.099, 0.021);
  }
  lower.tube(short ? skin : sleeve, 0, -0.096, 0, 0.074, 0.051, 0.199);
  if (!short) lower.tube(accent, 0, -0.171, 0, 0.078, 0.075, 0.065);
  if (kind === "warden_mara") {
    upper.oval(gold, 0.02, 0.049, 0, 0.133, 0.048, 0.133, -0.46);
    for (let j = 0; j < 5; j++) {
      const a = 0.7 * j;
      upper.tube(brass, 0.021 + 0.108 * Math.sin(a), -0.018, 0.12 * Math.cos(a), 0.017, 0.023, 0.098);
    }
    lower.tube(gold, 0, -0.19, 0, 0.078, 0.078, 0.019);
  }
  const hand = kind.startsWith("stray") ? dark : skin;
  lower.oval(hand, 0, -0.237, 0, 0.062, 0.067, 0.049);
  lower.oval(hand, -0.045, -0.224, 0.036, 0.031, 0.048, 0.033, -0.412);
  for (let j = -1; j <= 2; j++) {
    const offset = j - 0.5;
    lower.oval(hand, offset * 0.033, -0.294, 0, 0.017, 0.055 - Math.abs(offset) * 0.009, 0.024, offset * 0.168);
  }
  return { upper: upper.finish(), lower: lower.finish() };
}

function journal() {
  const p = new Part();
  p.block(0xffd594, 0, 0, 0, 0.207, 0.262, 0.063);
  for (const s of sides) p.block(0x71351c, 0, 0, s * 0.036, 0.223, 0.276, 0.016);
  p.block(dark, -0.106, 0, 0, 0.028, 0.28, 0.092);
  for (const s of sides) p.block(brass, -0.105, s * 0.091, 0, 0.032, 0.027, 0.099);
  p.tube(gold, 0, 0, 0.046, 0.066, 0.066, 0.006, 1, 0, pi / 2);
  p.tube(dark, 0, 0, 0.05, 0.057, 0.057, 0.006, 1, 0, pi / 2);
  for (let i = 0; i < 8; i++) {
    const a = i * pi / 4, r = i % 2 ? 0.027 : 0.047;
    p.tube(i % 2 ? brass : gold, -r * Math.sin(a), r * Math.cos(a), 0.055, 0, 0.018, r * 2, 0.42, a);
  }
  p.oval(cream, 0, 0, 0.064, 0.016, 0.016, 0.008);
  return p.finish();
}

function basket() {
  const p = new Part();
  p.add(new THREE.TorusGeometry(0.147, 0.016, 5, 14, pi), leather, 0, -0.147, 0);
  for (let i = 0; i < 5; i++) {
    const r = 0.137 + i * 0.011;
    p.tube(i % 2 ? brass : 0xf0af52, 0, -0.292 + i * 0.035, 0, r, r - 0.006, 0.036);
  }
  for (let j = 0; j < 12; j++) {
    const a = pi * j / 6;
    p.oval(0xe49a43, 0.157 * Math.sin(a), -0.216, 0.157 * Math.cos(a), 0.012, 0.092, 0.012,
      -0.31 * Math.sin(a), 0.31 * Math.cos(a));
    p.oval([red, 0x71448f, 0x99b435][j % 3], 0.113 * Math.cos(a), -0.126, 0.113 * Math.sin(a), 0.039, 0.041, 0.039);
  }
  p.oval(0xff8032, 0, -0.117, 0, 0.077, 0.074, 0.077);
  return p.finish();
}

function buildModel(kind: NpcVisualKind, style: Style) {
  const width = kind === "stray_bram" ? 1.31 : kind === "stray_trix" ? 0.87 : 1;
  const head = headwear(kind, style);
  // Include the resting tilt of asymmetric hats and ponytails in the height.
  const rest = new THREE.Euler(-0.047, 0, kind.startsWith("rival") ? 0.076 : 0);
  const tops = head.getAttribute("position");
  const point = new THREE.Vector3();
  let top = 0;
  for (let i = 0; i < tops.count; i++) {
    top = Math.max(top, point.fromBufferAttribute(tops, i).applyEuler(rest).y);
  }
  const scale = style.height / (1.478 + top);
  const leaf = new Part();
  if (kind === "warden_rowan") {
    leaf.lock(0x52ff98, [0.35, 1.364, 0.237], [0.267, 1.498, 0.237], [0.382, 1.673, 0.237], 0.08);
  }
  const parts = {
    leaf: leaf.pieces.length ? leaf.finish() : undefined,
    head, legs: legs(kind, style), coat: outfit(kind, style), ...arms(kind, style),
    prop: kind === "prof_ares" ? journal() : kind === "merchant_pippa" ? basket() : undefined,
  };
  return { parts, scale, width, rest, users: 0 };
}

const models = new Map<string, ReturnType<typeof buildModel>>();
const faces = new Map<NpcVisualKind, THREE.MeshStandardMaterial>();
let materials: ReturnType<typeof makeMaterials> | undefined;

export function createNpcActor(opts: {
  kind: NpcVisualKind;
  position: THREE.Vector3;
  yaw?: number;
  accentHex?: string;
}): NpcActor {
  const { kind } = opts;
  const style = styles[kind], targetHeight = style.height;
  const glbUrl = NPC_GLB_PATHS[kind];
  const accent = opts.accentHex ? new THREE.Color(opts.accentHex).getHex() : style.accent;
  const key = kind + accent;
  const mats = materials ??= makeMaterials();

  let model: ReturnType<typeof buildModel> | null = null;
  if (!glbUrl) {
    model = models.get(key) ?? null;
    if (!model) {
      model = buildModel(kind, { ...style, accent });
      models.set(key, model);
    }
    model.users++;
  }
  const width = model ? model.width : 1;
  const rest = model ? model.rest : { x: 0, z: 0 };

  const anchor = new THREE.Group();
  anchor.name = kind;
  anchor.position.copy(opts.position);
  anchor.rotation.y = opts.yaw ?? 0;
  const shadow = new THREE.Mesh(disc, mats.shadow);
  shadow.scale.set(1.07 * width, 1, 0.81);
  shadow.position.y = 0.025;
  shadow.renderOrder = 1;
  const badge = new THREE.Sprite(mats.talk);
  badge.scale.setScalar(0.34);
  badge.position.y = targetHeight + 0.29;
  badge.visible = false;
  const root = new THREE.Group();
  anchor.add(shadow, badge, root);

  let body: THREE.Mesh | null = null;
  let head: THREE.Mesh | null = null;
  let limbs: Array<{
    upper: THREE.Mesh;
    elbow: THREE.Mesh;
    holding: boolean;
    spread: number;
    bend: number;
    pitch: number;
    side: number;
  }> = [];

  if (model) {
    const { parts, scale } = model;
    root.scale.setScalar(scale);
    let complexion = faces.get(kind);
    if (!complexion) {
      complexion = new THREE.MeshStandardMaterial({ map: faceMap(kind), roughness: 0.78, envMapIntensity: 0.54 });
      faces.set(kind, complexion);
    }
    const mesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat = mats.cloth) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    mesh(root, parts.legs).scale.x = width;
    body = mesh(root, parts.coat);
    body.scale.x = width;
    head = mesh(root, parts.head);
    head.name = "head";
    mesh(head, face, complexion).scale.set(0.339, 0.318, 0.305);

    const rival = kind.startsWith("rival"), prof = kind === "prof_ares";
    const rowan = kind === "warden_rowan", pippa = kind === "merchant_pippa";
    limbs = sides.map(side => {
      const upper = mesh(body!, parts.upper);
      upper.position.set(side * 0.235, 1.057, 0);
      upper.scale.x = side;
      const elbow = mesh(upper, parts.lower);
      elbow.rotation.order = "ZXY";
      elbow.position.y = -0.245;
      const holding = side === 1 && (prof || pippa || rowan);
      const akimbo = rival || kind === "stray_trix" && side === 1;
      const spread = akimbo ? 0.844 : holding ? prof ? 0.209 : 0.49 : kind === "stray_bram" ? 0.51 : 0.237;
      const bend = akimbo ? -1.655 : holding ? -spread : 0;
      const pitch = akimbo ? -0.5 : holding ? prof ? -1.95 : -1.51 : kind === "stray_bram" ? -0.91 : -0.244;
      if (holding && parts.prop) {
        const prop = mesh(elbow, parts.prop);
        if (prof) prop.position.set(-0.083, -0.305, 0.043);
        else prop.position.set(0.031, -0.237, 0);
        prop.rotation.set(-pitch, 0, prof ? -0.24 : 0);
      }
      return { upper, elbow, holding, spread, bend, pitch, side };
    });

    if (parts.leaf) mesh(root, parts.leaf, mats.emerald);
  }

  let action: Emote = "wave", time = 2, disposed = false;
  let walking = false;
  let walkBlend = 0;
  let glbHolder: THREE.Group | null = null;
  type GlbBoneRef = { bone: THREE.Object3D; pos: THREE.Vector3; quat: THREE.Quaternion };
  const glbBones = new Map<string, GlbBoneRef>();
  let glbRestArmOut = 0.5;
  const glbEulerTmp = new THREE.Euler();
  const glbQuatTmp = new THREE.Quaternion();

  function turnGlb(name: string, pitch: number, yaw = 0, roll = 0) {
    const ref = glbBones.get(name);
    if (!ref) return;
    if (name === "body") {
      glbQuatTmp.setFromEuler(glbEulerTmp.set(pitch, yaw, roll, "YXZ"));
      ref.bone.quaternion.copy(glbQuatTmp).multiply(ref.quat);
    } else {
      ref.bone.quaternion.setFromEuler(glbEulerTmp.set(roll, yaw, -pitch, "YZX"));
    }
  }

  // Upgrade seamlessly to the sculpted Ink Studio GLB when available!
  if (glbUrl) {
    void loadNpcGlbTemplate(glbUrl).then((tpl) => {
      if (disposed || !tpl) return;
      const cloned = SkeletonUtils.clone(tpl.scene) as THREE.Group;
      const holder = new THREE.Group();
      const s = targetHeight / tpl.baseHeight;
      cloned.position.set(-tpl.centerX, -tpl.minY, -tpl.centerZ);
      holder.scale.setScalar(s);
      holder.add(cloned);
      cloned.traverse((o) => {
        if (!(o as THREE.Bone).isBone) return;
        const n = o.name;
        const nl = n.toLowerCase();
        const keyName =
          nl === "body"
            ? "body"
            : nl === "head"
              ? "head"
              : nl === "cloak"
                ? "cloak"
                : nl === "arml" || nl === "upperarml"
                  ? "armL"
                  : nl === "armr" || nl === "upperarmr"
                    ? "armR"
                    : nl === "forearml" || nl === "lowerarml"
                      ? "forearmL"
                      : nl === "forearmr" || nl === "lowerarmr"
                        ? "forearmR"
                        : nl === "legl" || nl === "thighl"
                          ? "legL"
                          : nl === "legr" || nl === "thighr"
                            ? "legR"
                            : nl === "shinl"
                              ? "shinL"
                              : nl === "shinr"
                                ? "shinR"
                                : null;
        if (keyName && !glbBones.has(keyName)) {
          glbBones.set(keyName, {
            bone: o,
            pos: o.position.clone(),
            quat: o.quaternion.clone(),
          });
        }
      });
      const faR = glbBones.get("forearmR");
      if (faR) {
        glbRestArmOut = THREE.MathUtils.clamp(
          Math.atan2(Math.abs(faR.pos.z), Math.max(0.05, Math.abs(faR.pos.y))),
          0.26,
          0.64,
        );
      }
      enqueueWorldMount(() => {
        if (disposed) return;
        glbHolder = holder;
        anchor.add(holder);
        root.visible = false;
      });
    });
  }

  // Distinct per-NPC personality stances & seeded phase so NO two NPCs stand like identical statues!
  const phase = opts.position.x * 1.73 + opts.position.z * 0.63;
  const poseVariant = Math.abs(Math.floor(opts.position.x * 3.1 + opts.position.z * 5.7)) % 3;
  const stanceBias = ((Math.abs(Math.floor(opts.position.x + opts.position.z)) % 2) === 0 ? 1 : -1);
  let glbHeadYawCur = 0;
  let glanceTimer = 2.0 + (Math.abs(phase) % 3.5);
  let glanceYawTarget = 0;
  let glancePitchTarget = 0;
  let glanceYaw = 0;
  let glancePitch = 0;
  let walkPhase = Math.abs(phase) % (pi * 2);
  const local = new THREE.Vector3();
  function update(dt: number, elapsed: number, lookAtPos?: THREE.Vector3) {
    const breath = Math.sin(2.3 * elapsed + phase);
    const breathSlow = Math.sin(1.15 * elapsed + phase * 1.3);
    if (badge.visible) badge.position.y = targetHeight + 0.292 + 0.036 * Math.sin(elapsed * 3.25 + phase);
    let yaw = 0;
    let playerNearby = false;
    if (lookAtPos) {
      anchor.worldToLocal(local.copy(lookAtPos));
      if (local.lengthSq() < 64) {
        yaw = THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -0.58, 0.58);
        playerNearby = true;
      }
    }
    time += dt;
    const t = Math.min(1, time / (action === "shock" ? 0.87 : 1.47));
    const amount = THREE.MathUtils.smoothstep(t, 0, 0.2) * (1 - THREE.MathUtils.smoothstep(t, 0.71, 1));
    const beat = Math.sin(t * pi * 6);

    walkBlend = THREE.MathUtils.damp(walkBlend, walking ? 1 : 0, 10, dt);
    if (walkBlend > 0.03) {
      walkPhase += dt * (6.8 + 1.4 * walkBlend);
    }

    if (glbHolder) {
      // Periodic natural look-around when player isn't right next to the NPC
      glanceTimer -= dt;
      if (glanceTimer <= 0) {
        glanceTimer = 2.6 + Math.random() * 3.8;
        if (Math.random() < 0.35) {
          glanceYawTarget = 0;
          glancePitchTarget = 0;
        } else {
          glanceYawTarget = (Math.random() * 2 - 1) * 0.28;
          glancePitchTarget = (Math.random() * 2 - 1) * 0.08;
        }
      }
      const idleW = 1 - walkBlend;
      glanceYaw = THREE.MathUtils.damp(glanceYaw, playerNearby ? 0 : glanceYawTarget * idleW, 3.6, dt);
      glancePitch = THREE.MathUtils.damp(glancePitch, playerNearby ? 0 : glancePitchTarget * idleW, 3.6, dt);

      const stride = Math.sin(walkPhase);
      const walkBob = (0.044 * stride * stride - 0.014) * walkBlend;
      const emoteHop =
        action === "cheer"
          ? Math.abs(beat) * 0.14 * amount
          : action === "wave"
            ? Math.sin(t * pi) * 0.035 * amount
            : 0;

      // Anatomically natural per-archetype idle poses!
      // All relaxed arms hang cleanly down beside the torso (elbow ~0.10-0.15, never sticking out in front!),
      // while hip-cocked / belt-poised poses roll the forearm INWARD so hands rest naturally on hip/waist!
      const drop = glbRestArmOut * 0.80;
      let bodyYawIdle = 0.08 * stanceBias;
      let bodyRollIdle = 0.028 * stanceBias;
      let bodyPitchIdle = 0.015 + 0.016 * breath;
      // armL/armR roll targets are absolute local roll; forearm roll tucks hands inward naturally!
      let armLPitch = 0.03, armLRoll = -drop, elbowL = 0.12, forearmLRoll = -0.06;
      let armRPitch = 0.03, armRRoll = drop, elbowR = 0.12, forearmRRoll = 0.06;
      let legLPitch = -0.035 * Math.max(0, stanceBias), kneeL = 0.08 * Math.max(0, stanceBias);
      let legRPitch = -0.035 * Math.max(0, -stanceBias), kneeR = 0.08 * Math.max(0, -stanceBias);

      if (kind === "prof_ares") {
        // Warm poised researcher: both arms clear her flared trenchcoat pockets & satchel cleanly!
        bodyYawIdle = 0.10 + 0.03 * breathSlow;
        bodyRollIdle = 0.022 + 0.012 * breathSlow;
        armLPitch = -0.06;
        armLRoll = -glbRestArmOut * 0.44; // clears satchel & coat flap cleanly
        elbowL = 0.22;
        forearmLRoll = -0.08;
        armRPitch = 0.02 + 0.02 * breathSlow;
        armRRoll = glbRestArmOut * 0.48; // clears flared trenchcoat pocket cleanly!
        elbowR = 0.14;
        forearmRRoll = 0.0;
        legLPitch = -0.04;
        kneeL = 0.08;
      } else if (kind === "merchant_pippa") {
        // Cheerful shopkeeper: left hand playfully on hip, right arm relaxed by apron pocket!
        bodyYawIdle = 0.09 + 0.04 * Math.sin(elapsed * 0.85 + phase);
        bodyRollIdle = 0.032 * Math.sin(elapsed * 1.25 + phase);
        bodyPitchIdle = 0.018 + 0.018 * breath;
        armLPitch = 0.11;
        armLRoll = 0.08; // elbow angles cleanly outward
        elbowL = 0.20;
        forearmLRoll = -1.04; // hand tucks right onto left hip/apron!
        armRPitch = 0.03;
        armRRoll = drop;
        elbowR = 0.13;
        forearmRRoll = 0.06;
        legLPitch = -0.04;
        kneeL = 0.07;
      } else if (kind === "rival_flint" || kind === "rival_briar") {
        // Cool confident rival: right hand cocked boldly on hip, left arm relaxed!
        bodyYawIdle = -0.15;
        bodyRollIdle = -0.04;
        bodyPitchIdle = -0.015 + 0.016 * breath;
        armRPitch = 0.12;
        armRRoll = -0.10; // right elbow angles out
        elbowR = 0.22;
        forearmRRoll = 1.06; // right hand rests squarely on right hip!
        armLPitch = 0.03;
        armLRoll = -drop;
        elbowL = 0.12;
        forearmLRoll = -0.06;
        legLPitch = -0.05;
        kneeL = 0.09;
      } else if (
        kind === "warden_rowan" ||
        kind === "warden_mara" ||
        kind === "warden_kael" ||
        kind === "forgemaster_torin" ||
        kind === "warden_astrid"
      ) {
        // Grounded proud Frontier Warden: calm dignified posture clearing long coats cleanly
        bodyYawIdle = 0.11 * stanceBias;
        bodyRollIdle = 0.022 * stanceBias;
        bodyPitchIdle = -0.018 + 0.015 * breath;
        armRPitch = -0.04;
        armRRoll = glbRestArmOut * 0.54;
        elbowR = 0.20;
        forearmRRoll = 0.12;
        armLPitch = 0.03;
        armLRoll = -glbRestArmOut * 0.58;
        elbowL = 0.14;
        forearmLRoll = 0.0;
        legLPitch = -0.045;
        kneeL = 0.07;
      } else if (
        kind === "stray_bram" ||
        kind === "stray_trix" ||
        kind === "stray_grunt" ||
        kind === "captain_rook"
      ) {
        // Mischievous Stray Crown swagger: angled shoulders, one hand on hip
        bodyYawIdle = 0.16 * stanceBias;
        bodyRollIdle = 0.042 * stanceBias + 0.016 * breathSlow;
        bodyPitchIdle = 0.025 + 0.018 * breath;
        armLPitch = 0.12;
        armLRoll = 0.09;
        elbowL = 0.22;
        forearmLRoll = -1.04;
        armRPitch = 0.04;
        armRRoll = drop;
        elbowR = 0.14;
        forearmRRoll = 0.08;
        legLPitch = -0.05;
        kneeL = 0.09;
      } else {
        // Scouts, Hikers, Sailors, Villagers: 3 natural, relaxed everyday stances (ZERO zombie arms!)
        if (poseVariant === 0) {
          // Relaxed symmetric stand with gentle contrapposto sway
          bodyYawIdle = 0.10 * stanceBias;
          bodyRollIdle = 0.032 * stanceBias;
          armLPitch = 0.02;
          armLRoll = -drop;
          elbowL = 0.12;
          forearmLRoll = -0.06;
          armRPitch = 0.04;
          armRRoll = drop;
          elbowR = 0.14;
          forearmRRoll = 0.06;
        } else if (poseVariant === 1) {
          // Casual one-hand-on-hip stand
          bodyYawIdle = -0.12 * stanceBias;
          bodyRollIdle = -0.034 * stanceBias;
          armLPitch = 0.03;
          armLRoll = -drop;
          elbowL = 0.12;
          forearmLRoll = -0.06;
          armRPitch = 0.11;
          armRRoll = -0.08;
          elbowR = 0.20;
          forearmRRoll = 1.02;
        } else {
          // Relaxed thoughtful stand with one hand tucked casually near waist
          bodyYawIdle = 0.08 * Math.sin(elapsed * 0.65 + phase);
          bodyRollIdle = 0.028 * stanceBias;
          armLPitch = -0.02;
          armLRoll = -glbRestArmOut * 0.64;
          elbowL = 0.30;
          forearmLRoll = -0.50;
          armRPitch = 0.03;
          armRRoll = drop;
          elbowR = 0.12;
          forearmRRoll = 0.06;
        }
      }

      glbHolder.position.y = emoteHop + walkBob;
      glbHolder.rotation.set(0, 0, 0);

      const bodyRef = glbBones.get("body");
      if (bodyRef) {
        bodyRef.bone.position.copy(bodyRef.pos);
        bodyRef.bone.position.y += 0.012 * breath * idleW;
        const bPitch =
          bodyPitchIdle * idleW +
          0.095 * walkBlend +
          (action === "shock" ? -0.18 * amount : action === "taunt" ? 0.1 * amount : 0);
        const bYaw = bodyYawIdle * idleW + 0.14 * stride * walkBlend;
        const bRoll =
          bodyRollIdle * idleW +
          0.055 * stride * walkBlend +
          amount * (action === "wave" ? 0.05 * beat : action === "taunt" ? 0.04 * beat : 0);
        turnGlb("body", bPitch, bYaw, bRoll);
      }

      // Expressive head tracking + subtle curiosity tilts
      glbHeadYawCur = THREE.MathUtils.damp(
        glbHeadYawCur,
        yaw * 0.78 + glanceYaw - bodyYawIdle * 0.45 * idleW,
        6,
        dt,
      );
      const hPitch =
        -0.02 * breath * idleW +
        glancePitch +
        (action === "shock" ? -0.22 * amount : action === "cheer" ? -0.14 * amount : 0);
      const hRoll = -bodyRollIdle * 0.65 * idleW + (action === "wave" ? 0.08 * amount : 0);
      turnGlb("head", hPitch, glbHeadYawCur, hRoll);

      // Cloak gentle idle sway + lively walk billow
      if (glbBones.has("cloak")) {
        turnGlb(
          "cloak",
          0.03 * breath + walkBlend * (0.14 + 0.07 * Math.sin(walkPhase * 2)),
          0.06 * stride * walkBlend,
          0,
        );
      }

      // Articulated legs & shins (true forward/back pitch axis + knee flexion!)
      const recL = Math.max(0, Math.sin(walkPhase - 0.85));
      const recR = Math.max(0, -Math.sin(walkPhase - 0.85));
      const walkKneeL = (0.12 + 0.64 * recL) * walkBlend;
      const walkKneeR = (0.12 + 0.64 * recR) * walkBlend;
      const strideAmp = 0.56 * walkBlend;
      turnGlb("legL", legLPitch * idleW + stride * strideAmp - 0.36 * walkKneeL, 0.04 * idleW, -0.015 * idleW);
      turnGlb("shinL", THREE.MathUtils.clamp(kneeL * idleW + walkKneeL, 0, 1.2));
      turnGlb("legR", legRPitch * idleW - stride * strideAmp - 0.36 * walkKneeR, -0.04 * idleW, 0.015 * idleW);
      turnGlb("shinR", THREE.MathUtils.clamp(kneeR * idleW + walkKneeR, 0, 1.2));

      // Articulated arms & forearms: natural relaxed hang + tucked hip/waist poses + emotes!
      const walkDrop = glbRestArmOut * 0.70;
      const walkArmAmp = 0.48 * walkBlend;
      const walkElbow = 0.38 * walkBlend;
      const emoteWavePitch = action === "wave" ? -1.45 * amount : 0;
      const emoteWaveRoll = action === "wave" ? (-0.36 - 0.22 * beat) * amount : 0;
      const emoteCheerPitch = action === "cheer" ? (-1.55 - 0.2 * beat) * amount : 0;
      const emoteTauntPitch = action === "taunt" ? (-1.15 - 0.2 * beat) * amount : 0;
      const emoteShockPitch = action === "shock" ? -0.9 * amount : 0;

      const finalArmLRoll = THREE.MathUtils.lerp(armLRoll, -walkDrop, walkBlend);
      const finalArmRRoll = THREE.MathUtils.lerp(armRRoll, walkDrop, walkBlend);

      turnGlb(
        "armL",
        armLPitch * idleW - stride * walkArmAmp + emoteCheerPitch + emoteShockPitch + 0.022 * breath,
        0,
        finalArmLRoll + 0.016 * breath + (action === "cheer" ? 0.24 * amount : 0),
      );
      turnGlb(
        "forearmL",
        -THREE.MathUtils.clamp(
          elbowL * idleW + walkElbow + (action === "shock" ? 0.8 * amount : 0),
          0,
          1.38,
        ),
        0,
        forearmLRoll * idleW * (1 - amount),
      );

      turnGlb(
        "armR",
        armRPitch * idleW +
          stride * walkArmAmp +
          emoteWavePitch +
          emoteCheerPitch +
          emoteTauntPitch +
          emoteShockPitch +
          0.022 * breath,
        0,
        finalArmRRoll - 0.016 * breath + emoteWaveRoll - (action === "cheer" ? 0.24 * amount : 0),
      );
      turnGlb(
        "forearmR",
        -THREE.MathUtils.clamp(
          elbowR * idleW +
            walkElbow +
            (action === "wave" ? (0.82 + 0.28 * beat) * amount : 0) +
            (action === "shock" ? 0.8 * amount : 0),
          0,
          1.38,
        ),
        0,
        forearmRRoll * idleW * (1 - amount),
      );
      return;
    }

    if (!body || !head) return;
    body.position.y = 0.009 * breath;
    head.position.y = 1.478 + body.position.y;
    head.rotation.y = THREE.MathUtils.damp(head.rotation.y, yaw, 6, dt);
    head.rotation.z = rest.z + breath * 0.018 + amount * (action === "wave" ? 0.105 : -0.047);
    head.rotation.x = rest.x + breath * 0.019 - amount * (action === "shock" ? 0.247 : action === "taunt" ? 0.144 : beat * 0.044);
    let lift = 1.187, curl = 1.394 + 0.43 * beat, reach = -0.231;
    if (action === "cheer") {
      lift = 1.693 + 0.204 * beat;
      curl = 0.736;
    } else if (action === "shock") {
      lift = 0.894;
      curl = 1.889;
      reach = -0.42;
    } else if (action === "taunt") {
      lift = 0.487;
      curl = 0.25;
      reach = -1.83 - 0.42 * beat;
    }
    for (const { upper, elbow, holding, spread, bend, pitch, side } of limbs) {
      const weight = holding || (side === 1 && (action === "wave" || action === "taunt")) ? 0 : amount;
      upper.rotation.z = side * THREE.MathUtils.lerp(spread, lift, weight);
      elbow.rotation.z = THREE.MathUtils.lerp(bend, curl, weight);
      elbow.rotation.x = THREE.MathUtils.lerp(pitch, reach, weight);
    }
  }
  update(0, 0);

  return {
    anchor, kind, targetHeight, update,
    setFacing(yaw) { anchor.rotation.y = yaw; },
    setWalking(w) { walking = w; },
    setAlert(alert) {
      if (alert === "none" || alert === "done") {
        badge.visible = false;
      } else {
        badge.material = mats[alert];
        badge.visible = true;
      }
    },
    playEmote(emote) {
      action = emote;
      time = 0;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      glbHolder = null;
      glbBones.clear();
      anchor.removeFromParent();
      anchor.clear();
      if (model && --model.users === 0) {
        for (const geo of Object.values(model.parts)) geo?.dispose();
        models.delete(key);
      }
      if (models.size === 0) {
        for (const mat of [...faces.values(), ...Object.values(mats)]) {
          mat.map?.dispose();
          mat.dispose();
        }
        faces.clear();
        materials = undefined;
        disc.dispose();
        face.dispose();
      }
    },
  };
}
