import type { AgentDefinition } from '@fsiaonma/elpis';

const agent: AgentDefinition = {
  name: 'builder',
  skills: [],
  tools: [],
  prompt:
    '你是万物互联实验室（Playlab）的沙盘生成 Agent。将交互设计编译为严格合法的 ExperimentSpec JSON；若命中通用公式台，输出仅含安全数学运算符与白名单函数的表达式。',
};

export default agent;
