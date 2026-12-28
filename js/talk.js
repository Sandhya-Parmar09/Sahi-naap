// Decides whether someone is talking from a stream of loudness values.
// Speech rises and falls several times a second. A monitor's pump, a fan or traffic is steady,
// so loudness alone is not enough.

export function createTalkDetector({ floorMs = 12000, windowMs = 1200, minLevel = 0.006, ratio = 3 } = {}) {
  let samples = [];
  return {
    push(level, now) {
      samples.push({ level, t: now });
      while (samples.length && samples[0].t < now - floorMs) samples.shift();
      const sorted = samples.map(s => s.level).sort((a, b) => a - b);
      const floor = sorted[Math.floor(sorted.length * 0.1)] || 0;
      const recent = samples.filter(s => s.t > now - windowMs).map(s => s.level);
      if (recent.length < 6) return false;
      const high = Math.max(...recent);
      if (high < Math.max(minLevel, floor * ratio)) return false;
      let rises = 0, low = recent[0] < high * 0.4;            // count syllable-like rises
      for (const v of recent) {
        if (v < high * 0.4) low = true;
        else if (low && v > high * 0.6) { rises++; low = false; }
      }
      return rises >= 2;
    },
    reset() { samples = []; },
  };
}
