<div align="center">

# Elpis Eval

**Evaluate AI products with evidence.**  
*Understand. Evaluate. Improve.*

[![License: MIT](https://img.shields.io/badge/License-MIT-2ec4b6.svg)](./package.json)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.12-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Built on Elpis](https://img.shields.io/badge/Built%20on-Elpis-5ee6ff.svg)](https://github.com/fsiaonma/elpis)
[![Live Demo](https://img.shields.io/badge/Demo-GitHub%20Pages-c79bf2.svg)](https://fsiaonma.github.io/elpis-eval/demo/)

**English** | [简体中文](./README.zh-CN.md)

[Website](https://fsiaonma.github.io/elpis-eval/) · [Live Demo](https://fsiaonma.github.io/elpis-eval/demo/) · [Architecture](./docs/architecture.md) · [Changelog](./CHANGELOG.md)

</div>

<br />

<a href="https://fsiaonma.github.io/elpis-eval/demo/#/view/dashboard/run-report?proj_key=workspace&key=knowledgeBases&kbId=kb-elpis-docs&runId=4e1872ea-e522-4ead-afd9-8eb595c24610">
  <img src="./docs/assets/preview.jpg" alt="Elpis Eval dashboard showing a live RAG evaluation report with five dimension scores, pass rate, and per-question results" width="100%" />
</a>

<p align="center">
  <em>Interactive evaluation report — five independent metrics, pass rate tracking, and expandable per-question evidence. <a href="https://fsiaonma.github.io/elpis-eval/demo/">Open the live demo →</a></em>
</p>

---

## Why Elpis Eval

A fluent answer can still miss the source document. Whenever you change chunking, prompts, retrieval parameters, or models, spot-checking a few questions by hand hides regressions.

**Elpis Eval** connects to your knowledge base or repository, turns your own documents into a repeatable test suite, and scores retrieval and generation side by side:

- **Deterministic metrics + LLM judge, kept separate.** Context recall, context precision, and keyword hit are computed deterministically with zero randomness. Faithfulness and answer correctness come from an LLM judge — or `EVAL_MOCK=1` for offline CI. Every signal stays visible instead of hiding behind one opaque grade.
- **Evidence-backed question banks.** Upload `.pdf`, `.md`, `.markdown`, or `.txt` files from your knowledge base. Elpis Eval extracts text (aligned with `elpis-rag`'s PDF parsing, including CJK radical normalization), generates Q&A cases with reference answers, expected keywords, and verbatim evidence excerpts, quality-checks them before saving, and lets you edit, add, or toggle any case.
- **Zero-infrastructure setup.** Runs on Node.js with plain JSON persistence under `EVAL_DATA_DIR` — no database, no Docker. Includes a bilingual (EN / 中文) Vue 3 + Element Plus dashboard.
- **Safe by default.** Local repository reads require an explicit `EVAL_ALLOWED_LOCAL_ROOTS` allowlist. API targets are guarded against SSRF. Dynamic sandbox execution stays off unless `EVAL_SANDBOX=1`. Exporting a static demo redacts API keys and internal URLs automatically.

---

## Live Demo

Explore real evaluation runs without installing anything — exported directly from Elpis Eval as a read-only static site with credentials and internal URLs redacted:

| View | Scope | Latest Result | Link |
| --- | --- | --- | --- |
| **Knowledge Bases** | 2 KBs · 7 PDFs · 48 Qs · 3 runs | Overview of configured targets and history | [Open workspace →](https://fsiaonma.github.io/elpis-eval/demo/#/view/dashboard/knowledge-bases?proj_key=workspace&key=knowledgeBases) |
| **Elpis Docs** | 5 PDFs · 20 Qs · `topK = 5` · 2 runs | **81.5%** · 16 / 20 passed · 96.5% faithfulness | [Read report →](https://fsiaonma.github.io/elpis-eval/demo/#/view/dashboard/run-report?proj_key=workspace&key=knowledgeBases&kbId=kb-elpis-docs&runId=4e1872ea-e522-4ead-afd9-8eb595c24610) |
| **ai-radar** | 2 PDFs · 28 Qs · `topK = 5` · 1 run | **83.1%** · 21 / 28 passed · 100.0% faithfulness · 96.4% correctness | [Read report →](https://fsiaonma.github.io/elpis-eval/demo/#/view/dashboard/run-report?proj_key=workspace&key=knowledgeBases&kbId=kb-e8ab3989&runId=392f16ea-2bc8-4d6e-9a0b-d83098ad17cd) |

---

## Evaluation Metrics

Against a live RAG knowledge base, each question is evaluated across three deterministic checks and two semantic LLM judges, then aggregated into a composite score:

| # | Metric | Kind | Definition |
| --- | --- | --- | --- |
| 1 | **Context Recall** | `static` | Fraction of reference evidence snippets found in the union of retrieved chunks. |
| 2 | **Context Precision** | `static` | Reciprocal rank of the first retrieved chunk containing a reference snippet (`1.0` at rank 1, `0.5` at rank 2, `0` if absent). |
| 3 | **Answer Keyword Hit** | `static` | Share of expected keywords, terms, or numbers present in the answer (whitespace- and case-insensitive). |
| 4 | **Faithfulness** | `llm judge` | Whether the generated answer stays grounded in the retrieved chunks without unsupported claims. |
| 5 | **Answer Correctness** | `llm judge` | Semantic accuracy and completeness of the generated answer compared against the reference answer. |
| — | **RAG Composite** | `composite` | Arithmetic mean of all active metrics above. Default pass threshold is **65%** (`0.65`). |

### Evaluation Modes

| Mode | Target | Description |
| --- | --- | --- |
| **Dataset** | `elpis-rag` `/api/v1` | Live RAG Q&A evaluation combining retrieval metrics and LLM judges. |
| **Artifact** | Local / GitHub repo | Structural checks on repository and context-style outputs against evidence. |
| **Task** | Agent traces | Agent execution assertions powered by Elpis `runAssertions`. |
| **Research** | Frozen snapshots | Snapshot-bound evaluations backed by fixed source records. |

---

## Workflow

```text
1. Connect ──▶ 2. Upload docs ──▶ 3. Build bank ──▶ 4. Run eval ──▶ 5. Inspect & share
```

1. **Connect** — Add an `elpis-rag` knowledge base (base URL, KB ID, API key, `topK`), or point at an authorized local folder / GitHub repository.
2. **Upload docs** — Import the PDF, Markdown, or plain text documents already indexed in your knowledge base.
3. **Build bank** — Auto-generate Q&A cases with reference answers, keywords, and verbatim evidence excerpts; edit, add, or toggle cases anytime.
4. **Run eval** — Query the live API, compute deterministic retrieval metrics, and score faithfulness and correctness via the configured LLM judge.
5. **Inspect & share** — Filter failed cases, inspect retrieved chunks, and optionally export a sanitized static report site for GitHub Pages.

---

## Quick Start

**Prerequisites:** Node.js `>= 22.12`. No database or Docker required.

```bash
git clone https://github.com/fsiaonma/elpis-eval.git
cd elpis-eval
npm install

# Configure an LLM judge (or set EVAL_MOCK=1 for offline CI)
export QWEN_API_KEY="sk-..."

npm start
```

Open **http://127.0.0.1:8081** (printed in the console on startup).

> **Model configuration:** By default, Elpis Eval uses [Alibaba Cloud DashScope](https://bailian.console.aliyun.com/) (`qwen-plus`) via `QWEN_API_KEY` or `DASHSCOPE_API_KEY`. You can override it with any OpenAI-compatible provider in `config/config.local.js` (gitignored).

### Evaluate a live `elpis-rag` knowledge base

1. Start **elpis-rag** on another port (e.g. `PORT=8080`), ingest your documents, and create an API key in its dashboard.
2. In **Elpis Eval**, open **Knowledge Bases** and add the target (base URL, knowledge base ID, API key, and `topK`).
3. Upload the matching source documents (`.pdf`, `.md`, `.txt`) to generate and review your question bank.
4. Run an evaluation with `QWEN_API_KEY` set (and `EVAL_MOCK` unset or `0`) to obtain both deterministic and LLM-judged scores.

### Analyze a local repository or GitHub URL

Local directory access is blocked unless explicitly allowed via `EVAL_ALLOWED_LOCAL_ROOTS` (separated by your OS `path.delimiter` — `:` on macOS/Linux, `;` on Windows):

```bash
export EVAL_ALLOWED_LOCAL_ROOTS="/path/to/elpis-eval/benchmarks"
npm start
```

You can then pass `/path/to/elpis-eval/benchmarks/repo-vue-mini` as a local path. GitHub URLs support public repositories by default; private repositories require git credentials configured in your environment (never stored in the data directory).

---

## Configuration

See [`.env.example`](./.env.example) for a starter template.

| Variable | Default | Description |
| --- | --- | --- |
| `IP` | `127.0.0.1` | Bind address for the HTTP server. |
| `PORT` | `8081` | Listening port for the HTTP server (set via `server.js`). |
| `EVAL_DATA_DIR` | `./data` | Root directory for JSON persistence, traces, and memory. |
| `EVAL_BENCHMARK_DIR` | `./benchmarks` | Directory containing versioned benchmark manifests. |
| `EVAL_MOCK` | unset | Set to `1` or `true` to replace LLM judge calls with a deterministic mock response (ideal for CI). |
| `QWEN_API_KEY` | — | API key for DashScope (also accepts `DASHSCOPE_API_KEY`). |
| `QWEN_LLM_MODEL` | `qwen-plus` | Default model used by the LLM judge and planner. |
| `EVAL_RAG_BASE_URL` | `http://127.0.0.1:8080` | Default base URL for live `elpis-rag` evaluation. |
| `EVAL_ALLOWED_LOCAL_ROOTS` | — | `path.delimiter`-separated list of absolute directories allowed for local analysis. |
| `EVAL_ALLOW_PRIVATE_API` | unset | Set to `1` to allow localhost / private network URLs for generic project API targets. |
| `EVAL_SANDBOX` | unset | Set to `1` to enable dynamic sandbox execution (off by default). |
| `EVAL_CLONE_TIMEOUT_MS` | `300000` | Timeout (ms) when cloning remote repositories. |
| `EVAL_MAX_FILES` | `20000` | Maximum number of files scanned per workspace. |
| `EVAL_MAX_FILE_BYTES` | `1048576` | Maximum size (bytes) of a single scanned file (1 MB). |
| `EVAL_MAX_TOTAL_BYTES` | `104857600` | Maximum total bytes scanned per workspace (100 MB). |

---

## Benchmarks & Static Demo

Five starter benchmarks live under `benchmarks/`:

| Benchmark ID | Mode | Adapter | Description |
| --- | --- | --- | --- |
| `repo-vue-mini-v1` | `artifact` | `repo` | Minimal Elpis + Vue repository fixture (stack, modules, dependencies). |
| `context-js-mini-v1` | `artifact` | `context` | Context-style artifact checks (agent presence and README description). |
| `rag-elpis-docs-v1` | `dataset` | `rag` | Live RAG quality cases requiring an indexed `elpis-rag` knowledge base. |
| `agent-tool-routing-v1` | `task` | `agent` | Agent task evaluation using Elpis trace assertion helpers. |
| `research-snapshot-v1` | `research` | `research` | Research evaluation bound to frozen source snapshot metadata. |

Run automated unit tests and built-in benchmarks (runs with `EVAL_MOCK=1` automatically):

```bash
npm test
```

### Export & publish a static demo

```bash
# 1. Export sanitized sample data from ./data to demo/data/demo-data.json
npm run demo:export

# 2. Build the landing page and read-only Vue app into dist-demo/
npm run build:demo
```

Pushing to `main` automatically builds and deploys `dist-demo/` to GitHub Pages via [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml).

---

## Scripts

| Script | Description |
| --- | --- |
| `npm start` | Build backend modules and frontend assets, then start the server. |
| `npm run dev` | Watch TypeScript modules (`tsc -w`) and restart the server via `nodemon`. |
| `npm run dev:web` | Run frontend build in development watch mode. |
| `npm run build` | Compile backend modules (`dist/`) and build frontend bundles. |
| `npm run serve` | Start `server.js` using the existing build. |
| `npm test` | Build modules and run `node --test` suites under `dist/**/*.test.js`. |
| `npm run job:analyze -- '{"projectId":"..."}'` | Run the `project-analyze` background job from the CLI. |
| `npm run job:run-eval -- '{"projectId":"..."}'` | Run the `evaluation-run` background job from the CLI. |
| `npm run demo:export` | Export redacted sample data from `data/` to `demo/data/demo-data.json`. |
| `npm run build:demo` | Build the static website and read-only demo into `dist-demo/`. |

---

## Project Layout

```text
elpis-eval/
├── app/
│   ├── adapters/               # External API adapters (elpis-rag /api/v1)
│   ├── analyzer/               # Static workspace analyzer
│   ├── benchmark/              # Versioned benchmark loader and runner
│   ├── dataset/                # Dataset generators and starter RAG cases
│   ├── domain/                 # Core domain types
│   ├── engine/                 # Deterministic assertions, RAG metrics, LLM judge
│   ├── jobs/                   # Elpis background jobs (project-analyze, evaluation-run)
│   ├── modules/eval-platform/  # NestJS controllers and services
│   ├── pages/dashboard/        # Vue 3 + Element Plus dashboard (EN / 中文)
│   ├── planner/                # Evaluation plan generator
│   ├── question-bank/          # Document parser (PDF/MD/TXT), generator, JSON store
│   ├── rag-eval/               # Knowledge base & eval run stores, report aggregation
│   ├── repo/                   # Git clone and workspace readers
│   ├── runtime/                # Runtime discovery, SSRF guard, secret redaction
│   └── store/                  # Project & evaluation JSON store
├── benchmarks/                 # 5 starter benchmark manifests and fixtures
├── config/                     # Default, production, and local (gitignored) config
├── demo/                       # Read-only demo shell and sanitized sample data
├── docs/                       # Static landing page, preview assets, architecture docs
└── scripts/                    # Demo export, static build, and test setup scripts
```

---

## Security & Data Boundaries

- **Local path allowlist:** Only directories listed in `EVAL_ALLOWED_LOCAL_ROOTS` can be read locally.
- **SSRF protection:** Generic API targets reject localhost, private IP ranges, and `.internal` metadata hosts unless `EVAL_ALLOW_PRIVATE_API=1`.
- **No hidden execution:** Dynamic sandbox execution is disabled unless `EVAL_SANDBOX=1`.
- **Secret redaction:** `redactSecrets` masks `sk-*`, `api_key`, and `Bearer` tokens; `demo:export` strips API keys and internal URLs before writing static snapshots.
- **What leaves your machine:** Only the questions, answers, retrieved chunks, and document excerpts required for question generation or LLM judging are sent to the target API and model endpoint you configure. All persistent data remains inside `EVAL_DATA_DIR`.

---

## Built on Elpis

Elpis Eval is an application built on [Elpis Framework](https://github.com/fsiaonma/elpis), reusing its server bootstrap, NestJS module scanning, async jobs, trace storage, `runAssertions`, and Vue 3 + Element Plus dashboard shell.

Related projects in the ecosystem:

- [**elpis**](https://github.com/fsiaonma/elpis) — Core runtime, agent orchestration, jobs, and UI shell.
- [**elpis-rag**](https://github.com/fsiaonma/elpis-rag) — RAG product exposing `/api/v1` chat and retrieval endpoints.
- [**elpis-repomap**](https://github.com/fsiaonma/elpis-repomap) — Evidence-backed repository onboarding reports.

See [docs/architecture.md](./docs/architecture.md) for module responsibilities, data flow, and system boundaries.

---

## License

[MIT](./package.json)
