import type { ExperimentSpec, SubjectType, TemplateType } from '../../contracts/lab.types';

export type ConceptSpec = Omit<ExperimentSpec, 'id' | 'prompt' | 'meta'>;

export interface ConceptRecipe {
  id: string;
  template: TemplateType;
  match: RegExp;
  spec: ConceptSpec;
}

const GENERIC_LABEL = /主变量|增益系数|初始基线|核心结果|线性对比|超额差值|^X$|^Y$|^k$|^b$/i;

export function looksGenericPlaceholder(spec: {
  title?: string;
  controls?: Array<{ key?: string; label?: string }>;
  readouts?: Array<{ key?: string; label?: string }>;
}): boolean {
  const labels = [
    ...(spec.controls || []).flatMap((c) => [c.key, c.label]),
    ...(spec.readouts || []).flatMap((r) => [r.key, r.label]),
  ]
    .filter(Boolean)
    .join(' ');
  if (GENERIC_LABEL.test(labels)) return true;
  const keys = (spec.controls || []).map((c) => String(c.key || ''));
  return keys.includes('x') && keys.includes('k') && keys.includes('b');
}

export const FLIGHT_SPEC: ConceptSpec = {
  title: '飞机升力实验台',
  subtitle: '调空速、迎角和机翼面积，看升力何时刚好托起整架飞机',
  subject: 'physics',
  grade: '初中/高中物理',
  template: 'flight',
  accentColor: '#38bdf8',
  challenge: '把空速拉高，或把迎角调到 8° 左右，让升力刚好大于重力！',
  ahaLine: '升力大致随速度平方增长；迎角过大反而会失速掉升力',
  controls: [
    { key: 'speed', label: '空速', type: 'slider', min: 180, max: 900, step: 10, defaultValue: 420, unit: 'km/h' },
    { key: 'aoa', label: '迎角', type: 'slider', min: 0, max: 20, step: 0.5, defaultValue: 6, unit: '°' },
    { key: 'wing', label: '机翼面积', type: 'slider', min: 12, max: 80, step: 1, defaultValue: 36, unit: 'm²' },
    { key: 'mass', label: '飞机质量', type: 'slider', min: 8, max: 70, step: 1, defaultValue: 28, unit: 't' },
  ],
  readouts: [
    { key: 'lift', label: '升力 L', unit: 'kN', precision: 0, accent: 'primary' },
    { key: 'weight', label: '重力 G', unit: 'kN', precision: 0, accent: 'danger' },
    { key: 'margin', label: '升力余量', unit: 'kN', precision: 0, accent: 'success' },
    { key: 'cl', label: '升力系数', unit: '', precision: 2, accent: 'warning' },
  ],
  presets: [
    { label: '起飞加速', values: { speed: 280, aoa: 8, wing: 40, mass: 28 } },
    { label: '巡航平飞', values: { speed: 780, aoa: 4, wing: 36, mass: 28 } },
    { label: '迎角过大失速', values: { speed: 360, aoa: 18, wing: 36, mass: 28 } },
  ],
};

export const POKER_GTO_SPEC: ConceptSpec = {
  title: '德州扑克 GTO 平衡台',
  subtitle: '调下注尺度与诈唬频率，看底池、赔率与对手剥削度如何联动',
  subject: 'finance',
  grade: '高中及以上',
  template: 'poker_gto',
  accentColor: '#059669',
  challenge: '把「可被剥削」压到 10 以下，同时保持摊牌 EV 不亏！',
  ahaLine: 'GTO 不是赢最多，而是让对手就算知道你的频率也无法占便宜',
  controls: [
    { key: 'potBb', label: '底池', type: 'slider', min: 4, max: 40, step: 1, defaultValue: 12, unit: 'BB' },
    { key: 'betSize', label: '下注尺度', type: 'slider', min: 25, max: 150, step: 5, defaultValue: 66, unit: '% pot' },
    { key: 'bluffFrequency', label: '诈唬频率', type: 'slider', min: 0, max: 60, step: 1, defaultValue: 33, unit: '%' },
  ],
  readouts: [
    { key: 'potOdds', label: '跟注赔率', unit: ':1', precision: 2, accent: 'primary' },
    { key: 'expectedValue', label: '摊牌 EV', unit: 'BB', precision: 2, accent: 'success' },
    { key: 'exploit', label: '可被剥削', unit: '%', precision: 0, accent: 'warning' },
  ],
  presets: [
    { label: '小额试探', values: { potBb: 8, betSize: 33, bluffFrequency: 20 } },
    { label: '经典 2/3 罐', values: { potBb: 12, betSize: 66, bluffFrequency: 33 } },
    { label: '超池施压', values: { potBb: 16, betSize: 120, bluffFrequency: 45 } },
  ],
};

export const CONCEPT_RECIPES: ConceptRecipe[] = [
  {
    id: 'poker_gto',
    template: 'poker_gto',
    match: /德州|扑克|GTO|game\s*theory|诈唬|底池|河牌|翻牌前|摊牌|bluff|poker/i,
    spec: POKER_GTO_SPEC,
  },
  { id: 'flight', template: 'flight', match: /飞机|飞行|升力|机翼|迎角|失速|伯努利|起飞|航班|客机/, spec: FLIGHT_SPEC },
  {
    id: 'newton2',
    template: 'formula_lab',
    match: /牛顿|加速度|F\s*=\s*ma|第二运动/,
    spec: {
      title: '牛顿第二定律实验台',
      subtitle: '同一推力下质量越大加速度越小，加速度 a = F / m',
      subject: 'physics',
      grade: '初中八年级',
      template: 'formula_lab',
      accentColor: '#38bdf8',
      challenge: '保持推力 60N 不变，把质量从 10kg 加到 30kg，看加速度怎么变！',
      ahaLine: '加速度与合力成正比，与质量成反比',
      controls: [
        { key: 'F', label: '合力 F', type: 'slider', min: 5, max: 200, step: 5, defaultValue: 60, unit: 'N' },
        { key: 'm', label: '质量 m', type: 'slider', min: 2, max: 40, step: 1, defaultValue: 10, unit: 'kg' },
      ],
      readouts: [
        { key: 'a', label: '加速度 a', unit: 'm/s²', precision: 2, accent: 'primary', formula: 'F / m' },
        { key: 'v2', label: '2秒后速度', unit: 'm/s', precision: 1, accent: 'warning', formula: '(F / m) * 2' },
        { key: 's2', label: '2秒位移', unit: 'm', precision: 1, accent: 'success', formula: '0.5 * (F / m) * 4' },
      ],
      presets: [
        { label: '轻物快加速', values: { F: 60, m: 5 } },
        { label: '标准 60N/10kg', values: { F: 60, m: 10 } },
        { label: '重物慢加速', values: { F: 60, m: 30 } },
      ],
      formulaCurve: {
        xKey: 'm',
        yKey: 'a',
        xLabel: '质量 m (kg)',
        yLabel: '加速度 a (m/s²)',
        yFormula: 'F / m',
        secondaryFormula: '(F * 0.5) / m',
        secondaryLabel: '半推力',
        samples: 40,
      },
    },
  },
  {
    id: 'density',
    template: 'formula_lab',
    match: /密度|ρ|质量.*体积|体积.*质量/,
    spec: {
      title: '密度实验台',
      subtitle: '同样体积下质量越大密度越大，ρ = m / V',
      subject: 'physics',
      grade: '初中八年级',
      template: 'formula_lab',
      accentColor: '#38bdf8',
      challenge: '把体积固定在 50cm³，拖动质量，看密度如何越过水的 1.0！',
      ahaLine: '密度是单位体积的质量，决定物体在水中沉还是浮',
      controls: [
        { key: 'm', label: '质量 m', type: 'slider', min: 10, max: 400, step: 5, defaultValue: 80, unit: 'g' },
        { key: 'V', label: '体积 V', type: 'slider', min: 10, max: 200, step: 5, defaultValue: 50, unit: 'cm³' },
      ],
      readouts: [
        { key: 'rho', label: '密度 ρ', unit: 'g/cm³', precision: 2, accent: 'primary', formula: 'm / V' },
        { key: 'vsWater', label: '相对水密度', unit: '倍', precision: 2, accent: 'warning', formula: 'm / V' },
        { key: 'sink', label: '沉浮判断', unit: '', precision: 2, accent: 'success', formula: 'm / V - 1' },
      ],
      presets: [
        { label: '木头漂浮', values: { m: 30, V: 50 } },
        { label: '刚好等于水', values: { m: 50, V: 50 } },
        { label: '铁块下沉', values: { m: 200, V: 25 } },
      ],
      formulaCurve: {
        xKey: 'm',
        yKey: 'rho',
        xLabel: '质量 m (g)',
        yLabel: '密度 ρ (g/cm³)',
        yFormula: 'm / V',
        samples: 40,
      },
    },
  },
  {
    id: 'pressure',
    template: 'formula_lab',
    match: /压强|压力|受力面积|帕斯卡/,
    spec: {
      title: '压强实验台',
      subtitle: '同样压力下面积越小压强越大，p = F / S',
      subject: 'physics',
      grade: '初中八年级',
      template: 'formula_lab',
      accentColor: '#f59e0b',
      challenge: '保持压力 200N，把受力面积从 20cm² 缩小到 4cm²，看压强如何暴涨！',
      ahaLine: '压强看的是单位面积上的压力，刀刃和针尖就是靠缩小面积',
      controls: [
        { key: 'F', label: '压力 F', type: 'slider', min: 20, max: 800, step: 10, defaultValue: 200, unit: 'N' },
        { key: 'S', label: '受力面积 S', type: 'slider', min: 2, max: 80, step: 1, defaultValue: 20, unit: 'cm²' },
      ],
      readouts: [
        { key: 'p', label: '压强 p', unit: 'N/cm²', precision: 1, accent: 'primary', formula: 'F / S' },
        { key: 'kpa', label: '折合千帕', unit: 'kPa', precision: 1, accent: 'warning', formula: 'F / S * 10' },
        { key: 'vsShoe', label: '相对鞋底', unit: '倍', precision: 1, accent: 'danger', formula: '(F / S) / 2' },
      ],
      presets: [
        { label: '平底鞋', values: { F: 500, S: 80 } },
        { label: '细高跟', values: { F: 500, S: 4 } },
        { label: '图钉尖', values: { F: 20, S: 2 } },
      ],
      formulaCurve: {
        xKey: 'S',
        yKey: 'p',
        xLabel: '受力面积 S (cm²)',
        yLabel: '压强 p (N/cm²)',
        yFormula: 'F / S',
        samples: 40,
      },
    },
  },
  {
    id: 'speed',
    template: 'formula_lab',
    match: /速度|路程|行程|匀速|v\s*=\s*s/,
    spec: {
      title: '速度路程时间实验台',
      subtitle: '速度 = 路程 / 时间，三个量可以互相推',
      subject: 'math',
      grade: '小学五年级',
      template: 'formula_lab',
      accentColor: '#d97706',
      challenge: '路程固定 120km，把时间从 3 小时缩短到 1.5 小时，看速度如何翻倍！',
      ahaLine: '同样路程，用时越短速度越大',
      controls: [
        { key: 's', label: '路程 s', type: 'slider', min: 20, max: 400, step: 10, defaultValue: 120, unit: 'km' },
        { key: 't', label: '时间 t', type: 'slider', min: 0.5, max: 8, step: 0.5, defaultValue: 3, unit: 'h' },
      ],
      readouts: [
        { key: 'v', label: '速度 v', unit: 'km/h', precision: 1, accent: 'primary', formula: 's / t' },
        { key: 'ms', label: '折合 m/s', unit: 'm/s', precision: 1, accent: 'warning', formula: 's / t / 3.6' },
        { key: 'half', label: '半程用时', unit: 'h', precision: 1, accent: 'success', formula: 't / 2' },
      ],
      presets: [
        { label: '骑行', values: { s: 30, t: 2 } },
        { label: '高铁', values: { s: 300, t: 1.5 } },
        { label: '步行', values: { s: 5, t: 1 } },
      ],
      formulaCurve: {
        xKey: 't',
        yKey: 'v',
        xLabel: '时间 t (h)',
        yLabel: '速度 v (km/h)',
        yFormula: 's / t',
        samples: 40,
      },
    },
  },
  {
    id: 'pythagoras',
    template: 'formula_lab',
    match: /勾股|直角三角|斜边|毕达哥拉斯/,
    spec: {
      title: '勾股定理实验台',
      subtitle: '直角三角形两条直角边平方和，等于斜边平方',
      subject: 'math',
      grade: '初中八年级',
      template: 'formula_lab',
      accentColor: '#d97706',
      challenge: '把两条直角边都调成 3 和 4，看斜边是不是刚好等于 5！',
      ahaLine: 'a² + b² = c²，勾三股四弦五就是这个关系',
      controls: [
        { key: 'a', label: '直角边 a', type: 'slider', min: 1, max: 12, step: 0.5, defaultValue: 3, unit: '' },
        { key: 'b', label: '直角边 b', type: 'slider', min: 1, max: 12, step: 0.5, defaultValue: 4, unit: '' },
      ],
      readouts: [
        { key: 'c', label: '斜边 c', unit: '', precision: 2, accent: 'primary', formula: 'sqrt(a ^ 2 + b ^ 2)' },
        { key: 'area', label: '三角形面积', unit: '', precision: 2, accent: 'warning', formula: '0.5 * a * b' },
        { key: 'peri', label: '周长', unit: '', precision: 2, accent: 'success', formula: 'a + b + sqrt(a ^ 2 + b ^ 2)' },
      ],
      presets: [
        { label: '勾三股四', values: { a: 3, b: 4 } },
        { label: '等腰直角', values: { a: 6, b: 6 } },
        { label: '5-12-13', values: { a: 5, b: 12 } },
      ],
      formulaCurve: {
        xKey: 'a',
        yKey: 'c',
        xLabel: '直角边 a',
        yLabel: '斜边 c',
        yFormula: 'sqrt(a ^ 2 + b ^ 2)',
        samples: 40,
      },
    },
  },
  {
    id: 'photosynthesis',
    template: 'formula_lab',
    match: /光合|叶绿|二氧化碳|植物生长|氧气.*植物|植物.*氧气/,
    spec: {
      title: '光合作用实验台',
      subtitle: '光照、二氧化碳一起决定光合速率，过强光照会饱和',
      subject: 'science',
      grade: '初中生物',
      template: 'formula_lab',
      accentColor: '#22c55e',
      challenge: '把光照从弱光拉到强光，看光合速率先升后趋于平稳！',
      ahaLine: '光是能量来源，二氧化碳是原料，两者缺一不可',
      controls: [
        { key: 'light', label: '光照强度', type: 'slider', min: 0, max: 100, step: 1, defaultValue: 45, unit: '%' },
        { key: 'co2', label: '二氧化碳', type: 'slider', min: 0, max: 100, step: 1, defaultValue: 50, unit: '%' },
        { key: 'temp', label: '温度', type: 'slider', min: 5, max: 42, step: 1, defaultValue: 25, unit: '℃' },
      ],
      readouts: [
        { key: 'rate', label: '光合速率', unit: '', precision: 1, accent: 'success', formula: '(light / (light + 18)) * (co2 / (co2 + 16)) * (1 - abs(temp - 25) / 28) * 100' },
        { key: 'o2', label: '放氧指数', unit: '', precision: 1, accent: 'primary', formula: '(light / (light + 18)) * (co2 / (co2 + 16)) * 80' },
        { key: 'limit', label: '限制因子', unit: '', precision: 0, accent: 'warning', formula: 'min(light, co2)' },
      ],
      presets: [
        { label: '阴天弱光', values: { light: 18, co2: 40, temp: 22 } },
        { label: '晴天适温', values: { light: 70, co2: 55, temp: 25 } },
        { label: '高温缺二氧化碳', values: { light: 80, co2: 12, temp: 38 } },
      ],
      formulaCurve: {
        xKey: 'light',
        yKey: 'rate',
        xLabel: '光照强度 (%)',
        yLabel: '光合速率',
        yFormula: '(light / (light + 18)) * (co2 / (co2 + 16)) * (1 - abs(temp - 25) / 28) * 100',
        samples: 40,
      },
    },
  },
  {
    id: 'english',
    template: 'formula_lab',
    match: /英语|英文|单词|词汇|语法|听力|口语|背单词|外语|英语学习/,
    spec: {
      title: '英语单词记忆实验台',
      subtitle: '每天多记几个词、复习间隔越短，长期记住的单词越多',
      subject: 'science',
      grade: '小学/初中英语',
      template: 'formula_lab',
      accentColor: '#38bdf8',
      challenge: '每天新词固定 12 个，把复习间隔从 7 天缩到 2 天，看记住量！',
      ahaLine: '单词不是看一遍就会，间隔复习决定能不能留下来',
      controls: [
        { key: 'newWords', label: '每日新词', type: 'slider', min: 4, max: 30, step: 1, defaultValue: 12, unit: '个' },
        { key: 'interval', label: '复习间隔', type: 'slider', min: 1, max: 14, step: 1, defaultValue: 4, unit: '天' },
        { key: 'days', label: '学习天数', type: 'slider', min: 7, max: 90, step: 1, defaultValue: 30, unit: '天' },
      ],
      readouts: [
        { key: 'kept', label: '记住单词', unit: '个', precision: 0, accent: 'primary', formula: 'newWords * days * exp(-interval / 8)' },
        { key: 'forget', label: '遗忘比例', unit: '%', precision: 0, accent: 'danger', formula: '(1 - exp(-interval / 8)) * 100' },
        { key: 'review', label: '每日复习量', unit: '个', precision: 0, accent: 'warning', formula: 'newWords * interval' },
      ],
      presets: [
        { label: '突击背词', values: { newWords: 24, interval: 10, days: 14 } },
        { label: '稳步复习', values: { newWords: 12, interval: 3, days: 30 } },
        { label: '长期坚持', values: { newWords: 8, interval: 2, days: 90 } },
      ],
      formulaCurve: {
        xKey: 'interval',
        yKey: 'kept',
        xLabel: '复习间隔 (天)',
        yLabel: '记住单词 (个)',
        yFormula: 'newWords * days * exp(-interval / 8)',
        samples: 40,
      },
    },
  },
  {
    id: 'memory',
    template: 'formula_lab',
    match: /学习方法|记忆|遗忘|复习曲线|艾宾浩斯|考试复习/,
    spec: {
      title: '遗忘曲线实验台',
      subtitle: '刚学完记得最多，间隔越久忘得越多，及时复习能拉回来',
      subject: 'science',
      grade: '通识学习',
      template: 'formula_lab',
      accentColor: '#38bdf8',
      challenge: '把间隔天数拉到 7 天，再把复习次数加上去，看保持率怎么变！',
      ahaLine: '遗忘先快后慢，复习的作用是把曲线重新抬高',
      controls: [
        { key: 'gap', label: '间隔天数', type: 'slider', min: 0, max: 21, step: 1, defaultValue: 3, unit: '天' },
        { key: 'review', label: '复习次数', type: 'slider', min: 0, max: 6, step: 1, defaultValue: 1, unit: '次' },
      ],
      readouts: [
        { key: 'retain', label: '记忆保持率', unit: '%', precision: 0, accent: 'primary', formula: 'min(100, 100 * exp(-gap / 6) + review * 12)' },
        { key: 'forget', label: '遗忘比例', unit: '%', precision: 0, accent: 'danger', formula: '100 - min(100, 100 * exp(-gap / 6) + review * 12)' },
        { key: 'left', label: '剩余印象', unit: '', precision: 1, accent: 'warning', formula: 'min(100, 100 * exp(-gap / 6) + review * 12) / 10' },
      ],
      presets: [
        { label: '刚学完', values: { gap: 0, review: 0 } },
        { label: '三天后', values: { gap: 3, review: 0 } },
        { label: '复习两次', values: { gap: 7, review: 2 } },
      ],
      formulaCurve: {
        xKey: 'gap',
        yKey: 'retain',
        xLabel: '间隔天数',
        yLabel: '记忆保持率 (%)',
        yFormula: 'min(100, 100 * exp(-gap / 6) + review * 12)',
        samples: 40,
      },
    },
  },
  {
    id: 'primes',
    template: 'formula_lab',
    match: /黎曼|素数|质数|哥德巴赫|素数定理/,
    spec: {
      title: '素数分布实验台',
      subtitle: '上限越大素数越多，但增长比整数慢，大约按 n / ln(n) 增加',
      subject: 'math',
      grade: '高中/大学数学',
      template: 'formula_lab',
      accentColor: '#d97706',
      challenge: '把上限从 50 拉到 400，看素数个数如何慢慢增加！',
      ahaLine: '黎曼猜想关心的就是素数在数轴上到底分布得有多整齐',
      controls: [
        { key: 'n', label: '上限 n', type: 'slider', min: 20, max: 800, step: 10, defaultValue: 100, unit: '' },
      ],
      readouts: [
        { key: 'pi', label: '素数个数估计', unit: '个', precision: 1, accent: 'primary', formula: 'n / log(n)' },
        { key: 'gap', label: '平均间隔', unit: '', precision: 2, accent: 'warning', formula: 'log(n)' },
        { key: 'density', label: '素数密度', unit: '%', precision: 1, accent: 'success', formula: '100 / log(n)' },
      ],
      presets: [
        { label: '100 以内', values: { n: 100 } },
        { label: '400 以内', values: { n: 400 } },
        { label: '800 以内', values: { n: 800 } },
      ],
      formulaCurve: {
        xKey: 'n',
        yKey: 'pi',
        xLabel: '上限 n',
        yLabel: '素数个数估计',
        yFormula: 'n / log(n)',
        samples: 40,
      },
    },
  },
  {
    id: 'linear',
    template: 'formula_lab',
    match: /一次函数|正比例|斜率|截距|y\s*=\s*kx|线性函数/,
    spec: {
      title: '一次函数实验台',
      subtitle: '斜率决定倾斜程度，截距决定直线与 y 轴的交点',
      subject: 'math',
      grade: '初中八年级',
      template: 'formula_lab',
      accentColor: '#d97706',
      challenge: '把斜率从 1 调到 -1，看直线从上升变成下降！',
      ahaLine: 'k 管方向和陡缓，b 管整条直线上下平移',
      controls: [
        { key: 'slope', label: '斜率 k', type: 'slider', min: -3, max: 3, step: 0.5, defaultValue: 1, unit: '' },
        { key: 'intercept', label: '截距 b', type: 'slider', min: -6, max: 6, step: 0.5, defaultValue: 1, unit: '' },
        { key: 'xin', label: '自变量 x', type: 'slider', min: -5, max: 5, step: 0.5, defaultValue: 2, unit: '' },
      ],
      readouts: [
        { key: 'y', label: '函数值 y', unit: '', precision: 1, accent: 'primary', formula: 'slope * xin + intercept' },
        { key: 'rise', label: '相对原点升高', unit: '', precision: 1, accent: 'warning', formula: 'slope * xin' },
        { key: 'zero', label: '与 x 轴交点', unit: '', precision: 2, accent: 'success', formula: '0 - intercept / (slope + 0.0001)' },
      ],
      presets: [
        { label: '正比例', values: { slope: 2, intercept: 0, xin: 2 } },
        { label: '上升直线', values: { slope: 1, intercept: 1, xin: 2 } },
        { label: '下降直线', values: { slope: -1, intercept: 2, xin: 2 } },
      ],
      formulaCurve: {
        xKey: 'xin',
        yKey: 'y',
        xLabel: '自变量 x',
        yLabel: '函数值 y',
        yFormula: 'slope * xin + intercept',
        samples: 40,
      },
    },
  },
  {
    id: 'acid',
    template: 'formula_lab',
    match: /酸碱|pH|酸度|碱度|中和反应|盐酸|氢氧化钠/,
    spec: {
      title: '酸碱中和实验台',
      subtitle: '酸和碱互相抵消，谁过量溶液就偏向谁，刚好中和接近中性',
      subject: 'science',
      grade: '初中化学',
      template: 'formula_lab',
      accentColor: '#22c55e',
      challenge: '酸量固定 40，把碱量从 10 加到 40，看酸碱差如何回到 0！',
      ahaLine: '中和的关键是酸碱量相当，不是把两种液体随便倒在一起',
      controls: [
        { key: 'acid', label: '酸的量', type: 'slider', min: 0, max: 80, step: 1, defaultValue: 40, unit: 'mL' },
        { key: 'base', label: '碱的量', type: 'slider', min: 0, max: 80, step: 1, defaultValue: 18, unit: 'mL' },
      ],
      readouts: [
        { key: 'diff', label: '酸碱差', unit: 'mL', precision: 0, accent: 'primary', formula: 'acid - base' },
        { key: 'ph', label: '近似酸碱度', unit: '', precision: 1, accent: 'warning', formula: '7 + (acid - base) / 12' },
        { key: 'neutral', label: '中和程度', unit: '%', precision: 0, accent: 'success', formula: '100 - abs(acid - base) * 100 / max(acid, base, 1)' },
      ],
      presets: [
        { label: '酸过量', values: { acid: 40, base: 10 } },
        { label: '刚好中和', values: { acid: 40, base: 40 } },
        { label: '碱过量', values: { acid: 20, base: 50 } },
      ],
      formulaCurve: {
        xKey: 'base',
        yKey: 'ph',
        xLabel: '碱的量 (mL)',
        yLabel: '近似酸碱度',
        yFormula: '7 + (acid - base) / 12',
        samples: 40,
      },
    },
  },
  {
    id: 'refraction',
    template: 'formula_lab',
    match: /彩虹|色散|折射|棱镜|入射角|七色光|光的反射/,
    spec: {
      title: '光的折射与彩虹实验台',
      subtitle: '白光穿过水滴或棱镜会色散，入射角越大偏折越明显',
      subject: 'physics',
      grade: '初中物理',
      template: 'formula_lab',
      accentColor: '#38bdf8',
      challenge: '把入射角从 20° 拉到 55°，看偏折角如何变大！',
      ahaLine: '不同颜色折射率略有差别，所以白光会被拆成彩虹',
      controls: [
        { key: 'theta', label: '入射角', type: 'slider', min: 5, max: 75, step: 1, defaultValue: 40, unit: '°' },
        { key: 'n', label: '折射率', type: 'slider', min: 1.1, max: 1.7, step: 0.01, defaultValue: 1.33, unit: '' },
        { key: 'spread', label: '色散强度', type: 'slider', min: 0, max: 100, step: 1, defaultValue: 45, unit: '%' },
      ],
      readouts: [
        { key: 'refract', label: '折射角', unit: '°', precision: 1, accent: 'primary', formula: 'theta / n' },
        { key: 'deviate', label: '偏折角', unit: '°', precision: 1, accent: 'warning', formula: 'theta - theta / n' },
        { key: 'rainbow', label: '色散宽度', unit: '', precision: 1, accent: 'success', formula: 'spread * (n - 1) * theta / 80' },
      ],
      presets: [
        { label: '小入射角', values: { theta: 18, n: 1.33, spread: 30 } },
        { label: '水滴彩虹', values: { theta: 42, n: 1.33, spread: 55 } },
        { label: '玻璃棱镜', values: { theta: 55, n: 1.52, spread: 70 } },
      ],
      formulaCurve: {
        xKey: 'theta',
        yKey: 'deviate',
        xLabel: '入射角 (°)',
        yLabel: '偏折角 (°)',
        yFormula: 'theta - theta / n',
        samples: 40,
      },
    },
  },
  {
    id: 'sound',
    template: 'formula_lab',
    match: /声音|音调|频率|响度|声波|音色|声速/,
    spec: {
      title: '声音频率与音调实验台',
      subtitle: '频率越高音调越高，振幅越大声音越响',
      subject: 'physics',
      grade: '初中物理',
      template: 'formula_lab',
      accentColor: '#38bdf8',
      challenge: '把频率从 220Hz 拉到 880Hz，看音调如何升高！',
      ahaLine: '音调看频率，响度看振幅，两者可以分开调',
      controls: [
        { key: 'freq', label: '频率', type: 'slider', min: 80, max: 1200, step: 10, defaultValue: 440, unit: 'Hz' },
        { key: 'amp', label: '振幅', type: 'slider', min: 10, max: 100, step: 1, defaultValue: 50, unit: '%' },
      ],
      readouts: [
        { key: 'pitch', label: '音调指数', unit: '', precision: 0, accent: 'primary', formula: 'freq / 10' },
        { key: 'loud', label: '响度', unit: '', precision: 0, accent: 'warning', formula: 'amp' },
        { key: 'period', label: '周期', unit: 'ms', precision: 2, accent: 'success', formula: '1000 / freq' },
      ],
      presets: [
        { label: '低音轻声', values: { freq: 160, amp: 25 } },
        { label: '标准 A4', values: { freq: 440, amp: 50 } },
        { label: '高音大声', values: { freq: 880, amp: 80 } },
      ],
      formulaCurve: {
        xKey: 'freq',
        yKey: 'pitch',
        xLabel: '频率 (Hz)',
        yLabel: '音调指数',
        yFormula: 'freq / 10',
        samples: 40,
      },
    },
  },
  {
    id: 'friction',
    template: 'formula_lab',
    match: /摩擦|摩擦系数|滑动摩擦|静摩擦/,
    spec: {
      title: '摩擦力实验台',
      subtitle: '摩擦力 = 摩擦系数 × 正压力，表面越粗糙越难推动',
      subject: 'physics',
      grade: '初中物理',
      template: 'formula_lab',
      accentColor: '#f59e0b',
      challenge: '正压力固定 40N，把摩擦系数从 0.2 拉到 0.6，看推力需求！',
      ahaLine: '冰面摩擦系数小，所以轻轻一推就能滑出去',
      controls: [
        { key: 'N', label: '正压力', type: 'slider', min: 5, max: 120, step: 1, defaultValue: 40, unit: 'N' },
        { key: 'mu', label: '摩擦系数', type: 'slider', min: 0.05, max: 0.9, step: 0.05, defaultValue: 0.3, unit: '' },
      ],
      readouts: [
        { key: 'f', label: '摩擦力', unit: 'N', precision: 1, accent: 'primary', formula: 'mu * N' },
        { key: 'need', label: '推动所需力', unit: 'N', precision: 1, accent: 'warning', formula: 'mu * N' },
        { key: 'ratio', label: '相对冰面', unit: '倍', precision: 1, accent: 'danger', formula: 'mu / 0.05' },
      ],
      presets: [
        { label: '冰面', values: { N: 40, mu: 0.05 } },
        { label: '木板', values: { N: 40, mu: 0.3 } },
        { label: '橡胶', values: { N: 40, mu: 0.7 } },
      ],
      formulaCurve: {
        xKey: 'mu',
        yKey: 'f',
        xLabel: '摩擦系数',
        yLabel: '摩擦力 (N)',
        yFormula: 'mu * N',
        samples: 40,
      },
    },
  },
  {
    id: 'evaporation',
    template: 'formula_lab',
    match: /蒸发|沸腾|汽化|水循环|湿度/,
    spec: {
      title: '蒸发快慢实验台',
      subtitle: '温度越高、风越大、空气越干，蒸发就越快',
      subject: 'science',
      grade: '小学/初中科学',
      template: 'formula_lab',
      accentColor: '#38bdf8',
      challenge: '把温度拉高、湿度降低，看蒸发速率如何加快！',
      ahaLine: '晾衣服又热又通风时干得最快',
      controls: [
        { key: 'temp', label: '温度', type: 'slider', min: 5, max: 45, step: 1, defaultValue: 25, unit: '℃' },
        { key: 'wind', label: '风速', type: 'slider', min: 0, max: 12, step: 0.5, defaultValue: 3, unit: 'm/s' },
        { key: 'humid', label: '空气湿度', type: 'slider', min: 10, max: 95, step: 1, defaultValue: 55, unit: '%' },
      ],
      readouts: [
        { key: 'rate', label: '蒸发速率', unit: '', precision: 1, accent: 'primary', formula: '(temp / 25) * (1 + wind / 6) * (1 - humid / 120) * 40' },
        { key: 'dry', label: '干燥指数', unit: '', precision: 0, accent: 'warning', formula: '100 - humid' },
        { key: 'boilGap', label: '距沸点', unit: '℃', precision: 0, accent: 'success', formula: '100 - temp' },
      ],
      presets: [
        { label: '阴冷潮湿', values: { temp: 12, wind: 0.5, humid: 85 } },
        { label: '常温微风', values: { temp: 25, wind: 3, humid: 55 } },
        { label: '晴热大风', values: { temp: 38, wind: 8, humid: 25 } },
      ],
      formulaCurve: {
        xKey: 'temp',
        yKey: 'rate',
        xLabel: '温度 (℃)',
        yLabel: '蒸发速率',
        yFormula: '(temp / 25) * (1 + wind / 6) * (1 - humid / 120) * 40',
        samples: 40,
      },
    },
  },
  {
    id: 'moon',
    template: 'formula_lab',
    match: /月相|月亮|阴晴圆缺|满月|新月/,
    spec: {
      title: '月相变化实验台',
      subtitle: '月亮绕地球一圈约 29.5 天，被照亮的部分随之圆缺',
      subject: 'science',
      grade: '小学/初中科学',
      template: 'formula_lab',
      accentColor: '#38bdf8',
      challenge: '把日期从第 1 天拖到第 15 天，看月相如何由缺变圆！',
      ahaLine: '我们看见的是月亮被太阳照亮的那一面',
      controls: [
        { key: 'day', label: '农历日期', type: 'slider', min: 1, max: 30, step: 1, defaultValue: 8, unit: '日' },
      ],
      readouts: [
        { key: 'lit', label: '照亮比例', unit: '%', precision: 0, accent: 'warning', formula: '(1 - cos(2 * pi * (day - 1) / 29.5)) * 50' },
        { key: 'phase', label: '月相进度', unit: '%', precision: 0, accent: 'primary', formula: '(day - 1) / 29.5 * 100' },
        { key: 'left', label: '距满月', unit: '天', precision: 0, accent: 'success', formula: 'abs(15 - day)' },
      ],
      presets: [
        { label: '新月', values: { day: 1 } },
        { label: '上弦月', values: { day: 8 } },
        { label: '满月', values: { day: 15 } },
      ],
      formulaCurve: {
        xKey: 'day',
        yKey: 'lit',
        xLabel: '农历日期',
        yLabel: '照亮比例 (%)',
        yFormula: '(1 - cos(2 * pi * (day - 1) / 29.5)) * 50',
        samples: 40,
      },
    },
  },
  {
    id: 'daynight',
    template: 'formula_lab',
    match: /昼夜|自转|公转|四季|地球运动|太阳高度/,
    spec: {
      title: '地球自转与昼夜实验台',
      subtitle: '地球自转造成昼夜，纬度越高昼夜长短差越大',
      subject: 'science',
      grade: '小学/初中地理',
      template: 'formula_lab',
      accentColor: '#38bdf8',
      challenge: '把纬度从赤道拖到 60°，看白昼时长如何被拉长或缩短！',
      ahaLine: '自转一圈大约 24 小时，所以我们才会看到日出日落',
      controls: [
        { key: 'lat', label: '纬度', type: 'slider', min: 0, max: 80, step: 1, defaultValue: 30, unit: '°' },
        { key: 'decl', label: '太阳直射纬度', type: 'slider', min: -23, max: 23, step: 1, defaultValue: 0, unit: '°' },
      ],
      readouts: [
        { key: 'dayh', label: '白昼时长', unit: 'h', precision: 1, accent: 'warning', formula: '12 + lat * decl / 90' },
        { key: 'nighth', label: '黑夜时长', unit: 'h', precision: 1, accent: 'primary', formula: '24 - (12 + lat * decl / 90)' },
        { key: 'noon', label: '正午太阳高度', unit: '°', precision: 1, accent: 'success', formula: '90 - abs(lat - decl)' },
      ],
      presets: [
        { label: '赤道春秋分', values: { lat: 0, decl: 0 } },
        { label: '北京夏至', values: { lat: 40, decl: 23 } },
        { label: '北京冬至', values: { lat: 40, decl: -23 } },
      ],
      formulaCurve: {
        xKey: 'lat',
        yKey: 'dayh',
        xLabel: '纬度 (°)',
        yLabel: '白昼时长 (h)',
        yFormula: '12 + lat * decl / 90',
        samples: 40,
      },
    },
  },
];

const DOMAIN_FALLBACKS: Array<{ match: RegExp; recipeId: string }> = [
  { match: /英语|英文|单词|词汇|语法|外语|语言|背诵/, recipeId: 'english' },
  { match: /学习|记忆|遗忘|复习|考试|课程/, recipeId: 'memory' },
  { match: /黎曼|素数|质数|猜想|数论|数学证明/, recipeId: 'primes' },
  { match: /函数|方程|代数|几何|三角|概率|统计|数学/, recipeId: 'linear' },
  { match: /化学|分子|反应|溶液|元素/, recipeId: 'acid' },
  { match: /生物|植物|细胞|基因|光合作用/, recipeId: 'photosynthesis' },
  { match: /物理|力学|运动|能量|电路/, recipeId: 'newton2' },
];

export function matchConcept(text: string): ConceptRecipe | null {
  const src = String(text || '');
  const direct = CONCEPT_RECIPES.find((item) => item.match.test(src));
  if (direct) return direct;
  const domain = DOMAIN_FALLBACKS.find((item) => item.match.test(src));
  if (!domain) return null;
  return CONCEPT_RECIPES.find((item) => item.id === domain.recipeId) || null;
}

export function conceptToDecompose(recipe: ConceptRecipe): {
  title: string;
  subtitle: string;
  subject: SubjectType;
  grade: string;
  template: TemplateType;
  extractedNumbers: Record<string, number>;
  challenge: string;
  ahaLine: string;
  recipeId: string;
} {
  return {
    title: recipe.spec.title,
    subtitle: recipe.spec.subtitle,
    subject: recipe.spec.subject,
    grade: recipe.spec.grade,
    template: recipe.spec.template,
    extractedNumbers: { recipe: 1 },
    challenge: recipe.spec.challenge,
    ahaLine: recipe.spec.ahaLine,
    recipeId: recipe.id,
  };
}
