// Saved measurements. Everything stays in this browser, on this device.

const KEY = "sahi-naap:v1";
const fresh = () => ({ people: [{ id: "p1", name: "" }], person: "p1", lang: null, voice: true, arm: "left", sessions: [] });

export function load(storage = localStorage) {
  try { const d = JSON.parse(storage.getItem(KEY)); return d && Array.isArray(d.sessions) ? { ...fresh(), ...d } : fresh(); }
  catch { return fresh(); }
}
/** Returns false when the browser refuses to save, so the page can say so. */
export function save(data, storage = localStorage) {
  try { storage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
}

export const average = readings => {
  if (!readings.length) return null;
  const mean = k => Math.round(readings.reduce((n, r) => n + r[k], 0) / readings.length);
  const pulses = readings.filter(r => r.pul);
  return { sys: mean("sys"), dia: mean("dia"),
    pul: pulses.length ? Math.round(pulses.reduce((n, r) => n + r.pul, 0) / pulses.length) : null, count: readings.length };
};
export const correct = sessions => sessions.flatMap(s => s.readings.filter(r => r.ok));
export const all = sessions => sessions.flatMap(s => s.readings);

/** Newest first, for one person, optionally only the last `days` days. */
export function sessionsFor(data, person, days = null, now = Date.now()) {
  return data.sessions.filter(s => s.person === person && (!days || s.at > now - days * 864e5)).sort((a, b) => b.at - a.at);
}

/** Problems with typed numbers: "missing", "range", "order" or null. */
export function checkReading({ sys, dia, pul }) {
  if (!sys || !dia) return "missing";
  if (sys < 60 || sys > 260 || dia < 30 || dia > 160 || (pul && (pul < 30 || pul > 220))) return "range";
  if (sys - dia < 10) return "order";
  return null;
}
export const veryHigh = r => r.sys >= 180 || r.dia >= 120;

export function toCSV(sessions, reasonText = k => k) {
  const cell = v => /[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
  const rows = [["date", "time", "arm", "reading", "systolic", "diastolic", "pulse", "taken correctly", "reasons"]];
  const two = n => String(n).padStart(2, "0");
  for (const s of [...sessions].sort((a, b) => a.at - b.at)) {
    const d = new Date(s.at);
    s.readings.forEach(r => rows.push([`${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, `${two(d.getHours())}:${two(d.getMinutes())}`,
      s.arm, r.n, r.sys, r.dia, r.pul || "", r.ok ? "yes" : "no", r.reasons.map(reasonText).join("; ")]));
  }
  return rows.map(r => r.map(v => cell(String(v))).join(",")).join("\r\n");
}
