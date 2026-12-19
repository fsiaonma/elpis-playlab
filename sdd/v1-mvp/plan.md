# Plan · 万物互动实验室（v1 MVP）

## 1. 技术架构总览

基于 `@fsiaonma/elpis`（NestJS + Vue 3 + Vite + `schemaConfig`），默认端口 `8031`：

```text
Browser (Vue 3 + High-DPI 2.5D Canvas)
  ├── /view/lab        主实验台（全屏 2.5D 舞台 + 悬浮 HUD + 参数坞 + 广场/分享/拍题）
  └── /view/dashboard  Elpis 原生 schema-view 广场后台（model/playlab）
          │
          │  SSE: POST /api/lab/generate/stream
          │  REST: /api/lab/* & /api/lab/manage/*
          ▼
Elpis Server (NestJS, port 8031)
  ├── LabOrchestratorService   4-Agent 编排（decomposer → designer → builder → verifier + repair）
  ├── LabEvalService           4-维自动校验 + 自愈引擎（复用 elpis-eval Rubric 思路）
  ├── LabFormulaService        零 eval 白名单安全数学表达式求值器
  ├── LabRepository            JSON 文件持久化（data/experiments/*.json）+ 内存缓存 + 6 大种子
  └── LabManageController      适配 Elpis schema-view 约定的 CRUD 接口
```

## 2. 关键架构决策

### 2.1 为什么用「强类型模板族 + 通用公式台」而不是让 LLM 裸写 HTML/JS？
- **稳定性**：裸写代码在直播间极易出现黑屏、语法错误、滑块不联动或物理爆炸。
- **质感**：2.5D 等轴/斜投影、光影、弹簧物理、粒子系统需要精细手调，模板族保证 3 秒炸场观感。
- **泛化性**：LLM 负责理解概念、挑选模板、填参数、定挑战、写自定义公式（`formula_lab`），既稳又能覆盖“万物”。
- **可校验性**：结构化 `ExperimentSpec` 让 `LabEvalService` 能在毫秒级做全量边界扫参校验。

### 2.2 `elpis-eval` 风格自动校验（4 维 Rubric）
总分 100 分，每项 25 分，`< 80` 或存在 `blocker` 触发 Auto-Repair：
1. `schema_integrity`：id/title/template/controls/readouts 完整且合法。
2. `param_bounds`：`min < max`、`step > 0`、`defaultValue ∈ [min, max]`、无 NaN/Infinity。
3. `engine_invariants`：对 `min` / `default` / `max` 状态进行试跑，校验所有读数有限且至少一项关键读数随参数变化。
4. `playability_budget`：控件 1~6 个、读数 2~5 个、提示文案精简（无大段文字）。

### 2.3 视觉与交互设计
- **美学方向**：温暖精致的「博物馆级 2.5D 实体实验台」——浅暖米灰/柔光画室桌面，带细腻点阵坐标与 2.5D 立体底座投影，每个学科拥有克制而鲜明的主题强调色（数学暖琥珀、物理晴空蓝、交通活力珊瑚、经济翡翠绿、历史朱砂墨）。
- **无聊天框**：Agent 协作进度以顶部/左上角紧凑的 4 节点胶囊流水线呈现，生成完成自动收敛为右上角可点击查看的「校验 100 分」微徽章。

### 2.4 降级策略
- 无 `LLM_API_KEY`、接口超时（5s）或返回非 JSON：自动降级为本地关键词/数值解析器（支持直接从“35 头 94 脚”等题干提取参数），确保 100% 可演示。
- 拍题上传：支持图片本地预览；未配置多模态 Key 时弹出清晰提示，保留题干输入框与一键填入示例题。

## 3. 目录结构

```text
elpis-playlab/
├── server.js / build.js / package.json / tsconfig.json
├── config/
│   ├── config.default.js
│   └── config.local.example.js
├── model/playlab/
│   ├── model.js
│   └── project/studio.js
├── sdd/
│   ├── README.md
│   └── v1-mvp/{spec.md, plan.md, tasks.md}
├── app/
│   ├── contracts/lab.types.ts
│   ├── agents/{decomposer,designer,builder,verifier}.agent.ts
│   ├── modules/lab/
│   │   ├── lab.module.ts
│   │   ├── lab.controller.ts
│   │   ├── lab.manage.controller.ts
│   │   ├── lab.orchestrator.ts
│   │   ├── lab.eval.ts
│   │   ├── lab.formula.ts
│   │   ├── lab.seeds.ts
│   │   └── lab.repository.ts
│   └── pages/lab/
│       ├── entry.lab.js
│       ├── lab.vue
│       ├── styles/lab.less
│       ├── engine/
│       │   ├── simulation.js
│       │   ├── stage.js
│       │   ├── draw-utils.js
│       │   └── scenes/{chicken-rabbit,buoyancy,circuit,traffic,compound,chibi,formula-lab}.js
│       └── components/
│           ├── TopHud.vue
│           ├── AgentPipeline.vue
│           ├── ReadoutBar.vue
│           ├── ControlDock.vue
│           ├── PlazaDrawer.vue
│           ├── ShareModal.vue
│           ├── EvalModal.vue
│           ├── PhotoModal.vue
│           └── ProModal.vue
└── scripts/test-lab.js
```
