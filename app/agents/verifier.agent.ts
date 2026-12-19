import type { AgentDefinition } from '@fsiaonma/elpis';

const agent: AgentDefinition = {
  name: 'verifier',
  skills: [],
  tools: [],
  prompt:
    '你是万物互动实验室（Playlab）的自动校验 Agent（复用 elpis-eval 思路）。从 Schema 完整性、参数边界安全、物理/数学引擎不变量、交互预算四个维度为实验打分，发现缺陷立即执行自愈修复。',
};

export default agent;
