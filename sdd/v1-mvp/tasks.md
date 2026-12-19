# Tasks · 万物互动实验室（v1 MVP）

- [x] **T01** 初始化 SDD 三件套（`spec.md` / `plan.md` / `tasks.md`）与项目脚手架（`package.json`、`tsconfig.json`、`server.js`、`build.js`、`config/`）
- [x] **T02** 编写核心契约 `app/contracts/lab.types.ts` 与 4 个 Elpis Agent 定义（`app/agents/*.agent.ts`）
- [x] **T03** 实现安全公式求值器 `lab.formula.ts`、6 大旗舰种子库 `lab.seeds.ts` 与持久化仓库 `lab.repository.ts`
- [x] **T04** 实现 `elpis-eval` 风格 4 维自动校验与自愈服务 `lab.eval.ts`
- [x] **T05** 实现 4-Agent SSE 编排服务 `lab.orchestrator.ts` 与 REST/SSE 控制器 `lab.controller.ts`
- [x] **T06** 实现 Elpis `schemaConfig` 广场后台配置（`model/playlab/`）与 `lab.manage.controller.ts`
- [x] **T07** 实现前端 2.5D Canvas 舞台与互动渲染场景（`chicken_rabbit` / `buoyancy` / `circuit` / `traffic` / `compound` / `chibi` / `flight` / `formula_lab`）
- [x] **T08** 实现 Vue 3 主页面 `lab.vue`、样式 `lab.less` 与悬浮交互组件（HUD、Agent 流水线、读数栏、参数坞、广场、分享二维码、校验报告、拍题、Pro 弹窗）
- [x] **T09** 编写自动化测试 `scripts/test-lab.js`，执行 `npm install`、`npm run build`、`npm run test:lab`
- [x] **T10** 启动服务（端口 8031），浏览器实测 2.5D 交互、4-Agent SSE 生成与 `schemaConfig` 后台
