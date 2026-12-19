/**
 * 生成式画面的运行时。同一份源码同时用于：
 *  - 服务端校验（lab.sandbox-runner 在隔离 vm 里执行）
 *  - 浏览器沙箱 iframe（通过 /api/lab/config 下发）
 * 保证"校验时跑的"和"用户看到的"是同一套辅助函数与同一份契约。
 */

/** 画面代码可用的辅助函数 H（纯 JS，无任何宿主依赖） */
export const SCENE_HELPERS_JS = String.raw`
var H = (function () {
  function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  function clamp(v, a, b) { v = num(v, a); return v < a ? a : v > b ? b : v; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function map(v, a, b, c, d) {
    if (b === a) return c;
    var k = (num(v, a) - a) / (b - a);
    k = k < 0 ? 0 : k > 1 ? 1 : k;
    return c + (d - c) * k;
  }
  function rand(a, b) {
    if (a === undefined) { a = 0; b = 1; } else if (b === undefined) { b = a; a = 0; }
    return a + Math.random() * (b - a);
  }
  function fmt(v, digits) {
    v = Number(v);
    if (!isFinite(v)) return '—';
    return v.toFixed(digits === undefined ? 1 : digits);
  }
  function rrect(ctx, x, y, w, h, r) {
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    r = Math.max(0, Math.min(num(r, 0), w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
  function arrow(ctx, x1, y1, x2, y2, color, width) {
    var dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy);
    if (!isFinite(len) || len < 1.5) return;
    width = num(width, 2);
    var head = Math.min(len * 0.45, 6 + width * 2.2), ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.strokeStyle = color || '#e2e8f0';
    ctx.fillStyle = color || '#e2e8f0';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - Math.cos(ang) * head * 0.7, y2 - Math.sin(ang) * head * 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(ang - 0.42) * head, y2 - Math.sin(ang - 0.42) * head);
    ctx.lineTo(x2 - Math.cos(ang + 0.42) * head, y2 - Math.sin(ang + 0.42) * head);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  function text(ctx, str, x, y, o) {
    o = o || {};
    ctx.save();
    ctx.font = (o.bold ? '600 ' : '') + num(o.size, 13) + 'px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.baseline || 'middle';
    ctx.fillStyle = o.color || '#e2e8f0';
    ctx.fillText(String(str), x, y);
    ctx.restore();
  }
  function glow(ctx, x, y, r, color, alpha) {
    r = Math.max(0.5, num(r, 10));
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color || '#fbbf24');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = clamp(alpha === undefined ? 0.8 : alpha, 0, 1);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return { clamp: clamp, lerp: lerp, map: map, rand: rand, fmt: fmt, rrect: rrect, arrow: arrow, text: text, glow: glow };
})();
`;

/** 画面代码被包进函数体后追加的导出尾巴 */
export const SCENE_EXPORT_TAIL = String.raw`
;return {
  update: typeof update === 'function' ? update : null,
  render: typeof render === 'function' ? render : null,
  onAction: typeof onAction === 'function' ? onAction : null
};`;

const FRAME_BOOT_JS = String.raw`
(function () {
  var TAIL = __TAIL__;
  var cv = document.getElementById('c');
  var ctx = cv.getContext('2d');
  var W = 0, Hh = 0, dpr = 1, scene = null, params = {}, t = 0, last = 0, dead = false, lastPost = 0;

  function post(m) { try { parent.postMessage(m, '*'); } catch (e) {} }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(200, window.innerWidth);
    Hh = Math.max(160, window.innerHeight);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(Hh * dpr);
  }
  function prep() {
    if (typeof ctx.reset === 'function') ctx.reset();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.setLineDash([]);
    ctx.clearRect(0, 0, W, Hh);
  }
  function fail(stage, e) {
    dead = true;
    var msg = String((e && e.message) || e);
    post({ type: 'scene_error', stage: stage, message: msg });
    prep();
  }
  function load(code) {
    dead = false; scene = null; t = 0; last = 0;
    try {
      scene = new Function('H', '"use strict";\n' + code + '\n' + TAIL)(H);
      if (!scene || !scene.render) throw new Error('画面代码没有定义 render 函数');
    } catch (e) { fail('compile', e); }
  }
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!scene || dead) return;
    var dt = last ? Math.min(0.05, Math.max(0.001, (ts - last) / 1000)) : 0.016;
    last = ts; t += dt;
    var r = {};
    try {
      if (scene.update) r = scene.update(dt, t, params) || {};
      prep();
      ctx.save();
      scene.render(ctx, W, Hh, t, params, r);
      ctx.restore();
    } catch (e) { fail('run', e); return; }
    if (ts - lastPost > 100) {
      lastPost = ts;
      var out = {};
      for (var k in r) { if (typeof r[k] === 'number') out[k] = r[k]; }
      post({ type: 'scene_readouts', values: out });
    }
  }
  window.addEventListener('resize', resize);
  window.addEventListener('message', function (ev) {
    var m = ev.data || {};
    if (m.type === 'load') { params = m.params || {}; load(String(m.code || '')); }
    else if (m.type === 'params') { params = m.params || {}; }
    else if (m.type === 'action' && scene && scene.onAction && !dead) {
      try { scene.onAction(m.key, params); } catch (e) { fail('run', e); }
    }
  });
  resize();
  requestAnimationFrame(frame);
  post({ type: 'scene_ready' });
})();
`;

/** 浏览器 iframe 的完整 srcdoc（iframe 使用 sandbox="allow-scripts"，无同源权限） */
export const SCENE_FRAME_HTML =
  '<!doctype html><html><head><meta charset="utf-8">' +
  // color-scheme 必须与宿主一致（dark），否则浏览器会给 iframe 垫一层不透明白底
  '<meta name="color-scheme" content="dark">' +
  '<style>:root{color-scheme:dark}html,body{margin:0;height:100%;background:transparent;overflow:hidden}' +
  'canvas{display:block;width:100%;height:100%}</style></head><body><canvas id="c"></canvas>' +
  '<script>' +
  SCENE_HELPERS_JS +
  '</script><script>' +
  FRAME_BOOT_JS.replace('__TAIL__', JSON.stringify(SCENE_EXPORT_TAIL)) +
  '</script></body></html>';
