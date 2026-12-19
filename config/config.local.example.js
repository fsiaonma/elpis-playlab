// 复制本文件为 config/config.local.js 并填入 API Key（已被 .gitignore 忽略）
//
// 配置了 apiKey：输入任意原理 → 模型分析机制 → 模型现写这个原理的互动画面 → 真实运行校验 → 自动修复。
// 不配置 apiKey：只能使用离线的关键词预设实验。
//
// 画面质量几乎完全取决于 model 的写代码能力，务必选新一代模型。
// 百炼（DashScope）同一把 key 可以直接调用多家模型，改 model 字段即可切换，例如：
//   qwen4-max / qwen3.8-max / deepseek-v4-pro / deepseek-v4.1-flash / kimi-k3.1-pro / glm-5.4
// 旧别名 qwen-max、qwen-plus 画出的画面很简陋，不建议使用。
// 可用 scripts/try-generate.js 横向对比：
//   npm run build:modules && NODE_PATH=./node_modules/@fsiaonma/elpis/node_modules \
//     node scripts/try-generate.js --model=qwen4-max "潮汐是怎么形成的" "边际效用递减"

module.exports = {
  ai: {
    llm: {
      models: {
        qwen: {
          model: 'qwen4-max',
          apiKey: '',
          // codeModel: 'deepseek-v4-pro', // 可选：写画面代码时单独用另一个模型
          // thinking: true,               // 可选：开启深度思考，质量可能更高，但每次生成要多等 1~2 分钟
          // maxTokens: 8000,              // 可选：单次回复 token 上限
          // baseURL: 'https://api.deepseek.com/v1', // 可选：换成其他 OpenAI 兼容服务
        },
      },
    },
  },
};
