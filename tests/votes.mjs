import test from "node:test";
import assert from "node:assert/strict";
import votes from "../public/votes.json" with {type: "json"};
import { summarize, compare, csv, series, topics, cutoff, dates } from "../lib/votes.ts";

test("roll calls are unique, chronological and counted once across topics", () => {
  assert.equal(votes.length, 4140);
  assert.equal(new Set(votes.map(v => v.id)).size, votes.length);
  assert.ok(votes.every((v,i) => !i || votes[i-1].date <= v.date));
  const total = summarize(votes, "all");
  assert.equal(total.cast, 2676637);
  assert.equal(total.missed, 244193);
  assert.deepEqual(topics.map(topic => {
    const p = compare(votes.filter(v => v.topics.includes(topic)), "all");
    return [p.before.calls, p.after.calls];
  }), [[423,530], [1677,971], [335,221]]);
});

test("the cutoff is inclusive for after; non-attached votes do not affect cohesion", () => {
  const item = { ...votes[0], groups:{ EPP:[7,2,1,10], NI:[2,2,1,0] }, date:cutoff };
  const {before, after} = compare([item], "all");
  assert.equal(before.calls, 0);
  assert.equal(after.rates.unity, 70);
  assert.equal(after.rates.yes, 60);
  assert.equal(summarize([item], "EPP").rates.turnout, 50);
  assert.ok(Number.isNaN(summarize([item], "NI").rates.unity));
});

test("each rolling point only includes available earlier roll calls", () => {
  for (const topic of topics) {
    const points = series(votes, topic, "all");
    dates.forEach((date, i) => {
      const items = votes.filter(v => v.date < date && v.topics.includes(topic)).slice(-50);
      assert.deepEqual(points[i], summarize(items, "all"));
    });
  }
});

test("filtered CSV preserves quoted titles and exports group counts", () => {
  const data = csv([{ ...votes[0], title: '="example"' }], "RENEW");
  assert.ok(data.includes(`"'=""example"""`));
  assert.ok(data.endsWith('"94","1","0","13"'));
});
