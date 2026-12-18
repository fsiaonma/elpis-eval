<div align="center">

# Elpis Eval

**用证据量化 AI 产品质量。**  
*Understand. Evaluate. Improve.*

[![License: MIT](https://img.shields.io/badge/License-MIT-2ec4b6.svg)](./package.json)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.12-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Built on Elpis](https://img.shields.io/badge/Built%20on-Elpis-5ee6ff.svg)](https://github.com/fsiaonma/elpis)
[![Live Demo](https://img.shields.io/badge/Demo-GitHub%20Pages-c79bf2.svg)](https://fsiaonma.github.io/elpis-eval/demo/)

[English](./README.md) | **简体中文**

[官网](https://fsiaonma.github.io/elpis-eval/) · [在线体验](https://fsiaonma.github.io/elpis-eval/demo/) · [架构文档](./docs/architecture.md) · [更新日志](./CHANGELOG.md)

</div>

<br />

<a href="https://fsiaonma.github.io/elpis-eval/demo/#/view/dashboard/run-report?proj_key=workspace&key=knowledgeBases&kbId=kb-elpis-docs&runId=4e1872ea-e522-4ead-afd9-8eb595c24610">
  <img src="./docs/assets/preview.jpg" alt="Elpis Eval 评测报告界面：展示五项独立指标、通过率以及逐题检索与回答详情" width="100%" />
</a>

<p align="center">
  <em>交互式评测报告 — 五项独立指标、通过率追踪与可展开的逐题原文证据。<a href="https://fsiaonma.github.io/elpis-eval/demo/">打开在线体验 →</a></em>
</p>

---

## 为什么做 Elpis Eval

模型回答可以很流畅，却完全漏掉源文档。每次调整切片策略、提示词、检索参数或底层模型时，靠人工抽查三五个问题往往会掩盖质量退化。

**Elpis Eval** 连接你的知识库或代码仓库，将真实文档转化为可重复执行的测试集，并排量化检索与生成质量：

- **确定性指标与大模型裁判并行，彼此独立。** 上下文召回率、上下文精确率与关键词命中由程序确定性计算，零随机性；忠实度与答案正确性由大模型裁判打分（离线 CI 可开启 `EVAL_MOCK=1`）。每个信号独立呈现，不藏在单个黑盒分数里。
- **基于源文档的题库。** 支持上传 `.pdf`、`.md`、`.markdown` 与 `.txt` 文档（PDF 文本提取与 `elpis-rag` 对齐，包含 CJK 偏旁部首码位归一化），自动生成带参考答案、预期关键词与原文证据片段的题目，入库前经过质量校验，并支持随时人工新增、编辑或开关任意题目。
- **零基础设施依赖。** 基于 Node.js 运行，评测记录与题库以 JSON 文件保存在 `EVAL_DATA_DIR` 下，无需数据库，无需 Docker。内置支持中英文切换的 Vue 3 + Element Plus 控制台。
- **默认安全可控。** 本地目录读取必须显式配置 `EVAL_ALLOWED_LOCAL_ROOTS` 白名单；通用 API 目标经过 SSRF 校验；动态沙箱执行默认关闭，除非显式设置 `EVAL_SANDBOX=1`；导出静态演示站时自动脱敏 API Key 与内部地址。

---

## 在线体验

无需安装即可浏览真实评测结果 — 以下只读静态站由 Elpis Eval 直接导出，已自动脱敏凭据与内部地址：

| 页面 | 样例规模 | 最新结果 | 入口 |
| --- | --- | --- | --- |
| **知识库总览** | 2 个知识库 · 7 份 PDF · 48 题 · 3 次评测 | 查看已配置目标与历史记录 | [打开工作台 →](https://fsiaonma.github.io/elpis-eval/demo/#/view/dashboard/knowledge-bases?proj_key=workspace&key=knowledgeBases) |
| **Elpis 官方文档** | 5 份 PDF · 20 题 · `topK = 5` · 2 次评测 | **81.5%** · 16 / 20 通过 · 忠实度 96.5% | [阅读报告 →](https://fsiaonma.github.io/elpis-eval/demo/#/view/dashboard/run-report?proj_key=workspace&key=knowledgeBases&kbId=kb-elpis-docs&runId=4e1872ea-e522-4ead-afd9-8eb595c24610) |
| **ai-radar** | 2 份 PDF · 28 题 · `topK = 5` · 1 次评测 | **83.1%** · 21 / 28 通过 · 忠实度 100.0% · 正确性 96.4% | [阅读报告 →](https://fsiaonma.github.io/elpis-eval/demo/#/view/dashboard/run-report?proj_key=workspace&key=knowledgeBases&kbId=kb-e8ab3989&runId=392f16ea-2bc8-4d6e-9a0b-d83098ad17cd) |

---

## 评测指标

针对在线 RAG 知识库，每道题会经过三项确定性检查与两项语义大模型裁判，并汇总为综合得分：

| # | 指标 | 类型 | 说明 |
| --- | --- | --- | --- |
| 1 | **上下文召回率（Context Recall）** | `static` | 参考证据片段出现在所有召回文本并集中的比例。 |
| 2 | **上下文精确率（Context Precision）** | `static` | 首个包含参考证据片段的召回结果的倒数排名（第 1 名 `1.0`，第 2 名 `0.5`，未命中 `0`）。 |
| 3 | **答案关键词命中（Answer Keyword Hit）** | `static` | 预期关键词、术语或关键数值出现在最终回答中的比例（忽略大小写与空白符差异）。 |
| 4 | **忠实度（Faithfulness）** | `llm judge` | 评估生成回答是否严格基于召回片段，而未编造缺乏依据的内容。 |
| 5 | **答案正确性（Answer Correctness）** | `llm judge` | 对比生成回答与参考答案，评估语义是否准确、要点是否完整。 |
| — | **综合得分（RAG Composite）** | `composite` | 上述所有已启用指标的算术平均值。默认通过阈值为 **65%**（`0.65`）。 |

### 四种评测模式

| 模式 | 目标 | 说明 |
| --- | --- | --- |
| **Dataset（数据集）** | `elpis-rag` `/api/v1` | 对接在线 RAG 接口，结合检索指标与大模型裁判进行问答评测。 |
| **Artifact（产物）** | 本地 / GitHub 仓库 | 对仓库与知识档案类结构化产物及证据进行核验。 |
| **Task（任务）** | Agent 轨迹 | 基于 Elpis `runAssertions` 的 Agent 执行轨迹断言。 |
| **Research（研究）** | 冻结快照 | 绑定固定来源快照记录的研究型评测。 |

---

## 工作流程

```text
1. 接入目标 ──▶ 2. 上传文档 ──▶ 3. 生成题库 ──▶ 4. 发起评测 ──▶ 5. 查看与分享
```

1. **接入目标** — 填写 `elpis-rag` 知识库地址、知识库 ID、API Key 与 `topK`，或指定已授权的本地目录 / GitHub 仓库。
2. **上传文档** — 导入知识库中已入库的 PDF、Markdown 或纯文本源文档。
3. **生成题库** — 自动生成带参考答案、关键词与原文证据片段的题目，经质检入库，支持随时人工编辑、增删或启停。
4. **发起评测** — 实时请求目标接口，计算确定性检索指标，并调用配置的大模型裁判完成忠实度与正确性打分。
5. **查看与分享** — 筛选未通过题目、展开召回片段排查原因，并可一键导出脱敏后的静态演示站发布到 GitHub Pages。

---

## 快速开始

**环境要求：** Node.js `>= 22.12`。无需数据库，无需 Docker。

```bash
git clone https://github.com/fsiaonma/elpis-eval.git
cd elpis-eval
npm install

# 配置大模型裁判（离线 CI 可设 EVAL_MOCK=1）
export QWEN_API_KEY="sk-..."

npm start
```

启动后在浏览器打开 **http://127.0.0.1:8081**（以控制台输出地址为准）。

> **模型配置：** 默认使用[阿里云百炼 DashScope](https://bailian.console.aliyun.com/)（`qwen-plus`），读取 `QWEN_API_KEY` 或 `DASHSCOPE_API_KEY`。如需切换为其他兼容 OpenAI 接口的模型服务，可在 `config/config.local.js`（已加入 `.gitignore`）中覆盖配置。

### 评测在线 `elpis-rag` 知识库

1. 在另一端口（例如 `PORT=8080`）启动 **elpis-rag**，导入文档并在其控制台创建 API Key。
2. 在 **Elpis Eval** 中进入**知识库**页面，添加目标连接（Base URL、知识库 ID、API Key 与 `topK`）。
3. 上传对应的源文档（`.pdf`、`.md`、`.txt`），生成并审阅题库。
4. 配置好 `QWEN_API_KEY`（确保未开启 `EVAL_MOCK` 或设为 `0`）后发起评测，即可获得确定性指标与大模型裁判评分。

### 分析本地仓库或 GitHub 地址

本地目录读取默认禁止，需通过 `EVAL_ALLOWED_LOCAL_ROOTS` 显式授权（使用系统 `path.delimiter` 分隔：macOS / Linux 为 `:`，Windows 为 `;`）：

```bash
export EVAL_ALLOWED_LOCAL_ROOTS="/path/to/elpis-eval/benchmarks"
npm start
```

随后可将 `/path/to/elpis-eval/benchmarks/repo-vue-mini` 作为本地路径输入。GitHub 地址默认支持公开仓库；私有仓库需在运行环境中提前配置 git 凭据（凭据不会写入数据目录）。

---

## 配置项

模板见 [`.env.example`](./.env.example)。

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `IP` | `127.0.0.1` | HTTP 服务监听地址。 |
| `PORT` | `8081` | HTTP 服务监听端口（由 `server.js` 设置默认）。 |
| `EVAL_DATA_DIR` | `./data` | JSON 持久化、Trace 与 Memory 存储根目录。 |
| `EVAL_BENCHMARK_DIR` | `./benchmarks` | 版本化基准清单所在目录。 |
| `EVAL_MOCK` | 未设置 | 设为 `1` 或 `true` 时使用固定 Mock 响应替代大模型裁判调用（适合 CI）。 |
| `QWEN_API_KEY` | — | DashScope API Key（同样支持 `DASHSCOPE_API_KEY`）。 |
| `QWEN_LLM_MODEL` | `qwen-plus` | 大模型裁判与规划器默认使用的模型。 |
| `EVAL_RAG_BASE_URL` | `http://127.0.0.1:8080` | 在线 `elpis-rag` 评测的默认服务地址。 |
| `EVAL_ALLOWED_LOCAL_ROOTS` | — | 允许本地分析的绝对路径白名单（按 `path.delimiter` 分隔）。 |
| `EVAL_ALLOW_PRIVATE_API` | 未设置 | 设为 `1` 允许通用项目 API 目标访问本机或内网地址。 |
| `EVAL_SANDBOX` | 未设置 | 设为 `1` 启用动态沙箱执行（默认关闭）。 |
| `EVAL_CLONE_TIMEOUT_MS` | `300000` | 克隆远程仓库的超时时间（毫秒）。 |
| `EVAL_MAX_FILES` | `20000` | 单次工作区扫描的最大文件数。 |
| `EVAL_MAX_FILE_BYTES` | `1048576` | 单文件最大扫描字节数（1 MB）。 |
| `EVAL_MAX_TOTAL_BYTES` | `104857600` | 单次工作区扫描的总字节上限（100 MB）。 |

---

## 内置基准与静态演示站

`benchmarks/` 目录下内置五套起步基准：

| 基准 ID | 模式 | 适配器 | 说明 |
| --- | --- | --- | --- |
| `repo-vue-mini-v1` | `artifact` | `repo` | 最小 Elpis + Vue 仓库样例（技术栈、模块与依赖检查）。 |
| `context-js-mini-v1` | `artifact` | `context` | 知识档案类产物检查（Agent 存在性与 README 描述校验）。 |
| `rag-elpis-docs-v1` | `dataset` | `rag` | 在线 RAG 质量样例，需配合已入库的 `elpis-rag` 知识库。 |
| `agent-tool-routing-v1` | `task` | `agent` | 基于 Elpis 轨迹断言工具的 Agent 任务评测。 |
| `research-snapshot-v1` | `research` | `research` | 绑定冻结来源快照元数据的研究型评测。 |

运行单元测试与内置基准（自动在 `EVAL_MOCK=1` 下执行）：

```bash
npm test
```

### 导出并发布静态演示站

```bash
# 1. 从 ./data 导出脱敏后的样例数据到 demo/data/demo-data.json
npm run demo:export

# 2. 构建静态官网与只读 Vue 演示站到 dist-demo/
npm run build:demo
```

推送至 `main` 分支后，[`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml) 会自动构建并将 `dist-demo/` 部署到 GitHub Pages。

---

## 常用脚本

| 脚本 | 说明 |
| --- | --- |
| `npm start` | 构建后端模块与前端资源并启动服务。 |
| `npm run dev` | 监听 TypeScript 编译（`tsc -w`）并通过 `nodemon` 自动重启服务。 |
| `npm run dev:web` | 以开发监听模式构建前端页面。 |
| `npm run build` | 编译后端模块（`dist/`）并打包前端资源。 |
| `npm run serve` | 基于已有构建产物启动 `server.js`。 |
| `npm test` | 构建模块并运行 `dist/**/*.test.js` 下的测试。 |
| `npm run job:analyze -- '{"projectId":"..."}'` | 从命令行触发 `project-analyze` 后台任务。 |
| `npm run job:run-eval -- '{"projectId":"..."}'` | 从命令行触发 `evaluation-run` 后台任务。 |
| `npm run demo:export` | 从 `data/` 导出脱敏样例数据到 `demo/data/demo-data.json`。 |
| `npm run build:demo` | 构建静态官网与只读演示站到 `dist-demo/`。 |

---

## 目录结构

```text
elpis-eval/
├── app/
│   ├── adapters/               # 外部接口适配器（elpis-rag /api/v1）
│   ├── analyzer/               # 静态工作区分析器
│   ├── benchmark/              # 版本化基准加载与执行器
│   ├── dataset/                # 数据集生成器与内置 RAG 用例
│   ├── domain/                 # 核心领域类型定义
│   ├── engine/                 # 确定性断言、RAG 指标与大模型裁判
│   ├── jobs/                   # Elpis 后台任务（project-analyze、evaluation-run）
│   ├── modules/eval-platform/  # NestJS 控制器与业务服务
│   ├── pages/dashboard/        # Vue 3 + Element Plus 控制台（支持中英文）
│   ├── planner/                # 评测计划生成器
│   ├── question-bank/          # 文档解析（PDF/MD/TXT）、题库生成与 JSON 存储
│   ├── rag-eval/               # 知识库与评测记录存储、报告聚合
│   ├── repo/                   # Git 克隆与工作区读取
│   ├── runtime/                # 运行时探测、SSRF 防护与密钥脱敏
│   └── store/                  # 项目与评测 JSON 存储
├── benchmarks/                 # 5 套起步基准清单与样例
├── config/                     # 默认配置、生产配置与本地配置（不进 git）
├── demo/                       # 只读演示站入口与脱敏样例数据
├── docs/                       # 静态官网、预览图与架构文档
└── scripts/                    # 演示数据导出、静态构建与测试初始化脚本
```

---

## 安全与数据边界

- **本地路径白名单：** 仅 `EVAL_ALLOWED_LOCAL_ROOTS` 中列出的目录允许被本地读取。
- **SSRF 防护：** 通用 API 目标默认拒绝 localhost、私网 IP 段及 `.internal` 元数据地址，除非显式设置 `EVAL_ALLOW_PRIVATE_API=1`。
- **默认不执行目标代码：** 动态沙箱执行默认关闭，除非显式设置 `EVAL_SANDBOX=1`。
- **密钥脱敏：** `redactSecrets` 会遮蔽 `sk-*`、`api_key` 与 `Bearer` 令牌；`demo:export` 在生成静态快照时会自动移除 API Key 与内部地址。
- **数据外发边界：** 仅生成题目或裁判打分所需的问题、回答、召回片段与文档摘录会发送至你配置的目标接口和模型服务；所有持久化数据均保留在 `EVAL_DATA_DIR` 内。

---

## 基于 Elpis 构建

Elpis Eval 是构建在 [Elpis Framework](https://github.com/fsiaonma/elpis) 之上的应用仓库，复用了框架的启动器、NestJS 模块扫描、异步 Job、Trace 存储、`runAssertions` 以及 Vue 3 + Element Plus 控制台底座。

生态相关项目：

- [**elpis**](https://github.com/fsiaonma/elpis) — 核心运行时、Agent 编排、异步任务与 UI 框架。
- [**elpis-rag**](https://github.com/fsiaonma/elpis-rag) — 提供 `/api/v1` 对话与检索接口的 RAG 产品。
- [**elpis-repomap**](https://github.com/fsiaonma/elpis-repomap) — 带代码行级证据的仓库导览报告工具。

更多模块职责、数据流与边界说明请见 [docs/architecture.md](./docs/architecture.md)。

---

## 开源协议

[MIT](./package.json)
