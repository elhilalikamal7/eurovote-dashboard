import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

const base = process.env.EUROVOTE_TEST_URL;
test("five synchronized devices complete two rounds and reuse the room", {skip: !base}, async () => {
  const tokens = Array.from({length:5}, () => randomBytes(32).toString("hex"));
  let code;
  async function send(index, action, status = 200) {
    const res = await fetch(`${base}/api/parliament`, {
      method: "POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({action, code, token:tokens[index]}),
    });
    const result = await res.json();
    assert.equal(res.status, status, JSON.stringify(result));
    return result.room;
  }
  const read = () => send(0,{type:"read"});
  const room = await send(0,{type:"create"});
  code = room.code;
  assert.equal(room.role,0);
  await Promise.all([1,2,3,4].map(i => send(i,{type:"join"})));
  const lobby = await read();
  assert.equal(lobby.seats.length,5);
  const start = {type:"start", revision:lobby.revision};
  await send(2,start,403);
  await send(0,start);
  const ballot = {type:"submit",session:1,round:"before",ballot:["For","Against","Abstain"]};
  await send(0,ballot);
  await send(0,ballot,409);
  assert.equal((await send(3,{type:"read"})).results,null);
  await Promise.all([1,2,3,4].map(i => send(i,ballot)));
  assert.equal((await read()).phase,"after");
  await Promise.all(tokens.map((_,i) => send(i,{
    ...ballot,round:"after",ballot:[i<3?"Against":"For","Against","Abstain"],
  })));
  const results = await read();
  assert.equal(results.results.current.changed,3);
  assert.equal(results.results.current.participants,5);
  assert.deepEqual(results.results, (await send(1,{type:"read"})).results);
  const second = await send(0,{type:"next",revision:results.revision});
  assert.equal(second.seats.length,5);
  assert.equal(second.session,2);
  assert.equal(second.results,null);
  await send(0,{type:"close",revision:second.revision});
  await send(1,{type:"read"},404);
});
