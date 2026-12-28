import { LANGUAGES, language, setLanguage, t } from "./i18n.js";
import { createPoseChecker, firstFix, NOTHING_SEEN } from "./checks.js";
import { createSession } from "./session.js";
import { readSegments } from "./segments.js";
import { gauge, trend } from "./chart.js";
import * as store from "./store.js";
import * as device from "./devices.js";

const $ = id => document.getElementById(id);
const data = store.load();
const locale = () => `${language()}-IN-u-nu-latn`;

/** Builds an element. Text is always inserted as text, never as HTML. */
function h(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== "list") e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
  return e;
}
function persist() { const ok = store.save(data); if (!ok) ask(t("saveFailed"), [[t("done"), true]]); return ok; }

/* ---------- moving between screens ---------- */
let screen = "home";
function show(name, remember = true) {
  if (remember && name !== screen) history[name === "home" ? "replaceState" : screen === "home" ? "pushState" : "replaceState"]({ screen: name }, "");
  screen = name;
  for (const id of ["home", "ready", "enter", "result", "report", "stage"]) $(id).hidden = id !== name;
  $("top").hidden = name === "stage";
  if (name === "home") drawHome();
  if (name === "report") drawReport();
  if (name === "ready") $("cameraError").hidden = true;
  scrollTo(0, 0);
}
addEventListener("popstate", async () => {
  if (screen === "home") return;
  if ((screen === "stage" && run) || screen === "enter") {
    history.pushState({ screen }, "");
    if (await confirmStop()) { endRun(); show("home"); }
  } else show("home", false);
});
for (const b of document.querySelectorAll("[data-back]")) b.addEventListener("click", () => show("home"));

function ask(text, options, extra = null) {
  return new Promise(resolve => {
    const box = $("ask"), form = box.firstElementChild;
    form.replaceChildren(h("p", {}, text), ...(extra ? [extra] : []), h("div", { className: "actions" },
      [...options].sort((a, b) => Boolean(b[2]) - Boolean(a[2])).map(([label, value, primary]) => h("button", { value: String(value), className: primary ? "primary" : "" }, label))));
    box.returnValue = "false";
    box.addEventListener("close", () => resolve(box.returnValue === "true"), { once: true });
    if (!box.open) box.showModal();
  });
}
const confirmStop = () => ask(t("stopAsk"), [[t("keepGoing"), false], [t("stop"), true, true]]);

/* ---------- words ---------- */
function translate() {
  document.documentElement.lang = language();
  for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.dataset.t);
  if (screen === "home") drawHome();
  if (screen === "report") drawReport();
  if (screen === "enter") drawEntry(true);
  if (screen === "result") drawResult();
}

/* ---------- home ---------- */
const personName = p => p.name || t("me");
const currentPerson = () => data.people.find(p => p.id === data.person) || data.people[0];

function drawHome() {
  const select = h("select", { "aria-label": t("who"), onchange: e => { data.person = e.target.value; persist(); drawHome(); } },
    data.people.map(p => h("option", { value: p.id, selected: p.id === currentPerson().id }, personName(p))));
  $("who").replaceChildren(h("span", {}, t("who")), select, h("button", { className: "quiet", type: "button", onclick: addPerson }, t("addPerson")));
  const sessions = store.sessionsFor(data, currentPerson().id);
  $("home").classList.toggle("known", sessions.length > 0);
  $("removeAll").hidden = !data.sessions.length && data.people.length === 1;

  if (!sessions.length) {
    $("homeBody").replaceChildren(h("div", { className: "welcome" },
      h("div", {}, h("h1", {}, t("homeTitle")), h("p", {}, t("homeText"))),
      example(),
      h("div", { className: "need" }, h("h2", {}, t("needTitle")), h("ul", {}, ["need1", "need2", "need3"].map(k => h("li", {}, t(k)))))));
    return;
  }
  const week = store.average(store.correct(store.sessionsFor(data, currentPerson().id, 7)));
  $("homeBody").replaceChildren(h("div", { className: "overview" },
    h("section", { className: "block" }, h("h2", {}, t("avg7")),
      week ? [figure(week), h("p", { className: "fine" }, t("fromReadings", { n: week.count })), gauge(week)] : h("p", {}, t("avgNone"))),
    h("section", { className: "block" },
      h("div", { className: "headrow" }, h("h2", {}, t("history")), h("button", { type: "button", onclick: () => show("report") }, t("report"))),
      trend(sessions, locale()), chartKey()),
    h("section", { className: "block wide" }, h("ul", { className: "log" }, sessions.slice(0, 20).map(logItem)))));
}
/** What a finished measurement looks like, for someone who has never made one. */
const example = () => h("figure", { className: "block example" }, h("figcaption", { className: "fine" }, t("example")),
  [{ sys: 128, dia: 84, ok: true, reasons: [] }, { sys: 142, dia: 92, ok: false, reasons: ["legscross"] }].map(r =>
    h("div", {}, h("p", { className: "figure" }, `${r.sys}/${r.dia}`), verdict(r), gauge(r))));
const figure = a => h("p", { className: "figure" }, `${a.sys}/${a.dia}`, h("small", {}, "mmHg"));
const chartKey = () => h("p", { className: "key" }, h("span", {}, h("i"), t("correct")), h("span", { className: "no" }, h("i"), t("notCorrect")));
const when = at => new Date(at).toLocaleString(locale(), { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const verdict = r => h("span", { className: `verdict ${r.ok ? "ok" : "no"}` }, r.ok ? t("correct") : t("notCorrect"), !r.ok && h("span", { className: "why" }, r.reasons.map(k => t(k)).join(", ")));
const numbers = r => h("b", {}, `${r.sys}/${r.dia}`, r.pul ? h("small", {}, `  ${r.pul}`) : null);
const logItem = s => h("li", {},
  h("div", { className: "headrow" }, h("time", { dateTime: new Date(s.at).toISOString() }, when(s.at)),
    h("button", { className: "quiet", type: "button", onclick: async () => {
      if (!await ask(t("removeAsk"), [[t("cancel"), false], [t("remove"), true, true]])) return;
      data.sessions = data.sessions.filter(x => x.id !== s.id); persist(); drawHome();
    } }, t("remove"))),
  s.readings.map(r => h("div", { className: "reading" }, numbers(r), verdict(r))));

async function addPerson() {
  const input = h("input", { maxLength: 40, autocomplete: "off", placeholder: t("name"), "aria-label": t("name") });
  if (!await ask(t("addPerson"), [[t("cancel"), false], [t("add"), true, true]], input)) return;
  const name = input.value.trim(); if (!name) return;
  const person = { id: `p${Date.now()}`, name };
  data.people.push(person); data.person = person.id; persist(); drawHome();
}
$("start").addEventListener("click", () => show("ready"));
$("brand").addEventListener("click", async () => { if (screen === "enter" && !await confirmStop()) return; endRun(); show("home"); });
$("removeAll").addEventListener("click", async () => {
  if (!await ask(t("removeAllAsk"), [[t("cancel"), false], [t("remove"), true, true]])) return;
  Object.assign(data, { people: [{ id: "p1", name: "" }], person: "p1", sessions: [] }); persist(); drawHome();
});

/* ---------- measuring ---------- */
let run = null;          // the live camera session
let finished = null;     // { mode, arm, results, entered }
const MARKS = ["view", "legs", "arm", "still", "quiet"];

$("openCamera").addEventListener("click", async () => {
  const button = $("openCamera"), mode = document.querySelector("[name=mode]:checked").value;
  data.arm = document.querySelector("[name=arm]:checked").value; persist();
  button.disabled = true; $("cameraError").hidden = true; device.unlockVoice();
  const live = run = { mode, arm: data.arm, close: [], seen: null, session: null, stopped: false };
  try {
    const mic = await device.openMicrophone(); live.close.push(() => mic.close()); live.mic = mic;
    if (live.stopped) return cleanup(live);
    live.close.push(await device.openCamera($("camera"), "user"));
    if (live.stopped) return cleanup(live);
    live.close.push(device.keepAwake());
    drawStage("loading"); show("stage");
    live.model = await device.loadPoseModel();
    if (live.stopped) return;
    startRun(live);
  } catch (error) {
    endRun(); show("ready");
    $("cameraError").textContent = t(["NotAllowedError", "SecurityError"].includes(error.name) ? "cameraBlocked" : "cameraFailed");
    $("cameraError").hidden = false; console.error(error);
  } finally { button.disabled = false; }
});

function startRun(live) {
  const video = $("camera"), pose = createPoseChecker(live.arm);
  let lastPicture = performance.now(), lastTime = -1, lastPrompt = 0, lastFix = "";
  live.session = createSession(live.mode, event => {
    if (event === "rest") device.speak("sayRest");
    if (event === "paused") device.speak("paused");
    if (event === "restarted") device.speak("restarted");
    if (event === "reading") device.speak("sayPress");
    if (event === "wait") device.speak("sayWait");
    if (event === "done") { device.speak("finished"); finished = { mode: live.mode, arm: live.arm, results: live.session.state.results, entered: null }; }
  });
  device.speak("sit");

  live.timer = setInterval(() => {
    const now = performance.now(); let seen = null;
    if (video.readyState >= 2 && video.currentTime !== lastTime && document.visibilityState === "visible") {
      lastTime = video.currentTime;
      try {
        const points = live.model.detectForVideo(video, now).landmarks?.[0] ?? null;
        live.seen = { ...pose.check(points, now, video.videoWidth / video.videoHeight), quiet: !live.mic.talking() };
        lastPicture = now; drawDots(points, video);
      } catch (error) { console.error(error); }
    }
    if (now - lastPicture < 1500) seen = live.seen ?? { ...NOTHING_SEEN, quiet: true };
    const state = live.session.update(now, seen);
    if (state.phase === "done") return afterDone();

    const fix = seen ? firstFix(seen) ?? (state.phase !== "position" && !seen.quiet ? "quietFix" : null) : "fixBack";
    if (state.phase === "position" && fix && (fix !== lastFix ? now - lastPrompt > 2500 : now - lastPrompt > 7000)) { device.speak(fix); lastPrompt = now; lastFix = fix; }
    drawStage(state.phase, state, seen, fix);
  }, 66);
}

function afterDone() {
  const live = run; endRun(false);
  if (live.mode === "practice") { drawResult(); show("result"); } else { drawEntry(); show("enter"); }
}
function cleanup(live) { live.close.splice(0).forEach(f => f()); }
function endRun(quiet = true) {
  if (!run) return;
  run.stopped = true; clearInterval(run.timer); cleanup(run); run = null; if (quiet) device.hush();
}
$("stop").addEventListener("click", async () => { if (await confirmStop()) { endRun(); show("home"); } });

const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };
function drawStage(phase, s = {}, seen = null, fix = null) {
  const step = { loading: -1, position: 0, rest: 1, reading: s.reading === 1 ? 2 : 4, wait: 3 }[phase];
  [...$("steps").children].forEach((li, i) => li.classList.toggle("on", i <= step));
  const reaching = phase === "reading" && s.total - s.left < (s.mode === "full" ? 8000 : 5000);
  const wrong = (phase === "position" && fix) || (phase === "rest" && s.paused) || (phase === "reading" && !reaching && fix);
  $("panel").classList.toggle("fix", Boolean(wrong));
  put($("clock"), phase === "loading" || phase === "position" ? "" : clock(s.left));
  const line = phase === "loading" ? "loading" : phase === "position" ? fix ?? "good"
    : phase === "rest" ? (s.paused ? "paused" : "rest")
    : phase === "wait" ? "wait"
    : reaching ? (s.reading === 1 ? "pressStart" : "pressAgain") : fix && fix !== "quietFix" ? fix : "measuring";
  put($("say"), t(line));
  put($("part"), phase === "reading" ? t("reading", { n: s.reading }) : phase === "position" ? t("sit") : phase === "loading" ? t("privacy") : "");
  const state = seen ? { view: seen.visible, legs: seen.legs, arm: seen.arm, still: seen.still, quiet: seen.quiet } : {};
  if ($("marks").children.length !== MARKS.length || $("marks").dataset.lang !== language()) {
    $("marks").replaceChildren(...MARKS.map(k => h("li", {}, t(k)))); $("marks").dataset.lang = language();
  }
  MARKS.forEach((k, i) => { $("marks").children[i].className = !seen ? "" : state[k] ? "ok" : "no"; });
}
function drawDots(points, video) {
  const c = $("dots"); if (c.width !== video.videoWidth) { c.width = video.videoWidth; c.height = video.videoHeight; }
  const g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height); if (!points) return;
  g.strokeStyle = "#ffffffd9"; g.lineWidth = Math.max(2, c.width / 220); g.lineJoin = g.lineCap = "round";
  for (const line of [[11, 12, 24, 23, 11], [11, 13, 15], [12, 14, 16], [23, 25, 27], [24, 26, 28]]) {
    g.beginPath();
    line.forEach((i, n) => { const p = points[i]; if ((p.visibility ?? 1) < .35) return; g[n ? "lineTo" : "moveTo"](p.x * c.width, p.y * c.height); });
    g.stroke();
  }
}

/* ---------- typing or scanning the numbers ---------- */
const FIELDS = [["sys", "upper"], ["dia", "lower"], ["pul", "pulse"]];
function readEntry() {
  return [...$("entry").querySelectorAll(".entry")].map((box, i) => ({ n: i + 1, off: box.querySelector("[type=checkbox]").checked,
    ...Object.fromEntries(FIELDS.map(([k]) => [k, parseInt(box.querySelector(`[name=${k}]`).value, 10) || null])) }));
}
function drawEntry(keepValues = false) {
  const old = keepValues ? readEntry() : [];
  $("entry").replaceChildren(...[1, 2].map(n => {
    const was = old[n - 1] ?? {};
    const box = h("div", { className: "entry" },
      h("h2", {}, t("reading", { n })),
      h("div", { className: "row" }, FIELDS.map(([k, label]) => h("label", {}, t(label), h("input", { name: k, inputMode: "numeric", type: "text", maxLength: 3, autocomplete: "off", value: was[k] ?? "",
        oninput: e => { e.target.value = e.target.value.replace(/\D/g, ""); e.target.classList.remove("bad"); box.querySelector(".note").textContent = ""; } })))),
      h("p", { className: "note", role: "alert" }),
      h("button", { type: "button", onclick: () => scan(box) }, t("scan")),
      h("label", { className: "skip" }, h("input", { type: "checkbox", checked: Boolean(was.off), onchange: e => { box.classList.toggle("off", e.target.checked); updateNext(); } }), t("noReading")));
    box.classList.toggle("off", Boolean(was.off)); return box;
  }), h("button", { className: "primary", id: "next" }, t("next")));
  updateNext();
}
const updateNext = () => { $("next").disabled = readEntry().every(r => r.off); };
$("entry").addEventListener("submit", e => {
  e.preventDefault(); let fine = true;
  const values = readEntry(), boxes = [...$("entry").querySelectorAll(".entry")];
  values.forEach((r, i) => {
    const problem = r.off ? null : store.checkReading(r);
    boxes[i].querySelector(".note").textContent = problem ? t(problem) : "";
    boxes[i].querySelectorAll("[name]").forEach(f => f.classList.toggle("bad", Boolean(problem) && (problem !== "missing" ? f.name !== "pul" || r.pul < 30 || r.pul > 220 : f.name !== "pul" && !f.value)));
    if (problem && fine) { fine = false; boxes[i].scrollIntoView({ block: "center" }); }
  });
  if (!fine || !finished) return;
  finished.entered = values.filter(r => !r.off).map(({ n, sys, dia, pul }) => ({ n, sys, dia, pul, ...finished.results[n - 1] }));
  data.sessions.push({ id: `s${Date.now()}`, at: Date.now(), person: currentPerson().id, arm: finished.arm, readings: finished.entered });
  persist(); drawResult(); show("result");
});

let closeLens = null, scanBox = null, scanning = false;
async function scan(box) {
  scanBox = box; $("scanNote").textContent = ""; $("scan").showModal();
  try {
    const close = await device.openCamera($("lens"), "environment", { width: { ideal: 1280 }, height: { ideal: 720 } });
    if ($("scan").open) closeLens = close; else close();
  } catch (error) { $("scanNote").textContent = t(error.name === "NotAllowedError" ? "cameraBlocked" : "cameraFailed"); }
}
$("scan").addEventListener("close", () => { closeLens?.(); closeLens = null; });
$("closeScan").addEventListener("click", () => $("scan").close());
$("capture").addEventListener("click", async () => {
  if (scanning || !$("lens").videoWidth) return;
  scanning = true; $("capture").disabled = true; $("scanNote").textContent = "";
  const votes = {}; let found = null;
  for (let i = 0; i < 5 && !found && $("scan").open; i++) {         // two matching pictures are needed
    const n = readSegments(...lensPicture()); if (n) { const k = n.join(); votes[k] = (votes[k] || 0) + 1; if (votes[k] === 2) found = n; }
    await new Promise(r => setTimeout(r, 120));
  }
  scanning = false; $("capture").disabled = false;
  if (!$("scan").open) return;
  if (!found) { $("scanNote").textContent = t("scanFail"); return; }
  FIELDS.forEach(([k], i) => { const f = scanBox.querySelector(`[name=${k}]`); f.value = found[i] ?? ""; f.classList.remove("bad"); });
  scanBox.querySelector(".note").textContent = t("scanCheck"); $("scan").close();
});
/** The part of the picture inside the on-screen frame, in grey. */
function lensPicture(width = 420) {
  const v = $("lens"), box = v.getBoundingClientRect(), k = Math.max(box.width / v.videoWidth, box.height / v.videoHeight);
  const sw = box.width * .86 / k, sh = box.height * .74 / k, sx = (v.videoWidth - sw) / 2, sy = (v.videoHeight - sh) / 2;
  const c = document.createElement("canvas"); c.width = width; c.height = Math.round(width * sh / sw);
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data, grey = new Float32Array(c.width * c.height);
  for (let i = 0; i < grey.length; i++) grey[i] = .3 * d[i * 4] + .59 * d[i * 4 + 1] + .11 * d[i * 4 + 2];
  return [grey, c.width, c.height];
}

/* ---------- result ---------- */
function drawResult() {
  if (!finished) return;
  const practice = finished.mode === "practice", rows = practice ? finished.results.map((r, i) => ({ n: i + 1, ...r })) : finished.entered;
  const good = rows.filter(r => r.ok), avg = practice ? null : store.average(good);
  const title = rows.length === 2 ? ["noneOk", "oneOk", "bothOk"][good.length] : null;
  $("result").replaceChildren(...[
    practice && h("p", { className: "fine" }, t("practiceDone")),
    h("h1", {}, title ? t(title) : t("oneOkOf", { a: good.length, b: rows.length })),
    !practice && rows.some(store.veryHigh) && h("p", { className: "alarm", role: "alert" }, t("veryHigh")),
    avg && h("div", { className: "block" }, h("h2", {}, t("average")), figure(avg), gauge(avg)),
    h("ul", { className: "results" }, rows.map(r => h("li", {}, h("h2", {}, t("reading", { n: r.n })), h("div", { className: "reading" }, practice ? h("span") : numbers(r), verdict(r))))),
    good.length < rows.length && h("p", {}, t("tryAgain")), practice && h("p", { className: "fine" }, t("notSaved")),
    h("button", { className: "primary", type: "button", onclick: () => show("home") }, t("done")),
    h("button", { type: "button", onclick: () => show("ready") }, t("again"))].filter(Boolean));
}

/* ---------- doctor's report ---------- */
let days = 30;
function reportSessions() { return store.sessionsFor(data, currentPerson().id, days); }
function drawReport() {
  $("period").replaceChildren(...[[7, "days7"], [30, "days30"], [null, "daysAll"]].map(([d, k]) =>
    h("button", { type: "button", "aria-pressed": String(days === d), onclick: () => { days = d; drawReport(); } }, t(k))));
  const list = reportSessions(), good = store.correct(list), every = store.all(list), avg = store.average(good);
  const day = at => new Date(at).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });
  const range = list.length ? [...new Set([day(list.at(-1).at), day(list[0].at)])].join(" – ") : day(Date.now());
  $("sheet").replaceChildren(
    h("div", { className: "headrow" }, h("div", {}, h("h1", {}, personName(currentPerson())), h("p", {}, range)), h("p", { className: "fine" }, "Sahi Naap")),
    ...(avg ? [h("div", {}, h("h2", {}, t("average")), figure(avg), h("p", {}, t("correctCount", { a: good.length, b: every.length })), gauge(avg))] : [h("p", {}, every.length ? t("correctCount", { a: 0, b: every.length }) : t("emptyHistory"))]),
    ...(every.length ? [h("div", {}, trend(list, locale(), 40), chartKey()),
      h("div", { className: "tablewrap" }, h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, t("date")), h("th", {}, "mmHg"), h("th", {}, t("pulse")), h("th", {}, t("technique")))),
        h("tbody", {}, list.flatMap(s => s.readings.map((r, i) => h("tr", {},
          h("td", {}, i ? "" : [day(s.at), h("small", {}, new Date(s.at).toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" }))]),
          h("td", {}, `${r.sys}/${r.dia}`), h("td", {}, r.pul ? String(r.pul) : ""), h("td", {}, verdict(r)))))))),
      h("p", { className: "fine" }, t("howJudged"))] : []),
    h("p", { className: "fine" }, t("disclaimer")));
  for (const id of ["print", "share", "csv"]) $(id).disabled = !every.length;
  $("share").hidden = !navigator.share;
}
$("print").addEventListener("click", () => print());
$("csv").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob(["\ufeff" + store.toCSV(reportSessions(), k => t(k, {}, "en"))], { type: "text/csv" }));
  h("a", { href: url, download: "sahi-naap.csv" }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
});
$("share").addEventListener("click", () => {
  const list = reportSessions(), good = store.correct(list), avg = store.average(good);
  const text = [`Sahi Naap: ${personName(currentPerson())}`, avg && `${t("average")}: ${avg.sys}/${avg.dia} mmHg`, t("correctCount", { a: good.length, b: store.all(list).length }), "",
    ...list.flatMap(s => s.readings.map(r => `${when(s.at)}  ${r.sys}/${r.dia}  ${r.ok ? t("correct") : `${t("notCorrect")} (${r.reasons.map(k => t(k)).join(", ")})`}`)), "", t("disclaimer")].filter(x => x !== null && x !== false).join("\n");
  navigator.share({ title: t("report"), text }).catch(() => {});
});

/* ---------- start ---------- */
const guess = (navigator.languages ?? []).map(l => l.slice(0, 2)).find(l => LANGUAGES.some(([c]) => c === l));
setLanguage(data.lang ?? guess ?? "en"); device.setVoice(data.voice);
$("language").append(...LANGUAGES.map(([code, name]) => h("option", { value: code, lang: code, selected: code === language() }, name)));
$("language").addEventListener("change", e => { setLanguage(e.target.value); data.lang = language(); persist(); translate(); });
$("voice").checked = data.voice;
$("voice").addEventListener("change", e => { data.voice = e.target.checked; device.setVoice(data.voice); persist(); });
document.querySelector(`[name=arm][value=${data.arm === "right" ? "right" : "left"}]`).checked = true;
show("home", false); translate();
if ("serviceWorker" in navigator && isSecureContext) navigator.serviceWorker.register("sw.js").catch(console.error);
