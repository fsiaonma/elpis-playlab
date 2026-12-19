/**
 * 在线演示用的模拟后端：拦截 /api/lab/* 请求，全部在浏览器内用预生成数据应答。
 * 不调用任何模型，也不发出任何网络请求。数据来自 demo/mock-data.json
 * （由 scripts/build-demo.js 从本地 data/experiments 快照而来）。
 */
import DATA from './mock-data.json';

const REPO_URL = 'https://github.com/fsiaonma/elpis-playlab';
const experiments = DATA.experiments;

const FILLER = /为什么|为何|怎么样|怎么|怎样|如何|是什么|什么|原理|道理|效应|实验|演示|一下|到底|可以|[的会能是吗呢啊了和与有]/g;

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, '')
    .replace(FILLER, '');
}

function bigrams(text) {
  const out = [];
  for (let i = 0; i < text.length - 1; i++) out.push(text.slice(i, i + 2));
  return out;
}

const INDEX = experiments.map((exp) => ({
  exp,
  text: [exp.prompt, exp.title, exp.subtitle].map(normalize).join('|'),
}));

/** 在预生成实验里找与输入最接近的一个；相似度不足一半视为没有 */
export function findClosest(prompt) {
  const key = normalize(prompt);
  if (!key) return null;
  const grams = key.length >= 2 ? bigrams(key) : [key];
  let best = null;
  let bestScore = 0;
  for (const item of INDEX) {
    const hit = grams.filter((g) => item.text.includes(g)).length;
    const score = hit / grams.length;
    if (score > bestScore) {
      best = item.exp;
      bestScore = score;
    }
  }
  return bestScore >= 0.5 ? best : null;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

const ok = (data) => json({ success: true, data });
const fail = (message, code = 400) => json({ success: false, message, code });

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function suggestions() {
  return experiments
    .filter((e) => e.template === 'generated')
    .slice(0, 5)
    .map((e) => e.prompt)
    .join(' / ');
}

function generateStream(prompt) {
  const encoder = new TextEncoder();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  return new ReadableStream({
    async start(controller) {
      const emit = (event, data) =>
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      const step = (role, title, state, message, durationMs) =>
        emit('agent_step', { role, title, state, message, durationMs });

      step('decomposer', '检索演示库', 'thinking', `在 ${experiments.length} 个预生成实验中匹配…`);
      await wait(700);
      const found = findClosest(prompt);
      if (!found) {
        step('decomposer', '检索演示库', 'warn', '没有匹配的预生成实验');
        emit('error', {
          code: 404,
          message: `在线演示不调用模型，预生成库里没有这个原理。可以试试：${suggestions()}。本地部署并配置模型后可输入任意原理。`,
        });
        controller.close();
        return;
      }
      step('decomposer', '检索演示库', 'done', `匹配到《${found.title}》`, 700);
      await wait(450);
      const lines = found.sceneCode ? found.sceneCode.split('\n').length : 0;
      step(
        'designer',
        '载入画面',
        'done',
        lines ? `${lines} 行代码，${found.meta?.model || '模型'} 预先写好` : '手写旗舰场景',
        450,
      );
      await wait(350);
      step('builder', '运行校验', 'done', `生成时已通过 · ${found.evalReport?.score ?? '—'}/100`, 350);
      await wait(300);
      step('verifier', '演示完成', 'done', '模拟数据 · 未调用模型', 300);
      emit('experiment_ready', { experiment: clone(found), report: found.evalReport });
      controller.close();
    },
  });
}

async function handle(url, init) {
  const route = url.pathname.slice(url.pathname.indexOf('/api/lab/') + '/api/lab/'.length);
  const body = () => {
    try {
      return JSON.parse(init?.body || '{}');
    } catch {
      return {};
    }
  };

  if (route === 'config') {
    return ok({
      name: 'Playlab · 万物互动实验室（在线演示）',
      llmEnabled: false,
      model: 'demo',
      sceneFrameHtml: DATA.sceneFrameHtml,
      demo: { repoUrl: REPO_URL, homeUrl: '../', count: experiments.length },
    });
  }
  if (route === 'list') return ok(clone(experiments));
  if (route === 'detail') {
    const found = experiments.find((e) => e.id === url.searchParams.get('id'));
    return found ? ok(clone(found)) : fail('experiment not found', 404);
  }
  if (route === 'like') {
    const found = experiments.find((e) => e.id === body().id);
    if (!found) return fail('experiment not found', 404);
    found.meta.likes = (found.meta.likes || 0) + 1;
    return ok({ id: found.id, likes: found.meta.likes });
  }
  if (route === 'repair') return fail('在线演示不调用模型，无法自动修复', 501);
  if (route === 'generate/stream') {
    return new Response(generateStream(body().prompt || ''), {
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
    });
  }
  return fail(`demo: unknown api ${route}`, 404);
}

export function installMockApi() {
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const raw = typeof input === 'string' ? input : input?.url || String(input);
    const url = new URL(raw, window.location.href);
    if (url.pathname.includes('/api/lab/')) return handle(url, init);
    return realFetch(input, init);
  };
}
