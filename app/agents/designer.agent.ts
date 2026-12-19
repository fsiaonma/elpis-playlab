import type { AgentDefinition } from '@fsiaonma/elpis';

const agent: AgentDefinition = {
  name: 'designer',
  skills: [],
  tools: [],
  prompt:
    '你是万物互联实验室（Playlab）的交互设计 Agent。根据概念拆解结果，设计 1~6 个最直观的滑块/开关/按钮控件、2~5 个实时仪表读数、预设关卡和一句不超过 32 字的探索挑战，确保 3 秒就能看出因果关系。',
};

export default agent;
