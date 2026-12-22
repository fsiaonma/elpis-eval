# Elpis Eval · 第一阶段验收记录

2026-12-22，基于 `0377be6`，Node 22.22.0、npm 10.9.4、`@fsiaonma/elpis@2.2.0`。交付形态：本地未提交候选，版本仍为 0.1.0。未推送、部署或发布。

## 验收结论

- **A1 独立运行**：离线锁文件重装，空目录、无模型 Key，经 Elpis 原生客户端完成订单与文本分类两组导入、报告和对比。服务进程禁止出站 TCP 连接；重启时额外提供含合成占位配置的完整 `eval.defaultRagTarget`，再次评测成功，无出站尝试。根地址跳转工作台。
- **A2 证据**：框架逐规则断言覆盖计划提及、名称子串、未注册、执行中抛错、重试、技能和嵌套委派。手工合成订单 B 的失败步骤是 `steps[0]`。另用 `scripts/fixtures/offline-elpis.js` 调用已安装的 Elpis LangGraph 编排器和 Executor，脚本规划器与本机合成查单工具各跑成功、抛错两条路径。框架生成 `plan → tool → observe → plan → final`；只投影计划和工具名称/错误码并附合成回答。导入后定位 `steps[1]`，调用通过、成功失败、输出通过，得到 1 个回退。该脚本使用固定版本内部执行器，仅供测试。
- **A3 计分**：缺证与明确空值分开，失败优先，零分母为 `null`。订单 A 为 3/4，B 为 2/3，覆盖率分别为 100% 和 75%。分类为 1/2 和 2/2。无证据的旧自动任务未评。
- **A4 对比**：按 ID 配对，订单交集均为 2/3，差 0 个百分点；回退、修复、持续通过、不可比各 1。分类提升 50 个百分点。覆盖乱序、持续失败、无交集、不一致项目、套件、快照和不完整报告。
- **A5 兼容**：`project-analyze`、`evaluation-run` 通过真实 Job 启动器完成，5 个 benchmark 清单均运行到 completed（不代表每题均通过）。合成旧报告经原 API 读取前后字节一致，固定样例得分 0.70、阈值 0.65、1 次错误。旧 RAG 计分、存储、适配器及已脱敏静态数据未改。浏览器可访问 `knowledge-bases`、`kb-bank`、`kb-runs`、`run-report` 及原有查询参数。
- **A6 界面与说明**：Chrome 1366×900、375×900 验证双语、Tab/Enter、模板下载和导回、非法 JSON、样例加载、预检、长项目名、历史刷新、筛选、对比回链与 RAG 切换。官网 `/elpis-eval/` 及 hash Demo 深链重载和品牌返回通过。已修复缺失 viewport、首屏元数据过长、窄屏文件名与官网背景溢出。默认英文 README 和简体中文版互链。
- **A7 数据边界**：非法批次不产生项目或部分报告；并发写入 ID 不同，重启可读。持久化仅保留声明的元数据、规则、判定和最小证据，测试标记未进入响应、日志或静态 Demo。静态 Agent 报告仅来自合成夹具，RAG 使用已有脱敏演示文件；演示流程未观察到 fetch/XHR、非 GET 或跨站请求，未显示写入控件。

## 复验

从项目根目录执行。离线安装需要 npm 缓存完整；首次安装可用 `npm ci`。构建串行执行。

```sh
npm ci --offline --no-audit --no-fund
npm test
npm run build
npm run build:demo
node scripts/verify-agent.js
node scripts/verify-legacy.js
```

基线 9/9，最终 26/26，0 失败、0 跳过。双构建通过，保留 Vite 原有大分块警告。HTTP 验证默认占用本机 18643，可用 `VERIFY_PORT` 修改；两项验证在项目 `.elpis/` 下创建并清理独立测试数据。

浏览器回归是可选工具，不修改依赖清单。仅在隔离环境运行，会在测试服务写合成报告。使用本机 Chrome 和 Playwright 1.66.1；启动以下两个独立进程后运行第三组命令：

```sh
# 终端 1：空目录，跳过操作员本地配置
env -i PATH="$PATH" PORT=18645 EVAL_DATA_DIR="$PWD/.elpis/browser-$(date +%s)" node -e 'const p=require.resolve("./config/config.prod.js"); require.cache[p]={loaded:true,exports:{}}; require("./server.js")'

# 终端 2：只预览静态构建
node -e 'require("vite").preview({configFile:false,base:"/elpis-eval/",build:{outDir:"dist-demo"},preview:{host:"127.0.0.1",port:18646,strictPort:true}}).then(s=>s.printUrls())'

# 终端 3：已有缓存时离线装到忽略目录
npm install --offline --prefix .elpis/qa --no-save --no-package-lock --ignore-scripts --no-audit --no-fund playwright@1.66.1
NODE_PATH="$PWD/.elpis/qa/node_modules" TMPDIR="$PWD/.elpis/qa" node scripts/verify-browser.js
```

## 边界、发布与回退

- 未使用真实用户数据、在线 RAG、付费模型或生产 Agent。验证的是离线框架记录接入与固定 RAG 回归，不证明外部服务可用、模型身份或回答事实正确。只测试 Chrome，未覆盖其他浏览器、断电或网络文件系统。当前原子发布依赖本地硬链接；项目发现扫描历史，适合小批量本机使用。
- **发布前**：分别确认版本号、提交范围和发布授权；复跑上述命令，复核静态样例与 `dist-demo/`，不得用操作员数据运行 `demo:export`。`main` 推送会触发 `.github/workflows/deploy-pages.yml`，需要单独授权。本次未改依赖、工作流和版本。
- **回退**：先恢复原默认首页 `/view/dashboard/knowledge-bases?proj_key=workspace&key=knowledgeBases`、旧菜单和路由、旧静态构建及配套页面，再撤销 `EvalPlatformModule` 的 Agent 注册与相关实现，恢复旧任务生成和引擎。重新构建并复核原四路由及旧报告。保留 `EVAL_DATA_DIR/agent-eval/v1/`，不迁移或删除旧数据。若已发布，外部回退也须单独授权。

## 调度与计量

E1、E4、E5 由 GPT-6.3 Astra 独立执行。E2 调用 Grok 4.7；E3 复用同一 Grok 4.7，并行调用 Fable 5.2，展示问题由同一 Fable 上下文修复。F 首轮报告使用了项目外 `/tmp/f-verify` 做临时测试，已披露，后续测试限项目内，未擅自删除该目录。

平台未返回按模型、按波次的输入、缓存、输出 Token 或适用费率。GPT-6.3 Astra、Grok 4.7、Fable 5.2 的各项用量和预估费用均不可得，不以零替代；未把订阅或离线夹具当作计量依据。
