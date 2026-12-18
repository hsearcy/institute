# Institute: The Wildreach — Claude Code Guidelines

Read and follow `AGENTS.md` and `.agents/skills/wildling-asset-pipeline/SKILL.md` for all Wildling 3D asset, portrait, and integration work.

Key rule: Never sculpt Wildlings directly in a single 9k-tri pass or ship raw PNG-embedded GLBs. Always run Astra 6.3 (`codex exec -m gpt-6.3-astra`) with the 4-view character sheet, 14k–15k tri budget, `render-critic-sheet.mjs` visual critique passes, `poc/inkwell-target/pack-glb-webp.py` (`EXT_texture_webp`), and Nintendo Ivory 256×256 WebP bust portraits.
