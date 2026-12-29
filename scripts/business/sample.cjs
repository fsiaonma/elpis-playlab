const assert = require('node:assert/strict');
const sample = 'experiment-01';

async function run(target) {
  assert.equal(target, sample);
  const { SEED_EXPERIMENTS } = require('../../dist/modules/lab/lab.seeds');
  const { LabEvalService } = require('../../dist/modules/lab/lab.eval');
  const input = structuredClone(SEED_EXPERIMENTS[0]);
  const service = new LabEvalService();
  assert.equal(service.verifyAndRepair(structuredClone(input)).report.repaired, false);
  Object.assign(input.controls[0], { min: 50, max: 10, defaultValue: 999 });
  const { report, spec } = service.verifyAndRepair(input);
  const { min, max, defaultValue } = spec.controls[0];
  return { repaired: report.repaired, min, max, defaultValue };
}

module.exports = { run, sample };
