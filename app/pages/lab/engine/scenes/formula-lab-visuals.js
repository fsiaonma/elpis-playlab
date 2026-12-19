import { clamp, drawGlowCircle, hexToRgba, roundRectPath } from '../draw-utils.js';

const ACCENT_MAP = {
  primary: '#38bdf8',
  success: '#34d399',
  warning: '#fbbf24',
  danger: '#f87171',
  neutral: '#94a3b8',
};

function formatValue(val, precision) {
  if (!Number.isFinite(val)) return '—';
  const p = Number.isFinite(precision) ? precision : Math.abs(val) >= 100 ? 0 : 2;
  return val.toFixed(p);
}

export function drawGaugePanel(ctx, x, y, w, h, readoutDefs, values, accent, ranges) {
  const items = (readoutDefs || []).slice(0, 4);
  const gap = 10;
  const gh = Math.min(92, (h - gap * (items.length + 1)) / Math.max(1, items.length));
  items.forEach((rd, idx) => {
    const val = Number(values[rd.key] ?? 0);
    const range = ranges?.[rd.key] || { min: 0, max: Math.max(1, Math.abs(val) * 1.25) };
    const span = Math.max(0.001, range.max - range.min);
    const norm = clamp((val - range.min) / span, 0, 1);
    const gy = y + gap + idx * (gh + gap);
    const gx = x + w / 2;
    const radius = Math.min(34, w / 2 - 10);

    ctx.strokeStyle = 'rgba(30,41,59,0.95)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(gx, gy + radius, radius, Math.PI * 0.75, Math.PI * 2.25);
    ctx.stroke();

    const col = ACCENT_MAP[rd.accent] || accent;
    ctx.strokeStyle = col;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(gx, gy + radius, radius, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * norm);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatValue(val, rd.precision), gx, gy + radius + 1);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 10px system-ui';
    ctx.fillText(rd.label, gx, gy + radius + 18);
    if (rd.unit) {
      ctx.fillStyle = '#64748b';
      ctx.font = '600 9px monospace';
      ctx.fillText(rd.unit, gx, gy + radius + 30);
    }
  });
}

function drawInputCard(ctx, x, y, w, h, control, params, accent) {
  const min = Number(control.min ?? 0);
  const max = Number(control.max ?? 100);
  const val = Number(params[control.key] ?? control.defaultValue ?? min);
  const norm = clamp((val - min) / Math.max(0.001, max - min), 0, 1);

  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 10px system-ui';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(control.label, x + 10, y + 8);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 13px monospace';
  ctx.fillText(`${formatValue(val, control.step < 1 ? 2 : 0)}${control.unit ? ` ${control.unit}` : ''}`, x + 10, y + 24);

  const barX = x + 10;
  const barY = y + h - 16;
  const barW = w - 20;
  roundRectPath(ctx, barX, barY, barW, 6, 3);
  ctx.fillStyle = 'rgba(30,41,59,0.95)';
  ctx.fill();
  roundRectPath(ctx, barX, barY, Math.max(6, barW * norm), 6, 3);
  ctx.fillStyle = accent;
  ctx.fill();
}

function drawFlame(ctx, cx, cy, heatNorm, lossNorm, time) {
  const flicker = 1 + Math.sin(time * 9) * 0.06 + Math.sin(time * 13.7) * 0.04;
  const flameH = (38 + heatNorm * 46) * flicker;
  const flameW = 16 + heatNorm * 14;

  ctx.save();
  ctx.translate(cx, cy);
  const glow = ctx.createRadialGradient(0, -flameH * 0.35, 4, 0, -flameH * 0.2, flameH);
  glow.addColorStop(0, 'rgba(251,191,36,0.55)');
  glow.addColorStop(0.45, 'rgba(249,115,22,0.22)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(0, -flameH * 0.28, flameW * 1.8, flameH * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createLinearGradient(0, 8, 0, -flameH);
  body.addColorStop(0, '#f97316');
  body.addColorStop(0.45, '#fbbf24');
  body.addColorStop(1, 'rgba(254,243,199,0.15)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(flameW, -flameH * 0.25, flameW * 0.55, -flameH * 0.72, 0, -flameH);
  ctx.bezierCurveTo(-flameW * 0.55, -flameH * 0.72, -flameW, -flameH * 0.25, 0, 6);
  ctx.fill();

  ctx.fillStyle = 'rgba(254,249,195,0.9)';
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.bezierCurveTo(flameW * 0.38, -flameH * 0.22, flameW * 0.2, -flameH * 0.5, 0, -flameH * 0.62);
  ctx.bezierCurveTo(-flameW * 0.2, -flameH * 0.5, -flameW * 0.38, -flameH * 0.22, 0, 2);
  ctx.fill();
  ctx.restore();

  const wisps = 3 + Math.round(lossNorm * 4);
  for (let i = 0; i < wisps; i++) {
    const t = (time * 0.45 + i * 0.17) % 1;
    const wx = cx + 28 + Math.sin(time * 2 + i) * 8;
    const wy = cy - 18 - t * (36 + lossNorm * 28);
    ctx.fillStyle = `rgba(148,163,184,${0.35 * (1 - t) * (0.35 + lossNorm)})`;
    ctx.beginPath();
    ctx.arc(wx, wy, 3 + lossNorm * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bindNorm(spec, params, key) {
  const ctrl = (spec?.controls || []).find((c) => c.key === key);
  if (!ctrl) return 0.5;
  const min = Number(ctrl.min ?? 0);
  const max = Number(ctrl.max ?? 100);
  const val = Number(params[ctrl.key] ?? ctrl.defaultValue ?? min);
  return clamp((val - min) / Math.max(0.001, max - min), 0, 1);
}

function drawCoreForm(ctx, form, cx, cy, scaleNorm, lossNorm, accent, time, label) {
  if (form === 'flame') {
    drawGlowCircle(ctx, cx, cy - 10, 70, '#f59e0b', 0.16 + scaleNorm * 0.12);
    drawFlame(ctx, cx, cy + 6, scaleNorm, lossNorm, time);
    roundRectPath(ctx, cx - 46, cy + 18, 92, 28, 8);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.stroke();
    return;
  }
  if (form === 'wave') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const x = cx - 70 + (140 * i) / 48;
      const y = cy + Math.sin(time * 3 + i * 0.35) * (10 + scaleNorm * 28);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    return;
  }
  if (form === 'beam') {
    for (let i = 0; i < 5; i++) {
      const ang = -0.45 + i * 0.18 + Math.sin(time + i) * 0.02;
      ctx.strokeStyle = hexToRgba(accent, 0.35 + scaleNorm * 0.4);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 64, cy + 10);
      ctx.lineTo(cx + Math.cos(ang) * 78, cy + Math.sin(ang) * 78);
      ctx.stroke();
    }
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(cx - 64, cy + 10, 6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (form === 'vessel') {
    roundRectPath(ctx, cx - 36, cy - 40, 72, 84, 10);
    ctx.strokeStyle = 'rgba(186,230,253,0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
    const fillH = 12 + scaleNorm * 62;
    ctx.fillStyle = hexToRgba(accent, 0.45);
    ctx.fillRect(cx - 32, cy + 40 - fillH, 64, fillH);
    return;
  }
  if (form === 'orbit') {
    ctx.strokeStyle = hexToRgba(accent, 0.4);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 54, 28, 0, 0, Math.PI * 2);
    ctx.stroke();
    const a = time * (0.8 + scaleNorm);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 54, cy + Math.sin(a) * 28, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (form === 'stack') {
    for (let i = 0; i < 6; i++) {
      const h = 10 + ((i + 1) / 6) * scaleNorm * 54;
      roundRectPath(ctx, cx - 48 + i * 16, cy + 36 - h, 12, h, 3);
      ctx.fillStyle = hexToRgba(accent, 0.35 + i * 0.08);
      ctx.fill();
    }
    return;
  }
  if (form === 'plant') {
    const stem = 28 + scaleNorm * 46;
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 40);
    ctx.lineTo(cx, cy + 40 - stem);
    ctx.stroke();
    ctx.fillStyle = hexToRgba('#34d399', 0.8);
    ctx.beginPath();
    ctx.ellipse(cx - 16, cy + 28 - stem * 0.55, 16, 8, -0.5, 0, Math.PI * 2);
    ctx.ellipse(cx + 16, cy + 22 - stem * 0.7, 16, 8, 0.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (form === 'balance') {
    const tilt = (scaleNorm - 0.5) * 0.35;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.fillStyle = '#475569';
    roundRectPath(ctx, -70, -6, 140, 12, 4);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(cx, cy + 6);
    ctx.lineTo(cx - 16, cy + 36);
    ctx.lineTo(cx + 16, cy + 36);
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();
    return;
  }

  drawGlowCircle(ctx, cx, cy, 54 + Math.sin(time * 1.6) * 3, accent, 0.2);
  roundRectPath(ctx, cx - 58, cy - 36, 116, 72, 14);
  ctx.fillStyle = 'rgba(15,23,42,0.82)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '700 12px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label || '转换', cx, cy);
}

export function drawProcessStage(ctx, bx, by, bw, bh, spec, scene, params, accent, time) {
  const meters = scene?.meters || [];
  const cardW = Math.min(168, bw * 0.34);
  const cardH = 52;
  const leftX = bx + 8;

  meters.forEach((meter, i) => {
    const ctrl = (spec?.controls || []).find((c) => c.key === meter.bind) || {
      key: meter.bind,
      label: meter.label,
      unit: meter.unit,
      min: 0,
      max: 100,
      step: 1,
      defaultValue: 0,
    };
    drawInputCard(
      ctx,
      leftX,
      by + 10 + i * (cardH + 10),
      cardW,
      cardH,
      { ...ctrl, label: meter.label || ctrl.label, unit: meter.unit ?? ctrl.unit },
      params,
      accent,
    );
  });

  const coreX = bx + bw * 0.62;
  const coreY = by + bh * 0.52;

  meters.forEach((_meter, i) => {
    const fromX = leftX + cardW;
    const fromY = by + 10 + i * (cardH + 10) + cardH / 2;
    ctx.strokeStyle = hexToRgba(accent, 0.45);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.bezierCurveTo(fromX + 36, fromY, coreX - 50, coreY, coreX - 28, coreY);
    ctx.stroke();

    const prog = (time * 0.4 + i * 0.22) % 1;
    const px = fromX + (coreX - 28 - fromX) * prog;
    const py = fromY + (coreY - fromY) * prog;
    ctx.fillStyle = hexToRgba(accent, 0.85);
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });

  const scaleNorm = bindNorm(spec, params, scene?.core?.scaleBind);
  const lossNorm = bindNorm(spec, params, scene?.core?.lossBind);
  drawCoreForm(
    ctx,
    scene?.core?.form || 'process',
    coreX,
    coreY,
    scaleNorm,
    lossNorm,
    accent,
    time,
    scene?.core?.label,
  );

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 11px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(scene?.caption || scene?.core?.label || '转换', coreX, by + 16);
  if (scene?.core?.lossLabel) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 10px system-ui';
    ctx.fillText(scene.core.lossLabel, coreX + 56, coreY - 36);
  }
}

export function drawRelationCurve(ctx, bx, by, bw, bh, pts, xLabel, yLabel, accent, xCur, yCur, xMin, xMax) {
  if (!pts.length) return;
  roundRectPath(ctx, bx, by, bw, bh, 12);
  ctx.fillStyle = 'rgba(8,15,28,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.stroke();

  const padL = 42;
  const padR = 14;
  const padT = 22;
  const padB = 24;
  const chartX = bx + padL;
  const chartY = by + padT;
  const chartW = bw - padL - padR;
  const chartH = bh - padT - padB;
  const baseY = chartY + chartH;

  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (!Number.isFinite(p.y)) continue;
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  if (!Number.isFinite(minY) || !Number.isFinite(maxY)) {
    minY = 0;
    maxY = 1;
  }
  if (Math.abs(maxY - minY) < 1e-6) {
    minY -= 1;
    maxY += 1;
  } else {
    const pad = (maxY - minY) * 0.12;
    minY -= pad;
    maxY += pad;
  }
  const spanY = Math.max(0.001, maxY - minY);
  const toX = (xv) => chartX + ((xv - xMin) / Math.max(0.001, xMax - xMin)) * chartW;
  const toY = (yv) => baseY - ((yv - minY) / spanY) * chartH;

  ctx.font = '600 9px monospace';
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 3; i++) {
    const yv = minY + (spanY / 3) * i;
    const yy = toY(yv);
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.beginPath();
    ctx.moveTo(chartX, yy);
    ctx.lineTo(chartX + chartW, yy);
    ctx.stroke();
    ctx.fillText(Math.abs(yv) >= 100 ? yv.toFixed(0) : yv.toFixed(1), chartX - 6, yy);
  }

  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(toX(p.x), toY(p.y)) : ctx.lineTo(toX(p.x), toY(p.y))));
  ctx.stroke();

  const px = toX(xCur);
  const py = toY(yCur);
  ctx.strokeStyle = hexToRgba(accent, 0.45);
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(px, baseY);
  ctx.lineTo(px, py);
  ctx.stroke();
  ctx.setLineDash([]);
  drawGlowCircle(ctx, px, py, 12, accent, 0.55);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(px, py, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 10px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(xLabel || '', chartX + chartW / 2, by + bh - 8);
  ctx.textAlign = 'left';
  ctx.fillText(yLabel || '', bx + 8, by + 12);
}