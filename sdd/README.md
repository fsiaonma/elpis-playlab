# SDD · 万物互联实验室（Elpis Playlab）

沿用 Elpis 仓库约定：**`spec → plan → tasks → implement`**。目录名固定为 `sdd/`，写代码只发生在 `implement` 阶段。

```text
spec       做成什么样 · 稳定面 / 边界 / 禁止 / 验收
plan       准备怎么做 · 架构 / 决策 / 目录 / 降级
tasks      按什么顺序 · 每条任务带可验证完成标准
implement  钉住三件套 + 当前任务，再动代码
```

## 阶段索引

| 阶段 | 目录 | 目标 | 状态 |
|------|------|------|------|
| v1 MVP | [v1-mvp/](./v1-mvp/) | 2.5D 互动实验台 + 4 Agent SSE 生成管道 + `elpis-eval` 自动校验/自愈 + 6 大旗舰模板 & 通用公式台 + 广场/分享 + `schemaConfig` 后台 | 已完成（T01–T10） |
| 框架升级 | [Elpis 2.2.0](./upgrade-elpis-2.2.0/) | 切换至 npm 正式包 | [任务记录](./upgrade-elpis-2.2.0/tasks.md) |
| v2 商业化与裂变 | `v2-growth/`（待建） | 真实微信/支付宝订阅（¥19.9/月、¥99/年）、多模态 OCR 拍题直出、家长错题本收藏夹、分享卡片生成 | 规划中 |

> 约定：当临时想法与 `spec.md` / `plan.md` 冲突时，以本目录文档为准；要改先改文档再改代码。
