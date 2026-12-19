const SCENE_FORMS = ['flame', 'wave', 'beam', 'vessel', 'orbit', 'stack', 'plant', 'balance', 'process'];

function textOf(spec) {
  return [
    spec?.prompt,
    spec?.title,
    spec?.subtitle,
    ...(spec?.controls || []).map((c) => c.label),
    ...(spec?.readouts || []).map((r) => r.label),
  ]
    .filter(Boolean)
    .join(' ');
}

function metersFromSpec(spec) {
  return (spec?.controls || [])
    .filter((c) => c.type === 'slider')
    .slice(0, 3)
    .map((c) => ({ bind: c.key, label: c.label, unit: c.unit || '' }));
}

function pickBind(spec, pattern, fallbackIndex = 0) {
  const hit = (spec?.controls || []).find((c) => pattern.test(`${c.label}${c.key}`));
  if (hit) return hit.key;
  return spec?.controls?.[fallbackIndex]?.key;
}

export function inferSceneForm(spec) {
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

export function generateLabScene(spec) {
  const form = inferSceneForm(spec);
  const scaleBind = pickBind(spec, /热值|火力|强度|光照|功率|振幅|浓度|速率|数量|新词/, 0) || spec?.controls?.[0]?.key;
  const lossCtrl = (spec?.controls || []).find((c) => /损失|损耗|阻力|散热|遗忘|噪声|干扰/.test(`${c.label}${c.key}`));
  const lossBind = lossCtrl && lossCtrl.key !== scaleBind ? lossCtrl.key : undefined;
  const lossLabel = lossCtrl?.label;

  return {
    rev: 2,
    caption: String(spec?.title || '转换').replace(/实验台|分析|原理/g, '').slice(0, 10) || '转换',
    core: {
      form,
      label: String(spec?.title || '核心过程').slice(0, 8),
      scaleBind,
      lossBind: lossBind && lossBind !== scaleBind ? lossBind : undefined,
      lossLabel,
    },
    meters: metersFromSpec(spec),
  };
}

export function resolveLabScene(spec) {
  const raw = spec?.scene;
  if (
    raw?.rev === 2 &&
    raw?.core?.form &&
    SCENE_FORMS.includes(raw.core.form) &&
    Array.isArray(raw.meters) &&
    raw.meters.length
  ) {
    return raw;
  }
  return generateLabScene(spec || {});
}