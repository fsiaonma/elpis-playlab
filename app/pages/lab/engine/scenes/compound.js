import { drawDioramaPlinth, drawExtrudedBox, drawGlowCircle, clamp, roundRectPath } from '../draw-utils.js';

export function createCompoundScene() {
  return {
    update(dt, time, params) {
      const P = Number(params.principal ?? 10);
      const r = Number(params.rate ?? 10) / 100;
      const years = clamp(Math.round(Number(params.years ?? 25)), 3, 40);
      const monthlyWan = Number(params.monthly ?? 1000) / 10000;

      const mr = r / 12;
      let total = P;
      const series = [];
      for (let y = 1; y <= years; y++) {
        for (let m = 0; m < 12; m++) total = total * (1 + mr) + monthlyWan;
        const invested = P + monthlyWan * y * 12;
        const simple = P * (1 + r * y) + monthlyWan * y * 12 * (1 + r * y * 0.5);
        series.push({ year: y, total, invested, simple });
      }
      const last = series[series.length - 1] || { total: P, invested: P, simple: P };
      const doubleYears = r > 0.001 ? 72 / (r * 100) : 99;
      return { compoundTotal: last.total, simpleTotal: last.simple, totalInvested: last.invested, doubleYears, _series: series };
    },
    render(ctx, w, h, time, params, readouts) {
      const series = readouts._series || [];
      const stageW = Math.min(780, w > 960 ? w - 330 : w - 40);
      const stageH = Math.min(410, h - 245);
      const cx = w / 2;
      const cy = h * 0.5;

      drawDioramaPlinth(ctx, cx, cy + 4, stageW, stageH, 24, {
        topGrad: ['#0f1c2e', '#070d17'],
        sideGrad: ['#070d17', '#020408'],
        accent: '#10b981',
        radius: 26,
      });

      const padL = 62;
      const padR = 38;
      const padT = 54;
      const padB = 50;
      const chartX = cx - stageW / 2 + padL;
      const chartY = cy - stageH / 2 + padT;
      const chartW = stageW - padL - padR;
      const chartH = stageH - padT - padB;
      const baseY = chartY + chartH;

      const maxVal = Math.max(10, ...series.map((s) => s.total)) * 1.14;

      // Ambient emerald glow under the tallest tower
      drawGlowCircle(ctx, chartX + chartW - 40, baseY - 20, 140, '#10b981', 0.16);

      // Subtle dark grid
      ctx.font = '700 11px monospace';
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let i = 0; i <= 4; i++) {
        const v = (maxVal / 4) * i;
        const yy = baseY - (chartH / 4) * i;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(chartX, yy);
        ctx.lineTo(chartX + chartW, yy);
        ctx.stroke();
        ctx.fillText(`${Math.round(v)}万`, chartX - 10, yy);
      }

      // 3D Crystal/Gold Towers
      const step = Math.max(1, Math.ceil(series.length / 15));
      const picked = series.filter((_, idx) => idx % step === 0 || idx === series.length - 1);
      const slotW = chartW / Math.max(1, picked.length);
      const barW = clamp(slotW * 0.56, 10, 28);

      picked.forEach((pt, idx) => {
        const bx = chartX + idx * slotW + (slotW - barW) / 2;
        const totalH = (pt.total / maxVal) * chartH;
        const invH = (pt.invested / maxVal) * chartH;
        const interestH = Math.max(0, totalH - invH);

        // Sapphire principal base
        drawExtrudedBox(ctx, bx, baseY - invH, barW, invH, 8, -7, {
          front: '#38bdf8',
          frontBottom: '#0369a1',
          top: '#7dd3fc',
          side: '#0c4a6e',
          stroke: 'rgba(255,255,255,0.2)',
        });

        // Emerald-to-Gold compound spire
        if (interestH > 1) {
          const isTop = idx === picked.length - 1;
          drawExtrudedBox(ctx, bx, baseY - totalH, barW, interestH, 8, -7, {
            front: isTop ? '#fbbf24' : '#34d399',
            frontBottom: isTop ? '#10b981' : '#047857',
            top: isTop ? '#fef08a' : '#a7f3d0',
            side: isTop ? '#b45309' : '#065f46',
            stroke: 'rgba(255,255,255,0.28)',
          });
        }

        // Subtle floor reflection
        ctx.fillStyle = 'rgba(16, 185, 129, 0.1)';
        ctx.fillRect(bx, baseY + 2, barW, Math.min(12, totalH * 0.06));

        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${pt.year}Y`, bx + barW / 2, baseY + 18);
      });

      // Glowing amber simple-interest laser curve
      ctx.save();
      ctx.strokeStyle = '#fbbf24';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      series.forEach((pt, idx) => {
        const xx = chartX + ((idx + 0.5) / Math.max(1, series.length)) * chartW;
        const yy = baseY - (pt.simple / maxVal) * chartH;
        if (idx === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Legend & 72-rule badge
      const lx = chartX;
      const ly = chartY - 22;
      const items = [
        { color: '#34d399', label: '复利爆发收益' },
        { color: '#38bdf8', label: '累计投入本金' },
        { color: '#fbbf24', label: '单利对比线', dash: true },
      ];
      let offset = 0;
      ctx.font = '700 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (const it of items) {
        if (it.dash) {
          ctx.strokeStyle = it.color;
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 3]);
          ctx.beginPath();
          ctx.moveTo(lx + offset, ly);
          ctx.lineTo(lx + offset + 18, ly);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = it.color;
          roundRectPath(ctx, lx + offset, ly - 5, 14, 10, 3);
          ctx.fill();
        }
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(it.label, lx + offset + 22, ly);
        offset += ctx.measureText(it.label).width + 36;
      }

      const doubleY = Number(readouts.doubleYears || 7.2);
      const pillText = `⚡ 72 法则：约 ${doubleY.toFixed(1)} 年翻倍`;
      const pw = ctx.measureText(pillText).width + 24;
      roundRectPath(ctx, chartX + chartW - pw, ly - 13, pw, 26, 13);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#6ee7b7';
      ctx.textAlign = 'center';
      ctx.fillText(pillText, chartX + chartW - pw / 2, ly);
    },
  };
}
