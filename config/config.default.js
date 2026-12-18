const path = require('path');

const dataDir = process.env.EVAL_DATA_DIR || './data';
const mockMode = process.env.EVAL_MOCK === '1' || process.env.EVAL_MOCK === 'true';
const benchmarkDir = process.env.EVAL_BENCHMARK_DIR || path.join(__dirname, '../benchmarks');

const qwenApiKey = process.env.QWEN_API_KEY || process.env.DASHSCOPE_API_KEY || '';

const MockLlm = mockMode
  ? {
      async invoke() {
        return {
          content: JSON.stringify({
            score: 0.85,
            reason: 'Mock judge: output appears relevant to the question.',
            evidence: [],
            dimension: 'answer_correctness',
            confidence: 0.5,
            status: 'ok',
          }),
        };
      },
    }
  : undefined;

module.exports = {
  name: 'Elpis Eval',
  homePage: '/view/dashboard/knowledge-bases?proj_key=workspace&key=knowledgeBases',

  eval: {
    dataDir,
    mockMode,
    benchmarkDir,
    /** Local paths the server may read when user authorizes a directory. */
    allowedLocalRoots: (process.env.EVAL_ALLOWED_LOCAL_ROOTS || '')
      .split(path.delimiter)
      .map((s) => s.trim())
      .filter(Boolean),
    clone: {
      timeoutMs: Number(process.env.EVAL_CLONE_TIMEOUT_MS || 5 * 60 * 1000),
      maxFiles: Number(process.env.EVAL_MAX_FILES || 20_000),
      maxFileBytes: Number(process.env.EVAL_MAX_FILE_BYTES || 1024 * 1024),
      maxTotalBytes: Number(process.env.EVAL_MAX_TOTAL_BYTES || 100 * 1024 * 1024),
    },
    sandbox: {
      /** Dynamic code execution is disabled unless explicitly enabled. */
      enabled: process.env.EVAL_SANDBOX === '1',
    },
    rag: {
      defaultBaseUrl: process.env.EVAL_RAG_BASE_URL || 'http://127.0.0.1:8080',
    },
  },

  ai: {
    llm: {
      default: mockMode ? 'mock' : 'qwen',
      models: mockMode
        ? { mock: { use: MockLlm } }
        : {
            qwen: {
              provider: 'openai-compatible',
              baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
              model: process.env.QWEN_LLM_MODEL || 'qwen-plus',
              apiKey: qwenApiKey,
            },
          },
    },
    store: {
      trace: `${dataDir}/elpis-trace`,
      memory: { path: `${dataDir}/elpis-memory` },
    },
  },
};