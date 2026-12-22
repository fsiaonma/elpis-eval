<div align="center">

# Elpis Eval

**离线对比已完成的 Agent 任务，或在线评测 RAG 知识库。**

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

## 无需模型 Key，试用 Agent 任务

使用 Node.js 22.12+，运行 `npm ci && npm start`。打开[本地工作台](http://127.0.0.1:8081)，选择 **Agent 任务**，加载 `order-support · baseline` 并运行。加载下一版本，在同一项目再次运行，选择「与 baseline 对比」。只导入一批也可以查看单次报告。`text-classification` 是不需要工具的纯输出样例（1/2 → 2/2）。

**合成订单报告：** A 通过 3/4，B 通过 2/3。B 缺少 `order-04` 的记录。在双方都能判定的三题中，两个版本均通过 2/3（变化 0 个百分点）。`order-01` 回退、`order-02` 修复、`order-03` 持续通过。不能仅根据总体通过率判断模型变差。

### 导入自己的运行记录

下载 JSON 模板，或直接粘贴一个批次。以下是单独取出的失败用例 `order-01`：

```json
{
  "schemaVersion": 1,
  "synthetic": true,
  "suite": "order-support",
  "variant": { "label": "candidate", "promptVersion": "p2" },
  "cases": [{
    "caseId": "order-01",
    "input": "查询合成订单 A 的物流状态",
    "assert": {
      "stepsCalled": ["lookup_order"],
      "stepsSucceeded": ["lookup_order"],
      "outputContainsAny": ["已发货"]
    }
  }],
  "observations": [{
    "caseId": "order-01",
    "output": "订单已发货",
    "steps": [{ "type": "tool", "name": "lookup_order", "error": { "code": "TOOL_ERROR" } }]
  }]
}
```

工具在 `steps[0]` 执行时抛错。实际调用、输出检查通过，成功检查失败。如果随后重试成功，成功检查也会通过。计划里提到工具不算调用。`stepsCalled` 和 `stepsSucceeded` 要求**每个**指定的工具或技能都满足条件，支持嵌套的 `delegation.steps`。`outputContainsAny` 按区分大小写的子串匹配，不判断事实；`outputNotEmpty: true` 拒绝空白回答。纯输出任务可省略步骤。

- **先脱敏，再导入。** 用例 ID 唯一，每题至少一条规则，观测只能引用已有 ID，且不可重复。`variant.label` 必填，`model`、`promptVersion`、`agentVersion` 是调用方自报的可选字段。非合成记录省略 `synthetic`。只接受 [v1 格式](./app/domain/agent-eval.ts)，不能直接导入任意 Trace。上限：UTF-8 文件 64 KiB、100 题、每题含子步骤 100 步、深度 4、每个输出 8192 个 UTF-16 单元。
- 空回答和空步骤数组是明确证据。缺字段或缺记录才是缺证。任一规则明确失败则该题失败；否则缺证记为「证据不足」；全部满足才通过。通过率 = 通过 /（通过 + 失败），覆盖率 =（通过 + 失败）/ 全部用例。没有可评用例时通过率为 `null`，不是 0。
- 保持项目、套件、用例输入、规则和评分器一致。按用例 ID 配对，不按顺序；只在双方可判定的交集上计算百分点变化。参见[四批合成样例](./app/domain/agent-samples.ts)。
- 浏览器本地预检，点击「运行」才将批次发往你的 Eval 服务。Elpis 2.2.0 只检查已有证据，不重放、不推理、不调用 RAG。`EVAL_DATA_DIR/agent-eval/v1/` 中的只读报告保留 ID、标签、规则期望、判定、步骤位置、错误码和输出长度，不保存输入、原始输出或参数。重评需重新提供脱敏记录。

## 在线 RAG 评测

模型回答可以很流畅，却完全漏掉源文档。每次调整切片策略、提示词、检索参数或底层模型时，靠人工抽查三五个问题往往会掩盖质量退化。

**Elpis Eval** 连接你的知识库或代码仓库，将真实文档转化为可重复执行的测试集，并排量化检索与生成质量：

- **确定性指标与大模型裁判并行，彼此独立。** 上下文召回率、上下文精确率与关键词命中由程序确定性计算，零随机性；忠实度与答案正确性由大模型裁判打分（离线 CI 可开启 `EVAL_MOCK=1`）。每个信号独立呈现，不藏在单个黑盒分数里。
- **基于源文档的题库。** 支持上传 `.pdf`、`.md`、`.markdown` 与 `.txt` 文档（PDF 文本提取与 `elpis-rag` 对齐，包含 CJK 偏旁部首码位归一化），自动生成带参考答案、预期关键词与原文证据片段的题目，入库前经过质量校验，并支持随时人工新增、编辑或开关任意题目。
- **零基础设施依赖。** 基于 Node.js 运行，评测记录与题库以 JSON 文件保存在 `EVAL_DATA_DIR` 下，无需数据库，无需 Docker。内置支持中英文切换的 Vue 3 + Element Plus 控制台。
- **本地目录授权。** 本地仓库读取必须显式配置 `EVAL_ALLOWED_LOCAL_ROOTS` 白名单；动态沙箱执行默认关闭。

---

## 在线体验

本地静态构建包含预计算的合成 Agent 对比和以下已有脱敏 RAG 样例。公开链接展示的是上次发布的版本。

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

## RAG 工作流程

```text
1. 接入目标 ──▶ 2. 上传文档 ──▶ 3. 生成题库 ──▶ 4. 发起评测 ──▶ 5. 查看与分享
```

1. **接入目标** — 填写 `elpis-rag` 知识库地址、知识库 ID、API Key 与 `topK`，或指定已授权的本地目录 / GitHub 仓库。
2. **上传文档** — 导入知识库中已入库的 PDF、Markdown 或纯文本源文档。
3. **生成题库** — 自动生成带参考答案、关键词与原文证据片段的题目，经质检入库，支持随时人工编辑、增删或启停。
4. **发起评测** — 实时请求目标接口，计算确定性检索指标，并调用配置的大模型裁判完成忠实度与正确性打分。
5. **查看** — 筛选未通过题目、展开证据排查原因。分享前需人工复核样例内容。

---

## 快速开始

**环境要求：** Node.js `>= 22.12`。无需数据库，无需 Docker。

```bash
git clone https://github.com/fsiaonma/elpis-eval.git
cd elpis-eval
npm ci
npm start
```

启动后在浏览器打开 **http://127.0.0.1:8081**（以控制台输出地址为准）。

> **仅 RAG 需要：** 出题与裁判默认使用[阿里云百炼 DashScope](https://bailian.console.aliyun.com/)（`qwen-plus`），启动前设置 `QWEN_API_KEY` 或 `DASHSCOPE_API_KEY`，也可在 `config/config.local.js` 覆盖配置。`EVAL_MOCK=1` 模拟裁判，不模拟检索服务。Agent 任务无需这些配置。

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
| `agent-tool-routing-v1` | `task` | `agent` | 旧结构冒烟测试，不是工具调用证据。 |
| `research-snapshot-v1` | `research` | `research` | 绑定冻结来源快照元数据的研究型评测。 |

运行单测、离线 HTTP 与 Elpis 接入验证、旧 Job 与基准：

```bash
npm test
node scripts/verify-agent.js
node scripts/verify-legacy.js
```

### 构建只读静态演示站

```bash
npm run build:demo
```

构建 `dist-demo/` 不读取本地运行历史。旧命令 `demo:export` 会**用本机数据覆盖 RAG 样例**，不是构建前置步骤，切勿对私有数据执行。推送至 `main` 后，[Pages 工作流](./.github/workflows/deploy-pages.yml) 会自动发布。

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
- **脱敏边界：** 旧导出器移除知识库配置中的 API Key，替换 localhost 等本机地址。它无法自动清理文档、回答、规则和任意网址中的敏感内容，需人工复核。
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
