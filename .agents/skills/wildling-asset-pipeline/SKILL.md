---
name: wildling-asset-pipeline
description: Mandatory end-to-end asset & integration workflow for creating or upgrading Wildlings in Institute: The Wildreach. Covers 4-view character sheets, Astra 6.3 (`gpt-6.3-astra`) iterative Ink Studio SDF sculpting + critic renders, EXT_texture_webp GLB packing, Nintendo Ivory 256x256 WebP bust portraits, structural/visual audits, and dash-free game integration. Use ALWAYS whenever adding, redesigning, or polishing Wildling creatures.
---

# Wildling Asset & Integration Pipeline

Follow this exact workflow whenever creating, redesigning, or polishing Wildlings for *Institute: The Wildreach*. Do **not** skip Astra 6.3, do **not** write single-pass sculpts without visual critic renders, and do **not** ship raw PNG-embedded GLBs or full-body portraits.

---

## 1. 4-View Character Sheets (Design & Approval Gate)

- **Canonical storage:** `~/git/sons_of_ares/08 ARES/outputs/wildreach-world-design/character-sheets/<id>-character-sheet.png`
- Every Wildling starts from an approved 4-view turnaround sheet (`FRONT VIEW`, `SIDE VIEW`, `BACK VIEW`, `3/4 HERO POSE`) with a color swatch palette bar on warm parchment ivory.
- **Expression variety:** Avoid making every creature have an identical wide grin. Vary expressions across the roster (cheerful, sly/half-lidded, stoic, feisty/pouty, quiet/wide-eyed, chill/sleepy, fierce for evolutions).
- If creating new sheets from scratch, show them to the user in a lightweight local HTML viewer before spending compute on 3D sculpts.

---

## 2. 3D Sculpting with Astra 6.3 (`gpt-6.3-astra`) + Visual Critic Loop

**Always delegate each Wildling's 3D Ink Studio sculpt to Astra 6.3 via `codex exec`** — run up to **5 concurrent** subagent processes per wave, backfilling freed slots as each finishes:

```bash
codex exec -m gpt-6.3-astra -s workspace-write \
  -C /home/hfsearcy/git/institute \
  -i <path/to/id-character-sheet.png> \
  -o <scratch/id-report.md> \
  - < <scratch/prompts/id.md>
```

### Mandatory Requirements in Every Astra 6.3 Prompt
1. **Strict scope:** Only touch `poc/inkwell-target/sculpts/<id>.js` and its local build/render outputs (`poc/inkwell-target/assets/<id>.glb`, `poc/inkwell-target/renders/<id>-{studio,critic}.png`, `poc/inkwell-target/renders/<id>-bake/*`). Never edit shared code (`shared/**`, `web/**`, `build-creature.mjs`).
2. **Coordinate & grounding conventions:**
   - `+Z` = FRONT, `+Y` = UP, `+X` = creature's LEFT (`L`), `-X` = RIGHT (`R`).
   - All standing feet/paws/hooves/flippers must rest cleanly flat at **`y = 0`** (`abs(min_y) < 1e-3`).
3. **Skeleton compatible with `web/src/monsters/CreatureActor.ts`:**
   - `biped` (7 bones): `body`, `head`, `tail`, `armL`, `armR`, `legL`, `legR`
   - `owl` / winged (7 bones): `body`, `head`, `tail`, `wingL`, `wingR`, `legL`, `legR`
   - `quadruped` (9 bones): `body`, `head`, `tail`, `earL`, `earR`, `legFL`, `legFR`, `legBL`, `legBR`
   - `stag` (6–9 bones; match `briarstag.js` / `elderhorn.js`): `body`, `head`, `tail`, `legFL`, `legFR`, `legBL`, `legBR` (plus `earL`, `earR` if ears animate)
   - Strip auto-generated Ink Studio cell bones; assert exact joint count and **zero negative weights**.
4. **Meshing & cleanliness:**
   - Use tetrahedral meshing (`method: 'tetrahedra'`) + `connectedSurface` filtering so every silhouette feature (horns, crystals, ears, tails, claws, wings, accessories) is crisp and forms **1 connected closed manifold surface**.
5. **Surface craft, smooth SDF normal baking & eyes (NON-NEGOTIABLE — match `voltkit.js` / `emberfox.js` / `nebuleap.js` polish):**
   - **Pre-decimation smooth SDF normals + dual-radius AO:** Always finish meshes through `starter-finish.js`'s `finish(mesh, field, sample, depth)` (or an equivalent smooth-field normal gradient `d(x±h)` + dual-radius AO `blocked(0.042)` + `blocked(0.127)`). Never ship raw faceted post-decimation normals or single-probe AO.
   - **Feathered painterly brushwork (NO hard pixel cutoffs):** Never paint fur stripes, armor edges, or markings with raw un-feathered `if (d < k) c = dark` cutoffs. Always blend through smooth `fade(...)` ramps layered with directional `strokes(...)` / multi-octave painterly fur wash so surfaces read like hand-painted Nintendo clay/velvet miniatures.
   - **Sculpted recessed glossy eyes:** Never paint flat 2D sticker eyes onto a smooth face. Use `starter-finish.js` `portrait(...)` (or equivalent orbital socket recess + convex cornea bulge + warm orbital brow shadow + layered glossy iris + dual specular catchlights, `roughness: 0.22–0.36`).
   - **Organic creature silhouettes:** Keep bipedal evolutions reading as stylized Nintendo creatures (chunky expressive proportions, warm neck-to-chest flow, balanced paws/claws) — avoid stiff humanoid action-figure proportions, thin noodle limbs, or literal human 6-pack abs.
6. **Triangle & texture budget:**
   - **Stage 1 (unevolved):** `--tex 1024 --tris 14000`
   - **Stage 2 evolutions:** `--tex 1024 --tris 14500`
   - **Stage 3 / Apex evolutions:** `--tex 1024 --tris 15000`
7. **Mandatory visual self-critique loop (at least 2–3 passes):**
   ```bash
   node poc/inkwell-target/build-creature.mjs <id> --tex 1024 --tris <budget>
   node poc/inkwell-target/render-critic-sheet.mjs <id>
   ```
   Astra must visually inspect `poc/inkwell-target/renders/<id>-critic.png` (and `<id>-studio.png`) side-by-side against the attached 4-view character sheet and iterate until silhouette, proportions, expression, palette, markings, grounding, smooth SDF shading, recessed glossy eyes, and `Idle` loop all match cleanly.
8. **Coordinator visual review:** After Astra finishes each creature, **visually inspect `poc/inkwell-target/renders/<id>-critic.png`** yourself against `<id>-character-sheet.png`. If any defect slips through, run a focused Astra polish pass before packing.

---

## 3. Pack Production GLBs to `EXT_texture_webp`

Never copy raw PNG-embedded GLBs directly from `poc/inkwell-target/assets/` into `web/public/assets/monsters/`. Always pack each verified GLB using the repo packer:

```bash
python3 poc/inkwell-target/pack-glb-webp.py \
  poc/inkwell-target/assets/<id>.glb \
  web/public/assets/monsters/<id>.glb
```

This converts all 4 baked 1024×1024 PBR maps (pigment, normal, metallic-roughness, emission) to WebP and wires `EXT_texture_webp`.

---

## 4. 256×256 WebP Bust Portraits (Nintendo Ivory & Elemental Enamel Style)

- Generate each portrait in batches of up to 5 using the `image-generator` subagent, passing BOTH:
  1. The creature's approved `<id>-character-sheet.png` (for exact design & expression fidelity), AND
  2. An existing canonical portrait in `web/public/assets/portraits/` (e.g., `dewshell.webp`, `emberfox.webp`, `puffowl.webp`, `gritclaw.webp`) for exact style matching.
- **Framing & style rules:**
  - **1:1 square 3/4 bust close-up** (head + upper shoulders/chest/held prop; **never** full-body standing shots on flat grey!).
  - Soft warm elemental pastel radial gradient backdrop matching the creature's element & warm Nintendo Ivory vibe.
  - Crisp hand-painted 3D clay-and-enamel miniature look, clean silhouette, centered with breathing room.
  - **NO** text, borders, frames, UI overlays, or watermarks.
- Visually inspect every generated portrait (and review the full batch on a montage contact grid), then convert to 256×256 WebP:

```bash
convert <src.jpg> -resize 256x256^ -gravity center -extent 256x256 -quality 90 \
  web/public/assets/portraits/<id>.webp
```

---

## 5. Mandatory Automated Structural Audit

Before integrating or committing, verify **every** new/updated Wildling passes all invariants:

- Valid GLB v2 header
- `"EXT_texture_webp"` in `extensionsUsed` and all 4 embedded images have `mimeType == "image/webp"`
- Exact triangle count (`14000`, `14500`, or `15000`)
- Exact expected skeleton joint count & bone names matching `CreatureActor.ts`
- Grounded cleanly: `abs(min_y) < 1e-3`
- Non-empty `"Idle"` animation clip
- Portrait exists at `web/public/assets/portraits/<id>.webp` and `identify -format "%m %wx%h"` returns `WEBP 256x256`

---

## 6. Game Integration, Tests & Git Hygiene

- `shared/src/monsters.ts`: Register species, full Lv 1..54 9-move learnset using valid `vfx` keys, and **zero hyphens, en-dashes, or em-dashes (`[-–—]`)** in any kid-facing copy (`name`, `title`, `habitat`, `lore`, move names/descriptions).
- `web/src/monsters/CreatureActor.ts`: Add `massForSpecies` (and eye/scale metadata if applicable).
- `web/src/monsters/WildHabitats.ts` & `shared/src/wildreach.ts`: Keep early/mid wild zones free of premature evolved wild forms (trainers may field evolved partners).
- **Verification commands:**
  ```bash
  bun test shared/src/monsters.test.ts server/src/monsters.test.ts server/src/nodashes.test.ts web/unit-tests/wild-habitats.test.ts
  bun run --cwd web build
  ```
- **Git hygiene:** Commit `poc/inkwell-target/sculpts/<id>.js`, `web/public/assets/monsters/<id>.glb`, `web/public/assets/portraits/<id>.webp`, and code/test changes. Do **not** commit untracked raw builds/renders in `poc/inkwell-target/{assets,renders}/`.
