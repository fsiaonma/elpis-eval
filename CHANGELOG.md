# Changelog

## Unreleased — Agent evaluation workbench

- Added offline Agent batch validation, per-rule evidence, read-only history and case-level comparisons using `@fsiaonma/elpis` 2.2.0. No model key or RAG target required.
- Added a bilingual workbench, two synthetic sample suites, a downloadable template and precomputed comparisons in the read-only static demo.
- Preserved existing RAG links, scoring, stored reports and Jobs. Legacy generated trace checks are unassessed when execution evidence is absent.
- Agent reports use `EVAL_DATA_DIR/agent-eval/v1/`; no migration, version bump or deployment is part of this change.

## 0.1.0 — 2025-12-18

### Added

- Elpis Eval platform scaffold on `@fsiaonma/elpis` 2.1.x
- Project analyzer (static workspace scan + capability detection)
- Evaluation planner, case generator, deterministic evaluation engine
- Jobs: `project-analyze`, `evaluation-run`
- Benchmark repository (5 manifests + repo mini fixture)
- Dashboard: home, benchmark center
- Automated tests for analyzer and repo benchmark