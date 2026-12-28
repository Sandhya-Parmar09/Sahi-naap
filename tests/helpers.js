// A seated person about two metres away. The left arm rests on a table; the right hand is on the thigh.
export function person(changes = {}) {
  const body = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.95 }));
  const at = {
    0: [.5, .17], 11: [.58, .28], 12: [.42, .28], 13: [.64, .39], 14: [.37, .40], 15: [.72, .43], 16: [.44, .53],
    23: [.55, .53], 24: [.45, .53], 25: [.57, .66], 26: [.43, .66], 27: [.57, .88], 28: [.43, .88], ...changes,
  };
  for (const [i, [x, y, visibility = 0.95]] of Object.entries(at)) body[i] = { x, y, visibility };
  return body;
}
