# 第一阶段 · 技术方案与实施节奏

[产品规格](spec.md) · [负责人、写入范围与验收任务](tasks.md)

状态：已按 E1–E5 执行。下文保留原设计，落地细节以 [v1 冻结契约](contract.md) 和[验收记录](acceptance.md) 为准。

## 1. 架构选择

保留 Elpis 启动、Nest 模块、现有 JSON 存储方式和 Vue 控制台。工作台并列展示「Agent 任务」和「RAG 知识库」。共用用例标识、规则、报告摘要与展示规范，**不同场景独立取证和计分**。不要求新用户创建空知识库或伪造仓库分析结果。

- **Agent 路径**：本地 JSON → 严格校验和规范化 → 逐例取 `output`、`steps` → Elpis 断言 → 任务报告 → 快照对比。通过 `EvalPlatformModule` 挂载，既不进入 `EvaluationService.ragTargetOf`，也不读取默认模型配置或运行外部工具。
- **旧路径**：保留 `EvaluationService` / `evaluation-run`、`RagEvalService` / `EvalRunStore`、项目分析和 benchmark。已有结构检查继续按原语义展示。旧项目自动生成的任务若无运行证据，明确标为未评，不能展示成新任务实测。
- **演进方式**：复用框架 `runAssertions`；先提取纯规则映射与计分函数，再接入业务服务。新报告用带 `kind` 和 `schemaVersion` 的独立类型，禁止在新路径硬塞 `knowledgeBaseId`、`topK`、`ragQualityScore` 或虚构 `ProjectProfile`。工作台用轻量摘要读取各场景，不重写历史报告格式。

## 2. 先冻结一份最小输入

以下为单次运行的合成示例。第二次评测沿用同一套 `cases`，只换 `variant` 与 `observations`。操作员在本机新建或选择项目，`projectId`、`runId`、时间与快照标识由服务端生成。

```json
{
  "schemaVersion": 1,
  "suite": "order-support",
  "variant": { "label": "baseline", "model": "example-model", "promptVersion": "p1", "agentVersion": "a1" },
  "cases": [
    {
      "caseId": "order-01",
      "input": "查询合成订单 A 的物流状态",
      "assert": {
        "stepsCalled": ["lookup_order"],
        "stepsSucceeded": ["lookup_order"],
        "outputContainsAny": ["已发货"]
      }
    }
  ],
  "observations": [
    {
      "caseId": "order-01",
      "output": "订单 A 已发货",
      "steps": [{ "type": "tool", "name": "lookup_order" }]
    }
  ]
}
```

- `variant.label` 必填，其余版本信息可选，缺失显示「未提供」。标签是调用方声明，不验证模型身份。任务输入用于配对，不发送给模型。
- `cases` 非空、ID 唯一、每题至少一条有效规则。`observations` 可缺题，不允许重复、未知 ID 或悬空引用。输入不合法整批拒绝，返回字段位置和固定原因，不落半份报告。
- 允许规范化的 `tool`、`skill`、`delegation.steps`、`plan` 步骤。工具失败保留 `error.code`，不保留参数和原始错误。未知结构不得自动当作成功。E1 确认兼容的 Elpis 导出样例、必要字段与限制；为总字节数、题数、单题步数、输出长度和递归深度提供上限及边界测试。
- 文件在本机解析预检，服务端再次校验。原始输出仅供本次评分，长期保存规则快照标识、版本信息、逐项判定、必要定位和脱敏摘要。重评要求重新提供原始观测；历史报告只读。默认不上传或导出原始 Trace。

## 3. 评分和对比契约

1. 逐条调用 `runAssertions`，保留每条结果，避免首个失败掩盖其他检查。`stepsCalled` 要求每个指定名称都实际调用过，执行中 `TOOL_ERROR` / `SKILL_ERROR` 算已调用；`stepsSucceeded` 要求每个名称至少成功一次。计划文本、未注册工具和名称子串都不能冒充调用。支持子委派与失败后重试。
2. 规则只检查所需字段。`output: ""` 是有证据的空回答，`steps: []` 是明确没有调用；缺字段或缺记录表示证据不足。任一规则明确失败则该题失败；无失败但有缺失则为 `insufficient_data`；全通过才是 `passed`。规则不支持、配置错误、引擎异常单独报错，禁止当业务失败。
3. 通过率 = 通过 /（通过 + 失败），覆盖率 =（通过 + 失败）/ 套件用例数。分母为零返回 `null`。报告保存分子、分母和规则明细，汇总不能按规则数量给某题额外权重。耗时和费用不是本期评分项。
4. 快照按稳定 `caseId` 规范化用例输入、规则和评分器版本；不包含版本标签或运行结果。只有同项目、同套件、同快照的完成报告可对比。不一致时给出原因，禁止直接相减。仅在双方有效的交集重算通过率和百分点差；另一方证据不足者单列。按题列出回退、修复、持续失败和持续通过。

## 4. 服务、页面和兼容性

- 拟用 `/api/proj/agent-eval`，遵循现有 `$curl` 响应包装。`POST /runs` 评测校验后的单批数据，返回项目与报告标识；`GET /runs?projectId=…` 读历史；`GET /runs/:runId` 读报告；`GET /compare?base=…&candidate=…` 只读比较。项目首次创建及后续选择的请求字段、列表发现方式由 E1 冻结。小批次本地同步执行，不引入第二套任务队列。
- 新数据位于 `EVAL_DATA_DIR/agent-eval/v1/`，与原有项目、知识库、报告目录隔离。服务端生成 ID 并校验归属，原子写入；并发、重启、失败不得覆盖已有记录。静态演示只打包审核过的样例。
- 工作台 → Agent 任务 → 载入样例或本地导入 → 预检 → 运行 → 报告 → 选择基线 → 差异。旧 `knowledge-bases`、`kb-bank`、`kb-runs`、`run-report` 及原查询参数保留。`server.js`、`config/config.default.js`、`model/eval/model.js`、Dashboard 路由和 `demo/main.js` 不能只改一处。
- 先让新路由可直达，验收后再切默认首页。Demo 保持只读，只切换样例和查看预计算报告，不出现会写入的控件。真实、合成和模拟结果分别标注。英文 README 默认、中文互链，示例带预期结果和失败解释。

## 5. 实施顺序与停止条件

1. **E0 规划 → E1 契约**：确认本方案后，主管先锁定 JSON、响应、样例、文件责任和兼容基线。未冻结前不并行修改代码。
2. **E2 最小闭环**：Grok 完成评分，主管同步实现导入与历史。先验证「无 RAG、无 Key、无网络调用」的单份报告。失败则停在此处，不启动高成本 UI 工作。
3. **E3 并行交付**：Grok 完成双版本对比及兼容用例；Fable 基于冻结样例完成工作台、报告与差异页。主管对接 API、静态数据和路由。交付依赖及允许写入的文件见[任务板](tasks.md)。
4. **E4 集成验收**：复跑旧路径、全新数据目录、静态演示、双语与移动端。先用合成样例，再用一份由 Elpis 2.2.0 离线测试应用产生且已脱敏的执行记录验证可接入性。没有后者时只报告合成验证，不称真实接入通过。
5. **E5 发布准备**：官网与双语 README 以实际验收结果为准。`main` 推送会触发 `.github/workflows/deploy-pages.yml` 自动部署，未授权前禁止推送。只交付候选版本、验证清单与待确认事项。

**回退**：先恢复旧入口和静态演示，再撤销新增模块注册；保留新目录供排查，不迁移、不删除旧 JSON。发现旧报告不可读、分母错误、未授权外部调用或演示夹带本机数据时停止交付。以后再评估在线适配器和 Observe 对接，不作为本期完成条件。
