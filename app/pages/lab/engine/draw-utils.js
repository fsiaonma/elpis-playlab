export function roundRectPath(ctx, x, y, w, h, r = 12) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function hexToRgba(hex, alpha = 1) {
  const clean = String(hex || '#38bdf8').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function drawStudioBackdrop(ctx, w, h, accent = '#38bdf8', time = 0) {
  // Deep obsidian-slate studio backdrop
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 20, w * 0.5, h * 0.52, Math.max(w, h) * 0.78);
  bg.addColorStop(0, '#131c31');
  bg.addColorStop(0.55, '#0b1120');
  bg.addColorStop(1, '#050811');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Volumetric top spotlight tinted with subject accent
  ctx.save();
  const spot = ctx.createRadialGradient(w * 0.5, h * 0.22, 10, w * 0.5, h * 0.45, Math.max(w, h) * 0.55);
  spot.addColorStop(0, hexToRgba(accent, 0.22));
  spot.addColorStop(0.45, hexToRgba(accent, 0.06));
  spot.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, w, h);

  // Secondary subtle cool rim glow at bottom
  const rim = ctx.createRadialGradient(w * 0.5, h * 0.92, 10, w * 0.5, h * 0.92, w * 0.48);
  rim.addColorStop(0, hexToRgba(accent, 0.11));
  rim.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, w, h);

  // Subtle perspective studio grid on the floor plane
  const horizonY = h * 0.34;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
  ctx.lineWidth = 1;
  for (let i = -8; i <= 8; i++) {
    const xTop = w * 0.5 + i * 70;
    const xBot = w * 0.5 + i * 195;
    ctx.beginPath();
    ctx.moveTo(xTop, horizonY);
    ctx.lineTo(xBot, h);
    ctx.stroke();
  }
  for (let j = 0; j < 10; j++) {
    const t = j / 9;
    const yy = horizonY + t * t * (h - horizonY);
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(w, yy);
    ctx.stroke();
  }

  // Ambient floating dust motes
  for (let i = 0; i < 24; i++) {
    const px = ((i * 173.3 + time * (8 + (i % 5) * 3)) % (w + 40) + (w + 40)) % (w + 40) - 20;
    const py = ((i * 97.7 - time * (4 + (i % 4) * 2)) % (h + 40) + (h + 40)) % (h + 40) - 20;
    const alpha = 0.08 + 0.14 * Math.sin(time * 1.4 + i * 1.7);
    ctx.fillStyle = i % 3 === 0 ? hexToRgba(accent, alpha) : `rgba(226, 232, 240, ${alpha})`;
    ctx.beginPath();
    ctx.arc(px, py, 1 + (i % 3) * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draw a sleek beveled dark-glass / diorama 2.5D floating plinth with ambient shadow & accent rim.
 */
export function drawDioramaPlinth(ctx, cx, cy, w, h, depth = 24, options = {}) {
  const {
    topGrad = ['#182238', '#0f172a'],
    sideGrad = ['#0f172a', '#050811'],
    accent = '#38bdf8',
    radius = 28,
    glow = true,
  } = options;
  const x = cx - w / 2;
  const y = cy - h / 2;

  ctx.save();
  // Deep floating drop shadow + colored ambient underglow
  if (glow) {
    ctx.fillStyle = hexToRgba(accent, 0.16);
    ctx.filter = 'blur(34px)';
    roundRectPath(ctx, x + 28, y + depth + 16, w - 56, h - 10, radius);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  ctx.filter = 'blur(24px)';
  roundRectPath(ctx, x + 10, y + depth + 18, w - 20, h, radius);
  ctx.fill();
  ctx.filter = 'none';

  // Extruded metallic/slate front wall
  const sg = ctx.createLinearGradient(x, y + h - 8, x, y + h + depth);
  sg.addColorStop(0, sideGrad[0]);
  sg.addColorStop(1, sideGrad[1]);
  roundRectPath(ctx, x, y + depth, w, h, radius);
  ctx.fillStyle = sg;
  ctx.fill();

  // Subtle accent LED strip along front bevel edge
  const led = ctx.createLinearGradient(x + w * 0.15, 0, x + w * 0.85, 0);
  led.addColorStop(0, 'rgba(255,255,255,0)');
  led.addColorStop(0.5, hexToRgba(accent, 0.65));
  led.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = led;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + radius + 12, y + h + depth - 1);
  ctx.lineTo(x + w - radius - 12, y + h + depth - 1);
  ctx.stroke();

  // Top deck surface
  const tg = ctx.createLinearGradient(x, y, x, y + h);
  tg.addColorStop(0, topGrad[0]);
  tg.addColorStop(1, topGrad[1]);
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = tg;
  ctx.fill();

  // Outer specular border
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.stroke();

  // Top edge specular highlight line
  const spec = ctx.createLinearGradient(x, 0, x + w, 0);
  spec.addColorStop(0, 'rgba(255,255,255,0)');
  spec.addColorStop(0.3, 'rgba(255,255,255,0.28)');
  spec.addColorStop(0.7, 'rgba(255,255,255,0.18)');
  spec.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = spec;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + radius, y + 1);
  ctx.lineTo(x + w - radius, y + 1);
  ctx.stroke();

  ctx.restore();
}

export function drawExtrudedBox(ctx, x, y, w, h, dx = 12, dy = -10, colors = {}) {
  const {
    front = '#3b82f6',
    frontBottom = null,
    top = '#60a5fa',
    side = '#1d4ed8',
    stroke = 'rgba(255,255,255,0.22)',
  } = colors;
  if (h <= 0.5) return;

  // Top face
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx, y + dy);
  ctx.lineTo(x + w + dx, y + dy);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fillStyle = top;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Side face
  ctx.beginPath();
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w + dx, y + dy);
  ctx.lineTo(x + w + dx, y + h + dy);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fillStyle = side;
  ctx.fill();

  // Front face
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  if (frontBottom) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, front);
    g.addColorStop(1, frontBottom);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = front;
  }
  ctx.fill();

  // Crisp left-edge specular highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 0.5, y);
  ctx.lineTo(x + 0.5, y + h);
  ctx.stroke();
}

export function drawGlowArrow(ctx, x1, y1, x2, y2, color = '#38bdf8', label = '', lineWidth = 4) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 4) return;
  const head = Math.min(14, len * 0.42);

  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(angle) * head * 0.55, y2 - Math.sin(angle) * head * 0.55);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  if (label) {
    ctx.font = '800 12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const mx = (x1 + x2) / 2 + 12;
    const my = (y1 + y2) / 2;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(10, 16, 30, 0.86)';
    roundRectPath(ctx, mx - 8, my - 11, tw + 16, 22, 8);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(color, 0.55);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(label, mx, my);
  }
  ctx.restore();
}

export function drawMetalSpring(ctx, x, y1, y2, coils = 10, width = 16) {
  const len = Math.max(20, y2 - y1);
  const step = len / coils;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Dark metallic core
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y1);
  for (let i = 0; i < coils; i++) {
    ctx.lineTo(x + (i % 2 === 0 ? -width / 2 : width / 2), y1 + step * (i + 0.5));
  }
  ctx.lineTo(x, y2);
  ctx.stroke();

  // Bright chrome highlight
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 0.8, y1);
  for (let i = 0; i < coils; i++) {
    ctx.lineTo(x + (i % 2 === 0 ? -width / 2 : width / 2) - 0.8, y1 + step * (i + 0.5) - 0.8);
  }
  ctx.lineTo(x - 0.8, y2);
  ctx.stroke();
  ctx.restore();
}

export function drawGlowCircle(ctx, x, y, r, color, alpha = 0.6) {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hexToRgba(color, alpha));
  g.addColorStop(0.5, hexToRgba(color, alpha * 0.35));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
