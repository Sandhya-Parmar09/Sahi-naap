// One measurement, from sitting down to the end of the second reading.
// Pure logic: it is fed what the camera and microphone noticed, and says what happens next.

export const TIMES = {
  full:     { rest: 300000, reading: 60000, wait: 60000, reach: 8000, slip: 3000, talk: 1500 },
  practice: { rest: 15000,  reading: 20000, wait: 15000, reach: 5000, slip: 1500, talk: 800 },
};
const HOLD = 1500;            // posture must be right for this long before the rest begins
const REST_PAUSE = 1000;      // a disturbance this long pauses the rest
const REST_RESTART = 10000;   // and this long starts it again
const WORTH_NAMING = 700;     // a problem must last this long to be listed as a reason
const FROZEN = 2000;          // no picture for this long counts as an interruption

export function createSession(mode, emit = () => {}) {
  const T = TIMES[mode];
  const s = { mode, phase: "position", reading: 0, left: 0, total: 0, paused: false, restarts: 0, held: 0, results: [] };
  let last = null, disturbed = 0, elapsed = 0, trouble = {};

  function enter(phase, duration, reading = s.reading) {
    Object.assign(s, { phase, reading, left: duration, total: duration, paused: false });
    disturbed = 0; elapsed = 0; trouble = {};
    emit(phase, s);
  }

  function judge() {
    const slip = Object.entries(trouble).filter(([k]) => k !== "talked").reduce((n, [, ms]) => n + ms, 0);
    const ok = slip <= T.slip && (trouble.talked || 0) <= T.talk;
    let reasons = ok ? [] : Object.keys(trouble).filter(k => trouble[k] > WORTH_NAMING);
    if (!ok && !reasons.length) reasons = [Object.entries(trouble).sort((a, b) => b[1] - a[1])[0][0]];
    s.results.push({ ok, reasons });
  }

  /** seen: result of the posture check plus { quiet }, or null when there is no fresh picture. */
  function update(now, seen) {
    if (last === null) last = now;
    const gap = now - last; last = now;
    const interrupted = !seen || gap > FROZEN;
    const dt = interrupted ? gap : Math.min(gap, FROZEN);

    if (s.phase === "position") {
      const right = seen && seen.visible && seen.legs && seen.arm && seen.still;
      s.held = right && !interrupted ? s.held + dt : 0;
      if (s.held >= HOLD) enter("rest", T.rest);

    } else if (s.phase === "rest") {
      const calm = !interrupted && seen.visible && seen.still && seen.quiet;
      disturbed = calm ? 0 : disturbed + dt;
      const paused = disturbed > REST_PAUSE;
      if (paused !== s.paused) { s.paused = paused; emit(paused ? "paused" : "resumed", s); }
      if (disturbed > REST_RESTART && s.left < s.total) {
        s.left = s.total; s.restarts++; emit("restarted", s);
      }
      if (!paused) s.left -= dt;                              // only calm time counts
      if (s.left <= 0) enter("reading", T.reading, 1);

    } else if (s.phase === "reading") {
      s.left -= dt; elapsed += dt;
      if (elapsed > T.reach) {
        const add = (key, wrong) => { if (wrong) trouble[key] = (trouble[key] || 0) + dt; };
        if (interrupted) add("interrupted", true);
        else if (!seen.visible) add("frame", true);
        else {
          add("legshid", !seen.legsSeen);
          add("legscross", seen.legsSeen && !seen.legs);
          add("armhid", !seen.armSeen);
          add("armlevel", seen.armSeen && !seen.arm);
          add("moved", !seen.still);
        }
        if (seen) add("talked", !seen.quiet);
      }
      if (s.left <= 0) {
        judge();
        if (s.reading === 1) enter("wait", T.wait);
        else enter("done", 0);
      }

    } else if (s.phase === "wait") {
      s.left -= dt;
      if (s.left <= 0) enter("reading", T.reading, 2);
    }
    return s;
  }
  return { state: s, update };
}
