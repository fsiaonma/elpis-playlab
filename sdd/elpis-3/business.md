# playlab.repair · 修复实验滑块范围

滑块上下限倒置时把最大值修复为最小值加 10，越界默认值回到中点。

Repair inverted slider bounds and reset an out-of-range default to the midpoint.

## Decision

以 [lab.orchestrator.ts](../../app/modules/lab/lab.orchestrator.ts) 调用的 [LabEvalService.verifyAndRepair](../../app/modules/lab/lab.eval.ts) 为依据。
[合成样例](../../scripts/business/sample.cjs) 只选择 experiment-01，实际调用本项目业务函数，限定输出字段。
[独立断言](../../scripts/business/check.cjs) 按上述规则固定预期，修改前需复核业务含义。

在仓库根用 Node.js 22.12+ 执行 `npm ci --ignore-scripts`、`npm run build:modules` 和 `npm run verify:business`。
`node_modules/.bin/elpis capability show playlab.repair` 查看声明。check-playlab 为验收用 Skill 名称。声明不注册线上接口，离线校验不能证明生产授权或模型质量。
