# Institute: The Wildreach — Agent Guidelines

## Shared physical attacks

Follow the [combat animation standard](docs/wildreach-combat-animation.md). Use Tackle as the reference for weight transfer and staggered recovery. Both Wildlings must step back to their own marks before the next turn.

## Mandatory Wildling Creation & Upgrade Workflow

Whenever creating, redesigning, or polishing Wildling 3D models or portraits for *Institute: The Wildreach*, you **MUST** read and follow:

- **Skill:** `.agents/skills/wildling-asset-pipeline/SKILL.md`

Non-negotiable checklist for every Wildling:
1. Start from a 4-view character sheet in `~/git/sons_of_ares/08 ARES/outputs/wildreach-world-design/character-sheets/<id>-character-sheet.png`.
2. Sculpt iteratively using **Astra 6.3** (`codex exec -m gpt-6.3-astra`) with Ink Studio tetrahedral meshing (`method: 'tetrahedra'`), `connectedSurface`, `14000` tris (Stage 1) / `14500–15000` tris (evolutions), `--tex 1024`, grounded at `y = 0`, and **at least 2–3 visual self-critique passes** via `node poc/inkwell-target/render-critic-sheet.mjs <id>`. Never write single-pass 9k-tri sculpts without Astra 6.3 + critic renders.
3. Pack every production GLB with `python3 poc/inkwell-target/pack-glb-webp.py poc/inkwell-target/assets/<id>.glb web/public/assets/monsters/<id>.glb` so all 4 PBR maps use `EXT_texture_webp` (never ship raw PNG-embedded GLBs).
4. Paint **1:1 3/4 bust portraits** (Nintendo Ivory & Elemental Enamel style on warm pastel radial backdrops — never full-body on flat grey) and export to 256×256 WebP at `web/public/assets/portraits/<id>.webp`.
5. Keep all kid-facing copy 100% dash-free (zero `-`, `–`, or `—`), verified with `bun test server/src/nodashes.test.ts`, plus `bun run --cwd web build`.
