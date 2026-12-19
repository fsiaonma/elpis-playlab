import {
  drawDioramaPlinth,
  drawGlowArrow,
  drawGlowCircle,
  drawMetalSpring,
  hexToRgba,
  lerp,
  clamp,
  roundRectPath,
} from '../draw-utils.js';

const LIQUIDS = {
  0.8: { name: '煤油', hex: '#eab308', top: 'rgba(253, 224, 71, 0.55)', body: 'rgba(202, 138, 4, 0.42)', deep: 'rgba(113, 63, 18, 0.65)' },
  1.0: { name: '清水', hex: '#0ea5e9', top: 'rgba(125, 211, 252, 0.62)', body: 'rgba(14, 165, 233, 0.38)', deep: 'rgba(3, 105, 161, 0.68)' },
  1.2: { name: '浓盐水', hex: '#14b8a6', top: 'rgba(94, 234, 212, 0.62)', body: 'rgba(20, 184, 166, 0.42)', deep: 'rgba(15, 118, 110, 0.72)' },
  1.4: { name: '蜂蜜', hex: '#f59e0b', top: 'rgba(252, 211, 77, 0.68)', body: 'rgba(217, 119, 6, 0.55)', deep: 'rgba(120, 53, 15, 0.80)' },
};

export function createBuoyancyScene() {
  let blockRatioY = 0.44;
  let blockVel = 0;
  let smoothWater = 0.68;
  let smoothDisplaced = 0;
  let prevSubmerged = 0;
  const bubbles = Array.from({ length: 18 }, () => ({
    u: 0.08 + Math.random() * 0.84,
    v: Math.random(),
    r: 1.5 + Math.random() * 3.5,
    sp: 0.08 + Math.random() * 0.14,
  }));
  const splashes = [];

  function spawnSplash(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      splashes.push({
        x: x + (Math.random() - 0.5) * 60,
        y,
        vx: (Math.random() - 0.5) * 140,
        vy: -70 - Math.random() * 140,
        r: 2 + Math.random() * 3.2,
        life: 0.6 + Math.random() * 0.35,
        color,
      });
    }
  }

  let lastBlockScreen = { x: 0, y: 0 };

  return {
    update(dt, time, params) {
      const vol = 200;
      const g = 10;
      const waterLevel = clamp(Number(params.waterLevel ?? 68) / 100, 0.16, 0.94);
      const rhoObj = Number(params.objectDensity ?? 0.75);
      const rhoLiq = Number(params.liquidDensity ?? 1.0);
      const hooked = Boolean(params.hooked ?? true);
      const liq = LIQUIDS[rhoLiq] || LIQUIDS[1.0];

      smoothWater = lerp(smoothWater, waterLevel, Math.min(1, dt * 8));

      const blockH = 0.24;
      const waterTop = 1 - smoothWater;
      let targetY = 0.44;

      if (!hooked) {
        if (rhoObj < rhoLiq) {
          const sub = rhoObj / rhoLiq;
          targetY = clamp(waterTop - blockH * (0.5 - sub), 0.14, 1 - blockH / 2 - 0.02);
        } else {
          targetY = 1 - blockH / 2 - 0.02;
        }
        const force = (targetY - blockRatioY) * 32 - blockVel * 5.2;
        blockVel += force * dt;
        blockRatioY = clamp(blockRatioY + blockVel * dt, 0.14, 1 - blockH / 2 - 0.02);
      } else {
        targetY = 0.42;
        blockVel *= 0.8;
        blockRatioY = lerp(blockRatioY, targetY, Math.min(1, dt * 10));
      }

      const submerged = clamp((blockRatioY + blockH / 2 - waterTop) / blockH, 0, 1);
      if (Math.abs(submerged - prevSubmerged) > 0.12 && lastBlockScreen.x > 0) {
        spawnSplash(lastBlockScreen.x, lastBlockScreen.y, liq.top, 8);
      }
      prevSubmerged = submerged;

      for (const b of bubbles) {
        b.v -= b.sp * dt;
        if (b.v < 0.04) {
          b.v = 0.96;
          b.u = 0.08 + Math.random() * 0.84;
        }
      }
      for (let i = splashes.length - 1; i >= 0; i--) {
        const s = splashes[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 380 * dt;
        s.life -= dt;
        if (s.life <= 0) splashes.splice(i, 1);
      }

      const gravity = (rhoObj * vol * g) / 1000;
      const displaced = vol * submerged;
      const buoyancy = (rhoLiq * displaced * g) / 1000;
      const springReading = hooked ? Math.max(0, gravity - buoyancy) : 0;
      smoothDisplaced = lerp(smoothDisplaced, displaced, Math.min(1, dt * 7));

      return { gravity, buoyancy, springReading, displaced };
    },

    render(ctx, w, h, time, params, readouts) {
      const rhoObj = Number(params.objectDensity ?? 0.75);
      const rhoLiq = Number(params.liquidDensity ?? 1.0);
      const hooked = Boolean(params.hooked ?? true);
      const liq = LIQUIDS[rhoLiq] || LIQUIDS[1.0];

      const stageW = Math.min(780, w > 960 ? w - 330 : w - 40);
      const stageH = Math.min(410, h - 245);
      const cx = w / 2;
      const cy = h * 0.5;

      drawDioramaPlinth(ctx, cx, cy + 8, stageW, stageH, 22, {
        topGrad: ['#162136', '#0b1222'],
        sideGrad: ['#0b1222', '#04070e'],
        accent: liq.hex,
        radius: 28,
      });

      const baseY = cy + stageH / 2 - 28;
      const tankW = 248;
      const tankH = 228;
      const tankX = cx - 172;
      const tankY = baseY - tankH - 8;
      const isoX = 28;
      const isoY = -18;

      // Ambient underwater caustic glow onto the deck beneath the tank
      drawGlowCircle(ctx, tankX + tankW / 2 + 12, baseY - 2, 165, liq.hex, 0.24);

      // Brushed-steel laboratory retort stand
      const standX = tankX - 58;
      const standTopY = cy - stageH / 2 - 22;
      const metalGrad = ctx.createLinearGradient(standX, 0, standX + 12, 0);
      metalGrad.addColorStop(0, '#334155');
      metalGrad.addColorStop(0.5, '#cbd5e1');
      metalGrad.addColorStop(1, '#1e293b');
      roundRectPath(ctx, standX - 18, baseY - 2, 82, 12, 5);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();

      roundRectPath(ctx, standX, standTopY, 10, baseY - standTopY + 4, 4);
      ctx.fillStyle = metalGrad;
      ctx.fill();

      const armGrad = ctx.createLinearGradient(0, standTopY + 10, 0, standTopY + 20);
      armGrad.addColorStop(0, '#cbd5e1');
      armGrad.addColorStop(1, '#334155');
      roundRectPath(ctx, standX - 4, standTopY + 10, tankX + tankW / 2 - standX + 16, 10, 4);
      ctx.fillStyle = armGrad;
      ctx.fill();

      // Clamp bosshead
      roundRectPath(ctx, standX - 6, standTopY + 6, 22, 18, 5);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.stroke();

      // === 3D GLASS TANK (BACK WALLS) ===
      ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.beginPath();
      ctx.moveTo(tankX, tankY);
      ctx.lineTo(tankX + isoX, tankY + isoY);
      ctx.lineTo(tankX + tankW + isoX, tankY + isoY);
      ctx.lineTo(tankX + tankW + isoX, tankY + tankH + isoY);
      ctx.lineTo(tankX + tankW, tankY + tankH);
      ctx.lineTo(tankX, tankY + tankH);
      ctx.closePath();
      ctx.fill();

      // Back top & side edges
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(tankX, tankY);
      ctx.lineTo(tankX + isoX, tankY + isoY);
      ctx.lineTo(tankX + tankW + isoX, tankY + isoY);
      ctx.lineTo(tankX + tankW + isoX, tankY + tankH + isoY);
      ctx.lineTo(tankX + isoX, tankY + tankH + isoY);
      ctx.lineTo(tankX + isoX, tankY + isoY);
      ctx.stroke();

      const waterY = tankY + tankH * (1 - smoothWater);
      const waveAt = (i) => Math.sin(time * 3.4 + i * 0.55) * 2.8 + Math.cos(time * 2.1 + i * 0.9) * 1.1;

      // Water top meniscus 3D surface
      ctx.beginPath();
      ctx.moveTo(tankX, waterY + waveAt(0));
      for (let i = 1; i <= 20; i++) {
        ctx.lineTo(tankX + (tankW / 20) * i, waterY + waveAt(i));
      }
      ctx.lineTo(tankX + tankW + isoX, waterY + isoY + waveAt(20));
      for (let i = 19; i >= 0; i--) {
        ctx.lineTo(tankX + isoX + (tankW / 20) * i, waterY + isoY + waveAt(i));
      }
      ctx.closePath();
      ctx.fillStyle = liq.top;
      ctx.fill();

      // Water right 3D side slice
      const sideLiqGrad = ctx.createLinearGradient(0, waterY, 0, tankY + tankH);
      sideLiqGrad.addColorStop(0, hexToRgba(liq.hex, 0.52));
      sideLiqGrad.addColorStop(1, liq.deep);
      ctx.beginPath();
      ctx.moveTo(tankX + tankW, waterY + waveAt(20));
      ctx.lineTo(tankX + tankW + isoX, waterY + isoY + waveAt(20));
      ctx.lineTo(tankX + tankW + isoX, tankY + tankH + isoY);
      ctx.lineTo(tankX + tankW, tankY + tankH);
      ctx.closePath();
      ctx.fillStyle = sideLiqGrad;
      ctx.fill();

      // Animated caustics on tank floor
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const cxp = tankX + 35 + i * 38 + Math.sin(time * 2.4 + i * 1.3) * 12;
        const g = ctx.createRadialGradient(cxp, tankY + tankH - 8, 2, cxp, tankY + tankH - 8, 28);
        g.addColorStop(0, hexToRgba(liq.hex, 0.25));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cxp, tankY + tankH - 8, 28, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // === 3D OBJECT BLOCK ===
      const blockW = 88;
      const blockH = tankH * 0.24;
      const blockX = tankX + (tankW - blockW) / 2;
      const blockY = tankY + blockRatioY * tankH - blockH / 2;
      lastBlockScreen = { x: blockX + blockW / 2, y: waterY };

      // Digital-Analog Dynamometer (Spring Scale)
      const scaleX = blockX + blockW / 2;
      const scaleTopY = standTopY + 20;
      const scaleH = 74;
      if (hooked) {
        roundRectPath(ctx, scaleX - 24, scaleTopY, 48, scaleH, 12);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // OLED miniature readout window
        const springVal = Number(readouts.springReading || 0);
        roundRectPath(ctx, scaleX - 18, scaleTopY + 8, 36, 18, 5);
        ctx.fillStyle = '#020617';
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.font = '800 10.5px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${springVal.toFixed(1)}N`, scaleX, scaleTopY + 17);

        // Glowing graduated ticks
        for (let i = 0; i <= 5; i++) {
          const ty = scaleTopY + 34 + i * 6.5;
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(scaleX - 12, ty);
          ctx.lineTo(scaleX + 2, ty);
          ctx.stroke();
        }
        const stretch = clamp(springVal * 5.2, 0, 32);
        ctx.fillStyle = '#f43f5e';
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 8;
        ctx.fillRect(scaleX - 14, scaleTopY + 34 + stretch, 28, 2.8);
        ctx.shadowBlur = 0;

        drawMetalSpring(ctx, scaleX, scaleTopY + scaleH, blockY - 8, 8, 13);
      }

      // Draw 3D Material Block (Warm Oak / Frosted Acrylic / Brushed Steel)
      const isWood = rhoObj < 0.9;
      const isIron = rhoObj >= 1.6;
      const bTop = isWood ? '#fbbf24' : isIron ? '#94a3b8' : '#38bdf8';
      const bFront = isWood ? '#d97706' : isIron ? '#475569' : '#0284c7';
      const bFrontBot = isWood ? '#92400e' : isIron ? '#1e293b' : '#0369a1';
      const bSide = isWood ? '#78350f' : isIron ? '#0f172a' : '#075985';

      // Top face
      ctx.beginPath();
      ctx.moveTo(blockX, blockY);
      ctx.lineTo(blockX + 16, blockY - 11);
      ctx.lineTo(blockX + blockW + 16, blockY - 11);
      ctx.lineTo(blockX + blockW, blockY);
      ctx.closePath();
      ctx.fillStyle = bTop;
      ctx.fill();

      // Side face
      ctx.beginPath();
      ctx.moveTo(blockX + blockW, blockY);
      ctx.lineTo(blockX + blockW + 16, blockY - 11);
      ctx.lineTo(blockX + blockW + 16, blockY + blockH - 11);
      ctx.lineTo(blockX + blockW, blockY + blockH);
      ctx.closePath();
      ctx.fillStyle = bSide;
      ctx.fill();

      // Front face
      const fg = ctx.createLinearGradient(blockX, blockY, blockX, blockY + blockH);
      fg.addColorStop(0, bFront);
      fg.addColorStop(1, bFrontBot);
      ctx.fillStyle = fg;
      ctx.fillRect(blockX, blockY, blockW, blockH);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(blockX, blockY, blockW, blockH);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isWood ? '橡木块' : isIron ? '铸铁块' : '亚克力块', blockX + blockW / 2, blockY + blockH / 2 - 7);
      ctx.font = '700 10.5px monospace';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(`ρ = ${rhoObj.toFixed(2)}`, blockX + blockW / 2, blockY + blockH / 2 + 10);

      // Front translucent water volume
      const frontLiqGrad = ctx.createLinearGradient(0, waterY, 0, tankY + tankH);
      frontLiqGrad.addColorStop(0, liq.body);
      frontLiqGrad.addColorStop(1, liq.deep);
      ctx.beginPath();
      ctx.moveTo(tankX, tankY + tankH);
      ctx.lineTo(tankX, waterY + waveAt(0));
      for (let i = 1; i <= 20; i++) {
        ctx.lineTo(tankX + (tankW / 20) * i, waterY + waveAt(i));
      }
      ctx.lineTo(tankX + tankW, tankY + tankH);
      ctx.closePath();
      ctx.fillStyle = frontLiqGrad;
      ctx.fill();

      // Bright shimmering waterline ridge
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const wx = tankX + (tankW / 20) * i;
        const wy = waterY + waveAt(i);
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      // Rising bubbles
      const waterH = tankY + tankH - waterY;
      if (waterH > 20) {
        for (const b of bubbles) {
          const bx = tankX + b.u * tankW + Math.sin(time * 3 + b.v * 10) * 3;
          const by = waterY + b.v * (waterH - 12) + 8;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(bx, by, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Splash droplets
      for (const s of splashes) {
        ctx.fillStyle = s.color;
        ctx.globalAlpha = clamp(s.life, 0, 1);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Glass reflection streaks & front outline
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(tankX + 10, tankY + 8, 14, tankH - 16);
      ctx.fillRect(tankX + 28, tankY + 8, 4, tankH - 16);

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.58)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tankX, tankY, tankW, tankH);
      ctx.beginPath();
      ctx.moveTo(tankX + tankW, tankY);
      ctx.lineTo(tankX + tankW + isoX, tankY + isoY);
      ctx.moveTo(tankX + tankW, tankY + tankH);
      ctx.lineTo(tankX + tankW + isoX, tankY + tankH + isoY);
      ctx.stroke();

      // Glowing Force Vector Beams
      const bcx = blockX + blockW / 2;
      const fB = Number(readouts.buoyancy || 0);
      const fG = Number(readouts.gravity || 0);
      if (fB > 0.05) {
        drawGlowArrow(ctx, bcx - 28, blockY - 2, bcx - 28, blockY - 2 - clamp(fB * 22, 24, 78), '#38bdf8', `F浮 ${fB.toFixed(1)}N`, 4.5);
      }
      drawGlowArrow(ctx, bcx, blockY + blockH + 2, bcx, blockY + blockH + 2 + clamp(fG * 16, 24, 68), '#fb7185', `G ${fG.toFixed(1)}N`, 4.5);

      // === 3D OVERFLOW SPOUT & CYLINDRICAL BEAKER ===
      const cupX = tankX + tankW + isoX + 58;
      const cupW = 104;
      const cupH = 152;
      const cupY = baseY - cupH - 4;

      // Glass spout tube
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.6)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tankX + tankW + isoX * 0.5, tankY + 56);
      ctx.lineTo(cupX + 20, tankY + 84);
      ctx.stroke();

      // Flowing glowing liquid arc
      const fillH = clamp((smoothDisplaced / 200) * (cupH - 22), 0, cupH - 18);
      if (smoothDisplaced > 6) {
        ctx.save();
        ctx.shadowColor = liq.hex;
        ctx.shadowBlur = 10;
        ctx.strokeStyle = liq.top;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(cupX + 20, tankY + 86);
        ctx.quadraticCurveTo(cupX + 38, tankY + 122, cupX + 46, cupY + cupH - fillH);
        ctx.stroke();
        ctx.restore();
      }

      // Catch beaker liquid
      if (fillH > 1) {
        const bg = ctx.createLinearGradient(0, cupY + cupH - fillH, 0, cupY + cupH);
        bg.addColorStop(0, liq.body);
        bg.addColorStop(1, liq.deep);
        ctx.fillStyle = bg;
        ctx.fillRect(cupX + 2, cupY + cupH - fillH, cupW - 4, fillH);
        ctx.fillStyle = liq.top;
        ctx.beginPath();
        ctx.ellipse(cupX + cupW / 2, cupY + cupH - fillH, cupW / 2 - 2, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Beaker glass walls & graduations
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cupX, cupY);
      ctx.lineTo(cupX, cupY + cupH);
      ctx.ellipse(cupX + cupW / 2, cupY + cupH, cupW / 2, 8, 0, Math.PI, 0, true);
      ctx.lineTo(cupX + cupW, cupY);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cupX + cupW / 2, cupY, cupW / 2, 8, 0, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 1; i <= 4; i++) {
        const gy = cupY + cupH - i * 30;
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cupX + 6, gy);
        ctx.lineTo(cupX + 20, gy);
        ctx.stroke();
      }

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('排水量杯', cupX + cupW / 2, cupY - 18);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 16px monospace';
      ctx.shadowColor = liq.hex;
      ctx.shadowBlur = 10;
      ctx.fillText(`${Math.round(smoothDisplaced)} mL`, cupX + cupW / 2, cupY + cupH / 2 + 12);
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 11.5px sans-serif';
      ctx.fillText(`液体：${liq.name}（${rhoLiq.toFixed(1)} g/cm³）`, tankX + tankW / 2, tankY + tankH + 22);
    },
  };
}
