module.exports = {
  name: 'elpis-playlab',
  apiSignVerify: {
    whiteList: [
      '/api/lab/generate/stream',
      '/api/lab/list',
      '/api/lab/detail',
      '/api/lab/like',
      '/api/lab/verify',
      '/api/lab/repair',
      '/api/lab/config',
      '/api/lab/manage',
      '/api/lab/manage/list',
    ],
  },
  ai: {
    llm: {
      default: 'qwen',
      models: {
        qwen: {
          provider: 'openai-compatible',
          baseURL: process.env.LLM_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
          model: process.env.LLM_MODEL || 'deepseek-v4.1-flash',
          apiKey: process.env.LLM_API_KEY || '',
        },
      },
    },
  },
};
