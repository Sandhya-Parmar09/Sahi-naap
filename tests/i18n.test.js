import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STRINGS, KEYS, LANGUAGES, t, setLanguage } from "../js/i18n.js";

const slots = s => (s.match(/\{\w+\}/g) || []).sort().join();
const source = readFileSync(new URL("../js/i18n.js", import.meta.url), "utf8");

for (const [lang] of LANGUAGES) test(`${lang}: every line is present and in the right place`, () => {
  const text = source.match(new RegExp(`\\n${lang}: \`([^\`]*)\``))[1];
  assert.equal(text.split("\n").length, KEYS.length);
  for (const k of KEYS) { assert.ok(STRINGS[lang][k]?.trim(), k); assert.equal(slots(STRINGS[lang][k]), slots(STRINGS.en[k]), k); }
  for (const [k, must] of [["veryHigh", "112"], ["tip1", "30"], ["need3", "2"], ["upper", "SYS"], ["lower", "DIA"], ["print", "PDF"], ["days30", "30"]]) assert.ok(STRINGS[lang][k].includes(must), `${k} should mention ${must}`);
});
test("values are filled in", () => { setLanguage("en"); assert.equal(t("oneOkOf", { a: 1, b: 2 }), "1 of 2 readings correct"); });
