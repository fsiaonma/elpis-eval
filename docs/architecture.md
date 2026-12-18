# Elpis Eval architecture

## Positioning

**elpis-eval** is an autonomous AI product evaluation platform built on [Elpis](https://github.com/fsiaonma/elpis). It reuses Elpis `serverStart`, Nest module scanning, Job, Trace store paths, Agent runtime (optional judges), Vue3 + Element Plus dashboard, and `runAssertions` from `@fsiaonma/elpis/nest`.

Sibling products (verified in workspace):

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

## Data flow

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

## Roadmap alignment

Phases 1–3 implemented in code: analyze, plan, cases, deterministic engine, benchmarks, dashboard entry.
Phase 4–7: deep elpis-rag live metrics, version diff UI, failure analyzer agent, export.