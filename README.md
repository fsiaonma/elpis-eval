# Elpis Eval

**Autonomous AI Product Evaluation Platform** — *Understand. Evaluate. Improve.*

Built on [Elpis Framework](https://github.com/fsiaonma/elpis).

- **Website:** [https://fsiaonma.github.io/elpis-eval/](https://fsiaonma.github.io/elpis-eval/)
- **Live Demo (read-only sample data):** [https://fsiaonma.github.io/elpis-eval/demo/](https://fsiaonma.github.io/elpis-eval/demo/)

## Quick start

```bash
npm install
export EVAL_ALLOWED_LOCAL_ROOTS="/path/to/github-workspace"
npm start
```

### Real RAG quality evaluation (elpis-rag)

1. Start **elpis-rag** on another port (e.g. `PORT=8081`), ingest the employee handbook (or matching docs), create an **API key** in the dashboard.
2. In **elpis-eval**: analyze `elpis-rag` (local path) → **Save RAG target** (base URL, KB id, API key).
3. Set **`QWEN_API_KEY`** and **`EVAL_MOCK=0`** for LLM judge (faithfulness / correctness).
4. **Run evaluation** — report shows **Structural** and **RAG quality (live API)** separately.
5. Re-**Analyze** after upgrades to refresh live dataset cases (`handbook-v1`).

Open the URL printed by the server (default `http://127.0.0.1:8081`).

### Analyze a local fixture (authorized path)

Use **Local path** with:

```text
/path/to/elpis-eval/benchmarks/repo-vue-mini
```

### Analyze GitHub

Public repos only unless you configure git credentials in the environment (never stored in the database).

## Configuration

See `.env.example`. Key variables:

- `EVAL_DATA_DIR` — persistence root
- `EVAL_ALLOWED_LOCAL_ROOTS` — `PATH`-style list of directories local analysis may read
- `EVAL_MOCK=1` — mock LLM judge for CI
- `EVAL_RAG_BASE_URL` — elpis-rag base URL for live RAG evaluation (Phase 6)
- `QWEN_API_KEY` — real judge / planner models when mock is off

## Benchmarks

Five starter benchmarks under `benchmarks/` (repo, context, rag, agent, research). Run from **Benchmark Center** in the UI or:

```bash
npm test
```

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | TSC watch + server |
| `npm run job:analyze` | CLI job: `{"projectId":"..."}` |
| `npm run job:run-eval` | CLI job: `{"projectId":"..."}` |
| `npm run demo:export` | Export sanitized sample data from `data/` to `demo/data/demo-data.json` |
| `npm run build:demo` | Build static website and read-only demo into `dist-demo/` for GitHub Pages |

## Docs

- [Architecture](./docs/architecture.md)

## License

MIT