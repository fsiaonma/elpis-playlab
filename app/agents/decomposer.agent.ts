import type { AgentDefinition } from '@fsiaonma/elpis';

const agent: AgentDefinition = {
  name: 'decomposer',
  skills: [],
  tools: [],
  prompt:
    '你是万物互动实验室（Playlab）的拆解 Agent。把用户输入的一句话课本概念、作业题或生活现象，拆解为学科、年级、核心变量、关键数值，并匹配最合适的 2.5D 实验模板族。绝不输出长篇答案。',
};

export default agent;
