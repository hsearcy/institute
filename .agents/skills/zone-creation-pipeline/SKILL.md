---
name: zone-creation-pipeline
description: Mandatory end-to-end blueprint, swarm orchestration, and QA verification workflow for building a new playable Zone (region) in Institute: The Wildreach. Orchestrates Wildling 4-view character sheet approval (3-stage evolutions preferred), rich wildling encounter variety, portrait-matched Astra 6.3 human NPC & Wildling/world prop modeling, unique Astra 6.3 Town & Wild Zone music composition, fresh curiosity-driven story & progression balance, walled safe-settlement towns, anti-glare biome lighting, BFS-sealed progression gates, and live playtest verification. Use ALWAYS whenever planning or building a new Wildreach zone.
---

# Zone Creation & Verification Pipeline

Follow this end-to-end workflow whenever designing, building, or auditing a new playable zone for *Institute: The Wildreach*. It orchestrates `.agents/skills/wildling-asset-pipeline/SKILL.md` and `.agents/skills/world-asset-pipeline/SKILL.md`, and bakes in every visual, gameplay, and QA lesson learned from Zones 1–5.

---

## Phase 0: Roster & Concept Design Gate (User Approval BEFORE Sculpting)

Never spend Astra 6.3 compute on 3D Wildlings before the user approves the 4-view character sheets.

1. **Check existing lore & roster first:**
   - Check `shared/src/wildreach.ts`, `shared/src/wildreachStory.ts`, `shared/src/monsters.ts`, and `~/git/sons_of_ares/` for existing zone hooks (region ID, Warden name, Sanctum name, Badge ID, Way Arch connections).
   - List all existing `MONSTER_SPECIES_IDS` to guarantee zero name collisions, zero tired suffix repetition, and fresh creature silhouettes.
2. **Design the zone's Wildling roster & wild encounter variety (~10–12 new species per full zone):**
   - **Evolution structure:** **3-stage evolution lines are preferred for most evolving lines** (Stage 1 compact/charming base → Stage 2 athletic/adolescent bridge → Stage 3 imposing/majestic final), though 2-stage lines and standalone specialists are totally welcome when a concept naturally shines that way. Avoid awkward jumps where a cute Stage 1 suddenly turns into a towering apex boss without an intermediate stage if a 3-stage arc fits better.
   - **Rich encounter variety per zone (anti-staleness rule):** Every zone MUST feel alive and surprising from start to finish — never just 3 common species repeated everywhere. Plan distinct encounter pools per sub-area (shorelines/lakes, ridges, ruins, hollows, outskirts) mixing new native lines, fitting cross-zone species, and **exciting rare / ultra-rare stumble-upon Wildlings** hidden in off-path corners and landmarks so exploring off the main road always pays off.
   - **Rig & expression variety:** Balance `biped` (7 bones), `quadruped` (9 bones), `owl` winged (7 bones), and `stag` rigs. Vary facial expressions across the cast (wide-eyed, determined, stoic, chill/sleepy, feisty, sly, serene, mischievous — never identical wide grins).
   - **3D sculptability:** Keep every silhouette solid, chunky, and manifold-friendly for Astra 6.3 tetrahedral SDF sculpting (no floating detached rings, razor-thin whiskers, or wispy smoke tendrils).
3. **Generate & review 4-view character sheets:**
   - Generate 16:9 turnaround sheets (`FRONT VIEW`, `SIDE VIEW`, `BACK VIEW`, `3/4 HERO POSE` + 5-swatch bottom palette bar on warm parchment drafting grid) via `image-generator` in waves of **3–4 concurrent** calls (avoids Nano Banana HTTP 503 storms). Pass an existing canonical turnaround sheet (e.g., `ashwing_turnaround_sheet_v2_*.jpg`) as layout reference.
   - Visually inspect every generated sheet before showing the user.
   - Stage approved sheets to `/tmp/z<N>-sheets/<id>.jpg` and present all sheets in an interactive HTML viewer (`<zone>-sheets-viewer.html` with stage filters + click-to-zoom lightbox + arrow-key browsing) for explicit user sign-off.

---

## Phase 1: Parallel `/swarm` Architecture (Zero File Collisions)

Once sheets are approved, spin up a clean 8-worker `/swarm` using fresh zone-prefixed worker names (`z<N>-*`, since killed names cannot be reused) plus `monitor` (and `plan.json` for the Swarm UI Overview):

| Worker | Workspace | Strict File Ownership |
|---|---|---|
| `z<N>-data-story` | `share` | `shared/src/{monsters,wildreach,wildreachStory}*.ts`, `server/src/monsters*.ts`. Lands & fast-forward merges onto `master` **first**. |
| `z<N>-world-biome` | `share` | `web/src/monsters/**`, `web/src/styles.css`, `web/unit-tests/**`. Rebases onto `z<N>-data-story` once merged; calibrates props to `z<N>-world-props`'s exact packed bbox dimensions. |
| `z<N>-wildlings-a` | `inherit` | 3–4 assigned Wildlings: `poc/inkwell-target/sculpts/<id>.js`, `web/public/assets/monsters/<id>.glb`, `web/public/assets/portraits/<id>.webp`. |
| `z<N>-wildlings-b` | `inherit` | 3–4 assigned Wildlings (disjoint set). |
| `z<N>-wildlings-c` | `inherit` | 3–4 assigned Wildlings (disjoint set). |
| `z<N>-world-props` | `inherit` | 5 new Astra 6.3 biome props/landmarks: `poc/inkwell-target/sculpts/<id>.js`, `web/public/assets/world/<id>.glb`. Posts exact packed bbox + arch walkable clearance % to `@z<N>-world-biome`. |
| `z<N>-npc-art` | `inherit` | All new zone NPCs: 256×256 portraits (`web/public/assets/portraits/npc-<id>.webp`), true-alpha `srgba` dialogue busts (`busts/npc-<id>.webp`), AND portrait-matched Astra 6.3 3D human NPC models (`poc/inkwell-target/sculpts/npc-<id>.js` → `web/public/assets/npcs/npc-<id>.glb`) for unique/story NPCs (or delegate to a dedicated `z<N>-npc-models` worker when sculpting many distinct human NPCs in parallel!). |
| `z<N>-music` | `inherit` | **Unique Zone Soundtrack (2 bespoke Astra 6.3 tracks):** `web/src/monsters/music/tracks/<slug>.ts` (`town_<slug>` for the walled safe town + `<slug>` for the wild biome), composed via Astra 6.3 (`codex exec -m gpt-6.3-astra`) with 2–3 iterative passes auditing WAV + piano-roll/waveform critic PNG via `bun run scripts/audit-zone-music.ts`. |
| `z<N>-verifier` | `inherit` | **Read-only** auditor. Audits each batch as it posts `[done]`, routes defects directly to the owning `@worker`, and runs the final integrated audit on unified `master`. |

### Critical Execution Rules for Workers & Coordinator
- **Coordinator generates raw 2D images:** Swarm workers do NOT have `image-generator`. While Astra sculpts run, the coordinator generates:
  1. All 1:1 Wildling bust portraits (Nintendo Ivory & Elemental Enamel style, head + upper chest ONLY, warm pastel elemental radial backdrop) → `/tmp/z<N>-wildling-portraits/<id>.jpg`.
  2. All 1:1 NPC dialogue bust portraits (matching `npc-forgemaster_torin.webp` / `npc-prospector_dara.webp` storybook linework on flat solid `#FAF6EC` cream with generous margins and **no enclosed arm/prop loops**) → `/tmp/z<N>-npc-raw/<id>.jpg`.
- **Astra 6.3 invocation shape (prevents 60s sandbox timeout):**
  ```bash
  codex exec -m gpt-6.3-astra -s workspace-write \
    -C /home/hfsearcy/git/institute \
    -i /tmp/z<N>-sheets/<id>.jpg \
    -o /tmp/z<N>-<id>-report.md \
    "Read and execute /tmp/z<N>-<id>-prompt.md"
  ```
  Always pass the prompt instruction as a **positional argument** — never use shell `< file` redirection.
- **No overlapping edits:** Asset workers (`inherit`) NEVER edit `shared/**`, `server/**`, or `web/src/**`. Code workers (`share`) commit cleanly in their own worktrees and fast-forward merge onto `master`.

---

## Phase 2: Non-Negotiable Zone Design & Quality Standards

Every item below came from a real playtest defect caught in Zones 1–5 — bake all of them in on the first pass:

### 1. Enclosed, Delineated Safe-Settlement Towns (Day One)
- Every zone's town/outpost MUST be physically and visually separated from the surrounding wilds:
  - **4-sided perimeter wall or timber fence** (e.g., `town-wall-segment.glb` tinted to the biome's stone, or `fencePolyline`) + **4 corner `lantern-pillar.glb` watch-posts** + **paved cobblestone/flagstone central plaza & entry lane** + **1 clearly framed main gateway archway** built right into the perimeter wall.
  - Match `isInSafeSettlement(zoneId, x, z, margin)` in `web/src/monsters/WildHabitats.ts` to the exact walled/fenced bounds. (`MonsterGame.ts` automatically enforces `margin = 3.0` on spawn/waypoint selection and `margin = 2.0` on every live movement/chase/flee step so wildlings can never enter any town!)
  - Keep gate-adjacent wild habitats cleanly pushed back from the town gate, and verify via BFS that players walk cleanly out the town gate AND around the outside perimeter to any outer cache.
  - Draw the walled/fenced town rectangle + gate opening cleanly on `ZoneMinimap.ts`.

### 2. Way Arch Orientation Math (Zero Sideways / Wall-Facing Portals)
- In `WildreachWorld.ts`, a Way Arch's front portal face (`+Z` local) points in world direction **`(sin(yaw), cos(yaw))`**.
- **Always** compute `yaw = Math.atan2(approachX - archX, approachZ - archZ)` so the portal faces directly toward the town plaza/spawn or Sanctum center!
  - Example: SW town corner `(-102, 82)` facing NE plaza `(-84, 70)` → `atan2(+18, -12) ≈ +2.20` (NOT `0.8`, which points SE into the south wall!).
  - Example: NE Sanctum terrace `(102, -94)` facing SW Sanctum `(84, -78)` → `atan2(-18, +16) ≈ -0.82` (NOT `-2.3`, which points NW sideways!).
- Update the **previous zone's** exit Way Arch (`arch_r<N-1>_to_r<N>`) in `shared/src/wildreach.ts` so `targetZoneId`, `targetSpawnX`, and `targetSpawnZ` seamlessly enter the new zone.

### 3. Restful Biome Lighting, Terrain Contrast & Anti-Glare Palette
- **Never ship blinding whiteout terrain or milky bright fog:**
  - Under daytime directional sun + hemisphere light + `UnrealBloom`, ground vertex colors brighter than `~0xb0` luminance blow out into eye-hurting HDR glare.
  - Even for snow, marble, desert, or cloud biomes, keep sunlit ground vertex tones shaded and restful (`~0x85..0xa8`), shadow/drift tones noticeably darker (`~0x45..0x65`), and **trails clearly contrasting** (`~0x55..0x68` packed stone/earth or darker cobble) so routes are readable at a glance.
  - Keep atmospheric fog tinted to the biome's **deep horizon tone** at light density (`fog.density` tuned so midground characters, pines, landmarks, and Wildlings stay razor-sharp, never washed out at 25–40m).
  - Dial `sun.intensity`, `hemi.intensity`, and `fill.intensity` appropriately for high-albedo biomes, and pair warm sunlight highlights with cool ambient shadows for painterly depth.
- **Zero biome-mismatched scatter props:** NEVER place meadow-moss-capped rocks (`cliff-rock.glb`, `mossy-boulder.glb`) in snow, desert, volcanic, or sky biomes! Use biome-specific Astra 6.3 props (`glacier-crystal-cluster.glb`, `amber-crystal-spire.glb`, etc.).
- **Zero extra `THREE.PointLight`s** anywhere in `WildreachWorld.ts` (use baked emissive maps + additive `halo(...)` sprites + 1-draw-call GPU shader curtains/motes).

### 4. Purposeful Landmark & Arch Placement (Zero Random Open-Field Arches)
- Sculpted walk-through arches (`frostspire-ice-arch.glb`, `terracotta-mesa-arch.glb`, etc.) MUST ONLY be placed at **real architectural thresholds**:
  - Built into a town perimeter wall as the main gate,
  - Framing a Shrine/Sanctum entrance, or
  - Spanning a narrow canyon/bridge entrance.
- **Never** scatter standalone arches across open terrain.
- Every walk-through arch GLB MUST verify **`>= 58%` clear walkable inner width** (`y <= 3.0`) and high soffit clearance.

### 5. Progression, Balance, Story Freshness & Human NPC Modeling Parity
- **Fresh, curiosity-driven storytelling & zone structure (NO copy-paste templates!):**
  - Never repeat the exact same zone beat sheet ("grab key in NW shrine → open bridge → clear villain camp → rival ambush → flip 2 switches → fight warden") across consecutive zones.
  - Design each zone around its own **distinct sense of wonder, environmental mystery, and exploration hook** (new traversal/puzzle mechanics, intriguing NPC rumors, hidden landmarks, lore discoveries, varied pacing between quiet exploration and set-piece clashes) so kids stay genuinely curious about what's over the next ridge.
- **Progression & combat balance review (mandatory per zone):**
  - Audit wild level bands, trainer team levels, XP curve, type-effectiveness counters available locally (never force players to backtrack to another zone just to counter a Sanctum Warden!), tonic/orb economy, and evolution timing so difficulty ramps smoothly and feels rewarding.
- **Human NPC 3D modeling parity (same Astra 6.3 pipeline as Wildlings!):**
  - **Never** reuse a generic mismatched 3D NPC mesh that contradicts the character's dialogue portrait (e.g., an older grey-haired NPC rendered as a young brown-haired kid!).
  - Every unique human NPC (Wardens, quest givers, memorable gatekeepers, villains, named locals) MUST be modeled to match their portrait's age, hair color, silhouette, and outfit using the **same Astra 6.3 iterative sculpting + critic render + `EXT_texture_webp` GLB pipeline** used for Wildlings (`poc/inkwell-target/sculpts/npc-<id>.js`, multi-pass critic review against their portrait/turnaround, packed to `EXT_texture_webp`, grounded `min_y = 0`).
- **Progression gates & exploration density:** Every quadrant of the zone must have a meaningful reason to explore (hidden landmarks, rare wildling habitats, optional stories, keys/clues, chests). Every physical gate MUST be **100% sealed** (no walk-around gaps!) when locked and cleanly passable when unlocked, verified by extending the real **1-unit grid BFS audit** in `web/unit-tests/wildreach-world.test.ts`!
- **Rival encounters:** Always hidden surprise ambushes (never visibly standing/staring across a bridge before triggering).
- **Sanctum & Grand Compass payoff:** Defeating the Sanctum Warden awards the zone's Badge and directs the player back to **Beacon Town** to physically activate the corresponding socket on the **Grand Compass** (never auto-explaining everything offscreen).
- **Wild habitats (`WildHabitats.ts`):** 45–56 dense off-path habitats covering every quadrant with **strong species variety and exciting rare/ultra-rare stumble-upon discoveries** per sub-area, zero inside `isInSafeSettlement(zoneId, x, z, 2.0)`, and **zero Stage 3 final evolutions** in wild spawns (reserve Stage 3 finals for Trainers & Sanctum Leaders!).
- **Learnsets (`shared/src/monsters.ts`):** Full Lv 1..54 9-move learnsets with **zero double move-learn collisions at evolution levels** (guarded by `shared/src/monsters.test.ts`).
- **Dash-free kid-facing copy:** **Zero `-`, `–`, or `—`** anywhere in spoken or on-screen text (guarded by `server/src/nodashes.test.ts`).
- **NPC dialogue busts (`z<N>-npc-art`):** Every bust (`web/public/assets/portraits/busts/npc-<id>.webp`) MUST be true-alpha `srgba` WebP with all 4 corners `alpha = 0`, aspect ratio `0.70–0.92`, AND **visually inspected zoomed-in on a `#1a1625` dark backdrop** (and/or bright magenta) to catch and clear every enclosed cream background pocket (hair loops, scarves, collars, props)!

### 6. Unique Zone & Town Music (Mandatory Astra 6.3 Composition!)
- **NEVER reuse another town's or wild zone's music!** Every playable zone MUST ship **two brand-new original themes** in `web/src/monsters/music/tracks/<slug>.ts`, registered in `MUSIC_TRACK_DEFS` (`ZoneMusicSynth.ts`) and mapped in `ZONE_MUSIC_MAP` (`web/src/monsters/music/routing.ts`):
  1. **`town_<slug>`** — A cozy, distinct safe-settlement town theme (32+ bars, A/A'/B/C form, calm inviting tempo `86–104 BPM`) reflecting the town's architecture and culture.
  2. **`<slug>`** — A sweeping, memorable wild-biome exploration theme (40+ bars, A/A'/B/C/Reprise form, adventurous tempo `112–132 BPM`) reflecting the biome's atmosphere.
- **Astra 6.3 Iterative Composition Workflow:**
  - Compose with **Astra 6.3** (`codex exec -m gpt-6.3-astra`) using its own distinct key signature, instrumentation balance (from `VOICES`: `flute`, `reed`, `piano`, `harp`, `strings`, `mallet`, `brass`, `bass`, `celesta`, `lute`), breathing melodies with natural rests, `>= 85%` strong-beat chord-tone alignment, `0` harsh downbeat clashes, and seamless loop pickup back to bar 0.
  - Run **at least 2–3 iterative self-critique passes** with `bun run scripts/audit-zone-music.ts town_<slug>,<slug>`, visually inspecting `/tmp/music-renders/<id>-critic.png` (piano-roll contour, voice separation, section RMS contrast, zero clipping) until every track prints `[PASS]`.
- **Enforced automatically:** `web/unit-tests/zone-music.test.ts` fails if ANY two playable zones share a town track, wild track, or melody fingerprint!

---

## Phase 3: Mandatory Integrated QA Audit & Live Playtest Gate

Before considering a zone ready to push:

### 1. Automated & Verifier Audit (`z<N>-verifier` on unified `master`)
- **Wildlings (11/11):** GLB v2, `EXT_texture_webp` (4× WebP 1024×1024), exact tri budgets (`14000` S1 / `14500` S2 & Rares / `15000` S3), exact `CreatureActor.ts` joint names & counts, 0 negative weights, `abs(min_y) < 1e-3`, non-empty `Idle` clip, `WEBP 256x256` portrait, and side-by-side critic render visual check against `/tmp/z<N>-sheets/<id>.jpg`.
- **World Props (5/5):** GLB v2, `EXT_texture_webp` (4× WebP 1024×1024), 1 mesh / 1 primitive / 1 material, `6500–9000` tris, 0 degenerate tris, `abs(min_y) < 1e-3`, arch walkable clearance `>= 58%`, studio render verified.
- **NPC Art & 3D Models (all pairs):** `npc-<id>.webp` is `WEBP 256x256`; `busts/npc-<id>.webp` is true-alpha `srgba` WebP, 4 transparent corners, 0 enclosed background pockets on dark backdrop; and every unique/story human NPC's 3D model matches their portrait's age, hair, outfit, and Astra 6.3 `EXT_texture_webp` GLB standard.
- **Cross-reference & Code Invariants:**
  - `0` missing Wildling GLB/portrait files, `0` missing NPC portrait/bust files, `0` missing world GLBs referenced by the zone.
  - `0` `THREE.PointLight`s in `WildreachWorld.ts`.
  - `0` dashes (`server/src/nodashes.test.ts`).
  - `0` double-learn collisions (`shared/src/monsters.test.ts`).
  - Full unit test suite + all N progression gates + town East Gate & outer cache BFS tests + unique music parity PASS (`bun test shared/src/monsters.test.ts shared/src/wildreachStory.test.ts shared/src/progressionGates.test.ts server/src/monsters.test.ts server/src/nodashes.test.ts web/unit-tests/wildreach-world.test.ts web/unit-tests/wild-habitats.test.ts web/unit-tests/zone-minimap.test.ts web/unit-tests/beaconIntro.test.ts web/unit-tests/rivalExit.test.ts web/unit-tests/npc-parity.test.ts web/unit-tests/zone-music.test.ts`).
  - `bun run scripts/audit-zone-music.ts town_<slug>,<slug>` passes with `[PASS]` and 0 warnings.
  - `bun run --cwd web build` (`tsc && vite build`) passes with 0 errors.

### 2. Local Playtest & 3D Lineup Showcase (Before Pushing!)
Always offer (and run when requested) a live local preview so visual/feel issues (glare, fog, portal angles, prop scatter, creature scale) are caught before `git push`:
- Seed a **`Zone <N> Fresh`** (`zone<N>-fresh`) preview profile in `server/data/institute.db` spawned inside the new walled town with prior badges lit, leveled companions + open party slots for catching, and fresh zone progression.
- Spin up a local 3D Wildling Lineup page (`web/zone<N>-wildlings.html`) rendering all new Wildlings at true in-game world scale (`0.94 * sp.scale`) alongside **Emberfox** & **Dewshell** (`[REF]`) and the `1.68m` Kid Explorer height bar.
- Check live in-game:
  1. Eye comfort / zero whiteout glare / clear midground contrast,
  2. Walled town feel + clear road gate + zero wildlings entering town,
  3. Way Arch facing directly into the plaza/Sanctum,
  4. Zero random open-field arches or out-of-biome mossy boulders,
  5. Crisp NPC dialogue busts & portrait-matched 3D NPC models + Wildling animations,
  6. Wildling encounter variety across sub-areas & fresh, curiosity-driven pacing/balance.

### 3. Clean Git Hygiene
- Commit ONLY tracked production files: code/tests, `poc/inkwell-target/sculpts/<id>.js`, `web/public/assets/monsters/<id>.glb`, `web/public/assets/world/<id>.glb`, `web/public/assets/portraits/<id>.webp`, `web/public/assets/portraits/npc-<id>.webp`, and `web/public/assets/portraits/busts/npc-<id>.webp`.
- **Never** commit `poc/inkwell-target/{assets,renders}/` or temporary `web/zone*-wildlings.html` viewer files.
- **Never** push to `origin/master` until the user explicitly asks.
- **Never** include children's real names in code, comments, tests, or commits.
