import type { ExperimentControl, ExperimentReadout } from '../../contracts/lab.types';

/**
 * 写给模型看的质量范例（few-shot）：热气球为什么能升空。
 * 它同时是校验器的基准用例——scripts/test-lab.js 会断言它零问题通过。
 */
export const EXEMPLAR_CONTROLS: ExperimentControl[] = [
  { key: 'burner', label: '燃烧器火力', type: 'slider', min: 0, max: 100, step: 1, defaultValue: 70, unit: '%' },
  { key: 'load', label: '吊篮载重', type: 'slider', min: 0, max: 600, step: 10, defaultValue: 300, unit: 'kg' },
  { key: 'vent', label: '打开放气阀', type: 'toggle', defaultValue: false },
];

export const EXEMPLAR_READOUTS: ExperimentReadout[] = [
  { key: 'airTemp', label: '球内气温', unit: '℃', precision: 0 },
  { key: 'lift', label: '浮力', unit: 'N', precision: 0 },
  { key: 'netForce', label: '合力', unit: 'N', precision: 0 },
];

export const EXEMPLAR_CODE = String.raw`// 热气球为什么能升空：加热 → 球内空气变稀 → 比外面轻 → 浮力大于重力
const sparks = [];                      // 火焰粒子（有上限）
const clouds = [{ x: 0.12, y: 0.16, v: 0.012 }, { x: 0.58, y: 0.3, v: 0.02 }, { x: 0.86, y: 0.12, v: 0.016 }];
const air = [];                         // 球内空气分子，位置用极坐标
for (let i = 0; i < 46; i++) air.push({ a: H.rand(0, 6.28), d: Math.sqrt(H.rand(0.02, 0.8)), w: H.rand(0.6, 1.4) });
let alt = 0.25, vel = 0, temp = 60;     // 高度 0~1、升降速度、球内气温 ℃

function physics(p) {
  const target = 20 + p.burner - (p.vent ? 35 : 0);
  const rhoIn = 1.2 * 293 / (273 + Math.max(20, temp));       // 越热越稀
  const lift = (1.2 - rhoIn) * 2800 * 9.8;                     // 阿基米德：排开冷空气的重量差
  const weight = (250 + p.load) * 9.8;
  return { target: Math.max(20, target), rhoIn, lift, weight, net: lift - weight };
}

function update(dt, t, p) {
  const ph = physics(p);
  temp += (ph.target - temp) * Math.min(1, dt * 0.9);
  vel += H.clamp(ph.net / 4000, -1, 1) * dt * 0.3;
  vel *= 1 - Math.min(1, dt * 1.4);
  alt = H.clamp(alt + vel * dt, 0, 1);
  if (alt <= 0 || alt >= 1) vel = 0;
  if (sparks.length < 90 && Math.random() < p.burner / 100) sparks.push({ x: H.rand(-1, 1), y: 0, life: 1 });
  for (let i = sparks.length - 1; i >= 0; i--) {
    sparks[i].y += dt * 1.8; sparks[i].life -= dt * 2.4;
    if (sparks[i].life <= 0) sparks.splice(i, 1);
  }
  for (const c of clouds) { c.x += c.v * dt; if (c.x > 1.15) c.x = -0.15; }
  for (const m of air) m.a += dt * m.w * (0.4 + (temp - 20) / 40);   // 越热分子越活跃
  return { airTemp: temp, lift: ph.lift, netForce: ph.net };
}

function drawSky(ctx, w, h, s, groundY) {
  for (const c of clouds) {
    ctx.fillStyle = 'rgba(226,232,240,0.10)';
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.ellipse(c.x * w + (k - 1) * 26 * s, c.y * h + (k === 1 ? -8 * s : 0), 30 * s, 14 * s, 0, 0, 6.283);
      ctx.fill();
    }
  }
  const g = ctx.createLinearGradient(0, groundY, 0, h);
  g.addColorStop(0, 'rgba(52,211,153,0.45)'); g.addColorStop(1, 'rgba(6,78,59,0.15)');
  ctx.fillStyle = g;
  ctx.fillRect(0, groundY, w, h - groundY);
  H.text(ctx, '地面', 30 * s + 12, groundY + (h - groundY) / 2, { color: '#6ee7b7', size: 11 * s + 2 });
}

function drawBalloon(ctx, cx, by, R, s, p, hot, rhoIn) {
  const neckY = by + R * 1.28, baseY = by + R * 1.95;
  // 球囊：颜色随气温由冷蓝变暖橙
  const g = ctx.createRadialGradient(cx - R * 0.35, by - R * 0.4, R * 0.1, cx, by, R * 1.1);
  g.addColorStop(0, hot > 0.5 ? '#fde68a' : '#bae6fd');
  g.addColorStop(0.6, hot > 0.5 ? '#fb923c' : '#38bdf8');
  g.addColorStop(1, hot > 0.5 ? '#9a3412' : '#075985');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, by, R, Math.PI * 0.82, Math.PI * 0.18);
  ctx.lineTo(cx + R * 0.2, neckY); ctx.lineTo(cx - R * 0.2, neckY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.2;
  for (let k = -2; k <= 2; k++) {       // 球囊竖纹
    ctx.beginPath(); ctx.ellipse(cx, by, Math.abs(k) * R * 0.3 + 1, R, 0, -1.57, 1.57, k < 0); ctx.stroke();
  }
  // 球内空气分子：数量正比于密度，越热越少
  const n = Math.round(air.length * rhoIn / 1.2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < n; i++) {
    const m = air[i];
    ctx.beginPath(); ctx.arc(cx + Math.cos(m.a) * m.d * R * 0.9, by + Math.sin(m.a * 1.3) * m.d * R * 0.8, 2 * s + 0.6, 0, 6.283); ctx.fill();
  }
  if (p.vent) {                          // 放气阀：热空气从顶部逸出
    H.arrow(ctx, cx, by - R - 4 * s, cx, by - R - 34 * s, '#fb7185', 2.5);
    H.text(ctx, '热空气逸出', cx, by - R - 44 * s, { color: '#fb7185', size: 11 * s + 2 });
  }
  // 燃烧器火焰 + 粒子
  H.glow(ctx, cx, neckY + 10 * s, (10 + p.burner * 0.28) * s, '#fbbf24', 0.85);
  for (const f of sparks) {
    ctx.fillStyle = 'rgba(251,191,36,' + H.clamp(f.life, 0, 1).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(cx + f.x * 7 * s, neckY + 14 * s - f.y * 26 * s, 2.2 * s, 0, 6.283); ctx.fill();
  }
  // 吊绳与吊篮（载重越大，篮里的沙袋越多）
  ctx.strokeStyle = 'rgba(226,232,240,0.6)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - R * 0.2, neckY); ctx.lineTo(cx - 16 * s, baseY - 20 * s);
  ctx.moveTo(cx + R * 0.2, neckY); ctx.lineTo(cx + 16 * s, baseY - 20 * s);
  ctx.stroke();
  ctx.fillStyle = '#92400e';
  H.rrect(ctx, cx - 18 * s, baseY - 20 * s, 36 * s, 20 * s, 4 * s); ctx.fill();
  ctx.fillStyle = '#d6d3d1';
  for (let i = 0; i < Math.round(p.load / 150); i++) {
    ctx.beginPath(); ctx.arc(cx - 11 * s + i * 7.5 * s, baseY - 22 * s, 4 * s, 0, 6.283); ctx.fill();
  }
}

function drawForces(ctx, x, by, s, ph) {
  const k = 0.012 * s;                   // 1 N 对应的像素长度
  H.arrow(ctx, x, by, x, by - H.clamp(ph.lift * k, 4, 120 * s), '#34d399', 4);
  H.text(ctx, '浮力 ' + H.fmt(ph.lift, 0) + ' N', x + 10 * s, by - 20 * s, { color: '#34d399', align: 'left', size: 11 * s + 2 });
  H.arrow(ctx, x, by, x, by + H.clamp(ph.weight * k, 4, 120 * s), '#fb7185', 4);
  H.text(ctx, '重力 ' + H.fmt(ph.weight, 0) + ' N', x + 10 * s, by + 20 * s, { color: '#fb7185', align: 'left', size: 11 * s + 2 });
}

function drawDensity(ctx, x, y, bw, bh, s, rhoIn) {
  H.text(ctx, '空气密度对比', x + bw / 2, y - 14 * s, { color: '#94a3b8', size: 11 * s + 2 });
  const bars = [['球外冷空气', 1.2, '#38bdf8'], ['球内热空气', rhoIn, '#fb923c']];
  bars.forEach((b, i) => {
    const bx = x + i * (bw * 0.55), hh = bh * b[1] / 1.3;
    ctx.fillStyle = 'rgba(148,163,184,0.15)'; H.rrect(ctx, bx, y, bw * 0.34, bh, 5 * s); ctx.fill();
    ctx.fillStyle = b[2]; H.rrect(ctx, bx, y + bh - hh, bw * 0.34, hh, 5 * s); ctx.fill();
    H.text(ctx, H.fmt(b[1], 2), bx + bw * 0.17, y + bh - hh - 10 * s, { size: 11 * s + 2, bold: true });
    H.text(ctx, b[0], bx + bw * 0.17, y + bh + 14 * s, { color: '#94a3b8', size: 10 * s + 2 });
  });
}

function render(ctx, w, h, t, p, r) {
  const s = Math.min(w / 900, h / 480);  // 统一缩放：所有尺寸都乘 s
  const ph = physics(p);
  const groundY = h - 30 * s, R = 62 * s, cx = w * 0.4;
  const by = H.lerp(groundY - R * 1.98, R + 52 * s, alt);      // 球心 y：落地 → 升到顶
  drawSky(ctx, w, h, s, groundY);
  drawBalloon(ctx, cx, by, R, s, p, H.clamp((temp - 20) / 100, 0, 1), ph.rhoIn);
  drawForces(ctx, cx + R + 26 * s, by, s, ph);
  drawDensity(ctx, w * 0.76, h * 0.3, w * 0.17, h * 0.34, s, ph.rhoIn);
  const state = Math.abs(vel) < 0.004 ? (alt <= 0 ? '浮力不足，停在地面' : '受力平衡，悬停') : vel > 0 ? '浮力 > 重力，上升中' : '浮力 < 重力，下降中';
  H.text(ctx, state, w * 0.16, 26 * s + 6, { color: '#fde68a', size: 13 * s + 2, bold: true });
  H.text(ctx, '球内气温 ' + H.fmt(temp, 0) + ' ℃', w * 0.16, 48 * s + 8, { color: '#94a3b8', size: 11 * s + 2 });
}`;
