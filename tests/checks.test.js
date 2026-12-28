import test from "node:test";
import assert from "node:assert/strict";
import { createPoseChecker, firstFix } from "../js/checks.js";
import { person } from "./helpers.js";

const ASPECT = 0.75;
function settle(body, arm = "left") {
  const c = createPoseChecker(arm); let r;
  for (let t = 0; t <= 1200; t += 40) r = c.check(body, t, ASPECT);
  return r;
}
/** Share of the time judged as moving. */
function moving(at, fps = 25) {
  const c = createPoseChecker("left"); let bad = 0, n = 0;
  for (let i = 0; i < fps * 6; i++) { const r = c.check(person(at(i / fps)), i * 1000 / fps, ASPECT); if (i > fps) { n++; if (!r.still) bad++; } }
  return bad / n;
}

test("correct posture passes every check", () => {
  const r = settle(person());
  assert.deepEqual(r, { visible: true, legs: true, legsSeen: true, arm: true, armSeen: true, still: true });
  assert.equal(firstFix(r), null);
});

for (const [name, change] of Object.entries({
  "ankles crossed": { 27: [.48, .88], 28: [.52, .88] },
  "feet swapped": { 27: [.44, .88], 28: [.56, .88] },
  "knee over knee": { 25: [.46, .62], 27: [.40, .80], 26: [.47, .67], 28: [.48, .88] },
  "ankle on the other knee": { 25: [.64, .62], 27: [.47, .64] },
})) test(`legs: ${name} is rejected`, () => { const r = settle(person(change)); assert.equal(r.legs, false); assert.equal(firstFix(r), "fixUncross"); });

test("legs out of the picture never count as correct", () => {
  const r = settle(person({ 27: [.57, 1.05], 28: [.43, 1.06] }));
  assert.equal(r.legs, false); assert.equal(firstFix(r), "fixShowLegs");
});

for (const [name, wrist] of Object.entries({ "in the lap": [.56, .53], "hanging down": [.62, .58], "raised": [.62, .18] }))
  test(`arm ${name} is rejected`, () => assert.equal(settle(person({ 15: wrist })).arm, false));

test("only the arm wearing the cuff is judged", () => {
  assert.equal(settle(person(), "left").arm, true);
  assert.equal(settle(person(), "right").arm, false);
});
test("a hidden cuff arm is reported as hidden", () => assert.equal(firstFix(settle(person({ 15: [.72, .43, .1] }))), "fixShowArm"));

test("works at different distances from the phone", () => {
  for (const zoom of [.6, 1.1]) {
    const r = settle(person().map(p => ({ ...p, x: .5 + (p.x - .5) * zoom, y: .5 + (p.y - .5) * zoom })));
    assert.equal(firstFix(r), null, `zoom ${zoom}`);
  }
});

const shake = () => (Math.random() - .5) * .006;
test("camera wobble and breathing count as still, at any frame rate", () => {
  for (const fps of [3, 10, 30]) {
    assert.equal(moving(() => ({ 0: [.5 + shake(), .17 + shake()], 15: [.72 + shake(), .43 + shake()] }), fps), 0);
    assert.equal(moving(t => ({ 11: [.58, .28 + .004 * Math.sin(t * 1.6)], 12: [.42, .28 + .004 * Math.sin(t * 1.6)] }), fps), 0);
  }
});
test("waving, rocking and nodding count as moving", () => {
  assert.ok(moving(t => ({ 16: [.35 + .12 * Math.sin(t * 6), .25] })) > .9);
  assert.ok(moving(t => { const d = .05 * Math.sin(t * 4); return { 0: [.5 + d, .17], 11: [.58 + d, .28], 12: [.42 + d, .28] }; }) > .9);
  assert.ok(moving(t => ({ 0: [.5, .17 + .03 * Math.sin(t * 6)] })) > .9);
});
test("an empty room shows nothing", () => assert.equal(firstFix(settle(null)), "fixBack"));
