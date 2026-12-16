import assert from "node:assert/strict";
import test from "node:test";
import analysis from "../lib/analysis.json" with {type: "json"};
import paths from "../lib/europe.json" with {type: "json"};
import {analysisCsv, change} from "../lib/analysis.ts";

const {full, ninth} = analysis;
test("notebook roll calls use overlapping topic flags and all-call country totals", () => {
  assert.deepEqual(ninth.before, full.before);
  assert.equal(ninth.after.calls, 7315);
  for (const [period, expected] of [[full.before, [11962,422,596,2921,3916]], [full.after,[14000,1836,1355,3872,5804]]]) {
    const {calls, related, rows} = period;
    assert.deepEqual([calls, related, rows.Energy.calls, rows.Economy.calls, rows.Politics.calls], expected);
  }
});

test("reproduce the notebook’s alignment and voting_df graphs", () => {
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

test("unity weights roll calls equally and handles groups that did not exist", () => {
  assert.deepEqual(full.after.groups.map(g => g.unity), [89,96,94.5,93.2,92.5,87.9,81.9,89.7,null]);
  assert.deepEqual(full.before.groups.map(g => g.unity), [90.2,98.3,96.1,94.4,95,87,73.9,null]);
  assert.ok(!ninth.after.groups.some(g => g.name === "ESN"));
  for (const g of ninth.after.groups.filter(g => g.unity !== null)) {
    const previous = ninth.before.groups.find(row => row.name === g.name).unity;
    assert.equal(Math.sign(g.unity - previous), Math.sign(full.after.groups.find(row => row.name === g.name).unity - previous));
  }
});

test("map covers the EU-27 and keeps national and political agreement separate", () => {
  for (const scope of [full,ninth]) {
    assert.equal(scope.countries.length, 27);
    for (const c of scope.countries) assert.match(paths[c.name], /^M/);
  }
  const byName = Object.fromEntries(full.countries.map(c => [c.name,c]));
  assert.equal(change(byName.Slovenia.group), -5.5);
  assert.equal(change(byName.Poland.group), -4.3);
  assert.equal(change(byName.Lithuania.group), -2.6);
  assert.equal(change(byName.Croatia.country), 5);
  assert.equal(change(byName.Slovakia.country), -8.9);
});

test("agreement uses topic roll calls and final positions use only ballots on whole texts", () => {
  assert.deepEqual(full.consensus.map(c => [c.calls, c.consensus, c.clear_majority, c.divided]),
    [[1715,487,940,288],[8414,1881,4651,1882]]);
  assert.deepEqual([full.before.finalCalls,full.after.finalCalls,ninth.after.finalCalls],[16,124,66]);
  for (const scope of [full,ninth]) {
    assert.equal(scope.consensus.reduce((n,c) => n+c.calls,0), scope.after.rows.Overall.calls);
    const csv = analysisCsv(scope);
    assert.ok(csv.includes("mean_unity_pct,before,ID / PfE,unity,73.9,"));
    assert.ok(csv.includes("alignment_pct,before,Poland,group,97.8,"));
    assert.ok(csv.includes("related_final_cast,after,ECR,yes,"));
    assert.ok(csv.includes("agreement,after,Other,consensus,"));
    assert.equal(csv.includes("ESN"), scope === full);
    assert.ok(csv.split("\r\n").every(line => line.split(",").length === 6));
  }
  assert.deepEqual([full.before,full.after].map(p => {
    const g = p.groups.find(g => g.name === "ECR");
    return (100*g.yes/(g.yes+g.no+g.abstain)).toFixed(1);
  }),["91.2","72.7"]);
});
