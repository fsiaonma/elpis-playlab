import { clamp, drawDioramaPlinth, drawGlowCircle, roundRectPath } from '../draw-utils.js';

function pokerMath(params) {
  const potBb = Number(params.potBb ?? 12);
  const betPct = Number(params.betSize ?? 66) / 100;
  const bluffPct = Number(params.bluffFrequency ?? 33) / 100;
  const betBb = potBb * betPct;
  const potOdds = betBb > 0.01 ? potBb / betBb : 8;
  const valuePct = 1 - bluffPct;
  const foldEquity = clamp(0.35 + betPct * 0.4, 0.15, 0.75);
  const ev =
    valuePct * (potBb + betBb * foldEquity) +
    bluffPct * (potBb * foldEquity - betBb * (1 - foldEquity));
  const exploit = Math.abs(0.33 - bluffPct) * 120 + Math.abs(0.66 - betPct) * 45;
  return { potBb, betBb, betPct, bluffPct, potOdds, expectedValue: ev, exploit };
}

function drawCard(ctx, x, y, w, h, rank, suitColor, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  roundRectPath(ctx, -w / 2, -h / 2, w, h, 6);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = suitColor;
  ctx.font = '700 13px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rank, 0, 0);
  ctx.restore();
}

function drawChipStack(ctx, x, y, amount, color, label) {
  const n = clamp(Math.round(amount / 2), 2, 9);
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    ctx.ellipse(x, y - i * 4, 22, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? color : '#0f172a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.stroke();
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 10px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + 18);
}

export function createPokerGtoScene() {
  return {
    update(_dt, _time, params) {
      return pokerMath(params);
    },
    render(ctx, w, h, time, params, readouts) {
      const accent = '#059669';
      const stageW = Math.min(780, w > 960 ? w - 330 : w - 40);
      const stageH = Math.min(410, h - 245);
      const cx = w / 2;
      const cy = h * 0.5;

      drawDioramaPlinth(ctx, cx, cy + 6, stageW, stageH, 22, {
        topGrad: ['#0a2f22', '#041610'],
        sideGrad: ['#041610', '#020a08'],
        accent,
        radius: 26,
      });

      const tableY = cy + 8;
      const tableW = stageW * 0.78;
      const tableH = stageH * 0.62;

      drawGlowCircle(ctx, cx, tableY, Math.min(tableW, tableH) * 0.55, accent, 0.12);

      ctx.save();
      ctx.translate(cx, tableY);
      ctx.scale(1, 0.72);
      ctx.beginPath();
      ctx.ellipse(0, 0, tableW / 2, tableH / 2, 0, 0, Math.PI * 2);
      const felt = ctx.createRadialGradient(0, -20, 40, 0, 0, tableW / 2);
      felt.addColorStop(0, '#1a7a55');
      felt.addColorStop(1, '#0d4f36');
      ctx.fillStyle = felt;
      ctx.fill();
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#3f2d1c';
      ctx.stroke();
      ctx.restore();

      const m = pokerMath(params);
      const potLabel = `${readouts.potBb?.toFixed?.(0) ?? m.potBb.toFixed(0)} BB`;
      const betLabel = `${m.betBb.toFixed(1)} BB`;

      drawChipStack(ctx, cx, tableY - 6, m.potBb, accent, `底池 ${potLabel}`);
      drawChipStack(ctx, cx + tableW * 0.22, tableY + tableH * 0.08, m.betBb, '#f59e0b', `下注 ${betLabel}`);

      drawCard(ctx, cx - 52, tableY + tableH * 0.18, 38, 52, 'A♠', '#0f172a', -0.08);
      drawCard(ctx, cx - 12, tableY + tableH * 0.2, 38, 52, 'K♦', '#dc2626', 0.06);
      drawCard(ctx, cx - 90, tableY - tableH * 0.22, 34, 46, '??', '#64748b', -0.12);
      drawCard(ctx, cx - 52, tableY - tableH * 0.24, 34, 46, '??', '#64748b', 0);
      drawCard(ctx, cx - 14, tableY - tableH * 0.22, 34, 46, '??', '#64748b', 0.1);

      const villainX = cx - tableW * 0.28;
      const villainY = tableY - tableH * 0.34;
      ctx.fillStyle = 'rgba(15,23,42,0.55)';
      roundRectPath(ctx, villainX - 48, villainY - 18, 96, 36, 10);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 11px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('对手跟注范围', villainX, villainY - 2);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 10px monospace';
      ctx.fillText(`诈唬 ${(m.bluffPct * 100).toFixed(0)}%`, villainX, villainY + 12);

      const barW = tableW * 0.34;
      const barX = cx + tableW * 0.08;
      const barBase = tableY + tableH * 0.22;
      const exploitH = clamp((readouts.exploit ?? m.exploit) / 100, 0, 1) * 56;
      ctx.fillStyle = 'rgba(15,23,42,0.45)';
      roundRectPath(ctx, barX, barBase - 60, barW, 64, 8);
      ctx.fill();
      ctx.fillStyle = exploitH > 0.35 ? '#f97316' : accent;
      roundRectPath(ctx, barX + 6, barBase - exploitH - 4, barW - 12, exploitH, 6);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 10px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText('可被剥削', barX + 8, barBase - 66);
      ctx.font = '700 12px monospace';
      ctx.fillText(`${(readouts.exploit ?? m.exploit).toFixed(0)}%`, barX + 8, barBase + 14);

      const pulse = 0.5 + 0.5 * Math.sin(time * 2.2);
      ctx.globalAlpha = 0.35 + pulse * 0.25;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx + tableW * 0.22, tableY + tableH * 0.02, 28 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    },
  };
}