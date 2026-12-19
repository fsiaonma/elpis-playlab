import { drawDioramaPlinth, drawGlowArrow, drawGlowCircle, clamp, roundRectPath } from '../draw-utils.js';

function liftCoeff(aoa) {
  if (aoa <= 15) return 0.18 + aoa * 0.085;
  return Math.max(0.42, 1.46 - (aoa - 15) * 0.22);
}

function computeFlight(params) {
  const speed = Number(params.speed ?? 420);
  const aoa = Number(params.aoa ?? 6);
  const wing = Number(params.wing ?? 36);
  const mass = Number(params.mass ?? 28);
  const rho = 1.225;
  const v = speed / 3.6;
  const cl = liftCoeff(aoa);
  const liftN = 0.5 * rho * v * v * wing * cl;
  const weightN = mass * 1000 * 9.81;
  const lift = liftN / 1000;
  const weight = weightN / 1000;
  return { lift, weight, margin: lift - weight, cl, stall: aoa > 15, flying: lift >= weight && aoa <= 15 };
}

export function createFlightScene() {
  let smoothPitch = 6;
  let smoothAlt = 0.42;

  return {
    update(dt, time, params) {
      const state = computeFlight(params);
      const targetPitch = clamp(Number(params.aoa ?? 6), 0, 20);
      smoothPitch += (targetPitch - smoothPitch) * Math.min(1, dt * 6);
      const targetAlt = state.flying ? 0.62 + clamp(state.margin / 400, 0, 0.18) : state.stall ? 0.28 : 0.38;
      smoothAlt += (targetAlt - smoothAlt) * Math.min(1, dt * 3.2);
      return state;
    },
    render(ctx, w, h, time, params, readouts) {
      const speed = Number(params.speed ?? 420);
      const aoa = Number(params.aoa ?? 6);
      const flying = Boolean(readouts.flying ?? (Number(readouts.margin) >= 0 && aoa <= 15));
      const stall = aoa > 15;
      const stageW = Math.min(780, w > 960 ? w - 330 : w - 40);
      const stageH = Math.min(410, h - 245);
      const cx = w / 2;
      const cy = h * 0.5;
      const left = cx - stageW / 2;
      const top = cy - stageH / 2;

      drawDioramaPlinth(ctx, cx, cy + 4, stageW, stageH, 24, {
        topGrad: ['#0b1b33', '#06101d'],
        sideGrad: ['#07111c', '#02060c'],
        accent: stall ? '#fb7185' : flying ? '#38bdf8' : '#f59e0b',
        radius: 26,
      });

      ctx.save();
      roundRectPath(ctx, left + 2, top + 6, stageW - 4, stageH - 4, 24);
      ctx.clip();

      // Sky
      const sky = ctx.createLinearGradient(0, top, 0, top + stageH);
      sky.addColorStop(0, '#0b2748');
      sky.addColorStop(0.55, '#12385c');
      sky.addColorStop(1, '#1c3144');
      ctx.fillStyle = sky;
      ctx.fillRect(left, top, stageW, stageH);

      drawGlowCircle(ctx, left + stageW - 90, top + 58, 46, '#fde68a', 0.28);

      // Clouds
      for (let i = 0; i < 5; i++) {
        const x = left + 70 + i * 130 + Math.sin(time * 0.4 + i) * 18;
        const y = top + 48 + (i % 3) * 22;
        ctx.fillStyle = 'rgba(226, 232, 240, 0.12)';
        ctx.beginPath();
        ctx.ellipse(x, y, 36, 12, 0, 0, Math.PI * 2);
        ctx.ellipse(x + 22, y + 2, 24, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Runway
      const groundY = top + stageH - 58;
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(left, groundY, stageW, 70);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.setLineDash([16, 14]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(left + 20, groundY + 22);
      ctx.lineTo(left + stageW - 20, groundY + 22);
      ctx.stroke();
      ctx.setLineDash([]);

      const planeX = cx - 20;
      const planeY = groundY - 28 - smoothAlt * 150 + (stall ? Math.sin(time * 18) * 6 : Math.sin(time * 3) * 2);
      const pitch = (-smoothPitch * Math.PI) / 180;

      // Airflow streamlines
      ctx.strokeStyle = stall ? 'rgba(251, 113, 133, 0.45)' : 'rgba(125, 211, 252, 0.4)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 7; i++) {
        const y0 = planeY - 46 + i * 14;
        ctx.beginPath();
        ctx.moveTo(left + 24, y0 + Math.sin(time * 4 + i) * 2);
        ctx.bezierCurveTo(
          planeX - 80,
          y0 - (i < 3 ? 10 : -6),
          planeX + 40,
          y0 + (stall ? Math.sin(time * 10 + i) * 10 : 0),
          left + stageW - 24,
          y0 + (i - 3) * 2,
        );
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(planeX, planeY);
      ctx.rotate(pitch);

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(8, 46 + smoothAlt * 20, 78, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Wings
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(-8, 2);
      ctx.lineTo(18, 8);
      ctx.lineTo(-6, 54);
      ctx.lineTo(-28, 46);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.lineTo(16, -8);
      ctx.lineTo(-10, -52);
      ctx.lineTo(-30, -42);
      ctx.closePath();
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();

      // Fuselage
      const body = ctx.createLinearGradient(-90, 0, 90, 0);
      body.addColorStop(0, '#e2e8f0');
      body.addColorStop(0.5, '#ffffff');
      body.addColorStop(1, '#94a3b8');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, 0, 92, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Nose / tail
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(78, -8);
      ctx.lineTo(108, 0);
      ctx.lineTo(78, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(-78, -6);
      ctx.lineTo(-104, -18);
      ctx.lineTo(-70, 0);
      ctx.closePath();
      ctx.fill();

      // Windows
      ctx.fillStyle = '#0f172a';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(-40 + i * 16, -2, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Force arrows
      const lift = Number(readouts.lift || 0);
      const weight = Number(readouts.weight || 0);
      drawGlowArrow(ctx, planeX + 8, planeY - 8, planeX + 8, planeY - 8 - clamp(lift * 0.18, 28, 92), '#38bdf8', `升力 ${lift.toFixed(0)}kN`, 4.5);
      drawGlowArrow(ctx, planeX + 36, planeY + 10, planeX + 36, planeY + 10 + clamp(weight * 0.16, 28, 88), '#fb7185', `重力 ${weight.toFixed(0)}kN`, 4.5);

      // HUD chips
      const chips = [
        { t: `空速 ${speed.toFixed(0)} km/h`, c: '#7dd3fc' },
        { t: `迎角 ${aoa.toFixed(1)}°`, c: stall ? '#fda4af' : '#fde68a' },
        { t: stall ? '失速！升力骤降' : flying ? '升力 ≥ 重力 · 可起飞' : '升力不足 · 仍在地面', c: stall ? '#fb7185' : flying ? '#6ee7b7' : '#fbbf24' },
      ];
      ctx.font = '800 12px sans-serif';
      chips.forEach((chip, i) => {
        const x = left + 22;
        const y = top + 22 + i * 28;
        const tw = ctx.measureText(chip.t).width + 18;
        roundRectPath(ctx, x, y, tw, 22, 11);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
        ctx.fill();
        ctx.fillStyle = chip.c;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(chip.t, x + 9, y + 11);
      });

      ctx.restore();
    },
  };
}
