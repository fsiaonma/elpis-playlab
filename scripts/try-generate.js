// 直接调用生成链路批量试跑（不经过 HTTP），用于评估当前模型的出图质量。
// 用法：npm run build:modules && NODE_PATH=./node_modules/@fsiaonma/elpis/node_modules node scripts/try-generate.js "潮汐是怎么形成的" "电灯原理"
const path = require('path');
const { LabRepository } = require('../dist/modules/lab/lab.repository');
const { LabGenerativeService } = require('../dist/modules/lab/lab.generative');

function merge(a, b) {
  const out = { ...a };
  for (const k of Object.keys(b || {})) {
    out[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(a?.[k] || {}, b[k]) : b[k];
  }
  return out;
}

let cfg = require('../config/config.default.js');
try {
  cfg = merge(cfg, require('../config/config.local.js'));
} catch {
  // 没有本地配置
}
// --model=xxx 临时覆盖模型，便于横向对比
const modelArg = process.argv.find((a) => a.startsWith('--model='));
if (modelArg) {
  const key = cfg.ai.llm.default || 'qwen';
  cfg.ai.llm.models[key] = { ...cfg.ai.llm.models[key], model: modelArg.split('=')[1], codeModel: undefined };
}
if (process.argv.includes('--thinking')) {
  const key = cfg.ai.llm.default || 'qwen';
  cfg.ai.llm.models[key] = { ...cfg.ai.llm.models[key], thinking: true, maxTokens: 16000 };
}
const configService = { get: (p) => p.split('.').reduce((o, k) => (o == null ? o : o[k]), cfg) };

async function one(svc, prompt) {
  const t0 = Date.now();
  const log = [];
  try {
    const spec = await svc.generate(prompt, (ev, data) => {
      if (ev === 'agent_step' && data.state !== 'thinking' && !/已(重)?写|思考中|正在写/.test(data.message)) {
        log.push(`   [${data.title}/${data.state}] ${data.message}`);
      }
    });
    const r = spec.evalReport;
    console.log(
      `\n✅ ${prompt}  →  ${spec.title}  (${spec.id})  ${Math.round((Date.now() - t0) / 1000)}s  ${r.score}/100  修复${r.repairs.length}轮  ${spec.sceneCode.split('\n').length}行\n` +
        `   控件: ${spec.controls.map((c) => c.label).join(' / ')}   读数: ${spec.readouts.map((c) => c.label).join(' / ')}\n` +
        log.join('\n') +
        r.dimensions.filter((d) => !d.passed).map((d) => `\n   ⚠ ${d.label}: ${d.details.join('；')}`).join(''),
    );
    return { prompt, ok: true, id: spec.id, score: r.score, seconds: Math.round((Date.now() - t0) / 1000) };
  } catch (e) {
    console.log(`\n❌ ${prompt}  ${Math.round((Date.now() - t0) / 1000)}s  ${e.message}\n${log.join('\n')}`);
    return { prompt, ok: false, error: e.message };
  }
}

(async () => {
  process.chdir(path.resolve(__dirname, '..'));
  const prompts = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (!prompts.length) {
    console.error('请传入至少一个原理');
    process.exit(1);
  }
  const svc = new LabGenerativeService(new LabRepository(), configService);
  console.log(`模型：${svc.modelName()}  共 ${prompts.length} 个原理（并行）`);
  const results = await Promise.all(prompts.map((p) => one(svc, p)));
  const ok = results.filter((r) => r.ok);
  console.log(`\n成功 ${ok.length}/${results.length}，平均耗时 ${Math.round(ok.reduce((a, r) => a + r.seconds, 0) / (ok.length || 1))}s`);
})();
