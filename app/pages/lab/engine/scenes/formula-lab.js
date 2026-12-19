import { drawDioramaPlinth } from '../draw-utils.js';
import { evaluateFormula } from '../formula-eval.js';
import { resolveLabScene } from '../scene-generate.js';
import { drawGaugePanel, drawProcessStage, drawRelationCurve } from './formula-lab-visuals.js';

function sliderVars(spec, params) {
  const vars = {};
  for (const c of spec?.controls || []) {
    if (c.type === 'slider') vars[c.key] = Number(params[c.key] ?? c.defaultValue ?? 0);
  }
  return vars;
}

function formulaMentions(formula, key) {
  if (!formula || !key) return false;
  return new RegExp(`(^|[^A-Za-z0-9_])${key}([^A-Za-z0-9_]|$)`).test(formula);
}

function pickCurveControl(spec) {
  const formula = spec?.readouts?.[0]?.formula || spec?.formulaCurve?.yFormula || '';
  const controls = (spec?.controls || []).filter((c) => c.type === 'slider');
  return controls.find((c) => formulaMentions(formula, c.key)) || controls[0];
}

function readoutRange(spec, readout) {
  const controls = (spec?.controls || []).filter((c) => c.type === 'slider');
  const base = {};
  for (const c of controls) base[c.key] = Number(c.defaultValue ?? 0);
  let min = Infinity;
  let max = -Infinity;
  const consider = (vars) => {
    const v = readout.formula ? evaluateFormula(readout.formula, vars) : 0;
    if (!Number.isFinite(v)) return;
    min = Math.min(min, v);
    max = Math.max(max, v);
  };
  consider(base);
  for (const c of controls) {
    consider({ ...base, [c.key]: Number(c.min ?? 0) });
    consider({ ...base, [c.key]: Number(c.max ?? 0) });
  }
  if (!Number.isFinite(min) || !Number.isFinite(max) || Math.abs(max - min) < 1e-6) {
    const mid = Number.isFinite(min) ? min : 0;
    return { min: Math.min(0, mid), max: Math.max(1, Math.abs(mid) * 1.2) };
  }
  return { min, max };
}

export function createFormulaLabScene(spec) {
  const scene = resolveLabScene(spec);
  const ranges = {};
  for (const rd of spec?.readouts || []) {
    ranges[rd.key] = readoutRange(spec, rd);
  }

  return {
    update(_dt, _time, params) {
      const vars = sliderVars(spec, params);
      const out = {};
      for (const rd of spec?.readouts || []) {
        out[rd.key] = rd.formula ? evaluateFormula(rd.formula, vars) : 0;
      }
      return out;
    },
    render(ctx, w, h, time, params, readouts) {
      const accent = spec?.accentColor || '#38bdf8';
      const stageW = Math.min(780, w > 960 ? w - 330 : w - 40);
      const stageH = Math.min(410, h - 245);
      const cx = w / 2;
      const cy = h * 0.5;

      drawDioramaPlinth(ctx, cx, cy + 4, stageW, stageH, 24, {
        topGrad: ['#0f172a', '#060a14'],
        sideGrad: ['#060a14', '#020408'],
        accent,
        radius: 26,
      });

      const panelW = 118;
      const pad = 18;
      const mainX = cx - stageW / 2 + pad;
      const mainY = cy - stageH / 2 + pad;
      const mainW = stageW - panelW - pad * 3;
      const processH = Math.max(150, stageH * 0.48);
      const curveY = mainY + processH + 8;
      const curveH = stageH - pad * 2 - processH - 8;
      const gaugeX = mainX + mainW + pad;

      drawProcessStage(ctx, mainX, mainY, mainW, processH, spec, scene, params, accent, time);
      drawGaugePanel(ctx, gaugeX, mainY, panelW, stageH - pad * 2, spec?.readouts, readouts, accent, ranges);

      const xCtrl = pickCurveControl(spec);
      const yFormula = spec?.readouts?.[0]?.formula || spec?.formulaCurve?.yFormula || '0';
      const yLabel = spec?.readouts?.[0]
        ? `${spec.readouts[0].label}${spec.readouts[0].unit ? ` (${spec.readouts[0].unit})` : ''}`
        : spec?.formulaCurve?.yLabel || '';
      if (xCtrl) {
        const vars = sliderVars(spec, params);
        const xMin = Number(xCtrl.min ?? 0);
        const xMax = Number(xCtrl.max ?? 10);
        const xCur = Number(params[xCtrl.key] ?? xCtrl.defaultValue ?? xMin);
        const pts = [];
        for (let i = 0; i <= 36; i++) {
          const xv = xMin + ((xMax - xMin) * i) / 36;
          pts.push({ x: xv, y: evaluateFormula(yFormula, { ...vars, [xCtrl.key]: xv }) });
        }
        const yCur = evaluateFormula(yFormula, vars);
        drawRelationCurve(
          ctx,
          mainX,
          curveY,
          mainW,
          Math.max(78, curveH),
          pts,
          `${xCtrl.label}${xCtrl.unit ? ` (${xCtrl.unit})` : ''}`,
          yLabel,
          accent,
          xCur,
          yCur,
          xMin,
          xMax,
        );
      }
    },
  };
}