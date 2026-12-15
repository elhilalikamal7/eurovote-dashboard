import assert from "node:assert/strict";
import test from "node:test";
import analysis from "../lib/analysis.json" with {type: "json"};

const {full, ninth} = analysis;
test("notebook roll calls use overlapping topic flags and all-call country totals", () => {
  assert.deepEqual(ninth.before, full.before);
  assert.equal(ninth.after.calls, 7315);
  for (const [period, expected] of [[full.before, [11962,422,596,2921,3916]], [full.after,[14000,1836,1355,3872,5804]]]) {
    const {calls, related, rows} = period;
    assert.deepEqual([calls, related, rows.Energy.calls, rows.Economy.calls, rows.Politics.calls], expected);
  }
});

test("reproduce the notebook’s alignment and reconstructed voting_df graphs", () => {
  const shares = row => ["group", "country", "yes", "no", "abstain"].map(k => Number((100 * row[k] / row.cast).toFixed(1)));
  const a = full.before.rows, b = full.after.rows;
  assert.deepEqual(shares(a.Overall).slice(0,2), [90.9,76.7]);
  assert.deepEqual(shares(b.Overall).slice(0,2), [90,74.1]);
  assert.deepEqual(shares(a.Energy), [92.5,76.5,56.8,38.8,4.4]);
  assert.deepEqual(shares(b.Energy), [89.7,73.9,51.8,43.7,4.6]);
  assert.deepEqual(shares(a.Economy), [90.7,76,57.4,36.7,5.9]);
  assert.deepEqual(shares(b.Economy), [90.6,74.4,49.1,45.4,5.5]);
  assert.deepEqual(shares(a.Politics), [91,77.3,55.9,38,6.1]);
  assert.deepEqual(shares(b.Politics), [89.6,74,49.8,44.2,6]);
  for (const period of [full.before, full.after, ninth.after]) {
    for (const row of Object.values(period.rows)) {
      assert.equal(row.cast, row.yes + row.no + row.abstain);
    }
  }
});

test("correlations use the seven notebook flags in the original order", () => {
  for (const {correlations: matrix} of [full, ninth]) {
    assert.equal(matrix.length, 7);
    matrix.forEach((row, i) => {
      assert.equal(row[i], 1);
      row.forEach((r,j) => assert.equal(r, matrix[j][i]));
    });
  }
  assert.equal(full.correlations[5][6].toFixed(3), "0.267");
  assert.equal(full.correlations[1][2].toFixed(3), "-0.756");
});
