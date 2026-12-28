import test from "node:test";
import assert from "node:assert/strict";
import { createSession, TIMES } from "../js/session.js";

const good = { visible: true, legs: true, legsSeen: true, arm: true, armSeen: true, still: true, quiet: true };
/** Runs a session at 10 pictures a second. scene(state, msIntoPhase) returns what the camera sees. */
function run(mode, scene, limit = 20 * 60e3) {
  const events = [], s = createSession(mode, e => events.push(e)); let phase = "position", since = 0, now = 0;
  for (; now < limit && s.state.phase !== "done"; now += 100) {
    const id = s.state.phase + s.state.reading;
    if (id !== phase) { phase = id; since = now; }
    s.update(now, scene(s.state, now - since));
  }
  return { ...s.state, events, took: now };
}
const during = (reading, from, to, change) => (s, ms) => s.phase === "reading" && s.reading === reading && ms >= from && ms < to ? (change && { ...good, ...change }) : good;

test("a correct full session passes and takes about nine minutes", () => {
  const r = run("full", () => good);
  assert.deepEqual(r.results, [{ ok: true, reasons: [] }, { ok: true, reasons: [] }]);
  assert.ok(r.took > 8 * 60e3 && r.took < 8.2 * 60e3, String(r.took));
});
test("the rest never begins until the posture is right", () => {
  const r = run("practice", () => ({ ...good, legs: false }), 30000);
  assert.equal(r.phase, "position");
});
test("time spent moving does not count as rest", () => {
  const calm = run("practice", () => good).took;
  const fidget = run("practice", (s, ms) => s.phase === "rest" && ms > 3000 && ms < 8000 ? { ...good, still: false } : good);
  assert.ok(fidget.took - calm > 3500, String(fidget.took - calm)); assert.equal(fidget.restarts, 0);
  assert.ok(fidget.events.includes("paused") && fidget.events.includes("resumed"));
});
test("leaving for a long time starts the rest again", () => {
  const r = run("full", (s, ms) => s.phase === "rest" && ms > 60000 && ms < 75000 ? { ...good, visible: false } : good);
  assert.equal(r.restarts, 1);
});
test("reaching for the monitor's button is allowed", () => {
  assert.equal(run("full", during(1, 0, 7000, { still: false, arm: false })).results[0].ok, true);
});
test("a short slip is forgiven", () => assert.equal(run("full", during(1, 20000, 21000, { still: false })).results[0].ok, true));

for (const [change, reason] of [[{ legs: false }, "legscross"], [{ legs: false, legsSeen: false }, "legshid"], [{ arm: false }, "armlevel"],
  [{ arm: false, armSeen: false }, "armhid"], [{ still: false }, "moved"], [{ quiet: false }, "talked"], [{ visible: false }, "frame"]])
  test(`reading 2 fails for: ${reason}`, () => {
    const r = run("full", during(2, 20000, 28000, change));
    assert.deepEqual(r.results, [{ ok: true, reasons: [] }, { ok: false, reasons: [reason] }]);
  });
test("a failed reading always has a reason", () => {
  const r = run("full", (s, ms) => s.phase === "reading" && ms > 10000 ? { ...good, still: Math.floor(ms / 500) % 8 !== 0 } : good);
  for (const x of r.results) if (!x.ok) assert.ok(x.reasons.length > 0);
});
test("a frozen camera or a phone call spoils the reading", () => {
  const r = run("full", during(1, 20000, 30000, null));
  assert.deepEqual(r.results[0], { ok: false, reasons: ["interrupted"] });
});
test("a sleeping page does not count as rest", () => {
  const s = createSession("full"); let now = 0;
  for (; s.state.phase !== "rest"; now += 100) s.update(now, good);
  s.update(now += 280000, good); s.update(now += 100, good);
  assert.equal(s.state.phase, "rest"); assert.ok(s.state.left > TIMES.full.rest - 1000);
});
