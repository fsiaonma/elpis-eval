# Elpis Eval architecture

## Positioning

**elpis-eval** is an autonomous AI product evaluation platform built on [Elpis](https://github.com/fsiaonma/elpis). It reuses Elpis `serverStart`, Nest module scanning, Job, Trace store paths, Agent runtime (optional judges), Vue3 + Element Plus dashboard, and `runAssertions` from `@fsiaonma/elpis/nest`.

The default `/view/dashboard/workbench` separates **Agent tasks** (completed records, deterministic checks) from **RAG knowledge bases** (live retrieval and optional model judging). Neither scenario needs a dummy project of the other kind. The existing repository analysis APIs and Jobs remain separate.

## Agent evaluation v1

`app/domain/agent-eval.ts` defines a strict input allowlist, limits, report DTOs and fixed error codes. Browser preflight and server validation share `agent-import.ts`. File and compact batch limits are 64 KiB; preflight is advisory. The server validates again before publishing a report. Inputs and rule values are not model prompts. Only the four documented rule types are accepted. The input must already be redacted, including names and rule values.

`AgentEvalController` uses the standard Elpis transport and response envelope under `/api/proj/agent-eval`:

- `POST /runs` accepts `{projectName, batch}` to create a project or `{projectId, batch}` to append. It returns a completed `AgentReport`. A name is not an identifier.
- `GET /projects` returns project IDs and names. `GET /runs?projectId=…` returns summaries, newest first. `GET /runs/:runId` returns one report.
- `GET /compare?base=…&candidate=…` loads two reports and returns paired results. Mismatches are errors, not numerical deltas. Failures use fixed `CODE[:path[:reason]]` messages without input values.

`AgentEvalService` runs synchronously without Job dispatch, target resolution, profile analysis, model clients or tool execution. `evaluateAgent` calls Elpis 2.2.0 `runAssertions` per rule. Plans are not calls; a matching execution error proves a call but not success. Missing evidence cannot mask a known failure. The unit of scoring is a case, not a rule. Rates use only passed and failed cases; an empty denominator produces `null`.

`snapshotOf` hashes the scorer version and cases sorted by ID, including exact inputs and canonical rule sets. Labels, observations and timestamps do not participate. `compareAgent` requires matching project, suite, snapshot and scorer, then pairs by case ID. Only the intersection of valid verdicts contributes to the percentage-point delta. Missing evidence on either side yields a separate incomparable item.

`AgentStore` publishes one immutable JSON file per completed run under `EVAL_DATA_DIR/agent-eval/v1/`. A same-directory temporary file and an exclusive hard link prevent partial visibility and replacement. Project discovery scans completed files; there is no second index or migration. This assumes a local filesystem with hard links and small histories. The service is intended for a trusted local operator, not tenant isolation. Re-evaluation requires fresh input. The report keeps declared metadata, rule expectations, verdicts and narrow evidence, not full outputs, arguments, context, prompts or raw errors.

`scripts/build-demo.js` generates synthetic comparisons from the same production functions without opening the store. The static Vue build uses hash routes, relative assets and `demo/mock-curl.js` with GET-only responses. RAG fixtures come from the reviewed `demo/data/demo-data.json`, not the operator's data directory. Building does not require the legacy export command.

## Related products (not prerequisites for Agent tasks)

| Product | Repo path | Role |
| --- | --- | --- |
| Elpis Framework | `../elpis` | Runtime, agents, jobs, UI shell |
| elpis-repomap (`elpis-repo`) | `../elpis-repomap` | Repo onboarding / artifact reports |
| elpis-context | `../elpis-context` | Engineering knowledge with evidence |
| elpis-rag | `../elpis-rag` | RAG product; `/api/v1` chat & retrieval |

## Elpis bootstrap (verified)

```js
// index.js → dist/main.js bootstrap
serverStart(options) → NestFactory.create(AppModule.register(options))
```

Business modules: `dist/modules/**/*.module.js` (this repo: `EvalPlatformModule`).

Jobs: `dist/jobs/**/*.job.js` — `project-analyze`, `evaluation-run`.

## Core modules (elpis-eval)

| Module | Responsibility |
| --- | --- |
| `ProjectService` | Materialize workspace (clone / authorized local copy / API stub), run `analyzeWorkspace`, plan, dataset generation |
| `EvaluationService` | Execute evaluation runs & benchmarks |
| `EvalStore` | JSON persistence: projects, profiles, plans, cases, runs, reports |
| `evaluation-engine` | Deterministic assertion pipeline + report aggregation |
| `benchmark/*` | Versioned manifests under `benchmarks/` |
| `runtime/discovery` | Ready / needs configuration / static-only |
| `runtime/security` | SSRF guard, secret redaction, local path allowlist |

## Evaluation modes

1. **Dataset** — Q&A / RAG metrics (live RAG via API adapter — Phase 6).
2. **Artifact** — Repo/context-style structural outputs vs evidence.
3. **Task** — Agent traces via Elpis `runAssertions`.
4. **Research** — Snapshot-bound sources under `benchmarks/research-snapshots/`.

## Legacy project data flow

```text
User input → EvalProject → Job project-analyze → ProjectProfile
           → EvaluationPlan → EvaluationCases → Job evaluation-run
           → EvaluationResult + EvaluationReport
```

## Boundaries

- No custom agent runtime; optional LLM judge uses Elpis orchestrator when enabled.
- Sandbox execution **off** unless `EVAL_SANDBOX=1` (no false “sandbox” claims).
- Local paths require `EVAL_ALLOWED_LOCAL_ROOTS`.
- API targets use SSRF checks unless `EVAL_ALLOW_PRIVATE_API=1`.

## Compatibility

`RagEvalService` uses `KnowledgeBaseStore`, `QuestionBankStore` and `EvalRunStore` for the existing knowledge-base dashboard. The four RAG routes and their query parameters remain valid. RAG reports retain the 0.65 threshold. The independent project pipeline retains its own history and structural checks. Automatically generated trace checks without runtime evidence are marked not applicable, not counted as measured successes or failures. Legacy `stepsContain` remains available for its original loose matching semantics, not as v1 evidence.