// How a world gets onto the planet, and where the four stand. Used by the game and by the building page.
// A world: { stops: [{ s, h, w, root, sway?(t) }], pieces: [{ root, s, z, h, orbit? }], ground: [{ from, kind }], len, update(dt, t, beat, focus) }, all s counted from the world's own beginning.
export const SLOTS = [[0.69, 0.16], [0.23, -0.2], [-0.23, 0.18], [-0.69, -0.18]];           // [along, toward you]: the one who plays first, then the others. Everybody's face can be seen
export function placeWorld(planet, w, s0) {
  w.s0 = s0; for (const p of w.pieces || []) p.item = planet.add(p.root, s0 + p.s, p.z || 0, p.h || 0, { turn: p.turn || 0 });
  for (const p of w.stops || []) { p.base = s0 + p.s; p.item = planet.add(p.root, p.base, p.z || 0, p.h || 0); } return w;
}
export function sway(stop, t) { const d = stop.sway?.(t); stop.ds = (d?.[0] || 0) * (stop.calm ?? 1); stop.dh = d?.[1] || 0; stop.lean = d?.[2] || 0; if (stop.item) { stop.item.s = stop.base + stop.ds; stop.item.h = (stop.h || 0) + stop.dh + (stop.dip || 0); stop.item.turn = stop.lean; } }
