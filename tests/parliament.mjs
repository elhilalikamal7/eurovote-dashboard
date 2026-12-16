import assert from "node:assert/strict";
import test from "node:test";
import { act, createRoom, view, outcome, cues } from "../lib/parliament.ts";

function chamber() {
  const room = createRoom("EU2026", "chair");
  const host = (type, fields) => act(room, "chair", {type, revision: room.revision, ...fields});
  const join = device => act(room, device, {type:"join"});
  const submit = (device, ballot) => act(room, device, {type:"submit", round: room.phase, session:room.session, ballot});
  return {room, host, join, submit};
}
const yes = ["For","For","For"];
const no = ["Against","Against","Against"];

test("two to five anonymous voters, with an optional non-voting chair", () => {
  const {room,host,join,submit} = chamber();
  assert.throws(() => host("start"));
  host("toggleHost");
  for (const id of ["A","B","C","D","E"]) join(id);
  join("B");
  assert.throws(() => join("F"));
  assert.equal(new Set(room.seats.map(s => s.role)).size, 5);
  assert.throws(() => act(room, "B", {type:"start", revision:room.revision}));
  assert.throws(() => view(room, "outsider"));
  host("start");
  assert.throws(() => submit("chair", yes));
  assert.throws(() => join("new"));
  submit("A", yes);
  const snapshot = view(room,"B");
  assert.equal(snapshot.results,null);
  assert.ok(!JSON.stringify(snapshot).includes("For"));
  assert.ok(!JSON.stringify(snapshot).includes("chair"));
  assert.equal(snapshot.seats.filter(s=>s.voted).length,1);
});

test("rounds move together, pair the same visitors and keep only completed aggregates", () => {
  const {room,host,join,submit} = chamber();
  join("A");
  host("start");
  assert.throws(() => submit("A", ["For","Against","Skip"]));
  assert.throws(() => submit("A", ["For"]));
  submit("chair", yes);
  assert.throws(() => submit("chair", no));
  assert.equal(room.phase, "before");
  submit("A", no);
  assert.equal(room.phase, "after");
  assert.throws(() => act(room, "chair", {type:"submit", round:"before",session:1,ballot:no}));
  submit("chair", yes);
  submit("A", ["For","Against","Abstain"]);
  assert.equal(room.phase, "results");
  assert.equal(room.current.changed,1);
  assert.deepEqual(room.current.topics.map(t=>t.changed),[1,0,1]);
  assert.equal(room.current.topics[2].after.Abstain,1);
  assert.ok(room.seats.every(s=>!s.before && !s.after));
  assert.equal(room.current.alignment.before.group,4);
  assert.equal(cues(0,0).country,"Against");
  host("next");
  assert.equal(view(room,"chair").role,0);
  assert.equal(view(room,"chair").sessionNumber,2);
  assert.equal(room.current.participants,0);
  host("start");
  assert.throws(() => act(room,"chair",{type:"submit",round:"before",session:1,ballot:yes}));
  for (let i=0;i<2;i++) { submit("chair",no); submit("A",no); }
  assert.equal(room.all.sessions,2);
  assert.equal(room.all.participants,4);
  assert.equal(room.all.changed,1);
  assert.equal(room.current.changed,0);
});

test("a host can recover from an absent device without fabricating its votes", () => {
  const {room,host,join,submit} = chamber();
  join("A"); join("B");
  host("start");
  submit("chair",yes); submit("A",no);
  host("remove",{role:2});
  assert.equal(room.phase,"after");
  assert.throws(()=>host("remove",{role:1}));
  host("cancel");
  assert.equal(view(room,"A").role,1);
  assert.equal(view(room,"chair").sessionNumber,1);
  assert.equal(room.all.sessions,0);
  assert.equal(room.phase,"lobby");
  host("start");
  assert.throws(() => act(room,"A",{type:"submit",round:"before",session:1,ballot:yes}));
  host("cancel");
  act(room,"A",{type:"leave"});
  assert.equal(room.seats.length,1);
});

test("adoption compares for and against; agreement includes abstentions", () => {
  assert.deepEqual(outcome({For:2, Against:2, Abstain:1}),{passed:false, agreement:"Divided"});
  assert.deepEqual(outcome({For:4, Against:1, Abstain:0}),{passed:true, agreement:"Consensus"});
  assert.deepEqual(outcome({For:1, Against:1, Abstain:3}),{passed:false, agreement:"Clear majority"});
});
