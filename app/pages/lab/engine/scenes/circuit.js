import { drawDioramaPlinth, drawGlowCircle, hexToRgba, roundRectPath, clamp } from '../draw-utils.js';

export function createCircuitScene() {
  let switchHit = null;
  let bulb2Hit = null;
  let sparkFlash = 0;

  function drawElectronStream(ctx, points, phase, speed, color = '#fbbf24') {
    if (speed <= 0.01) return;
    let totalLen = 0;
    const segs = [];
    for (let i = 0; i < points.length - 1; i++) {
      const len = Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]);
      segs.push({ a: points[i], b: points[i + 1], len, start: totalLen });
      totalLen += len;
    }
    const spacing = 36;
    const count = Math.floor(totalLen / spacing);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
      const dist = ((i * spacing + phase * speed * 95) % totalLen + totalLen) % totalLen;
      const seg = segs.find((s) => dist >= s.start && dist <= s.start + s.len);
      if (!seg) continue;
      const t = (dist - seg.start) / Math.max(1, seg.len);
      const x = seg.a[0] + (seg.b[0] - seg.a[0]) * t;
      const y = seg.a[1] + (seg.b[1] - seg.a[1]) * t;
      drawGlowCircle(ctx, x, y, 10, color, 0.75);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEdisonBulb(ctx, x, y, power, ok, label) {
    const glow = ok ? clamp(power / 10, 0, 1.35) : 0;
    ctx.save();

    if (glow > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawGlowCircle(ctx, x, y - 6, 42 + glow * 64, '#fbbf24', Math.min(0.85, 0.25 + glow * 0.45));
      drawGlowCircle(ctx, x, y - 6, 22 + glow * 28, '#fef08a', Math.min(0.95, 0.35 + glow * 0.5));
      ctx.restore();
    }

    const liftY = ok ? 0 : -14;
    ctx.translate(0, liftY);

    // Brass screw base
    const baseG = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
    baseG.addColorStop(0, '#78350f');
    baseG.addColorStop(0.5, '#fbbf24');
    baseG.addColorStop(1, '#78350f');
    roundRectPath(ctx, x - 14, y + 12, 28, 13, 4);
    ctx.fillStyle = ok ? baseG : '#475569';
    ctx.fill();

    // Glass dome
    const domeG = ctx.createRadialGradient(x - 6, y - 12, 2, x, y - 4, 24);
    if (ok && glow > 0.05) {
      domeG.addColorStop(0, '#ffffff');
      domeG.addColorStop(0.4, `rgba(254, 240, 138, ${0.7 + Math.min(0.3, glow * 0.25)})`);
      domeG.addColorStop(1, `rgba(245, 158, 11, ${0.4 + Math.min(0.45, glow * 0.3)})`);
    } else {
      domeG.addColorStop(0, 'rgba(226, 232, 240, 0.35)');
      domeG.addColorStop(1, 'rgba(30, 41, 59, 0.55)');
    }
    ctx.beginPath();
    ctx.arc(x, y - 6, 22, 0, Math.PI * 2);
    ctx.fillStyle = domeG;
    ctx.fill();
    ctx.strokeStyle = ok ? (glow > 0.1 ? '#fde047' : 'rgba(148,163,184,0.6)') : '#f43f5e';
    ctx.lineWidth = 1.8;
    ctx.setLineDash(ok ? [] : [4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Tungsten filament
    ctx.strokeStyle = ok ? (glow > 0.1 ? '#ffffff' : '#64748b') : '#f43f5e';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = glow > 0.1 ? 14 : 0;
    ctx.lineWidth = glow > 0.1 ? 2.6 : 1.6;
    ctx.beginPath();
    if (ok) {
      ctx.moveTo(x - 6, y + 8);
      ctx.lineTo(x - 4, y - 8);
      ctx.lineTo(x, y - 2);
      ctx.lineTo(x + 4, y - 8);
      ctx.lineTo(x + 6, y + 8);
    } else {
      ctx.moveTo(x - 7, y - 12); ctx.lineTo(x + 7, y + 2);
      ctx.moveTo(x + 7, y - 12); ctx.lineTo(x - 7, y + 2);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Specular glass highlight
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(x - 8, y - 14, 5, 2.6, -0.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '800 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(ok ? `${label} · ${power.toFixed(1)}W` : `${label} (已拧下)`, x, y + 40 - liftY);
    ctx.restore();
  }

  return {
    handleClick(mx, my, params, setParam) {
      if (switchHit && Math.hypot(mx - switchHit.x, my - switchHit.y) < 38) {
        sparkFlash = 1;
        setParam('switchOn', !params.switchOn);
        return true;
      }
      if (bulb2Hit && Math.hypot(mx - bulb2Hit.x, my - bulb2Hit.y) < 38) {
        sparkFlash = 0.8;
        setParam('bulb2Ok', !params.bulb2Ok);
        return true;
      }
      return false;
    },
    update(dt, time, params) {
      sparkFlash = Math.max(0, sparkFlash - dt * 4);
      const mode = String(params.mode || 'parallel');
      const V = Number(params.voltage ?? 6);
      const r1 = Math.max(0.5, Number(params.r1 ?? 6));
      const r2 = Math.max(0.5, Number(params.r2 ?? 6));
      const switchOn = Boolean(params.switchOn ?? true);
      const bulb2Ok = Boolean(params.bulb2Ok ?? true);

      if (!switchOn) return { totalCurrent: 0, p1: 0, p2: 0, totalR: 0, i1: 0, i2: 0 };
      if (mode === 'series') {
        if (!bulb2Ok) return { totalCurrent: 0, p1: 0, p2: 0, totalR: 999, i1: 0, i2: 0 };
        const totalR = r1 + r2;
        const I = V / totalR;
        return { totalCurrent: I, p1: I * I * r1, p2: I * I * r2, totalR, i1: I, i2: I };
      }
      const i1 = V / r1;
      const i2 = bulb2Ok ? V / r2 : 0;
      const totalCurrent = i1 + i2;
      const totalR = totalCurrent > 0 ? V / totalCurrent : 999;
      return { totalCurrent, p1: i1 * V, p2: i2 * V, totalR, i1, i2 };
    },
    render(ctx, w, h, time, params, readouts) {
      const mode = String(params.mode || 'parallel');
      const V = Number(params.voltage ?? 6);
      const switchOn = Boolean(params.switchOn ?? true);
      const bulb2Ok = Boolean(params.bulb2Ok ?? true);
      const iTotal = Number(readouts.totalCurrent || 0);

      const stageW = Math.min(780, w > 960 ? w - 330 : w - 40);
      const stageH = Math.min(410, h - 245);
      const cx = w / 2;
      const cy = h * 0.5;

      // Dark anodized PCB lab board
      drawDioramaPlinth(ctx, cx, cy + 4, stageW, stageH, 24, {
        topGrad: ['#0f2027', '#081218'],
        sideGrad: ['#081218', '#020508'],
        accent: iTotal > 0.05 ? '#38bdf8' : '#64748b',
        radius: 26,
      });

      const bx = cx - stageW / 2 + 24;
      const by = cy - stageH / 2 + 24;
      const bw = stageW - 48;
      const bh = stageH - 48;

      // Subtle PCB copper dot grid
      ctx.fillStyle = 'rgba(56, 189, 248, 0.09)';
      for (let gx = bx + 18; gx < bx + bw - 12; gx += 22) {
        for (let gy = by + 18; gy < by + bh - 12; gy += 22) {
          ctx.beginPath();
          ctx.arc(gx, gy, 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4 brass corner mounting screws
      [[bx + 8, by + 8], [bx + bw - 8, by + 8], [bx + 8, by + bh - 8], [bx + bw - 8, by + bh - 8]].forEach(([sx, sy]) => {
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx - 3, sy - 2); ctx.lineTo(sx + 3, sy + 2);
        ctx.stroke();
      });

      const leftX = cx - Math.min(220, stageW * 0.31);
      const rightX = cx + Math.min(220, stageW * 0.31);
      const topY = cy - 90;
      const midY = cy + 6;
      const botY = cy + 102;

      const drawTrace = (pts, active, color = '#38bdf8') => {
        ctx.save();
        ctx.strokeStyle = active ? hexToRgba(color, 0.35) : 'rgba(71, 85, 105, 0.45)';
        ctx.lineWidth = active ? 9 : 6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
        ctx.stroke();

        ctx.strokeStyle = active ? color : '#334155';
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.restore();
      };

      const i1 = Number(readouts.i1 ?? iTotal);
      const i2 = Number(readouts.i2 ?? iTotal);

      if (mode === 'series') {
        const loop = [[leftX, botY], [leftX, topY], [rightX, topY], [rightX, botY], [leftX, botY]];
        drawTrace(loop, iTotal > 0.01, '#fbbf24');
        drawElectronStream(ctx, loop, time, iTotal, '#fbbf24');
        drawEdisonBulb(ctx, cx - 80, topY - 4, Number(readouts.p1 || 0), true, 'L1');
        drawEdisonBulb(ctx, cx + 88, topY - 4, Number(readouts.p2 || 0), bulb2Ok, 'L2');
        bulb2Hit = { x: cx + 88, y: topY - 4 };
      } else {
        drawTrace([[leftX, botY], [leftX, topY]], iTotal > 0.01, '#fbbf24');
        drawTrace([[rightX, topY], [rightX, botY], [leftX, botY]], iTotal > 0.01, '#fbbf24');
        drawTrace([[leftX, topY], [rightX, topY]], i1 > 0.01, '#38bdf8');
        drawTrace([[leftX, midY], [rightX, midY]], i2 > 0.01, '#34d399');

        drawElectronStream(ctx, [[leftX, botY], [leftX, topY]], time, iTotal, '#fbbf24');
        drawElectronStream(ctx, [[rightX, topY], [rightX, botY], [leftX, botY]], time, iTotal, '#fbbf24');
        drawElectronStream(ctx, [[leftX, topY], [rightX, topY]], time, i1, '#38bdf8');
        drawElectronStream(ctx, [[leftX, midY], [rightX, midY]], time, i2, '#34d399');

        drawEdisonBulb(ctx, cx, topY - 4, Number(readouts.p1 || 0), true, 'L1');
        drawEdisonBulb(ctx, cx, midY - 4, Number(readouts.p2 || 0), bulb2Ok, 'L2');
        bulb2Hit = { x: cx, y: midY - 4 };
      }

      // 3D Lab Power Supply Block (bottom-left)
      const batX = cx - 95;
      roundRectPath(ctx, batX - 44, botY - 22, 88, 44, 10);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      roundRectPath(ctx, batX - 36, botY - 14, 52, 28, 6);
      ctx.fillStyle = '#020617';
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 10;
      ctx.font = '800 13px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${V.toFixed(1)}V`, batX - 10, botY);
      ctx.shadowBlur = 0;

      // Positive gold terminal cap
      ctx.fillStyle = '#f59e0b';
      roundRectPath(ctx, batX + 22, botY - 14, 14, 28, 4);
      ctx.fill();

      // Tactile Knife Switch (bottom-right)
      const swX = cx + 95;
      switchHit = { x: swX, y: botY };
      roundRectPath(ctx, swX - 32, botY - 14, 64, 28, 8);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = switchOn ? 'rgba(52,211,153,0.45)' : 'rgba(244,63,94,0.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(swX - 20, botY, 5.5, 0, Math.PI * 2);
      ctx.arc(swX + 20, botY, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = switchOn ? '#34d399' : '#f43f5e';
      ctx.shadowColor = switchOn ? '#34d399' : '#f43f5e';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(swX - 20, botY);
      if (switchOn) ctx.lineTo(swX + 20, botY);
      else ctx.lineTo(swX + 14, botY - 26);
      ctx.stroke();
      ctx.shadowBlur = 0;

      if (sparkFlash > 0.05) {
        drawGlowCircle(ctx, swX + 18, botY - 4, 26 * sparkFlash, '#fef08a', 0.9);
      }

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(switchOn ? '开关：闭合（点击断开）' : '开关：断开（点击闭合）', swX, botY + 30);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.font = '600 11px sans-serif';
      ctx.fillText('⚡ 可直接点击画布中的「刀闸开关」或「L2 灯泡」实时互动', cx, by + bh - 6);
    },
  };
}
