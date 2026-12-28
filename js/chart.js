// The two drawings in the app, both based on the ruled scale of a mercury gauge.
import { t } from "./i18n.js";

const NS = "http://www.w3.org/2000/svg";
function node(tag, attrs = {}, text) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

/** A horizontal gauge from 40 to 200 mmHg, filled between the lower and upper number. */
export function gauge({ sys, dia }) {
  const W = 360, x = v => 12 + (Math.min(200, Math.max(40, v)) - 40) / 160 * (W - 24);
  const svg = node("svg", { viewBox: `0 0 ${W} 58`, class: "scale", role: "img", "aria-label": `${sys}/${dia} mmHg` });
  svg.append(node("rect", { x: x(40) - 4, y: 4, width: x(200) - x(40) + 8, height: 14, rx: 7, fill: "none", stroke: "var(--soft)" }));
  svg.append(node("rect", { x: x(dia), y: 4, width: Math.max(4, x(sys) - x(dia)), height: 14, class: "bar" }));
  for (let v = 40; v <= 200; v += 5) {
    const major = v % 20 === 0;
    svg.append(node("line", { x1: x(v), x2: x(v), y1: 23, y2: major ? 35 : v % 10 ? 27 : 31, class: major ? "major" : "" }));
    if (major) svg.append(node("text", { x: x(v), y: 49, "text-anchor": "middle" }, v));
  }
  return svg;
}

/** Each reading as a column from lower to upper number, oldest on the left. */
export function trend(sessions, locale, limit = 16) {
  const list = [...sessions].reverse().flatMap(s => s.readings.map(r => ({ ...r, at: s.at }))).slice(-limit);
  const lo = Math.floor((Math.min(...list.map(r => r.dia), 80) - 5) / 20) * 20, hi = Math.ceil((Math.max(...list.map(r => r.sys), 140) + 5) / 20) * 20;
  const W = 460, H = 230, top = 10, base = 196, left = 44, y = v => base - (v - lo) / (hi - lo) * (base - top);
  const svg = node("svg", { viewBox: `0 0 ${W} ${H}`, class: "trend", role: "img", "aria-label": `${t("history")}: ${list.map(r => `${r.sys}/${r.dia}`).join(", ")}` });
  for (let v = lo; v <= hi; v += 5) {
    const major = v % 20 === 0;
    svg.append(node("line", { x1: left - (major ? 13 : v % 10 ? 5 : 9), x2: left, y1: y(v), y2: y(v), class: major ? "major" : "" }));
    if (major) { svg.append(node("text", { x: left - 18, y: y(v) + 4, "text-anchor": "end" }, v)); svg.append(node("line", { x1: left, x2: W, y1: y(v), y2: y(v) })); }
  }
  const step = Math.min(48, (W - left - 12) / list.length); let day = "", lastLabel = -99;
  list.forEach((r, i) => {
    const x = left + 12 + step * (i + .5) - 6;
    svg.append(node("rect", { x: x - 5, y: y(r.sys), width: 10, height: Math.max(10, y(r.dia) - y(r.sys)), rx: 5, class: r.ok ? "bar" : "bar no" }));
    const d = new Date(r.at).toLocaleDateString(locale, { day: "numeric", month: "short" });
    if (d !== day && x - lastLabel > 46) { svg.append(node("text", { x: Math.min(x, W - 20), y: base + 22, "text-anchor": "middle" }, d)); lastLabel = x; }
    day = d;
  });
  return svg;
}
