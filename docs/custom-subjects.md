# Adding New Subjects (Custom Knowledge Graphs)

*Institute: The Wildreach* supports arbitrary **Custom Knowledge Graphs** alongside its built-in K–5 Math curriculum (`math`). Any subject—from Biomedical Science to Distributed Systems, Organic Chemistry, or History—can be played inside the same 3D world with:

- **Free-text active recall** (fast local alias matching + LLM semantic grading via `/tutor/grade`), automatically unlocking **4-option multiple-choice scaffolding** after 2 misses.
- **Field Atlas visual plates** (1 text-free watercolor diagram per topic + Vision-grounded interactive hotspots, battle occlusion pins, and spatial zoom breadcrumbs).
- **Professor Ares's Field Workshop** adapted for conceptual teaching (`See the Trick → Build Together → Your Turn`) with plain-English explanations and clickable diagrams.
- **Bidirectional FIRe** (Fractional Implicit Repetition) for spaced review and prerequisite decay across the topic graph.
- **Complete isolation from Wildreach Math**: math profiles (`curriculumId = "math"`) keep their own topics, generators, placement, and mastery rules untouched.

---

## Three Ways to Add a Subject

### 1. In-Game Knowledge Graph Builder (Fastest, No Code)

1. Start the local servers (`bun run dev:server` and `bun run dev:web`) and open `http://127.0.0.1:5188/`.
2. On the **Title Screen**, select **New Explorer** (or click **Edit** on an existing profile to switch its **Learning Track**), or open the **Learning Journal (`J`)** in game and use the **Learning Track** switcher.
3. Click **+ New Subject** to open the **Knowledge Graph Builder**:
   - Enter a subject title, optional learning goal, depth (`intro`, `undergrad`, or `advanced`), and target node count.
   - Optionally toggle **Online Research** (Gemini Google Search grounding), paste notes, add URLs, or upload local `.md` / `.txt` files.
   - Click **Generate** to build the graph directly into SQLite and start playing immediately.
4. For hierarchical macro-curricula like **Biomedical Science** (`data/graphs/biomedical_science.json`), open the **Knowledge Graph** view to click **Generate Subgraph** on any `planned` subgraph (e.g., *Chemistry*, *Biochemistry*, *Immunology*) or **Expand Node** on any mastered/active topic to branch deeper.

---

### 2. CLI Graph Generator (`scripts/generate-graph.ts`)

Use the CLI when you want to build a shareable JSON pack in `data/graphs/`, ingest an entire local notes directory or Obsidian folder, or expand a planned subgraph offline/scripted.

#### Generate a brand-new subject pack

```sh
bun run scripts/generate-graph.ts \
  --topic "Distributed Systems" \
  --goal "Design fault-tolerant consensus and replicated storage systems" \
  --depth undergrad \
  --nodes 30 \
  --items-per-topic 4 \
  --research \
  --source ~/notes/distributed-systems/ \
  --url https://raft.github.io/
```

By default this writes `data/graphs/<slug>.json` (override with `--out <path>`). Any valid `*.json` file placed in `data/graphs/` is **automatically loaded and upserted into SQLite** the next time the server boots (`loadCurriculumPacksFromDir` in `server/src/curriculumGraphs.ts`).

#### Expand a subgraph inside an existing macro-curriculum

```sh
bun run scripts/generate-graph.ts \
  --topic "Biochemistry" \
  --graph biomedical_science \
  --subgraph biochemistry \
  --depth undergrad \
  --nodes 24 \
  --items-per-topic 4 \
  --research \
  --source ./biochem-notes.md
```

When `--graph <id>` matches an existing `data/graphs/<id>.json`, the CLI merges the new subgraph, topics, and items into that file and marks the subgraph `ready`.

#### Post directly into a running server

If you want to generate directly into the live SQLite database without restarting:

```sh
bun run scripts/generate-graph.ts \
  --topic "Biochemistry" \
  --graph biomedical_science \
  --subgraph biochemistry \
  --research \
  --post http://localhost:8787
```

#### Dry-run & validate

```sh
# Preview ingested sources and generation plan without calling Gemini
bun run scripts/generate-graph.ts --topic "Organic Chemistry" --source ./notes --dry-run

# Validate schema, DAG acyclicity, no-dash rules, visual coverage, and item counts
bun run scripts/generate-graph.ts --validate data/graphs/biomedical_science.json --min-items 3
```

#### CLI Options Summary

| Flag | Description |
| --- | --- |
| `--validate <path>` | Validate an existing JSON pack (schema, DAG, dashes, item coverage) |
| `--topic <name>` | Subject or subgraph name to generate |
| `--title <name>` | Optional display title (defaults to `--topic`) |
| `--graph <id>` | Target `graphId` (merges if `data/graphs/<id>.json` exists) |
| `--subgraph <id>` | Target `subgraphId` inside a macro-curriculum |
| `--goal <text>` | Learner goal to steer scope and depth |
| `--depth <level>` | `intro` \| `undergrad` \| `advanced` (default: `undergrad`) |
| `--nodes <n>` | Target topic count (`4..80`; default `36` new graph, `24` subgraph) |
| `--items-per-topic <n>` | Seed recall items per topic (`1..8`; default `3`) |
| `--min-items <n>` | Minimum items per topic checked by `--validate` (default `3`) |
| `--research` | Enable Gemini Google Search grounding before synthesis |
| `--source <path>` | Local `.md` / `.txt` / `.json` file or directory to ingest (repeatable) |
| `--url <url>` | Web URL to fetch and ingest (repeatable) |
| `--out <path>` | Custom output JSON path (default `data/graphs/<graphId>.json`) |
| `--post [url]` | POST to a running Institute server (default `http://localhost:8787`) |
| `--model <name>` | Override Gemini model (default `TUTOR_MODEL` or `gemini-helium`) |
| `--dry-run` | Ingest sources and print plan without API calls or writes |

---

### 3. Hand-Authoring or Curating a JSON Pack (`data/graphs/<graphId>.json`)

All pack files conform to `CurriculumPackFileSchema` in `shared/src/curriculum.ts` (with visual schemas in `shared/src/visualTypes.ts` and `TopicSchema` in `shared/src/topics.ts`). Use `data/graphs/biomedical_science.json` as the reference implementation.

#### Minimal Valid Pack Example

```json
{
  "graphId": "neuroscience_intro",
  "title": "Foundations of Neuroscience",
  "subject": "Neuroscience",
  "description": "From neurons and action potentials to synapses, circuits, and perception.",
  "audience": "adult",
  "masteryRules": {
    "minAttempts": 5,
    "minAccuracy": 0.85,
    "reviewLadderDays": [1, 3, 7, 14, 30, 60],
    "minUnaidedSolves": 3,
    "requireTransferSolve": true
  },
  "sources": [
    {
      "id": "openstax_ap2e",
      "type": "url",
      "label": "OpenStax Anatomy and Physiology 2e",
      "uri": "https://openstax.org/details/books/anatomy-and-physiology-2e"
    }
  ],
  "subgraphs": [
    {
      "id": "cellular_neuro",
      "title": "Cellular Neurobiology",
      "description": "Neurons, glia, resting potentials, action potentials, and synaptic transmission.",
      "prereqSubgraphIds": [],
      "status": "ready",
      "topicCount": 1,
      "tier": 0,
      "sources": [],
      "generatedAt": 1766560000000
    }
  ],
  "topics": [
    {
      "id": "neuro_neuron_parts",
      "name": "Anatomy of a Neuron",
      "kidLabel": "Neuron Parts",
      "domain": "Cellular Neurobiology",
      "ageRange": [18, 99],
      "description": "A neuron receives incoming signals at its dendrites, integrates them at the cell body (soma), and sends an electrical impulse down its axon to axon terminals.",
      "evidence": [
        "Identify dendrites, soma, axon, myelin sheath, and axon terminals on a diagram",
        "Trace the normal direction of electrical signal flow through a neuron"
      ],
      "assessmentPrompt": "Can the learner trace a signal from input dendrites through the axon to synaptic release?",
      "legacySkill": "add_within_20",
      "gen": { "kind": "concept", "subgraphId": "cellular_neuro" },
      "fluentMs": null,
      "prereqs": [],
      "helpPrereqs": [],
      "subgraphId": "cellular_neuro",
      "keyConcepts": [
        "Dendrites receive incoming synaptic signals",
        "The axon carries action potentials away from the soma",
        "Myelin insulates axons to speed up conduction"
      ],
      "misconceptions": [
        "Confusing signal direction by assuming axons receive inputs and dendrites send outputs"
      ],
      "tier": 0,
      "scaleLevel": "cellular",
      "zoomLabel": "Single Neuron",
      "visualPlan": {
        "archetype": "anatomical_plate",
        "plateMode": "art_plate",
        "keyStructures": [
          {
            "id": "dendrites",
            "label": "Dendrites",
            "role": "Branched input trees that receive incoming neurotransmitter signals",
            "occludable": true,
            "visualCue": "Coral branching arms radiating from left side of cell body",
            "regionHint": "left"
          },
          {
            "id": "soma",
            "label": "Cell Body (Soma)",
            "role": "Metabolic center housing the nucleus and summing inputs",
            "occludable": true,
            "visualCue": "Warm amber rounded body with purple nucleus",
            "regionHint": "left-center"
          },
          {
            "id": "axon",
            "label": "Axon & Myelin",
            "role": "Long insulated cable conducting impulses toward target cells",
            "occludable": true,
            "visualCue": "Segmented teal myelin sleeves along central shaft",
            "regionHint": "center"
          },
          {
            "id": "terminals",
            "label": "Axon Terminals",
            "role": "Output endings that release neurotransmitters into the synapse",
            "occludable": true,
            "visualCue": "Gold branching bulbs at the right end",
            "regionHint": "right"
          }
        ],
        "mentalModelHook": "Dendrites listen, the soma decides, and the insulated axon broadcasts the signal to the terminals."
      },
      "provenance": [
        { "sourceId": "openstax_ap2e", "location": "Ch. 12.2: Nervous Tissue" }
      ]
    }
  ],
  "items": [
    {
      "topicId": "neuro_neuron_parts",
      "difficulty": 0.25,
      "itemKind": "occlusion",
      "occlusionTargetIds": ["dendrites"],
      "prompt": "Which branched extensions of a neuron act as its main receiving antennas for incoming signals from other cells?",
      "spoken": "Which branched extensions of a neuron act as its main receiving antennas for incoming signals?",
      "hint": "Look at the tree-like branches radiating off the cell body on the input side.",
      "answerText": "Dendrites",
      "visual": {
        "kind": "concept_card",
        "badge": "Cellular Neurobiology",
        "title": "Signal Flow in a Neuron",
        "steps": [
          "1. Incoming chemical signals bind to ?",
          "2. Soma sums inputs at the axon hillock",
          "3. Axon conducts impulse to terminals"
        ]
      },
      "input": {
        "kind": "free_text",
        "expectedAnswer": "Dendrites",
        "acceptedAnswers": ["dendrite", "the dendrites", "dendritic tree"],
        "rubric": "Accept dendrites (the branched receiving extensions on the input side of a neuron).",
        "placeholder": "Name the input branches...",
        "fallbackOptions": [
          { "value": "dendrites", "label": "Dendrites", "sublabel": "Branched input antennas on the soma" },
          { "value": "axon", "label": "Axon", "sublabel": "Long output cable carrying impulses away" },
          { "value": "myelin", "label": "Myelin Sheath", "sublabel": "Insulating sleeve speeding conduction" },
          { "value": "terminals", "label": "Axon Terminals", "sublabel": "Output endings releasing neurotransmitters" }
        ],
        "fallbackCorrectValue": "dendrites"
      }
    }
  ]
}
```

#### Key Schema Concepts

- **`prereqs` vs. `helpPrereqs`**:
  - `prereqs` are **hard unlock gates** and **encompassing prerequisites** for Bidirectional FIRe (mastering a higher topic grants fractional review credit downward, and failing a higher topic decays readiness on weak prerequisites). Must form an acyclic DAG with at least one root (`prereqs: []`).
  - `helpPrereqs` are **soft remediation targets** used when a learner misses consecutive questions on a topic without blocking unlock order.
- **`tier` (`0 | 1 | 2 | 3`)**:
  - `0`: Plain-English foundations (intuitive mental models, everyday analogies, zero unexplained jargon). The selector (`server/src/select.ts`) strictly prioritizes unlocked Tier 0 topics first so learners always start on solid ground.
  - `1`: Core structures & mechanisms.
  - `2`: Deeper molecular/quantitative mechanics.
  - `3`: Integration, synthesis, and applied/clinical transfer.
- **`scaleLevel`, `zoomParentId`, and `zoomLabel`**:
  - Links topics across spatial scales (`atomic` → `molecular` → `macromolecular` → `organelle` → `cellular` → `tissue` → `organ` → `system` → `organism`) to automatically render clickable **Spatial Zoom Breadcrumbs** in battle and the Workshop.
- **`visualPlan`**:
  - Guides Field Atlas plate generation and Vision grounding. Supported `archetype` values: `anatomical_plate`, `pathway_flow`, `contrast_pair`, `cycle_loop`, `gradient_transport`, `dose_kinetics_curve`.
  - Provide `2..6` distinct `keyStructures` with concise `visualCue` and `regionHint` fields so Gemini Vision can reliably ground `0..1000` `box2d` hotspots.
  - Optional `simSpec` supports `{ kind: "interactive_sim", archetype: "compare_mirror", ... }` for side-by-side interactive comparison tables.
- **`itemKind` & `occlusionTargetIds`**:
  - Supported `itemKind` values: `occlusion`, `contrast`, `perturbation`, `synthesis`, `recall`.
  - Set `occlusionTargetIds` to the `keyStructures[].id` that should be masked with `?` on the diagram during battle (and `knockoutTargetIds` for `perturbation` questions that mark a disabled part with `X`).
  - **Anti-leak rule**: make sure `occlusionTargetIds` masks the exact structure the question asks for—never leave the answer's hotspot label exposed on the plate.

---

## Pre-Baking Field Atlas Diagrams (`scripts/prebake-diagrams.ts`)

Every topic with a `visualPlan` uses **1 text-free watercolor `art_plate`** rendered once and reused across Battle, Workshop, Walkthrough, and the Field Atlas Journal tab:

1. Generates 1 text-free plate with `gemini-3.1-flash-image` (configurable via `DIAGRAM_MODEL`).
2. Runs a single-pass Vision QA + `0..1000` `box_2d` hotspot grounding check with `gemini-helium` (configurable via `TUTOR_MODEL`).
3. Transcodes via `ffmpeg` into a full WebP (`<=1280px`, ~50–150 KB), a compact battle thumbnail (`_sm.webp`, `<=560px`, ~15–40 KB), and a `.meta.json` sidecar in `data/diagrams/`.

#### Commands

```sh
# 1. Inspect selected topics and generated prompts offline (zero API calls)
bun run scripts/prebake-diagrams.ts \
  --pack data/graphs/neuroscience_intro.json \
  --max-tier 0 \
  --dry-run

# 2. Pre-bake all Tier 0 foundation plates (requires GEMINI_API_KEY and ffmpeg)
bun run scripts/prebake-diagrams.ts \
  --pack data/graphs/neuroscience_intro.json \
  --max-tier 0

# 3. Re-bake a specific topic plate
bun run scripts/prebake-diagrams.ts \
  --pack data/graphs/neuroscience_intro.json \
  --topic neuro_neuron_parts \
  --force
```

#### Lazy Generation & Cost Guardrails

- You do **not** have to pre-bake every topic up front. Pre-baking **Tier 0** (and optionally Tier 1) gives instant first-session visuals; deeper topics generate lazily on demand when unlocked and are cached permanently on disk in `data/diagrams/` (which is gitignored; override with `DIAGRAM_CACHE_DIR`).
- If a plate has a grounding hiccup or stray text, click **Regenerate Plate** in the Workshop or Lightbox (`POST /diagrams/:topicId/regenerate`).
- Cost stays low because each topic needs only **1 image + 1 Vision QA call** (typically pennies per subgraph), Workshop demos/rounds are cached in SQLite (`concept_demo_cache`, `concept_workshop_cache`), and adult profiles default to **On-Demand** TTS instead of auto-speaking every turn.

---

## Authoring Checklist & Quality Guardrails

Before shipping a new curriculum pack, check these lessons learned from playtesting *Biomedical Science*:

1. **Start gentle with Tier 0**: Include 6–10 Tier 0 root topics that explain vocabulary in everyday English before introducing technical terms. Never drop a beginner directly into Tier 2 jargon.
2. **Avoid question repetition**: Provide **8–10 varied items per starter topic** (mix `occlusion`, `contrast`, `perturbation`, and `recall` across difficulties `0.2..0.85`). The server also automatically tops up sparse topics up to 12 items via Gemini and tracks least-recently-seen prompts in SQLite, but pre-seeding starter topics makes early play instant and crisp.
3. **Zero em-dashes or en-dashes in strings**: Avoid `—` and `–` inside pack text and TypeScript string literals (use commas, colons, or plain hyphens where appropriate). The server sanitizes dashes on load, and `server/src/nodashes.test.ts` enforces this for code.
4. **Sharp `acceptedAnswers` and `rubric`**: Put common abbreviations and phrasing variants in `acceptedAnswers` so obvious answers pass locally in `<5ms` without spending a `/tutor/grade` LLM call, and write a 1-sentence `rubric` specifying what counts as correct vs. partial.
5. **Run the verification suite**:

```sh
# Validate the pack JSON
bun run scripts/generate-graph.ts --validate data/graphs/<graphId>.json --min-items 3

# Run schema, generator, FIRe, and no-dash tests (offline-safe)
bun --no-env-file test \
  shared/src/curriculum.test.ts \
  scripts/generate-graph.test.ts \
  server/src/fire.test.ts \
  server/src/nodashes.test.ts

# Confirm web bundle compiles cleanly
bun run --cwd web build
```

---

## Trying Your Subject on an Existing Profile

You don't need a new save file to play a new subject:

- **From the Title Screen**: click **Edit** on your Explorer card, pick your subject under **Learning Track**, and save.
- **In Game**: press **`J`** (Learning Journal), change **Learning Track** in the top bar, and the world's battles, Field Workshop, Skill Watershed, and Field Atlas immediately switch to the new curriculum.

Your progress on every curriculum is stored independently by `topicId`, so switching back to **Wildreach Math** or **Biomedical Science** later restores all prior mastery and spaced-review schedules cleanly.

---

## Reference: HTTP Endpoints & Environment Variables

### Server Endpoints

| Method & Path | Purpose |
| --- | --- |
| `GET /graphs` | List all available curricula (built-in `math` + loaded custom packs) |
| `GET /graphs/:graphId` | Fetch full graph metadata, subgraphs, topics, and sources |
| `POST /graphs/generate` | Generate a new custom knowledge graph (with optional sources & web research) |
| `POST /graphs/:graphId/subgraphs/:subgraphId/generate` | Populate a planned subgraph inside a macro-curriculum |
| `POST /graphs/:graphId/topics/:topicId/expand` | Branch 2–6 deeper child topics from an existing node |
| `POST /graphs/ingest-file` | Ingest a local file path or uploaded text/markdown content |
| `POST /tutor/grade` | Fast local + semantic LLM grading for free-text answers |
| `GET /diagrams/:key/status` | Check Field Atlas plate readiness, URLs, and Vision hotspots |
| `POST /diagrams/:topicId/regenerate` | Force-regenerate a topic's Field Atlas plate and hotspots |
| `PATCH /monsters/profiles/:profileId/curriculum` | Switch an existing profile's active `curriculumId` |

### Environment Variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | *(unset)* | Enables graph generation, web research, free-text grading, and Field Atlas plate generation |
| `TUTOR_MODEL` | `gemini-helium` | Model for graph synthesis, grading, Workshop lessons, and Vision QA |
| `DIAGRAM_MODEL` | `gemini-3.1-flash-image` | Image model for text-free Field Atlas `art_plate` diagrams |
| `CURRICULUM_PACKS_DIR` | `data/graphs` | Directory auto-scanned for `*.json` curriculum packs on server boot |
| `DIAGRAM_CACHE_DIR` | `data/diagrams` | Disk cache for baked WebP plates, `_sm.webp` thumbnails, and `.meta.json` |
