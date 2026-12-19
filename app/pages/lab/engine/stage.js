import { drawStudioBackdrop } from './draw-utils.js';
import { createChickenRabbitScene } from './scenes/chicken-rabbit.js';
import { createBuoyancyScene } from './scenes/buoyancy.js';
import { createCircuitScene } from './scenes/circuit.js';
import { createTrafficScene } from './scenes/traffic.js';
import { createCompoundScene } from './scenes/compound.js';
import { createChibiScene } from './scenes/chibi.js';
import { createFlightScene } from './scenes/flight.js';
import { createPokerGtoScene } from './scenes/poker-gto.js';
import { createFormulaLabScene } from './scenes/formula-lab.js';

function instantiateScene(spec) {
  switch (spec?.template) {
    case 'chicken_rabbit': return createChickenRabbitScene();
    case 'buoyancy': return createBuoyancyScene();
    case 'circuit': return createCircuitScene();
    case 'traffic': return createTrafficScene();
    case 'compound': return createCompoundScene();
    case 'chibi': return createChibiScene();
    case 'flight': return createFlightScene();
    case 'poker_gto': return createPokerGtoScene();
    // 生成式画面由 GeneratedStage 的沙箱 iframe 绘制，这里只保留背景
    case 'generated': return null;
    case 'formula_lab':
    default: return createFormulaLabScene(spec);
  }
}

export class PlaylabStage {
  constructor(canvas, { onReadouts, onParamChange }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onReadouts = onReadouts;
    this.onParamChange = onParamChange;
    this.spec = null;
    this.scene = null;
    this.params = {};
    this.readouts = {};
    this.rafId = 0;
    this.lastTs = 0;
    this.elapsed = 0;
    this.lastEmit = 0;
    this.w = 800;
    this.h = 600;
    // 被常驻面板占掉的区域（左侧广场、顶部读数条），场景在剩余区域内布局
    this.insetLeft = 0;
    this.insetTop = 0;

    this._onResize = () => this.resize();
    this._onClick = (e) => this.handleClick(e);
    window.addEventListener('resize', this._onResize);
    canvas.addEventListener('click', this._onClick);
    this.resize();
  }

  resize() {
    const rect = this.canvas.parentElement?.getBoundingClientRect() || {
      width: window.innerWidth,
      height: window.innerHeight,
    };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(320, rect.width);
    this.h = Math.max(320, rect.height);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setInsets({ left = 0, top = 0 } = {}) {
    this.insetLeft = Math.max(0, left);
    this.insetTop = Math.max(0, top);
  }

  loadSpec(spec, params) {
    this.spec = spec;
    this.params = { ...params };
    this.scene = instantiateScene(spec);
    if (this.scene?.update) {
      this.readouts = this.scene.update(0.016, this.elapsed, this.params, this.onParamChange) || {};
      this.onReadouts?.(this.readouts);
    }
  }

  setParams(params) {
    this.params = { ...params };
  }

  triggerAction(key) {
    this.scene?.triggerAction?.(key, this.params);
  }

  handleClick(e) {
    const rect = this.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left - this.insetLeft;
    const my = e.clientY - rect.top - this.insetTop;
    this.scene?.handleClick?.(mx, my, this.params, this.onParamChange);
  }

  start() {
    if (this.rafId) return;
    this.lastTs = performance.now();
    const loop = (ts) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      this.elapsed += dt;

      if (this.scene?.update) {
        this.readouts = this.scene.update(dt, this.elapsed, this.params, this.onParamChange) || this.readouts;
        if (ts - this.lastEmit > 80) {
          this.lastEmit = ts;
          this.onReadouts?.(this.readouts);
        }
      }

      drawStudioBackdrop(this.ctx, this.w, this.h, this.spec?.accentColor || '#38bdf8', this.elapsed);
      if (this.scene?.render) {
        this.ctx.save();
        this.ctx.translate(this.insetLeft, this.insetTop);
        this.scene.render(
          this.ctx,
          Math.max(320, this.w - this.insetLeft),
          Math.max(320, this.h - this.insetTop),
          this.elapsed,
          this.params,
          this.readouts,
        );
        this.ctx.restore();
      }

      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    this.canvas.removeEventListener('click', this._onClick);
  }
}
