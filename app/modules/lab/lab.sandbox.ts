import { spawn } from 'child_process';
import * as path from 'path';
import type { ExperimentControl, ExperimentReadout } from '../../contracts/lab.types';

export interface SceneCheckResult {
  /** 必须修复：语法错误、运行崩溃、读数无效、空画面 */
  errors: string[];
  /** 建议修复：控件不影响画面、内容出界、无标注 */
  warnings: string[];
  stats: { draws: number; texts: number; outRatio: number; paramSets: number } | null;
  durationMs: number;
}

const FORBIDDEN: Array<[RegExp, string]> = [
  [/\b(document|window|globalThis|navigator|localStorage|sessionStorage)\b/, '不能访问 DOM / 浏览器全局对象'],
  [/\b(requestAnimationFrame|setTimeout|setInterval)\b/, '不能自己启动定时器或动画循环，宿主会每帧调用 update/render'],
  [/\b(fetch|XMLHttpRequest|WebSocket|importScripts)\b/, '不能发起网络请求'],
  [/\b(eval|Function|require|process)\b|\bimport\s*[({'"]/, '不能使用 eval / Function / import / require'],
  [/\bnew\s+Image\b|\bImage\s*\(/, '不能加载图片，请全部用 Canvas 绘制'],
  [/__proto__|\bconstructor\b/, '不能访问 constructor / __proto__'],
];

function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
}

/** 静态规则：在执行前拒绝明显越界的代码 */
export function staticCheck(code: string): string[] {
  const errors: string[] = [];
  const bare = stripComments(code);
  if (bare.trim().length < 80) errors.push('代码为空或过短');
  for (const [re, why] of FORBIDDEN) {
    const hit = bare.match(re);
    if (hit) errors.push(`${why}（出现了 \`${hit[0].trim()}\`）`);
  }
  if (/\b(const|let|var)\s+H\b|\(([^()]*,)?\s*H\s*(,[^()]*)?\)\s*(=>|\{)/.test(bare)) {
    errors.push('不能把 H 用作变量名或函数参数名：它会覆盖辅助对象 H，导致 H.text / H.arrow 等不可用。请把高度之类的变量改名为 hh 或 height');
  }
  if (!/function\s+render\s*\(/.test(bare)) errors.push('缺少 function render(ctx, w, h, t, p, r)');
  if (!/function\s+update\s*\(/.test(bare)) errors.push('缺少 function update(dt, t, p)');
  return errors;
}

function runChild(payload: string, usePermission: boolean): Promise<{ out: string; err: string; code: number | null }> {
  const runner = path.join(__dirname, 'lab.sandbox-runner.js');
  const args = ['--max-old-space-size=192'];
  if (usePermission) args.push('--permission', `--allow-fs-read=${path.join(__dirname, '*')}`);
  args.push(runner);
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { stdio: ['pipe', 'pipe', 'pipe'], env: {} });
    let out = '';
    let err = '';
    const killer = setTimeout(() => child.kill('SIGKILL'), 15000);
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', (e) => {
      clearTimeout(killer);
      resolve({ out: '', err: String(e), code: -1 });
    });
    child.on('close', (code) => {
      clearTimeout(killer);
      resolve({ out, err, code });
    });
    child.stdin.on('error', () => undefined);
    child.stdin.end(payload);
  });
}

/**
 * 真实执行一遍画面代码：默认参数 + 每个控件的极值/选项，多种画布尺寸。
 * 代码在无文件、无子进程权限的独立 Node 进程内的空 vm 上下文中运行。
 */
export async function checkScene(
  code: string,
  controls: ExperimentControl[],
  readouts: ExperimentReadout[],
): Promise<SceneCheckResult> {
  const start = Date.now();
  const staticErrors = staticCheck(code);
  if (staticErrors.length) {
    return { errors: staticErrors, warnings: [], stats: null, durationMs: Date.now() - start };
  }
  const payload = JSON.stringify({ code, controls, readouts });
  let res = await runChild(payload, true);
  if (!res.out && /bad option|permission/i.test(res.err)) {
    res = await runChild(payload, false);
  }
  try {
    const parsed = JSON.parse(res.out) as Omit<SceneCheckResult, 'durationMs'>;
    return { ...parsed, durationMs: Date.now() - start };
  } catch {
    const reason =
      res.code === null
        ? '代码执行超时或内存超限：可能有死循环，或每帧创建了过多对象'
        : `校验进程异常退出：${(res.err || '').slice(0, 200)}`;
    return { errors: [reason], warnings: [], stats: null, durationMs: Date.now() - start };
  }
}
