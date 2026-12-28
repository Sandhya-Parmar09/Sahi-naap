// Posture rules. Pure functions: no camera, no page. Every distance is compared with the
// person's own torso, so the rules hold at any distance from the phone.

export const POSE_LIMITS = {
  seen: 0.5,          // confidence needed before a body point counts as seen
  seenWrist: 0.35,    // wrists are small, so the model is less sure of them
  apart: 0.5,         // knees and feet: at least this share of hip width apart
  footLevel: 0.3,     // feet at about the same height, as a share of shin length
  armHigh: 0.15,      // wrist height on the torso: 0 = shoulders, 1 = hips
  armLow: 0.82,
  bodyMove: 0.10,     // furthest the head or shoulders may travel in 0.8 s
  limbMove: 0.20,     // arms and knees: the model wobbles more here
  memoryMs: 800,
};

const NOSE = 0, SHOULDERS = [11, 12], HIPS = [23, 24], KNEES = [25, 26], ANKLES = [27, 28];
const WRIST = { left: 15, right: 16 };
const TRACKED = [0, 11, 12, 13, 14, 15, 16, 25, 26];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const NOTHING_SEEN = Object.freeze(
  { visible: false, legs: false, legsSeen: false, arm: false, armSeen: false, still: false });

/** arm: "left" or "right", the arm wearing the cuff. */
export function createPoseChecker(arm, limits = POSE_LIMITS) {
  let track = [];

  function check(landmarks, now, aspect) {
    if (!landmarks) { track = []; return { ...NOTHING_SEEN }; }
    const at = i => ({ x: landmarks[i].x * aspect, y: landmarks[i].y });
    const seen = (i, min = limits.seen) => {
      const p = landmarks[i];
      return (p.visibility ?? 1) > min && p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1;
    };
    if (![NOSE, ...SHOULDERS, ...HIPS].every(i => seen(i))) { track = []; return { ...NOTHING_SEEN }; }

    const mid = ([a, b]) => ({ x: (at(a).x + at(b).x) / 2, y: (at(a).y + at(b).y) / 2 });
    const shoulders = mid(SHOULDERS), torso = Math.max(dist(shoulders, mid(HIPS)), 0.02);

    // Legs: each knee and foot on its own side, both feet at about the same height.
    const legsSeen = [...KNEES, ...ANKLES].every(i => seen(i));
    const side = Math.sign(at(23).x - at(24).x) || 1;
    const hipWidth = Math.max(Math.abs(at(23).x - at(24).x), torso * 0.25);
    const shin = Math.max(dist(at(25), at(27)), dist(at(26), at(28)));
    const legs = legsSeen
      && (at(25).x - at(26).x) * side > hipWidth * limits.apart
      && (at(27).x - at(28).x) * side > hipWidth * limits.apart
      && Math.abs(at(27).y - at(28).y) < shin * limits.footLevel;

    // Arm: the cuff arm's wrist rests between chest and waist, not in the lap or hanging down.
    const wrist = WRIST[arm], armSeen = seen(wrist, limits.seenWrist);
    const height = (at(wrist).y - shoulders.y) / torso;
    const armOk = armSeen && height > limits.armHigh && height < limits.armLow;

    // Still: no tracked point has travelled far within the last 0.8 s.
    const last = track[track.length - 1], points = {};
    const blend = last ? 1 - Math.exp(-(now - last.t) / 120) : 1;
    for (const i of TRACKED) {
      if (!seen(i)) continue;
      const p = at(i), old = last && last.points[i];
      points[i] = old ? { x: old.x + (p.x - old.x) * blend, y: old.y + (p.y - old.y) * blend } : p;
    }
    track.push({ t: now, points });
    while (track[1] && track[1].t <= now - limits.memoryMs) track.shift();
    const steady = Object.keys(points).every(i => track.every(f =>
      !f.points[i] || dist(f.points[i], points[i]) < torso * (i > 12 ? limits.limbMove : limits.bodyMove)));
    const still = steady && now - track[0].t > 500;

    return { visible: true, legs, legsSeen, arm: armOk, armSeen, still };
  }
  return { check, reset() { track = []; } };
}

/** The single most useful thing to fix first, or null when the posture is right. */
export function firstFix(o) {
  if (!o.visible) return "fixBack";
  if (!o.legsSeen) return "fixShowLegs";
  if (!o.legs) return "fixUncross";
  if (!o.armSeen) return "fixShowArm";
  if (!o.arm) return "fixArm";
  if (!o.still) return "fixStill";
  return null;
}
