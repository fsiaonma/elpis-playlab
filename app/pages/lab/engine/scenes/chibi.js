import { drawDioramaPlinth, drawGlowArrow, drawGlowCircle, hexToRgba, clamp, roundRectPath } from '../draw-utils.js';

export function createChibiScene() {
  let attacking = false;
  let attackT = 0;
  const caoShips = Array.from({ length: 7 }, (_, i) => ({ idx: i, burned: 0 }));
  const wuShips = Array.from({ length: 4 }, (_, i) => ({ idx: i, burned: 0 }));
  const embers = [];

  function resetBattle() {
    attacking = false;
    attackT = 0;
    caoShips.forEach((s) => (s.burned = 0));
    wuShips.forEach((s) => (s.burned = 0));
    embers.length = 0;
  }

  function spawnEmber(x, y, vx, vy) {
    embers.push({
      x,
      y,
      vx: vx + (Math.random() - 0.5) * 40,
      vy: vy - 25 - Math.random() * 45,
      life: 0.7 + Math.random() * 0.6,
      size: 2 + Math.random() * 4,
    });
  }

  function drawWarJunk(ctx, x, y, team, burned, time, seed) {
    ctx.save();
    ctx.translate(x, y + Math.sin(time * 2.4 + seed) * 2.2);

    // Water reflection shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Curved wooden hull
    ctx.fillStyle = burned > 0.3 ? '#450a0a' : team === 'cao' ? '#57534e' : '#991b1b';
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.quadraticCurveTo(-18, 12, 0, 12);
    ctx.quadraticCurveTo(18, 12, 24, 0);
    ctx.lineTo(18, -5);
    ctx.lineTo(-18, -5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = burned > 0.3 ? '#f97316' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Mast & billowing sail
    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -4); ctx.lineTo(0, -28);
    ctx.stroke();

    ctx.fillStyle = team === 'cao' ? '#e7e5e4' : '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.quadraticCurveTo(14, -18, 2, -8);
    ctx.lineTo(-8, -8);
    ctx.quadraticCurveTo(-12, -18, -6, -26);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = team === 'cao' ? '#1c1917' : '#991b1b';
    ctx.font = '900 9px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team === 'cao' ? '曹' : '吴', -1, -17);

    // Multi-layered inferno flame
    if (burned > 0.04) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const r = 14 + burned * 26 + Math.sin(time * 14 + seed * 3) * 4;
      drawGlowCircle(ctx, 0, -10, r * 1.4, '#f97316', 0.65);
      drawGlowCircle(ctx, 0, -14, r * 0.75, '#fef08a', 0.85);
      ctx.restore();
    }

    ctx.restore();
  }

  return {
    triggerAction(key) {
      if (key === 'ignite') {
        resetBattle();
        attacking = true;
      }
    },
    update(dt, time, params) {
      const angle = Number(params.windAngle ?? -45);
      const speed = Number(params.windSpeed ?? 6);
      const chained = Boolean(params.chained ?? true);
      const diff = Math.abs(angle - -45);
      const windFavor = Math.max(0, Math.round((1 - diff / 135) * 100));

      if (attacking) {
        attackT += dt * (0.45 + speed * 0.11);
        if (windFavor >= 50 && attackT > 0.72) {
          caoShips[3].burned = Math.min(1, caoShips[3].burned + dt * 1.7);
          if (chained) {
            for (let i = 0; i < caoShips.length; i++) {
              if (attackT > 0.82 + Math.abs(i - 3) * 0.25) {
                caoShips[i].burned = Math.min(1, caoShips[i].burned + dt * 1.5);
              }
            }
          }
        } else if (windFavor < 35 && attackT > 0.62) {
          wuShips.forEach((s) => (s.burned = Math.min(1, s.burned + dt * 1.2)));
        }
        if (attackT > 3.8) attacking = false;
      }

      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.x += e.vx * dt; e.y += e.vy * dt; e.life -= dt;
        if (e.life <= 0) embers.splice(i, 1);
      }

      const caoBurned = Math.round((caoShips.reduce((a, b) => a + b.burned, 0) / caoShips.length) * 100);
      const wuBurned = Math.round((wuShips.reduce((a, b) => a + b.burned, 0) / wuShips.length) * 100);
      return { caoBurned, wuBurned, windFavor };
    },
    render(ctx, w, h, time, params, readouts) {
      const angleDeg = Number(params.windAngle ?? -45);
      const speed = Number(params.windSpeed ?? 6);
      const chained = Boolean(params.chained ?? true);
      const windFavor = Number(readouts.windFavor || 0);
      const totalFire = Number(readouts.caoBurned || 0) + Number(readouts.wuBurned || 0);

      const stageW = Math.min(780, w > 960 ? w - 330 : w - 40);
      const stageH = Math.min(410, h - 245);
      const cx = w / 2;
      const cy = h * 0.5;
      const left = cx - stageW / 2;
      const top = cy - stageH / 2;

      drawDioramaPlinth(ctx, cx, cy + 4, stageW, stageH, 26, {
        topGrad: ['#082f49', '#041725'],
        sideGrad: ['#1c1917', '#09090b'],
        accent: totalFire > 20 ? '#f97316' : '#38bdf8',
        radius: 26,
      });

      ctx.save();
      roundRectPath(ctx, left + 2, top + 6, stageW - 4, stageH - 4, 24);
      ctx.clip();

      // Moonlit river shimmer
      drawGlowCircle(ctx, cx + 110, cy, 180, '#38bdf8', 0.14);
      if (totalFire > 15) {
        drawGlowCircle(ctx, cx, top + 120, 260, '#f97316', Math.min(0.38, totalFire / 220));
      }

      // Contoured dark cliffs (North Cao bank)
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.moveTo(left, top); ctx.lineTo(left + stageW, top); ctx.lineTo(left + stageW, top + 66);
      ctx.quadraticCurveTo(cx, top + 96, left, top + 62);
      ctx.closePath();
      ctx.fill();

      // South Sun-Liu bank
      ctx.fillStyle = '#14261c';
      ctx.beginPath();
      ctx.moveTo(left, top + stageH + 10); ctx.lineTo(left + stageW, top + stageH + 10);
      ctx.lineTo(left + stageW, top + stageH - 60);
      ctx.quadraticCurveTo(cx, top + stageH - 90, left, top + stageH - 54);
      ctx.closePath();
      ctx.fill();

      // Glowing river wave lines
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.18)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 11; i++) {
        const ry = top + 100 + i * 21;
        ctx.beginPath();
        ctx.moveTo(left + 16, ry + Math.sin(time * 2 + i) * 3);
        ctx.bezierCurveTo(cx - 120, ry - 7, cx + 120, ry + 7, left + stageW - 16, ry + Math.cos(time * 2 + i) * 3);
        ctx.stroke();
      }

      // Silky glowing wind ribbons
      const rad = ((angleDeg - 90) * Math.PI) / 180;
      const wx = Math.cos(rad);
      const wy = Math.sin(rad);
      ctx.strokeStyle = windFavor >= 55 ? 'rgba(52, 211, 153, 0.42)' : 'rgba(186, 230, 253, 0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 18; i++) {
        const sx = left + (((i * 197 + time * wx * speed * 32) % stageW + stageW) % stageW);
        const sy = top + (((i * 131 + time * wy * speed * 32) % stageH + stageH) % stageH);
        const len = 30 + speed * 5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + wx * len * 0.5 - wy * 6, sy + wy * len * 0.5 + wx * 6, sx + wx * len, sy + wy * len);
        ctx.stroke();
      }

      // Cao fleet + glowing iron chain
      const caoY = top + 108;
      const gap = Math.min(72, (stageW - 210) / 6);
      const caoStartX = cx - gap * 3;
      if (chained) {
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([7, 4]);
        ctx.beginPath();
        ctx.moveTo(caoStartX, caoY + 4);
        ctx.lineTo(caoStartX + gap * 6, caoY + 4);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      caoShips.forEach((s, i) => {
        const sx = caoStartX + i * gap;
        drawWarJunk(ctx, sx, caoY, 'cao', s.burned, time, i);
        if (s.burned > 0.1 && Math.random() < 0.35) spawnEmber(sx, caoY - 12, wx * 45, wy * 45);
      });

      // Sun-Liu fleet
      const wuY = top + stageH - 92;
      const wuStartX = cx - gap * 1.5;
      wuShips.forEach((s, i) => {
        const sx = wuStartX + i * gap;
        drawWarJunk(ctx, sx, wuY, 'wu', s.burned, time, i + 10);
        if (s.burned > 0.1 && Math.random() < 0.35) spawnEmber(sx, wuY - 12, wx * 45, wy * 45);
      });

      // Blazing charging fire ship
      if (attacking || attackT > 0) {
        const p = clamp(attackT, 0, 1);
        const startX = cx + 10;
        const startY = wuY - 16;
        const targetX = windFavor >= 50 ? cx : startX + wx * 120;
        const targetY = windFavor >= 50 ? caoY + 14 : clamp(startY + wy * 90, caoY, wuY + 18);
        const fx = startX + (targetX - startX) * p;
        const fy = startY + (targetY - startY) * p;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawGlowCircle(ctx, fx, fy, 36 + Math.sin(time * 18) * 6, '#f97316', 0.85);
        drawGlowCircle(ctx, fx, fy, 16, '#fef08a', 0.95);
        ctx.restore();
        if (Math.random() < 0.6) spawnEmber(fx, fy, -wx * 20, 15);
      }

      // Drifting glowing embers
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const e of embers) {
        ctx.fillStyle = hexToRgba('#fb923c', clamp(e.life, 0, 1));
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Luminous brass compass rose
      const compX = left + stageW - 72;
      const compY = cy;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
      ctx.beginPath();
      ctx.arc(compX, compY, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      drawGlowArrow(ctx, compX - wx * 18, compY - wy * 18, compX + wx * 22, compY + wy * 22, windFavor >= 55 ? '#34d399' : '#38bdf8', '', 3.5);
      ctx.fillStyle = '#fde68a';
      ctx.font = '800 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('北', compX, compY - 26);
      ctx.fillStyle = windFavor >= 55 ? '#6ee7b7' : '#94a3b8';
      ctx.fillText(windFavor >= 55 ? '东南风 ✓' : windFavor <= 35 ? '逆风 ✕' : '侧风', compX, compY + 52);

      // Bank titles
      ctx.fillStyle = '#f5f5f4';
      ctx.font = '800 13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`北岸 · 曹军水寨${chained ? '（铁索连环）' : '（已解链）'}`, left + 24, top + 36);
      ctx.fillText('南岸 · 孙刘联军', left + 24, top + stageH - 22);

      ctx.restore();
    },
  };
}
