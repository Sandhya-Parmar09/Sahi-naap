import test from "node:test";
import assert from "node:assert/strict";
import { load, save, average, correct, sessionsFor, checkReading, veryHigh, toCSV } from "../js/store.js";

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const DAY = 864e5, now = new Date(2026, 11, 28, 9, 5).getTime();
const session = (at, person, ...r) => ({ id: String(at), at, person, arm: "left", readings: r });
const r = (n, sys, dia, pul, ok, reasons = []) => ({ n, sys, dia, pul, ok, reasons });

test("saved data comes back, and damaged data does not break the app", () => {
  const box = memory(), d = load(box); d.sessions.push(session(now, "p1", r(1, 128, 84, 76, true)));
  assert.equal(save(d, box), true); assert.deepEqual(load(box), d);
  box.setItem("sahi-naap:v1", "{broken"); assert.deepEqual(load(box).sessions, []);
  assert.equal(save(d, { setItem() { throw new Error("full"); } }), false);
});
test("only correct readings are averaged", () => {
  const s = [session(now, "p1", r(1, 120, 80, 70, true), r(2, 160, 100, 90, false, ["moved"])), session(now, "p1", r(1, 130, 85, null, true))];
  assert.deepEqual(average(correct(s)), { sys: 125, dia: 83, pul: 70, count: 2 }); assert.equal(average([]), null);
});
test("history is per person, newest first, within the chosen days", () => {
  const d = { sessions: [session(now - 10 * DAY, "p1"), session(now - DAY, "p1"), session(now, "p2"), session(now, "p1")] };
  assert.deepEqual(sessionsFor(d, "p1", 7, now).map(s => s.at), [now, now - DAY]);
});
test("typing mistakes are caught", () => {
  assert.equal(checkReading({ sys: 128, dia: 84, pul: 76 }), null); assert.equal(checkReading({ sys: 128, dia: 84 }), null);
  assert.equal(checkReading({ sys: 128 }), "missing"); assert.equal(checkReading({ sys: 1280, dia: 84 }), "range");
  assert.equal(checkReading({ sys: 84, dia: 128 }), "order"); assert.equal(checkReading({ sys: 128, dia: 84, pul: 7 }), "range");
});
test("very high readings are recognised", () => { assert.ok(veryHigh({ sys: 180, dia: 90 })); assert.ok(veryHigh({ sys: 150, dia: 120 })); assert.ok(!veryHigh({ sys: 179, dia: 119 })); });
test("spreadsheet export", () => {
  const lines = toCSV([session(now, "p1", r(1, 128, 84, null, false, ["moved", "talked"]))], k => k === "moved" ? "moved, a lot" : k).split("\r\n");
  assert.equal(lines[1], '2026-12-28,09:05,left,1,128,84,,no,"moved, a lot; talked"');
});
