import test from "node:test";
import assert from "node:assert/strict";
import { createTalkDetector } from "../js/talk.js";

const noise = () => 0.8 + Math.random() * 0.4;
/** Share of the time heard as talking during `level`, after five quiet seconds. */
function heard(level, room = 0.002) {
  const d = createTalkDetector(); let yes = 0, n = 0;
  for (let t = 0; t < 15000; t += 50) { const on = t > 5000, r = d.push((on ? level(t / 1000) : 0) + room * noise(), t); if (t > 7000) { n++; if (r) yes++; } }
  return yes / n;
}
const syllables = t => 0.05 * Math.max(0, Math.sin(t * 2 * Math.PI * 4)) * noise();

test("talking is heard", () => assert.ok(heard(syllables) > 0.8));
test("quiet is quiet", () => assert.equal(heard(() => 0), 0));
test("a steady pump or fan is not talking", () => { assert.equal(heard(() => 0.05 * noise()), 0); assert.equal(heard(() => 0.05 * noise(), 0.02), 0); });
test("one beep or bump is not talking", () => assert.equal(heard(t => Math.abs(t - 9) < .15 ? 0.2 : 0), 0));
test("talking is heard over a fan", () => assert.ok(heard(t => syllables(t) * 2.5, 0.01) > 0.6));
