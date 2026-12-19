const assert = require('assert');
const { evaluateFormula, isValidFormula } = require('../dist/modules/lab/lab.formula');
const { SEED_EXPERIMENTS } = require('../dist/modules/lab/lab.seeds');
const { LabEvalService } = require('../dist/modules/lab/lab.eval');
const { LabRepository } = require('../dist/modules/lab/lab.repository');
const { LabOrchestratorService } = require('../dist/modules/lab/lab.orchestrator');

async function run() {
  console.log('1. Testing zero-eval safe formula evaluator...');
  assert.strictEqual(evaluateFormula('U / R', { U: 12, R: 6 }), 2);
  assert.strictEqual(Math.round(evaluateFormula('0.5 * g * t ^ 2', { g: 10, t: 3 })), 45);
  assert.strictEqual(isValidFormula('process.exit(1)', {}), false);
  assert.strictEqual(isValidFormula('U / 0', { U: 12 }), true); // safe clamped division
  console.log('   OK');

  console.log('2. Testing 6 flagship seeds with elpis-eval Rubric...');
  const evalService = new LabEvalService();
  assert.strictEqual(SEED_EXPERIMENTS.length, 6);
  for (const seed of SEED_EXPERIMENTS) {
    const { report } = evalService.verifyAndRepair(seed);
    assert.ok(report.passed, `Seed ${seed.id} failed eval: ${JSON.stringify(report)}`);
    assert.ok(report.score >= 90, `Seed ${seed.id} score too low: ${report.score}`);
    console.log(`   - ${seed.title}: ${report.score}/100 (${report.durationMs}ms)`);
  }

  console.log('3. Testing Auto-Repair on intentionally broken spec...');
  const broken = JSON.parse(JSON.stringify(SEED_EXPERIMENTS[0]));
  broken.controls[0].min = 50;
  broken.controls[0].max = 10; // inverted!
  broken.controls[0].defaultValue = 999; // out of bounds!
  broken.challenge = '这是一个故意写得非常非常非常非常非常非常非常非常非常非常非常非常非常非常长的挑战段落用来测试自动压缩功能是否生效';
  const repaired = evalService.verifyAndRepair(broken);
  assert.ok(repaired.report.repaired, 'Expected auto-repair to run');
  assert.ok(repaired.report.repairs.length >= 2, 'Expected multiple repairs');
  assert.ok(repaired.spec.controls[0].min < repaired.spec.controls[0].max);
  console.log(`   OK (repaired ${repaired.report.repairs.length} items -> ${repaired.report.score}/100)`);

  console.log('4. Testing 4-Agent SSE Orchestrator pipeline...');
  const repo = new LabRepository();
  const mockConfig = { get: () => '' };
  const orch = new LabOrchestratorService(repo, evalService, mockConfig);

  const prompts = [
    { q: '鸡兔同笼，20个头，56只脚', expectTpl: 'chicken_rabbit' },
    { q: '为什么高速公路会幽灵堵车', expectTpl: 'traffic' },
    { q: '欧姆定律电压电阻电流', expectTpl: 'formula_lab' },
    { q: '飞机飞行原理', expectTpl: 'flight', mustInclude: ['空速', '迎角', '升力'] },
    { q: '德州扑克 GTO 原理', expectTpl: 'poker_gto', mustInclude: ['下注尺度', '诈唬频率', '可被剥削'] },
    { q: '光合作用为什么需要阳光', expectTpl: 'formula_lab', mustInclude: ['光照', '光合'] },
    { q: '为什么彩虹有七种颜色', expectTpl: 'formula_lab', mustInclude: ['入射角', '折射', '色散'] },
    { q: '英语学习', expectTpl: 'formula_lab', mustInclude: ['每日新词', '复习间隔', '记住单词'] },
    { q: '黎曼猜想', expectTpl: 'formula_lab', mustInclude: ['上限 n', '素数'] },
    { q: '量子纠缠到底是什么', expectTpl: 'formula_lab', mustInclude: ['输入条件', '输出效果'] },
    { q: '煤气炉原理', expectTpl: 'formula_lab', mustInclude: ['煤气'] },
  ];

  for (const { q, expectTpl, mustInclude } of prompts) {
    const events = [];
    const spec = await orch.generateStream(q, (ev, data) => events.push({ ev, data }), {
      instant: true,
      mode: 'offline',
    });
    assert.strictEqual(spec.template, expectTpl, `Expected ${expectTpl} for "${q}", got ${spec.template}`);
    assert.ok(spec.evalReport?.passed, `Generated spec failed eval for "${q}"`);
    if (spec.template === 'formula_lab') {
      assert.ok(spec.scene?.core?.form, `Missing runtime scene for "${q}"`);
      assert.ok(Array.isArray(spec.scene?.meters) && spec.scene.meters.length >= 1, `Missing scene meters for "${q}"`);
    }
    const blob = JSON.stringify(spec);
    assert.ok(!/主变量|增益系数|初始基线|核心结果/.test(blob), `Generic placeholder leaked for "${q}"`);
    assert.ok(!/为什么彩虹有七种强度|量子纠缠到底是什强度/.test(blob), `Chopped prompt leaked into labels for "${q}"`);
    for (const token of mustInclude || []) {
      assert.ok(blob.includes(token), `Expected "${token}" in generated spec for "${q}"`);
    }
    const roles = new Set(events.filter((e) => e.ev === 'agent_step').map((e) => e.data.role));
    assert.deepStrictEqual(
      Array.from(roles).sort(),
      ['builder', 'decomposer', 'designer', 'verifier'],
      'Missing agent role in SSE stream',
    );
    assert.ok(events.some((e) => e.ev === 'experiment_ready'), 'Missing experiment_ready event');
    // Cleanup generated temp test experiment
    repo.remove(spec.id);
    console.log(`   - "${q}" -> ${spec.title} [${spec.template}] ${spec.evalReport.score}/100`);
  }

  console.log('5. Testing generative scene sandbox (real execution of scene code)...');
  const { checkScene, staticCheck } = require('../dist/modules/lab/lab.sandbox');
  const { EXEMPLAR_CODE, EXEMPLAR_CONTROLS, EXEMPLAR_READOUTS } = require('../dist/modules/lab/lab.exemplar');
  const good = await checkScene(EXEMPLAR_CODE, EXEMPLAR_CONTROLS, EXEMPLAR_READOUTS);
  assert.deepStrictEqual(good.errors, [], `Exemplar must run clean: ${good.errors.join(' | ')}`);
  assert.deepStrictEqual(good.warnings, [], `Exemplar must have no warnings: ${good.warnings.join(' | ')}`);
  console.log(`   - exemplar: ${good.stats.paramSets} param sets, ${good.stats.draws} draws/frame, clean`);

  const breakIt = async (label, mutate, expect) => {
    const res = await checkScene(mutate(EXEMPLAR_CODE), EXEMPLAR_CONTROLS, EXEMPLAR_READOUTS);
    const all = [...res.errors, ...res.warnings].join(' | ');
    assert.ok(expect.test(all), `Expected "${label}" to be caught, got: ${all || '(nothing)'}`);
    console.log(`   - caught: ${label}`);
  };
  await breakIt('syntax error', (c) => c.replace('function update(dt, t, p) {', 'function update(dt, t, p) {{'), /无法解析/);
  await breakIt('runtime crash at slider extreme', (c) => c.replace('const ph = physics(p);\n  temp +=', 'const ph = physics(p); if (p.load > 500) undefinedFn();\n  temp +='), /吊篮载重.*报错.*undefinedFn/);
  await breakIt('NaN readout', (c) => c.replace('lift: ph.lift,', 'lift: ph.lift / 0 * 0,'), /不是有限数字/);
  await breakIt('infinite loop', (c) => c.replace('const ph = physics(p);\n  temp +=', 'while (true) {}\n  const ph = physics(p);\n  temp +='), /超时|死循环/);
  await breakIt('dead control', (c) => c.replace(/p\.vent/g, 'false'), /打开放气阀.*没有变化/);
  await breakIt('opaque full-canvas background', (c) => c.replace('drawSky(ctx, w, h, s, groundY);', "ctx.fillStyle = '#333'; ctx.fillRect(0, 0, w, h); drawSky(ctx, w, h, s, groundY);"), /整个画布/);
  assert.ok(staticCheck("document.title = 1; function update(){} function render(){} " + 'x'.repeat(90)).some((e) => /DOM/.test(e)));
  assert.ok(staticCheck("fetch('/x'); function update(){} function render(){} " + 'x'.repeat(90)).some((e) => /网络/.test(e)));
  console.log('   - caught: DOM / network access (static)');

  console.log('\nALL PLAYLAB TESTS PASSED!');
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
