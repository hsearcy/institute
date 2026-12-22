---
name: world-asset-pipeline
description: Mandatory end-to-end 3D asset & integration workflow for creating or upgrading world props, landmarks, gates, pedestals, buildings, foliage, and scenery in Institute: The Wildreach. Covers Astra 6.3 (`gpt-6.3-astra`) iterative Ink Studio sculpting + multi-pass visual self-critique, EXT_texture_webp GLB packing, structural & grounding audits, and zero-PointLight GPU-instanced wiring in WildreachWorld.ts. Use ALWAYS whenever creating or upgrading environment props or world landmarks.
---

# World Prop & Environment Asset Pipeline

Follow this exact workflow whenever creating, redesigning, or polishing 3D world props, landmarks, gates, pedestals, or scenery for *Institute: The Wildreach*. Do **not** build hero landmarks, gates, sanctum pedestals, arches, or architectural pieces out of raw Three.js primitive boxes/cylinders/toruses, do **not** skip Astra 6.3, and do **not** ship raw PNG-embedded GLBs.

---

## 1. Visual Reference & Style Alignment

Before sculpting a new prop, read 2–3 existing Ink Studio world prop sculpts in `poc/inkwell-target/sculpts/` from the same biome (e.g. `coastal-town-gate.js`, `coastal-rock-arch.js`, `leaning-lighthouse.js`, `ruin-pillar.js`, `lantern-pillar.js`, `giant-redwood.js`, `glow-mushroom-cluster.js`) so silhouette language, hand-painted brush textures, warm sunlit Nintendo Ivory / storybook palette, and roughness values match seamlessly.

---

## 2. 3D Sculpting with Astra 6.3 (`gpt-6.3-astra`) + Mandatory Visual Self-Critique Loop

**Always delegate every new or upgraded world prop sculpt to Astra 6.3 via `codex exec`** — run up to **5 concurrent** subagent processes per wave:

```bash
codex exec -m gpt-6.3-astra -s workspace-write \
  -C /home/hfsearcy/git/institute \
  -o <scratch/prop-<id>-report.md> \
  - < <scratch/prompts/prop-<id>.md>
```

### Mandatory Requirements in Every Astra 6.3 World Prop Prompt
1. **Strict scope:** Only touch `poc/inkwell-target/sculpts/<id>.js` and its local build/render outputs (`poc/inkwell-target/assets/<id>.glb`, `poc/inkwell-target/renders/<id>-*.png`, and packed `web/public/assets/world/<id>.glb`). Never edit `shared/**`, `web/src/**`, `server/**`, or `build-creature.mjs` inside a sculpt worker.
2. **Grounding & clean local axes:**
   - Grounded cleanly flat at **`y = 0`** (`abs(min_y) < 1e-3`).
   - Centered horizontally around `x = 0, z = 0`.
   - For walk-through arches, gates, or bridges: align the span cleanly along local `X` with generous verified clear passage along local `Z`.
3. **Single-material laptop-friendly geometry:**
   - Bake into **1 mesh / 1 primitive / 1 PBR material** so `WorldGlbLoader.ts` (`kit.glb(...)`) batches all instances into **1 GPU `InstancedMesh` draw call**.
   - **Triangle & texture budgets:**
     - Small/medium props (pedestals, lanterns, mushroom clusters, crates, shrines): `--tex 1024 --tris 6500` to `7500`
     - Large landmarks / gates / arches / colossal trees: `--tex 1024 --tris 7500` to `9000`
     - Hero buildings (lighthouse, cottages, windmill, hall): `--tex 1024 --tris 9000` to `12000`
4. **Mandatory visual self-critique loop (at least 2–3 passes):**
   ```bash
   node poc/inkwell-target/build-creature.mjs <id> --tex 1024 --tris <budget>
   ```
   Astra must visually inspect `poc/inkwell-target/renders/<id>-studio.png` (and any close-up detail render) on every pass and refine silhouette, proportions, hand-painted brush texture contrast, seam grounding, and emissive accents until it holds up from player camera distance.
5. **Coordinator visual review:** After Astra finishes each prop, **visually inspect `poc/inkwell-target/renders/<id>-studio.png`** yourself. If any floating piece, awkward seam, or muddy silhouette slips through, run a focused Astra polish pass before wiring it into the world.

---

## 3. Pack Production GLBs to `EXT_texture_webp`

Never copy raw PNG-embedded GLBs directly into `web/public/assets/world/`. Always pack every verified GLB with:

```bash
python3 poc/inkwell-target/pack-glb-webp.py \
  poc/inkwell-target/assets/<id>.glb \
  web/public/assets/world/<id>.glb
```

---

## 4. Mandatory Automated Structural Audit

Before wiring into `WildreachWorld.ts`, verify every new/updated world prop passes:
- Valid GLB v2 header
- `"EXT_texture_webp"` in `extensionsUsed` and all 4 embedded images are `image/webp` at `1024×1024`
- 1 mesh / 1 primitive / 1 material (instancing-ready) with all finite vertices and zero degenerate triangles
- Grounded cleanly: `abs(min_y) < 1e-3`
- Verified walk-through clearance (if arch/gate)

---

## 5. GPU-Instanced Integration, Performance & Git Hygiene

- Wire into `web/src/monsters/WildreachWorld.ts` using `glb("/assets/world/<id>.glb", ...)` (GPU instanced) or `spawnWorldGlbInstance(...)` (for dynamic story-toggled props like progression gates).
- **Zero extra `THREE.PointLight`s** (use baked emissive maps + lightweight `halo(...)` sprites so low-end laptop FPS stays silky smooth).
- Preserve all terrain heights, walkable clearances, colliders, and camera occlusion compatibility (`CameraOcclusionFade.ts` automatically covers all non-plaza world GLBs!).
- Verify with:
  ```bash
  bun test web/unit-tests/wildreach-world.test.ts web/unit-tests/wild-habitats.test.ts web/unit-tests/zone-minimap.test.ts server/src/nodashes.test.ts
  bun run --cwd web build
  ```
- **Git hygiene:** Commit `poc/inkwell-target/sculpts/<id>.js`, `web/public/assets/world/<id>.glb`, and code/test changes. Never commit untracked raw builds/renders in `poc/inkwell-target/{assets,renders}/`.
