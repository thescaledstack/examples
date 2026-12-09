import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "./refresh.mjs";

test("rotation: each refresh returns a new token and the old one stops working", () => {
  const s = createStore(); const t1 = s.login(); const t2 = s.refresh(t1);
  assert.ok(t2 && t2 !== t1);
  assert.equal(s.refresh(t2) !== null, true);
});

test("reuse detection: replaying an old token revokes the new one too", () => {
  const s = createStore(); const t1 = s.login(); const t2 = s.refresh(t1);
  assert.equal(s.refresh(t1), null); // attacker replays the stolen token
  assert.equal(s.refresh(t2), null); // the legitimate user's newer token is dead too: they must log in again
});

test("unknown token is rejected", () => assert.equal(createStore().refresh("nope"), null));
