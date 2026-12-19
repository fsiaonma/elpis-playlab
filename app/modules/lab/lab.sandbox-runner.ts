/**
 * 独立子进程入口：在隔离 vm 上下文里真实执行模型写的画面代码。
 * 由 lab.sandbox.ts 以 `node --permission` 启动（无文件/子进程权限），
 * 从 stdin 读 JSON，向 stdout 写 JSON。不要在主进程里 import 本文件。
 */
import * as vm from 'vm';
import { SCENE_EXPORT_TAIL, SCENE_HELPERS_JS } from './lab.runtime';

/** 在 vm 上下文内部运行的校验脚本：模拟 Canvas 2D 并扫描各组参数 */
const HARNESS_JS = String.raw`
var __seed = 1;
Math.random = function () {
  __seed = (Math.imul(__seed, 1664525) + 1013904223) | 0;
  return ((__seed >>> 0) % 1000000) / 1000000;
};
var console = { log: function () {}, warn: function () {}, error: function () {}, info: function () {} };
var performance = { now: function () { return 0; } };

function __makeCtx(W, Hh) {
  var m = [1, 0, 0, 1, 0, 0], stack = [];
  var s = { draws: 0, texts: 0, pts: 0, out: 0, bad: 0, hash: 7, bgFill: false, boxes: [] };
  function tx(x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  function textBox(t, x, y) {
    t = String(t);
    if (!t.trim() || !isFinite(x) || !isFinite(y) || Number(ctx.globalAlpha) < 0.2) return;
    var px = parseFloat((String(ctx.font).match(/(\d+(?:\.\d+)?)px/) || [0, 12])[1]) || 12;
    var wd = 0;
    for (var i = 0; i < t.length; i++) wd += t.charCodeAt(i) > 255 ? px : px * 0.56;
    var al = ctx.textAlign, bl = ctx.textBaseline;
    var x0 = al === 'center' ? x - wd / 2 : (al === 'right' || al === 'end') ? x - wd : x;
    var y0 = bl === 'middle' ? y - px / 2 : (bl === 'top' || bl === 'hanging') ? y : y - px * 0.9;
    var a = tx(x0, y0), b = tx(x0 + wd, y0 + px);
    s.boxes.push({ t: t, x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]) });
  }
  function bigFill(x, y, w, h) {
    var a = tx(x, y), b = tx(x + w, y + h);
    var area = Math.abs((b[0] - a[0]) * (b[1] - a[1]));
    var fs = ctx.fillStyle;
    if (area < W * Hh * 0.85 || typeof fs !== 'string' || Number(ctx.globalAlpha) < 0.5) return;
    var al = fs.match(/rgba\([^)]*,\s*([0-9.]+)\s*\)/);
    if (fs === 'transparent' || (al && Number(al[1]) < 0.5)) return;
    s.bgFill = true;
  }
  function mix(n) { s.hash = (Math.imul(s.hash ^ (n | 0), 16777619) + 40503) | 0; }
  function mixStr(v) { v = String(v); for (var i = 0; i < v.length; i++) mix(v.charCodeAt(i)); }
  function pt(x, y) {
    if (!isFinite(x) || !isFinite(y)) { s.bad++; return; }
    var X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5];
    s.pts++;
    if (X < -4 || X > W + 4 || Y < -4 || Y > Hh + 4) s.out++;
    mix(Math.round(X)); mix(Math.round(Y));
  }
  function mul(a, b, c, d, e, f) {
    m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d,
      m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]];
  }
  function style() {
    if (typeof ctx.fillStyle === 'string') mixStr(ctx.fillStyle);
    if (typeof ctx.strokeStyle === 'string') mixStr(ctx.strokeStyle);
    mix(Math.round(Number(ctx.globalAlpha) * 50));
  }
  function grad(name, args, radii) {
    for (var i = 0; i < args.length; i++) {
      if (!isFinite(args[i])) throw new TypeError(name + ' 收到非有限数字参数 (NaN/Infinity)');
    }
    for (var j = 0; j < radii.length; j++) {
      if (radii[j] < 0) throw new RangeError(name + ' 的半径不能为负数');
    }
    return {
      addColorStop: function (o, c) {
        if (!(o >= 0 && o <= 1)) throw new RangeError('addColorStop 的 offset 必须在 0~1 之间，收到 ' + o);
        if (typeof c !== 'string') throw new TypeError('addColorStop 的颜色必须是字符串');
      }
    };
  }
  function unsupported(name) { return function () { throw new Error('ctx.' + name + ' 在本环境不可用，请只用基础绘图 API'); }; }
  var ctx = {
    canvas: { width: W, height: Hh },
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '10px sans-serif', textAlign: 'start',
    textBaseline: 'alphabetic', globalAlpha: 1, globalCompositeOperation: 'source-over', lineCap: 'butt',
    lineJoin: 'miter', shadowBlur: 0, shadowColor: 'rgba(0,0,0,0)', shadowOffsetX: 0, shadowOffsetY: 0,
    lineDashOffset: 0, miterLimit: 10, filter: 'none',
    save: function () { stack.push(m.slice()); },
    restore: function () { if (stack.length) m = stack.pop(); },
    reset: function () { m = [1, 0, 0, 1, 0, 0]; stack = []; },
    translate: function (x, y) { mul(1, 0, 0, 1, x, y); },
    scale: function (x, y) { mul(x, 0, 0, y, 0, 0); },
    rotate: function (a) { var c = Math.cos(a), n = Math.sin(a); mul(c, n, -n, c, 0, 0); },
    transform: function (a, b, c, d, e, f) { mul(a, b, c, d, e, f); },
    setTransform: function (a, b, c, d, e, f) { m = a === undefined ? [1, 0, 0, 1, 0, 0] : [a, b, c, d, e, f]; },
    resetTransform: function () { m = [1, 0, 0, 1, 0, 0]; },
    beginPath: function () {}, closePath: function () {}, clip: function () {},
    moveTo: function (x, y) { pt(x, y); },
    lineTo: function (x, y) { pt(x, y); },
    quadraticCurveTo: function (a, b, x, y) { pt(x, y); },
    bezierCurveTo: function (a, b, c, d, x, y) { pt(x, y); },
    arcTo: function (a, b, x, y, r) { if (r < 0) throw new RangeError('arcTo 半径不能为负数'); pt(x, y); },
    arc: function (x, y, r) {
      if (r < 0) throw new RangeError('arc 半径不能为负数（收到 ' + r + '）');
      pt(x, y); mix(Math.round(r * 2));
    },
    ellipse: function (x, y, rx, ry) {
      if (rx < 0 || ry < 0) throw new RangeError('ellipse 半径不能为负数');
      pt(x, y); mix(Math.round(rx * 2)); mix(Math.round(ry * 2));
    },
    rect: function (x, y, w, h) { pt(x, y); pt(x + w, y + h); },
    roundRect: function (x, y, w, h) { pt(x, y); pt(x + w, y + h); },
    fill: function () { s.draws++; style(); },
    stroke: function () { s.draws++; style(); mix(Math.round(Number(ctx.lineWidth) * 4)); },
    fillRect: function (x, y, w, h) { s.draws++; style(); pt(x, y); pt(x + w, y + h); bigFill(x, y, w, h); },
    strokeRect: function (x, y, w, h) { s.draws++; style(); pt(x, y); pt(x + w, y + h); },
    clearRect: function () {},
    fillText: function (t, x, y) { s.draws++; s.texts++; style(); mixStr(t); pt(x, y); textBox(t, x, y); },
    strokeText: function (t, x, y) { s.draws++; s.texts++; style(); mixStr(t); pt(x, y); },
    measureText: function (t) {
      var px = parseFloat((String(ctx.font).match(/(\d+(?:\.\d+)?)px/) || [0, 12])[1]) || 12;
      var wd = 0, st = String(t);
      for (var i = 0; i < st.length; i++) wd += st.charCodeAt(i) > 255 ? px : px * 0.56;
      return { width: wd, actualBoundingBoxAscent: px * 0.8, actualBoundingBoxDescent: px * 0.2 };
    },
    createLinearGradient: function (a, b, c, d) { return grad('createLinearGradient', [a, b, c, d], []); },
    createRadialGradient: function (a, b, r0, c, d, r1) { return grad('createRadialGradient', [a, b, r0, c, d, r1], [r0, r1]); },
    createConicGradient: function (a, x, y) { return grad('createConicGradient', [a, x, y], []); },
    setLineDash: function (a) { if (!a || typeof a.length !== 'number') throw new TypeError('setLineDash 需要数组'); },
    getLineDash: function () { return []; },
    isPointInPath: function () { return false; },
    drawImage: unsupported('drawImage'), createPattern: unsupported('createPattern'),
    getImageData: unsupported('getImageData'), putImageData: unsupported('putImageData'),
    createImageData: unsupported('createImageData')
  };
  return { ctx: ctx, stats: s };
}

function __line(e) {
  var mt = String((e && e.stack) || '').match(/scene\.js:(\d+)/);
  return mt ? '第 ' + mt[1] + ' 行 ' : '';
}
function __msg(e) { return (e && e.name ? e.name + ': ' : '') + String((e && e.message) || e); }

function __run(inputJson) {
  var input = JSON.parse(inputJson);
  var controls = input.controls || [], readouts = input.readouts || [];
  var errors = [], warnings = [];
  var base = {};
  controls.forEach(function (c) { if (c.type !== 'action') base[c.key] = c.defaultValue; });

  var sets = [{ label: '默认参数', p: base, ctrl: null }];
  controls.forEach(function (c) {
    function add(label, v) {
      var p = {}; for (var k in base) p[k] = base[k]; p[c.key] = v;
      sets.push({ label: '「' + c.label + '」=' + label, p: p, ctrl: c.key });
    }
    if (c.type === 'slider') { add('最小值 ' + c.min, c.min); add('最大值 ' + c.max, c.max); }
    else if (c.type === 'toggle') { add(String(!c.defaultValue), !c.defaultValue); }
    else if (c.type === 'segment') {
      (c.options || []).forEach(function (o) { if (o.value !== c.defaultValue) add(String(o.label), o.value); });
    }
  });

  function simulate(set, W, Hh, frames, fireActions) {
    __seed = 1;
    var scene = __factory(H);
    if (!scene.render) throw new Error('必须定义 function render(ctx, w, h, t, p, r)');
    if (!scene.update) throw new Error('必须定义 function update(dt, t, p) 并返回读数对象');
    var t = 0, r = {}, last = null, stage = 'update', hashes = [], early = null;
    try {
      for (var f = 0; f < frames; f++) {
        if (fireActions && f === 20 && scene.onAction) {
          stage = 'onAction';
          controls.forEach(function (c) { if (c.type === 'action') scene.onAction(c.key, set.p); });
        }
        t += 1 / 60;
        stage = 'update';
        r = scene.update(1 / 60, t, set.p) || {};
        if (f === 10) early = r;
        if (f < 2 || f % 15 === 0 || f === frames - 1) {
          stage = 'render';
          var mk = __makeCtx(W, Hh);
          scene.render(mk.ctx, W, Hh, t, set.p, r);
          last = mk.stats;
          if (f >= 15) hashes.push(last.hash);
        }
      }
    } catch (e) {
      throw new Error('[' + set.label + '] ' + stage + '() ' + __line(e) + '报错：' + __msg(e));
    }
    var moving = false;
    for (var q = 1; q < hashes.length; q++) if (hashes[q] !== hashes[0]) moving = true;
    return { r: r, early: early || r, stats: last, moving: moving };
  }

  var results = {};
  for (var i = 0; i < sets.length && errors.length < 3; i++) {
    try {
      var res = simulate(sets[i], 900, 480, 90, true);
      results[i] = res;
      readouts.forEach(function (rd) {
        var v = res.r[rd.key];
        if (typeof v !== 'number' || !isFinite(v)) {
          var m2 = '[' + sets[i].label + '] update() 返回的读数 ' + rd.key + '（' + rd.label + '）不是有限数字，得到 ' + String(v);
          if (errors.length < 3 && errors.indexOf(m2) < 0) errors.push(m2);
        }
      });
    } catch (e) { errors.push(String(e.message || e)); }
  }

  if (!errors.length) {
    [[620, 340], [1180, 600]].forEach(function (sz) {
      try { simulate(sets[0], sz[0], sz[1], 40, true); }
      catch (e) { errors.push('画布 ' + sz[0] + 'x' + sz[1] + ' 时 ' + String(e.message || e)); }
    });
  }

  var stats = results[0] && results[0].stats;
  if (!errors.length && stats) {
    if (stats.draws < 12) errors.push('画面几乎是空的：默认参数下一帧只有 ' + stats.draws + ' 次绘制调用');
    else if (stats.draws < 45) warnings.push('画面过于简陋：一帧只有 ' + stats.draws + ' 次绘制调用。请把物体画得更具体（结构细节、渐变质感、运动粒子、箭头、标注），像示例那样分成多个 draw 函数');
    if (stats.bgFill) warnings.push('不要用不透明颜色填充整个画布（宿主已有深色背景），请删掉整屏 fillRect 背景');
    if (!results[0].moving) warnings.push('画面是静止的：默认参数下不同时刻画出的内容完全一样。必须有持续动画（粒子流动、波动、运动）来表现过程');
    var overlaps = [];
    for (var si = 0; si < sets.length && overlaps.length < 3; si++) {
      var bx = results[si] ? results[si].stats.boxes : [];
      for (var a1 = 0; a1 < bx.length && overlaps.length < 3; a1++) {
        for (var b1 = a1 + 1; b1 < bx.length; b1++) {
          var A = bx[a1], B = bx[b1];
          var ix = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0), iy = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0);
          if (ix <= 0 || iy <= 0) continue;
          var minArea = Math.min((A.x1 - A.x0) * (A.y1 - A.y0), (B.x1 - B.x0) * (B.y1 - B.y0));
          if (ix * iy > minArea * 0.25) {
            var desc = '「' + A.t.slice(0, 10) + '」与「' + B.t.slice(0, 10) + '」';
            if (overlaps.indexOf(desc) < 0) overlaps.push(desc);
            break;
          }
        }
      }
    }
    if (overlaps.length) warnings.push('文字互相重叠：' + overlaps.join('、') + '。请把标注错开摆放（' + sets.length + ' 组参数下都不能重叠）');
    if (stats.bad > 0) warnings.push('有 ' + stats.bad + ' 个绘制坐标是 NaN/Infinity，请检查除零或未初始化变量');
    if (stats.pts > 0 && stats.out / stats.pts > 0.3) {
      warnings.push('默认参数下约 ' + Math.round((stats.out / stats.pts) * 100) + '% 的绘制坐标落在画布(900x480)之外，请用 w、h 做相对布局并把内容收进画布');
    }
    if (stats.texts < 3) warnings.push('画面文字标注太少（只有 ' + stats.texts + ' 处），请给关键物体、箭头、区域都加中文标签');

    controls.forEach(function (c) {
      if (c.type === 'action') return;
      var changed = false, tested = false;
      for (var j = 1; j < sets.length; j++) {
        if (sets[j].ctrl !== c.key || !results[j]) continue;
        tested = true;
        if (results[j].stats.hash !== stats.hash) changed = true;
      }
      if (tested && !changed) warnings.push('控件「' + c.label + '」(' + c.key + ') 改变后画面完全没有变化，必须让它明显影响画面');
    });
    readouts.forEach(function (rd) {
      var v0 = results[0].r[rd.key];
      // 随时间演化的读数（如"已加热时间"）也算有效
      var varies = Math.abs(results[0].early[rd.key] - v0) > 1e-9;
      for (var j = 1; j < sets.length; j++) {
        if (results[j] && Math.abs(results[j].r[rd.key] - v0) > 1e-9) varies = true;
      }
      if (!varies && sets.length > 1) warnings.push('读数 ' + rd.key + '（' + rd.label + '）在所有控件取值下都不变，请让它由控件真实计算得出');
    });
  }

  return JSON.stringify({
    errors: errors,
    warnings: warnings,
    stats: stats ? { draws: stats.draws, texts: stats.texts, outRatio: stats.pts ? stats.out / stats.pts : 0, paramSets: sets.length } : null
  });
}
`;

function main(raw: string): string {
  let input: { code?: string };
  try {
    input = JSON.parse(raw);
  } catch {
    return JSON.stringify({ errors: ['校验输入不是合法 JSON'], warnings: [], stats: null });
  }
  const code = String(input.code || '');
  const context = vm.createContext(Object.create(null), {
    codeGeneration: { strings: false, wasm: false },
  });
  try {
    new vm.Script(SCENE_HELPERS_JS + HARNESS_JS, { filename: 'harness.js' }).runInContext(context, { timeout: 2000 });
  } catch (e) {
    return JSON.stringify({ errors: [`校验器初始化失败：${(e as Error).message}`], warnings: [], stats: null });
  }
  try {
    const wrapped = `__factory = (function (H) { "use strict";\n${code}\n${SCENE_EXPORT_TAIL}\n});`;
    new vm.Script(wrapped, { filename: 'scene.js', lineOffset: -1 }).runInContext(context, { timeout: 2000 });
  } catch (e) {
    const err = e as Error;
    const line = String(err.stack || '').match(/scene\.js:(\d+)/);
    return JSON.stringify({
      errors: [`代码无法解析${line ? `（第 ${line[1]} 行附近）` : ''}：${err.name}: ${err.message}`],
      warnings: [],
      stats: null,
    });
  }
  try {
    context.__input = raw;
    const out = new vm.Script('__run(__input)', { filename: 'harness-run.js' }).runInContext(context, {
      timeout: 6000,
    });
    return String(out);
  } catch (e) {
    const err = e as Error & { code?: string };
    const msg =
      err.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT'
        ? '代码执行超时：update/render 里可能有死循环，或每帧计算量过大'
        : `运行失败：${err.message}`;
    return JSON.stringify({ errors: [msg], warnings: [], stats: null });
  }
}

if (require.main === module) {
  const chunks: Buffer[] = [];
  process.stdin.on('data', (c: Buffer) => chunks.push(c));
  process.stdin.on('end', () => {
    process.stdout.write(main(Buffer.concat(chunks).toString('utf8')));
  });
}
