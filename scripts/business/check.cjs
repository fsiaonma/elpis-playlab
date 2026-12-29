const assert = require('node:assert/strict');
const { run, sample } = require('./sample.cjs');

// Independent acceptance criteria. The runtime never reads these to produce its answer.
const expected = {
  "repaired": true,
  "min": 50,
  "max": 60,
  "defaultValue": 55
};

if (require.main === module) {
  run(sample).then(actual => {
    assert.deepEqual(actual, expected);
    console.log('playlab.repair business checks passed');
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
module.exports = { expected };
