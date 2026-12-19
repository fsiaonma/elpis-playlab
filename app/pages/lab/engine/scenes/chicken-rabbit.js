import { drawDioramaPlinth, drawGlowCircle, hexToRgba, roundRectPath, clamp } from '../draw-utils.js';

export function createChickenRabbitScene() {
  let prevRabbits = -1;
  let prevHeads = -1;
  const popScale = new Map();
  const sparks = [];
  const floatTexts = [];
  const confetti = [];
  let wasSolved = false;
  let autoSolving = false;
  let autoTimer = 0;

  function spawnMorph(x, y, toRabbit) {
    const color = toRabbit ? '#34d399' : '#fbbf24';
    floatTexts.push({ x, y: y - 12, vy: -42, text: toRabbit ? '+2脚' : '-2脚', color, life: 0.95 });
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 90;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2.5 + Math.random() * 2.5, color, life: 0.55 });
    }
  }

  function spawnConfetti(cx, cy) {
    const palette = ['#fbbf24', '#34d399', '#38bdf8', '#fb7185', '#c084fc'];
    for (let i = 0; i < 65; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 110 + Math.random() * 260;
      confetti.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 180,
        size: 5 + Math.random() * 6,
        color: palette[i % palette.length],
        life: 1.9 + Math.random() * 0.7,
        rot: Math.random() * Math.PI,
      });
    }
  }

  function drawGlossyChick(ctx, x, y, scale, bob, solved) {
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(scale, scale);

    // Contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 14 - bob * 0.45, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2 bright feet
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 7); ctx.lineTo(-4, 15);
    ctx.moveTo(4, 7); ctx.lineTo(4, 15);
    ctx.stroke();

    // Soft 3D gradient body
    const g = ctx.createRadialGradient(-4, -5, 2, 0, 2, 16);
    g.addColorStop(0, '#fef08a');
    g.addColorStop(0.55, '#facc15');
    g.addColorStop(1, '#ca8a04');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glossy specular shine
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(-4, -5, 4.5, 2.2, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Comb
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(0, -11, 3.3, 0, Math.PI * 2);
    ctx.arc(3.8, -9.8, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Beak
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(10, -2); ctx.lineTo(16.5, 0.5); ctx.lineTo(10, 3);
    ctx.closePath();
    ctx.fill();

    // Twinkling eye
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(6.2, -3, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6.8, -3.7, 0.7, 0, Math.PI * 2);
    ctx.fill();

    // Foot badge
    ctx.fillStyle = solved ? 'rgba(16, 185, 129, 0.25)' : 'rgba(251, 191, 36, 0.22)';
    roundRectPath(ctx, -9, 17, 18, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = '800 8.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2脚', 0, 23);

    ctx.restore();
  }

  function drawGlossyRabbit(ctx, x, y, scale, bob, solved) {
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 14 - bob * 0.45, 14, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4 paws
    ctx.fillStyle = '#cbd5e1';
    [-8.5, -3.2, 3.2, 8.5].forEach((fx) => {
      ctx.beginPath();
      ctx.ellipse(fx, 12.5, 2.3, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Ears
    const earG = ctx.createLinearGradient(0, -25, 0, -6);
    earG.addColorStop(0, '#ffffff');
    earG.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = earG;
    ctx.beginPath();
    ctx.ellipse(-4.6, -16, 3.8, 9.5, -0.16, 0, Math.PI * 2);
    ctx.ellipse(4.6, -16, 3.8, 9.5, 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f9a8d4';
    ctx.beginPath();
    ctx.ellipse(-4.6, -16, 1.8, 5.8, -0.16, 0, Math.PI * 2);
    ctx.ellipse(4.6, -16, 1.8, 5.8, 0.16, 0, Math.PI * 2);
    ctx.fill();

    // 3D glossy body
    const g = ctx.createRadialGradient(-4, -5, 2, 0, 2, 16);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.65, '#f1f5f9');
    g.addColorStop(1, '#94a3b8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tail
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-13, 2, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Eye + blush
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(6.5, -2.5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(7.1, -3.2, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(244, 114, 182, 0.65)';
    ctx.beginPath();
    ctx.arc(4, 2.2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Foot badge
    ctx.fillStyle = solved ? 'rgba(16, 185, 129, 0.35)' : 'rgba(52, 211, 153, 0.22)';
    roundRectPath(ctx, -9, 17, 18, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '800 8.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('4脚', 0, 23);

    ctx.restore();
  }

  return {
    triggerAction(key) {
      if (key === 'autoSolve') {
        autoSolving = true;
        autoTimer = 0;
      }
    },
    update(dt, time, params, setParam) {
      const totalHeads = Math.max(1, Math.round(Number(params.totalHeads ?? 35)));
      const targetFeet = Math.round(Number(params.targetFeet ?? 94));
      let rabbits = clamp(Math.round(Number(params.rabbits ?? 0)), 0, totalHeads);

      if (autoSolving) {
        autoTimer += dt;
        const ideal = clamp(Math.round((targetFeet - totalHeads * 2) / 2), 0, totalHeads);
        if (autoTimer >= 0.11) {
          autoTimer = 0;
          if (rabbits < ideal) setParam('rabbits', ++rabbits);
          else if (rabbits > ideal) setParam('rabbits', --rabbits);
          else autoSolving = false;
        }
      }

      for (const [k, v] of popScale.entries()) {
        const nv = v + (1 - v) * Math.min(1, dt * 12);
        if (Math.abs(nv - 1) < 0.01) popScale.delete(k);
        else popScale.set(k, nv);
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (let i = floatTexts.length - 1; i >= 0; i--) {
        const f = floatTexts[i];
        f.y += f.vy * dt; f.life -= dt;
        if (f.life <= 0) floatTexts.splice(i, 1);
      }
      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 440 * dt; c.rot += dt * 7; c.life -= dt;
        if (c.life <= 0) confetti.splice(i, 1);
      }

      const chickens = totalHeads - rabbits;
      const currentFeet = chickens * 2 + rabbits * 4;
      return { chickens, rabbits, currentFeet, feetDiff: currentFeet - targetFeet };
    },
    render(ctx, w, h, time, params) {
      const totalHeads = Math.max(1, Math.round(Number(params.totalHeads ?? 35)));
      const targetFeet = Math.round(Number(params.targetFeet ?? 94));
      const rabbits = clamp(Math.round(Number(params.rabbits ?? 0)), 0, totalHeads);
      const chickens = totalHeads - rabbits;
      const currentFeet = chickens * 2 + rabbits * 4;
      const solved = currentFeet === targetFeet;

      const stageW = Math.min(780, w > 960 ? w - 330 : w - 40);
      const stageH = Math.min(410, h - 245);
      const cx = w / 2;
      const cy = h * 0.5;

      // Floating night-meadow 3D diorama slab
      drawDioramaPlinth(ctx, cx, cy + 4, stageW, stageH, 26, {
        topGrad: solved ? ['#064e3b', '#022c22'] : ['#143528', '#0a1f18'],
        sideGrad: ['#5c3d24', '#2b1b0f'],
        accent: solved ? '#10b981' : '#f59e0b',
        radius: 28,
      });

      if (solved) {
        drawGlowCircle(ctx, cx, cy, stageW * 0.42, '#10b981', 0.22);
      }

      const left = cx - stageW / 2 + 22;
      const top = cy - stageH / 2 + 22;
      const innerW = stageW - 44;
      const innerH = stageH - 76;

      // Mowed meadow stripes
      ctx.save();
      roundRectPath(ctx, left, top, innerW, innerH, 18);
      ctx.clip();
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(52, 211, 153, 0.07)' : 'rgba(0, 0, 0, 0.08)';
        ctx.fillRect(left + (innerW / 10) * i, top, innerW / 10, innerH);
      }
      ctx.restore();

      // Warm wooden glowing fence rail
      ctx.strokeStyle = solved ? '#34d399' : '#b45309';
      ctx.lineWidth = 3;
      roundRectPath(ctx, left, top, innerW, innerH, 18);
      ctx.stroke();

      const cols = Math.min(10, Math.max(4, Math.ceil(Math.sqrt(totalHeads * (innerW / Math.max(120, innerH))))));
      const rows = Math.ceil(totalHeads / cols);
      const cellW = innerW / cols;
      const cellH = innerH / rows;
      const baseScale = clamp(Math.min(cellW / 44, cellH / 52), 0.58, 1.25);

      for (let i = 0; i < totalHeads; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const ax = left + cellW * (col + 0.5);
        const ay = top + cellH * (row + 0.52);
        const isRabbit = i < rabbits;

        const changed =
          prevRabbits >= 0 &&
          prevHeads === totalHeads &&
          ((i >= prevRabbits && i < rabbits) || (i >= rabbits && i < prevRabbits));
        if (changed) {
          popScale.set(i, 1.48);
          spawnMorph(ax, ay, isRabbit);
        }

        const ps = popScale.get(i) || 1;
        const bob = Math.sin(time * (solved ? 8.5 : isRabbit ? 4.2 : 3.1) + i * 0.65) * (solved ? 6 : 2.1);
        if (isRabbit) drawGlossyRabbit(ctx, ax, ay, baseScale * ps, bob, solved);
        else drawGlossyChick(ctx, ax, ay, baseScale * ps, bob, solved);
      }

      if (solved && !wasSolved) spawnConfetti(cx, cy - 20);
      wasSolved = solved;
      prevRabbits = rabbits;
      prevHeads = totalHeads;

      // Morph sparks
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const s of sparks) {
        ctx.fillStyle = hexToRgba(s.color, clamp(s.life * 1.8, 0, 1));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Floating +2脚 / -2脚
      for (const f of floatTexts) {
        ctx.save();
        ctx.globalAlpha = clamp(f.life, 0, 1);
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = f.color;
        ctx.shadowColor = f.color;
        ctx.shadowBlur = 8;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      // Luminous bottom progress gauge
      const barY = top + innerH + 16;
      const barH = 26;
      const minF = totalHeads * 2;
      const maxF = totalHeads * 4;
      const curRatio = clamp((currentFeet - minF) / Math.max(1, maxF - minF), 0, 1);
      const tgtRatio = clamp((targetFeet - minF) / Math.max(1, maxF - minF), 0, 1);

      roundRectPath(ctx, left, barY, innerW, barH, 13);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const fillW = Math.max(20, (innerW - 4) * curRatio);
      const fg = ctx.createLinearGradient(left, 0, left + fillW, 0);
      if (solved) { fg.addColorStop(0, '#059669'); fg.addColorStop(1, '#34d399'); }
      else { fg.addColorStop(0, '#d97706'); fg.addColorStop(1, '#fbbf24'); }
      roundRectPath(ctx, left + 2, barY + 2, fillW, barH - 4, 11);
      ctx.fillStyle = fg;
      ctx.fill();

      // Target laser tick
      const tx = left + innerW * tgtRatio;
      ctx.strokeStyle = '#fb7185';
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tx, barY - 4);
      ctx.lineTo(tx, barY + barH + 4);
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.font = '800 12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        solved
          ? `🎉 完美命中！${chickens} 只鸡 + ${rabbits} 只兔 = ${currentFeet} 只脚`
          : `当前 ${currentFeet} 脚  ·  目标 ${targetFeet} 脚（${currentFeet < targetFeet ? `还差 ${targetFeet - currentFeet}` : `多了 ${currentFeet - targetFeet}`}）`,
        cx,
        barY + barH / 2,
      );

      for (const c of confetti) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = clamp(c.life, 0, 1);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size * 0.6);
        ctx.restore();
      }
    },
  };
}
