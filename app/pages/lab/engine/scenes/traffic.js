import { drawDioramaPlinth, drawGlowCircle, hexToRgba, clamp, roundRectPath } from '../draw-utils.js';

const CAR_COLORS = ['#38bdf8', '#22d3ee', '#a78bfa', '#fbbf24', '#34d399', '#f472b6', '#e2e8f0'];

export function createTrafficScene() {
  const TRACK_LEN = 360;
  let cars = [];
  let brakeTimer = 0;
  let brakeIdx = 0;
  const ripples = [];

  function syncCars(count, speedLimit) {
    if (cars.length === count) return;
    const v0 = speedLimit / 3.6;
    cars = Array.from({ length: count }, (_, i) => ({
      pos: (i / count) * TRACK_LEN,
      v: v0 * (0.86 + Math.random() * 0.14),
      color: CAR_COLORS[i % CAR_COLORS.length],
      braking: false,
    }));
  }

  return {
    triggerAction(key) {
      if (key === 'brakePulse' && cars.length > 0) {
        brakeTimer = 1.3;
        brakeIdx = 0;
        ripples.push({ pos: cars[0].pos, r: 10, alpha: 1 });
      }
    },
    handleClick() {
      if (cars.length > 0) {
        brakeIdx = Math.floor(Math.random() * cars.length);
        brakeTimer = 1.1;
        ripples.push({ pos: cars[brakeIdx].pos, r: 10, alpha: 1 });
      }
    },
    update(dt, time, params) {
      const count = clamp(Math.round(Number(params.carCount ?? 20)), 6, 32);
      const reaction = clamp(Number(params.reaction ?? 1.0), 0.2, 2.0);
      const speedLimit = clamp(Number(params.speedLimit ?? 80), 30, 130);
      syncCars(count, speedLimit);

      const v0 = speedLimit / 3.6;
      const s0 = 3.2;
      const carLen = 5.2;
      const aMax = 2.4;
      const bComf = 3.4;
      const stepDt = Math.min(dt, 0.05) * 2.1;

      if (brakeTimer > 0) brakeTimer -= dt;

      const accs = new Array(cars.length).fill(0);
      for (let i = 0; i < cars.length; i++) {
        const cur = cars[i];
        const lead = cars[(i + 1) % cars.length];
        let gap = lead.pos - cur.pos - carLen;
        if (gap < -TRACK_LEN / 2) gap += TRACK_LEN;
        gap = Math.max(0.4, gap);
        const dv = cur.v - lead.v;
        const sStar = s0 + Math.max(0, cur.v * reaction + (cur.v * dv) / (2 * Math.sqrt(aMax * bComf)));
        let acc = aMax * (1 - Math.pow(cur.v / Math.max(1, v0), 4) - Math.pow(sStar / gap, 2));
        if (i === brakeIdx && brakeTimer > 0) acc = -8.0;
        if (count >= 21 && reaction >= 1.1 && i === 0 && Math.sin(time * 0.9) > 0.965) acc -= 4.8;
        accs[i] = clamp(acc, -9, aMax);
      }

      let sumV = 0;
      let jammed = 0;
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i];
        c.v = clamp(c.v + accs[i] * stepDt, 0, v0 * 1.1);
        c.pos = (c.pos + c.v * stepDt + TRACK_LEN) % TRACK_LEN;
        c.braking = accs[i] < -2.2 || c.v < v0 * 0.42;
        sumV += c.v;
        if (c.v < v0 * 0.45) jammed++;
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].r += dt * 75;
        ripples[i].alpha -= dt * 1.3;
        if (ripples[i].alpha <= 0) ripples.splice(i, 1);
      }

      const avgSpeed = (sumV / Math.max(1, cars.length)) * 3.6;
      const throughput = clamp(Math.round((avgSpeed / Math.max(1, speedLimit)) * 100), 5, 100);
      return { avgSpeed, jammedCars: jammed, throughput };
    },
    render(ctx, w, h, time, params, readouts) {
      const jammed = Number(readouts.jammedCars || 0);
      const isJam = jammed >= 4;
      const stageW = Math.min(780, w > 960 ? w - 330 : w - 40);
      const stageH = Math.min(410, h - 245);
      const cx = w / 2;
      const cy = h * 0.5;

      drawDioramaPlinth(ctx, cx, cy + 4, stageW, stageH, 24, {
        topGrad: ['#111827', '#070b14'],
        sideGrad: ['#0f172a', '#03050a'],
        accent: isJam ? '#f43f5e' : '#10b981',
        radius: 28,
      });

      const rx = Math.min(268, stageW * 0.37);
      const ry = Math.min(126, stageH * 0.34);

      ctx.save();
      // Elevated highway deep shadow
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.lineWidth = 64;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 16, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Glowing outer neon guardrail rim
      ctx.strokeStyle = isJam ? 'rgba(244, 63, 94, 0.38)' : 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 60;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Dark asphalt surface
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 50;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Inner dark asphalt groove
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 38;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Crisp dashed amber lane markings
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 14]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Warm night streetlamp pools along the ring
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        drawGlowCircle(ctx, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, 42, '#fbbf24', 0.08);
      }

      // Dark-emerald central park island
      const parkG = ctx.createRadialGradient(cx, cy - 10, 10, cx, cy, rx - 38);
      parkG.addColorStop(0, '#0f2e22');
      parkG.addColorStop(1, '#061510');
      ctx.fillStyle = parkG;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx - 40, ry - 40, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Center holographic telemetry status
      ctx.fillStyle = isJam ? '#fb7185' : '#34d399';
      ctx.shadowColor = isJam ? '#f43f5e' : '#10b981';
      ctx.shadowBlur = 14;
      ctx.font = '900 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isJam ? '🚨 幽灵堵车波形成' : '✅ 高速车流畅通', cx, cy - 10);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 12px sans-serif';
      ctx.fillText(
        isJam ? `${jammed} 辆车正卷入逆向红色刹车波` : '点击路面或「前车轻点刹车」触发扰动',
        cx,
        cy + 16,
      );

      // Shockwave ripples
      for (const rp of ripples) {
        const th = (rp.pos / TRACK_LEN) * Math.PI * 2 - Math.PI / 2;
        ctx.strokeStyle = hexToRgba('#f43f5e', clamp(rp.alpha, 0, 1));
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(th) * rx, cy + Math.sin(th) * ry, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Additive headlight cones & blazing brake-light halos
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const c of cars) {
        const theta = (c.pos / TRACK_LEN) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(theta) * rx;
        const y = cy + Math.sin(theta) * ry;
        const angle = Math.atan2(Math.cos(theta) * ry, -Math.sin(theta) * rx);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        // Headlight cone forward
        const hg = ctx.createLinearGradient(10, 0, 42, 0);
        hg.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
        hg.addColorStop(1, 'rgba(254, 249, 195, 0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.moveTo(10, -5);
        ctx.lineTo(42, -13);
        ctx.lineTo(42, 13);
        ctx.lineTo(10, 5);
        ctx.closePath();
        ctx.fill();

        // Blazing crimson brake shockwave glow
        if (c.braking) {
          const bg = ctx.createRadialGradient(-12, 0, 1, -12, 0, 26);
          bg.addColorStop(0, 'rgba(244, 63, 94, 0.85)');
          bg.addColorStop(0.5, 'rgba(244, 63, 94, 0.3)');
          bg.addColorStop(1, 'rgba(244, 63, 94, 0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(-12, 0, 26, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();

      // Sleek 2.5D miniature cars
      for (const c of cars) {
        const theta = (c.pos / TRACK_LEN) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(theta) * rx;
        const y = cy + Math.sin(theta) * ry;
        const angle = Math.atan2(Math.cos(theta) * ry, -Math.sin(theta) * rx);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);

        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        roundRectPath(ctx, -11, -5, 22, 13, 4);
        ctx.fill();

        ctx.fillStyle = c.braking ? '#f43f5e' : c.color;
        roundRectPath(ctx, -11, -7, 22, 12, 4);
        ctx.fill();

        // Glossy cabin glass
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        roundRectPath(ctx, -5, -5, 11, 8, 2.5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(-2, -4, 4, 6);

        // Tail LEDs
        ctx.fillStyle = c.braking ? '#ffffff' : '#fb7185';
        ctx.fillRect(-11.5, -5.5, 2.2, 3.2);
        ctx.fillRect(-11.5, 1.3, 2.2, 3.2);

        ctx.restore();
      }

      ctx.restore();
    },
  };
}
