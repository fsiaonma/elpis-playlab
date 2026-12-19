import type {
  ExperimentSpec,
  LabSceneForm,
  LabSceneGraph,
  LabSceneMeter,
} from '../../contracts/lab.types';

const SCENE_FORMS: LabSceneForm[] = [
  'flame',
  'wave',
  'beam',
  'vessel',
  'orbit',
  'stack',
  'plant',
  'balance',
  'process',
];

function textOf(spec: Pick<ExperimentSpec, 'prompt' | 'title' | 'subtitle' | 'controls' | 'readouts'>): string {
  return [
    spec.prompt,
    spec.title,
    spec.subtitle,
    ...(spec.controls || []).map((c) => c.label),
    ...(spec.readouts || []).map((r) => r.label),
  ]
    .filter(Boolean)
    .join(' ');
}

function controlKeys(spec: ExperimentSpec): Set<string> {
  return new Set((spec.controls || []).map((c) => c.key));
}

function metersFromSpec(spec: ExperimentSpec): LabSceneMeter[] {
  return (spec.controls || [])
    .filter((c) => c.type === 'slider')
    .slice(0, 3)
    .map((c) => ({
      bind: c.key,
      label: c.label,
      unit: c.unit || '',
    }));
}

function pickBind(spec: ExperimentSpec, pattern: RegExp, fallbackIndex = 0): string | undefined {
  const hit = (spec.controls || []).find((c) => pattern.test(`${c.label}${c.key}`));
  if (hit) return hit.key;
  return spec.controls?.[fallbackIndex]?.key;
}



/** 仅在生成阶段根据概念挑选形态；播放器不得再按题目关键词分支 */
export function inferSceneForm(spec: ExperimentSpec): LabSceneForm {
  const text = textOf(spec);
  if (/火|焰|燃烧|炉|灶|煤气|燃气|热效率|加热/.test(text)) return 'flame';
  if (/光合|植物|生长|种子|叶片|叶绿/.test(text)) return 'plant';
  if (/折射|彩虹|透镜|激光|色散|光束|光线|照明/.test(text)) return 'beam';
  if (/波|振动|频率|声音|干涉|量子|纠缠/.test(text)) return 'wave';
  if (/水|液|溶液|浓度|溶解|杯|槽|密度/.test(text)) return 'vessel';
  if (/轨道|行星|卫星|圆周|旋转|电子/.test(text)) return 'orbit';
  if (/记忆|单词|素数|分布|累积|增长|人口|库存/.test(text)) return 'stack';
  if (/平衡|博弈|供求|天平|杠杆|GTO|扑克/.test(text)) return 'balance';
  return 'process';
}

export function generateLabScene(spec: ExperimentSpec): LabSceneGraph {
  const form = inferSceneForm(spec);
  const scaleBind =
    pickBind(spec, /热值|火力|强度|光照|功率|振幅|浓度|速率|数量|新词/, 0) || spec.controls?.[0]?.key;
  const lossCtrl = (spec.controls || []).find((c) => /损失|损耗|阻力|散热|遗忘|噪声|干扰/.test(`${c.label}${c.key}`));
  const lossBind = lossCtrl && lossCtrl.key !== scaleBind ? lossCtrl.key : undefined;
  const lossLabel = lossCtrl?.label;

  return {
    rev: 2,
    caption: String(spec.title || '转换').replace(/实验台|分析|原理/g, '').slice(0, 10) || '转换',
    core: {
      form,
      label: String(spec.title || '核心过程').slice(0, 8),
      scaleBind,
      lossBind: lossBind && lossBind !== scaleBind ? lossBind : undefined,
      lossLabel,
    },
    meters: metersFromSpec(spec),
  };
}

export function normalizeLabScene(raw: unknown, spec: ExperimentSpec): LabSceneGraph | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const coreRaw = (o.core && typeof o.core === 'object' ? o.core : o) as Record<string, unknown>;
  const form = SCENE_FORMS.includes(coreRaw.form as LabSceneForm) ? (coreRaw.form as LabSceneForm) : null;
  if (!form) return null;

  const keys = controlKeys(spec);
  const scaleBind =
    typeof coreRaw.scaleBind === 'string' && keys.has(coreRaw.scaleBind)
      ? coreRaw.scaleBind
      : spec.controls?.[0]?.key;
  const lossBind =
    typeof coreRaw.lossBind === 'string' && keys.has(coreRaw.lossBind) ? coreRaw.lossBind : undefined;

  const meters = metersFromSpec(spec);
  if (meters.length < 1) return null;

  return {
    rev: 2,
    caption:
      typeof o.caption === 'string' && o.caption.trim()
        ? o.caption.trim().slice(0, 12)
        : generateLabScene(spec).caption,
    core: {
      form,
      label:
        typeof coreRaw.label === 'string' && coreRaw.label.trim()
          ? coreRaw.label.trim().slice(0, 10)
          : String(spec.title || '核心过程').slice(0, 8),
      scaleBind,
      lossBind,
      lossLabel:
        typeof coreRaw.lossLabel === 'string' && coreRaw.lossLabel.trim()
          ? coreRaw.lossLabel.trim().slice(0, 8)
          : (spec.controls || []).find((c) => c.key === lossBind)?.label,
    },
    meters,
  };
}

export function ensureFormulaLabScene(spec: ExperimentSpec, rawScene?: unknown): ExperimentSpec {
  if (spec.template !== 'formula_lab') return spec;
  const incoming = rawScene ?? spec.scene;
  const stale = !incoming || typeof incoming !== 'object' || (incoming as { rev?: number }).rev !== 2;
  const scene = (!stale && normalizeLabScene(incoming, spec)) || generateLabScene(spec);
  return { ...spec, scene };
}