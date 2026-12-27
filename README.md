# Institute: The Wildreach

An open-source **3D creature-collector math adventure and adaptive tutor** for kids, built in the browser with Three.js, Bun, Hono, and SQLite.

Explore an uncharted 3D frontier with your Wildling team, sneak-capture roaming creatures or lock into math-powered battles, learn new concepts step-by-step inside **Professor Ares's 3D Field Workshop**, and track progress across **122 math topics** in the Parent Journal's **Skill Watershed**.

<p align="center">
  <img src="docs/media/wildreach-preview.gif" alt="Institute: The Wildreach gameplay highlight reel" width="100%" />
  <br />
  <a href="docs/media/wildreach-showcase.mp4"><strong>Watch the full 35-second HD feature showcase (MP4)</strong></a>
</p>

> *All screenshots and footage below are captured from an isolated local build using a fictional sample profile (`Scout`).*

## Screenshots

| **3D Open-World Exploration** | **Multi-Biome World Atlas** |
| :---: | :---: |
| ![Sunmeadow Valley overworld with roaming Wildlings](docs/media/overworld-sunmeadow.png) | ![Hand-painted Field Atlas world map with receding Veil](docs/media/world-atlas-map.png) |
| Roam Beacon Town, Sunmeadow Valley, Driftglass Coast, and Whispering Canopy with your partner following beside you. | Unlock new regions through ancient Way Arches as you earn Frontier Badges and push back the Veil. |

| **Professor Ares's 3D Field Workshop (Guided Teaching)** | **Live 3D Wildling Visual Lessons** |
| :---: | :---: |
| ![Professor Ares teaching time on a giant 3D standing clock](docs/media/field-workshop-clock.png) | ![Live Briarstags staged in clusters with gold spotlight ring](docs/media/field-workshop-wildlings.png) |
| Step-by-step instruction (**See the Trick → Build Together → Your Turn**) with interactive 3D props like a standing clock and chalkboard. | Visual counting and grouping scenes stage real 3D Wildlings on the rug with spotlight cues and adaptive coaching. |

| **Math-Powered Wildling Battles** | **3D Field Bestiary (55 Wildlings)** |
| :---: | :---: |
| ![Emberfox battling Wild Puffowl with visual shape math gate](docs/media/battle-math-gate.png) | ![3D Field Bestiary turntable featuring Glaivewing](docs/media/bestiary-3d.png) |
| Free-roam exploration and sneak captures stay math-free; locked-in battles charge moves through adaptive visual problems across 4 input modes. | Collect, rename, and evolve 55 rigged 3D Wildlings with full type matchups, move learnsets, and an interactive turntable viewer. |

### Parent Journal · Wildreach Skill Watershed

![Parent Journal Wildreach Skill Watershed and Focus Lens](docs/media/skill-watershed.png)

Track mastery across **122 math topics** (powered by an adaptive prerequisite graph and spaced review), inspect prerequisite chains and unlocks in the 3-column Focus Lens, and review daily practice history.

<details>
<summary>More biome views (Driftglass Coast)</summary>

![Driftglass Coast boardwalk and lantern-lit Saltpray Post](docs/media/driftglass-coast.png)

</details>

## Highlights

- **Teaches instead of just drilling:** **Professor Ares's 3D Field Workshop** walks kids through new or tricky concepts (`1. See the Trick → 2. Build Together → 3. Your Turn`) using live 3D Wildlings, a giant 3D teaching clock, chalkboard visuals, and progressive coaching.
- **Adaptive 122-topic math + Custom Knowledge Graphs:** Starts with a story-driven 4-strand **Field Check** placement diagnostic, then adapts practice, Bidirectional FIRe spaced review, and prerequisite support across 12 math visual renderers — or switch any profile's **Learning Track** to adult subjects like **Biomedical Science** (free-text recall with 4-option scaffolding, Field Atlas visual plates, and source/research ingestion). See the [Custom Subjects Guide](docs/custom-subjects.md) to add your own subjects.
- **Pokémon-style 3D exploration & combat:** 55 3D Wildlings with multi-stage evolutions, standard Pokémon-compatible elemental types and interactive type chart, trainer battles, Sanctum Badges, Beacon Town Craft Bench, and multi-profile saves so siblings can play independently at their own math levels.
- **Works offline with zero API keys:** Built-in local problem generators, visuals, and hints work out of the box; optional LLM and voice keys enhance generated hints and spoken audio.

## Quick start

```sh
bun install
bun run dev:server   # API on :8787
bun run dev:web      # game on :5188, in another terminal
```

Copy `.env.example` to `.env` for optional services. The game works without API keys.

| Key | Enables |
| --- | --- |
| `GEMINI_API_KEY` | Tutor LLM via Gemini Helium (`gemini-helium` by default) for generated problems, hints, demos, and walkthroughs |
| `ANTHROPIC_API_KEY` | Optional Claude fallback (`claude-sonnet-5-5`) if `GEMINI_API_KEY` is unset or `TUTOR_MODEL` is set to a `claude-*` model |
| `TUTOR_MODEL` | Optional model override (e.g. `gemini-helium`, `claude-sonnet-5-5`); provider is inferred from the model prefix |
| `ELEVENLABS_API_KEY` | Spoken hints; `ELEVENLABS_VOICE_ID` selects the voice |
| `DEEPGRAM_API_KEY` | Tutor audio checks |
| `TRIPO_API_KEY` | Optional 3D asset tooling |

When `GEMINI_API_KEY` is set in `.env`, the server uses Gemini Helium (`gemini-helium`) against the Google Gemini API (`generativelanguage.googleapis.com`) with `MINIMAL` thinking for problem branches, demos, and walkthroughs, and `LOW` thinking for hints (`/tutor/explain`). Check `GET http://localhost:8787/health` to confirm the active `provider` and `model`. Without either LLM key, built-in local problems and hints are used automatically.

`PLAYER_TZ` controls daily records and defaults to `America/New_York`.

## Playing

- **Move & camera:** `WASD` to move, `Arrow` keys to orbit/tilt the camera, `Space` to jump.
- **Interact & catch:** `E` to talk to NPCs (like Professor Ares, Pippa, and Wardens), `F` or click to start a Wildling battle, hold `Q` to throw a sneak capture orb.
- **Menus:** `M` for the Field Atlas Map & Fast Travel, `Tab` for Menu (Field Bestiary, Party, Quests, Workshop, Parent Journal). Touch controls are supported.

## Suggestions

Choose **💡 Idea**, speak or type, edit, then **Send** or **Cancel**. Speech uses local [Bark](speech/README.md) by default and requires its separate worker plus HTTPS or localhost. Audio is not saved, there is no automatic external fallback, and typing remains available.

Optional [Hermes/Herald parent review](scripts/institute_bridge/README.md) requires separate setup. Approval applies to the exact reviewed scope; deployment stays manual. See the [API reference](docs/suggestions.md) for integration details.

## Development

- `web/`: Vite, TypeScript, Three.js client
- `server/`: Bun, Hono, SQLite backend
- `shared/`: Shared Zod schemas, Wildling roster, and 122-topic taxonomy
- `speech/`: Optional local speech worker
- `scripts/`: Curriculum and asset tooling

```sh
bun test server shared scripts web/unit-tests
bun run --cwd web build
bun run --cwd web verify:rpg
bun run --cwd web verify:recovery
bun run --cwd web verify:spellbook
python scripts/blender/validate_assets.py
```

Browser tests use a temporary database. Install Chromium with `cd web && bun x playwright install chromium`, or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. Bundled assets include [Blender models](scripts/blender/README.md), [sound design](scripts/audio/README.md), and OFL fonts.

## License

Code: [MIT](LICENSE.md). The [Marble Skill Taxonomy](https://github.com/withmarbleapp/os-taxonomy) is © Generative Spark, Inc.: database under ODbL 1.0 and authored content under CC BY-SA 4.0; see `data/taxonomy/NOTICE`. Third-party assets and models retain their own licenses.
