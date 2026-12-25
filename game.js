// The game: one button. A tap makes the four hop to the next stop, and every hop plays the next note of Jingle Bells (50 notes, 11 + 14 + 11 + 7 + 7).
// Nobody can lose: a miss is a splash and a second try, and a platform that was missed twice quietly slows down.
import { R } from './stage.js'; import { SLOTS, placeWorld, sway } from './level.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = (t) => t * t * (3 - 2 * t), inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const PAIR = { justin: 'cece', cece: 'justin', james: 'svetlana', svetlana: 'james' }, NAME = { justin: 'Justin', cece: 'Cece', svetlana: 'Svetlana', james: 'James' };
export const START = { vegas: 0, thailand: 40, mexico: 104, cruise: 129.6, colombia: 150.2 };
const ZONES = [{ from: -1000, kind: 'festival' }, { from: 30, kind: 'sand' }, { from: 35.5, kind: 'sea' }, { from: 85.5, kind: 'sand' }, { from: 97, kind: 'plaza' }, { from: 128.2, kind: 'gray' }, { from: 148.8, kind: 'plan' }];
const TWO = [[0.36, 0.08], [-0.36, -0.06]], ARRIVE = [[-0.5, 0.08], [-1.12, -0.06]], WAIT = [[0.82, 0.08], [1.4, -0.06]], LINE = ['cece', 'svetlana', 'james', 'justin'], HOP = 0.44, LEAD = 0.07, LATE = [0, 0.06, 0.115, 0.175];

// need(name): the parts are built while the game already runs. It gives a part, or waits for it
export function makeGame({ stage, kit, planet, toys, worlds, need, sound, ui }) {
  let plane, clouds, splash, tree; const { THREE } = stage, cats = [], score = { hops: 0, beat: 0, splash: 0, cats: 0, saved: 0 };
  const M = Object.fromEntries(Object.keys(toys).map((w) => [w, { who: w, toy: toys[w], mode: 'off', err: 0, slot: [0, 0], s: 0, z: 0, h: 0, look: 'beach' }]));
  let clock = 0, real = 0, party = [], n = 0, here = null, focusTo = 0, follow = true, speed = 1, waiting = null, kept = null, robot = null, ended = false;
  const v = new THREE.Vector3(), timers = [], slow = [], runs = [], each = new Set();
  // the unfinished world stays a secret until it breaks in: up to then its floor looks like Mexico and nothing of it stands there but the first block
  const secret = (on) => { planet.zones(ZONES.map((z) => (on && z.kind === 'gray' ? { ...z, kind: 'plaza' } : z))); for (const p of worlds.cruise?.pieces || []) p.item.on = !on; }; secret(true); const step = () => (stage.tall ? 0.98 : 1.0);

  // ---- time: everything waits on the picture's own clock, so a hidden page simply pauses
  const at = (t, fn) => { timers.push({ t, fn }); }, wait = (sec) => new Promise((ok) => at(clock + sec, ok)), rest = (sec) => new Promise((ok) => slow.push({ t: real + sec, fn: ok }));      // rest: also counts while the world is frozen
  const run = (sec, fn, curve = (k) => k) => new Promise((ok) => runs.push({ t: 0, sec: Math.max(sec, 1e-3), fn, curve, ok }));
  const pause = (sec, least = 0.5) => new Promise((ok) => { let over = false; const done = () => { if (!over) { over = true; ok(); } }, w = { ok: done, since: clock }; at(clock + least, () => { if (!over) { kept = null; waiting = w; w.since = clock; } }); at(clock + sec, () => { if (waiting === w) waiting = null; done(); }); });      // a moment to look, shorter for somebody who taps
  const press = (hint) => new Promise((ok) => { if (kept && clock - kept.t < 0.26) { const k = kept; kept = null; return ok(k); } kept = null; const w = (waiting = { ok, hint, since: clock }); ui.hint(hint || null); if (!hint) at(clock + 5, () => { if (waiting === w) ui.hint('Tap'); }); });
  function pressed(p = {}) { if (waiting) { const w = waiting; waiting = null; ui.hint(null); w.ok({ ...p, t: clock }); } else kept = { ...p, t: clock }; }

  // ---- where everybody is
  const slots = () => (party.length === 2 ? TWO : SLOTS), all = (fn) => party.forEach((w, i) => fn(M[w], i));
  const face = (yaw) => all((m) => m.toy.turn(yaw)), act = (name, o) => all((m) => m.toy.act(name, o));
  function stand(m, stop, slot, err = 0) { Object.assign(m, { mode: 'stop', stop, slot, err }); m.toy.root.scale.setScalar(1); }
  const from = (m) => (m.mode === 'stop' ? { s: m.stop.item.s + m.slot[0] + m.err, z: m.slot[1], h: m.stop.item.h } : { s: m.s, z: m.z, h: m.h });
  // one jump of one toy. to: a stop with a slot, or a point { s, z, h }
  function leap(m, { stop, slot, point, sec = HOP, arc = 1.08, late = 0, miss = false, power = 0.5, then }) {
    at(clock + Math.max(0, late - LEAD), () => m.toy.act('crouch'));
    at(clock + late, () => { const a = from(m), b = point || { s: stop.base + slot[0], z: slot[1], h: (stop.h || 0) + (stop.sway?.(clock + sec)?.[1] || 0) }; Object.assign(m, { mode: 'air', a, b, t0: clock, sec, arc, to: stop, toSlot: slot, miss, then }); m.toy.act('jump', { sec, power }); });
  }
  function carry(m, dt) {
    const r = m.toy.root; r.visible = m.mode !== 'off'; if (m.mode === 'off') return;
    if (m.mode === 'stop') { m.err *= Math.exp(-dt * 11); const o = m.stop.root; o.updateMatrixWorld(); r.position.set(m.slot[0] + m.err, 0, m.slot[1]).applyMatrix4(o.matrixWorld); r.rotation.z = o.rotation.z; }
    else if (m.mode === 'air' || m.mode === 'fall') {
      const u = (clock - m.t0) / m.sec, k = Math.min(u, 1); m.s = mix(m.a.s, m.b.s, k); m.z = mix(m.a.z, m.b.z, k); m.h = mix(m.a.h, m.b.h, u) + m.arc * 4 * u * (1 - u);
      if (u >= 1 && !m.miss) { if (m.to) { stand(m, m.to, m.toSlot, m.b.s - (m.to.item.s + m.toSlot[0])); m.toy.act(Math.abs(m.err) > 0.34 ? 'wobble' : 'land', { power: m.arc }); thud(m); } else m.mode = 'point'; m.then?.(m); if (m.mode === 'stop') return carry(m, 0); }
      if (u > 0.6 && m.miss && !m.scared) { m.scared = true; m.toy.act('flail'); }
      if (m.miss && m.h < 0.02 && u > 0.8) { m.scared = false; planet.where(m.s, m.z, 0, v); splash.hit(v.x, v.y, v.z, 1); sound.sfx('splash', { rate: 0.92 + 0.16 * Math.abs(Math.sin(m.z * 40)), gain: 0.8 }); stage.cam.shake = 0.05; m.mode = 'off'; m.then?.(m); return carry(m, 0); }
      planet.where(m.s, m.z, m.h, r.position); r.rotation.z = -(m.s - planet.focus) / R;
    } else if (m.mode === 'point') { planet.where(m.s, m.z, m.h, r.position); r.rotation.z = -(m.s - planet.focus) / R; }
    else if (m.mode === 'seat') { m.boat.updateMatrixWorld(); m.k = Math.min(1, (m.k ?? 1) + dt / 0.42); v.set(...m.seat).applyMatrix4(m.boat.matrixWorld); if (m.k < 1) { const k = soft(m.k); r.position.lerpVectors(m.was, v, k); r.position.y += Math.sin(Math.PI * m.k) * m.hopUp; } else r.position.copy(v); r.rotation.z = mix(r.rotation.z, m.boat.getWorldRotation ? new THREE.Euler().setFromQuaternion(m.boat.getWorldQuaternion(new THREE.Quaternion()), 'ZYX').z : m.boat.rotation.z, m.k < 1 ? m.k : 1); if (m.k >= 1 && m.sits) { m.toy.act(m.sits); m.sits = null; } }
  }
  const sitIn = (m, boat, seat, how, up = 0.9) => { m.was = m.toy.root.position.clone(); Object.assign(m, { mode: 'seat', boat, seat, k: 0, sits: how, hopUp: up }); m.toy.act('jump', { sec: 0.42, power: 0.4 }); };
  function thud(m) {
    const s = m.to, first = s.hit !== clock && (!s.hitAt || clock - s.hitAt > 0.4), i = party.indexOf(m.who); if (first) { s.hitAt = clock; s.land?.(1); s.dipV = (s.dipV || 0) - (s.sway ? 1.5 : 0.55); } else s.dipV = (s.dipV || 0) - (s.sway ? 0.35 : 0.12);
    sound.sfx('land', { gain: first ? 0.7 : 0.32, rate: 0.94 + i * 0.05 }); planet.where(m.s, m.z, m.h, v); kit.burst('ball', [v.x, v.y + 0.03, v.z], { n: first ? 7 : 4, colors: s.dust || ['#ffffff'], speed: 1.1, up: 0.5, size: 0.1, life: 0.42, fall: 1.2, wide: 0.3, flat: 0.25 });
  }

  // ---- the hop of the whole party. Returns false after a splash
  async function hop(stop, { arc = 1.08, sec = HOP, safe = false, tune = true, S = slots() } = {}) {
    const d = stop.sway ? (stop.sway(clock + LEAD + sec)[0] || 0) * (stop.calm ?? 1) : 0, miss = !safe && Math.abs(d) > (stop.room ?? 0.46), was = here; face(0.95); stop.leave?.();
    if (miss) { score.splash++; stop.missed = (stop.missed || 0) + 1; sound.sfx('hop'); all((m, i) => leap(m, { stop, slot: S[i], sec, arc, late: LEAD + LATE[i], miss: true })); await wait(LEAD + sec + 0.5); ui.oops(score.splash); await wait(0.5);
      if (stop.missed >= 2) stop.calm = Math.max(0.35, (stop.calm ?? 1) * 0.6);
      sound.sfx('up'); all((m, i) => { m.s = was.base + S[i][0] * 1.3; m.z = S[i][1] + 0.5; m.h = -0.7; m.mode = 'point'; m.toy.root.visible = true; leap(m, { stop: was, slot: S[i], sec: 0.5, arc: 1.5, late: i * 0.07 }); }); await wait(0.95); act('shiver'); face(0); kept = null; return false; }
    if (tune) sound.note(n++); sound.sfx('hop', { gain: 0.5 }); score.hops++; all((m, i) => leap(m, { stop, slot: S[i], sec, arc, late: LEAD + LATE[i], power: 0.35 + 0.65 * Math.abs(Math.sin(n * 2.3 + i * 1.7)) }));
    here = stop; follow = true; focusTo = stop.base + step(); stage.cam.kick = 0; await wait(LEAD + sec + 0.01); at(clock + 0.34, () => { if (here === stop && !M[party[0]]?.busy) face(0.18); }); return true;
  }
  // from stop to stop with a tap each. before(i) runs while they stand on stop i - 1, after(i) when they have landed on stop i
  async function trip(world, a, b, { hint, before, after, beat = false, S } = {}) {
    for (let i = a; i <= b; i++) { before?.(i); for (;;) { const p = await press(hint?.(i)); if (beat) { const q = sound.beat(), off = Math.abs(q.count - Math.round(q.count)) * 60 / q.bpm; if (off < 0.085) { score.beat++; sound.sfx('perfect', { gain: 0.6 }); ui.pop('Perfect', M[party[0]].toy.root.position); planet.where(world.stops[i].base, 0, 0.6, v); kit.burst('spark', [v.x, v.y, v.z], { n: 18, colors: ['#ffffff', '#ffe14d', '#59e7ff', '#ff5fa8'], speed: 3, up: 1.2, size: 0.08, life: 0.6 }); } } if (await hop(world.stops[i], { S: S?.(i) })) break; } after?.(i); }
  }
  const wear = (m, look) => { m.look = look; m.toy.wear(look); };
  const poof = (look, colors) => { sound.sfx('poof', { gain: 0.7 }); all((m) => { const p = m.toy.root.position; kit.burst('ball', [p.x, p.y + 0.5, p.z + 0.1], { n: 12, colors, speed: 1.8, up: 0.4, size: 0.34, life: 0.5, fall: 0.2, wide: 0.4 }); wear(m, look); }); };

  // ---- the picture: the toys stand like in a real photo, the shutter clicks, and it turns into the real photo
  async function photo(world, key, words) {
    const set = world.set, was = here, mood = stage.moodName, rect = ui.finder(set.aspect), c = set.cam, open = () => { const r = ui.finder(set.aspect, true); return { p: c.p, l: c.l, fov: (Math.atan((Math.tan((c.fov * Math.PI) / 360) * stage.height) / r.h) * 360) / Math.PI, up: 0.5 - r.y / stage.height }; };
    const shot = stage.cam.name; sound.sfx('whoosh', { gain: 0.5 }); await ui.blink(() => {
      planet.root.visible = false; set.root.visible = true; set.on = true; stage.mood(set.mood || mood, 0); stage.cam.sway = 0.25; stage.go(open(), 0); set.open = open;
      for (const w in M) { const m = M[w], k = set.cast[w]; if (!k) continue; m.keep = { mode: m.mode, stop: m.stop, slot: m.slot }; m.mode = 'mark'; const r = m.toy.root; r.visible = true; r.position.set(...k.at); r.rotation.set(0, 0, k.lean || 0); r.scale.setScalar(k.scale || 1); if ((k.look || 'beach') !== m.look) wear(m, k.look || 'beach'); m.toy.turn(k.turn || 0, true); m.toy.act(k.pose || 'stand', { ...k, at: undefined }); }
      const look = () => { if (!set.on) return; for (const w in M) { const g = set.cast[w]?.gaze; if (g) M[w].toy.gaze?.(...g); } rest(2.5).then(look); }; look();               // everybody looks into the camera, for as long as it takes
      if (set.cat && cats[0]) { const t = cats[0].tabby; cats[0].item.hold = true; t.act('sleep'); t.root.position.set(...set.cat.at); t.root.rotation.set(0, set.cat.turn || 0, 0); t.root.visible = true; stage.scene.add(t.root); }
    });
    ui.framed(() => stage.go(open(), 0)); await press('photo'); ui.framed(null); sound.sfx('shutter'); const W = 1080, pic = stage.photo(set.aspect >= 1 ? W : Math.round(W * set.aspect), set.aspect >= 1 ? Math.round(W / set.aspect) : W, { p: c.p, l: c.l, fov: c.fov });
    const saved = ui.film(pic, key, words); await wait(0.12);
    set.root.visible = false; set.on = false; planet.root.visible = true; stage.cam.sway = 1; stage.mood(mood, 0); stage.go(shot, 0); if (set.cat && cats[0]) { cats[0].item.hold = false; cats[0].home(); }
    for (const w in M) { const m = M[w]; if (!m.keep) continue; m.toy.root.rotation.set(0, 0, 0); if (m.keep.mode === 'stop') stand(m, m.keep.stop, m.keep.slot); else m.mode = m.keep.mode; m.keep = null; m.toy.gaze?.(); m.toy.act('idle'); } here = was;
    await saved; score.saved++;
  }
  const snap = async (key, words, o) => { sound.sfx('shutter', { gain: 0.6 }); await ui.snap(key, words, o); score.saved++; };

  // ---- the little plane between the worlds. A tap makes a loop
  async function fly(next, { look, mood, music, title, colors }) {
    await need('extras'); const P = plane.root, x = -step(), y0 = here.item.h, S = slots(), W = plane.wheels ?? 0.9; P.visible = true; plane.power(1); sound.loop('plane', true); face(-0.6); P.rotation.set(0, 0, -0.05);
    await run(1.25, (k) => { P.position.set(mix(-7.5, x, k), mix(y0 + 3.9, y0 + W, k) + Math.sin(clock * 5) * 0.02, 0.1); P.rotation.z = mix(-0.32, 0, k); }, (k) => 1 - Math.pow(1 - k, 2.4));
    plane.power(0.4); face(0.4); all((m, i) => at(clock + i * 0.08, () => { sound.sfx('hop', { gain: 0.4, rate: 1 + i * 0.06 }); sitIn(m, P, plane.seats[i], 'sit'); })); await wait(0.78); plane.power(1); stage.go('high', 1.5); clouds.show(1); follow = false;
    const a = planet.focus, b = next.stops[0].base + step(), T = 4.6; let roll = 0, turning = false, swapped = false, named = false, gone = 0; here = null;
    const loopIt = async () => { for (;;) { await press(null); if (gone >= 1) return; if (turning || gone > 0.8) continue; turning = true; sound.sfx('loopy'); plane.heart?.(1); await run(0.95, (k) => { roll = k * Math.PI * 2; }, soft); roll = 0; turning = false; } }; loopIt();
    await run(T, (k, u) => { gone = u; planet.focus = focusTo = mix(a, b, k); clouds.speed(Math.sin(Math.PI * u) * 1.2 + 0.15); const up = Math.sin(Math.PI * clamp(u * 1.02)) ** 0.6, o = 1 - Math.cos(roll); P.position.set(mix(x, -0.12, soft(clamp(u * 3))) * (1 - soft(clamp(u * 4 - 3))) + x * soft(clamp(u * 4 - 3)) - Math.sin(roll) * 0.9, mix(y0 + W, next.stops[0].h + W, u) + up * 1.1 + Math.sin(clock * 2.3) * 0.06 + o * 0.62, 0.1); P.rotation.z = roll + 0.16 * Math.cos(Math.PI * clamp(u * 1.1)) * (1 - soft(clamp(u * 5 - 4))); 
      if (!named && u > 0.2) { named = true; ui.world(...title); if (music) sound.music(music, { fade: 1.6 }); } if (!swapped && u > 0.34) { swapped = true; stage.mood(mood, 1.7); poof(look, colors); } }, (k) => soft(soft(k) * 0.5 + k * 0.5));
    if (waiting) { const w = waiting; waiting = null; w.ok({}); } kept = null; gone = 1; plane.power(0.4); stage.go('play', 1.1); clouds.show(0); const first = next.stops[0]; planet.focus = focusTo = b;
    all((m, i) => at(clock + i * 0.09, () => { P.updateMatrixWorld(); v.copy(m.toy.root.position); m.s = planet.focus + Math.atan2(v.x, v.y + R) * R; m.z = v.z; m.h = Math.hypot(v.x, v.y + R) - R; m.mode = 'point'; leap(m, { stop: first, slot: S[i], sec: 0.42, arc: 0.7, late: 0.02 }); })); here = first; await wait(0.75); follow = true;
    plane.power(1); const p0 = P.position.clone(); run(1.6, (k) => { P.position.set(p0.x + k * 9, p0.y + k * k * 4.5, p0.z); P.rotation.z = k * 0.42; }, (k) => k * k).then(() => { P.visible = false; plane.power(0); sound.loop('plane', false); }); face(0.2);
  }

  // ---- world 2: the longtail boat, with James hanging off it like in the photo
  async function ride(world) {
    const b = world.stops[10], boat = world.play.boat, three = party.filter((w) => w !== 'james'), J = M.james, h0 = b.h || 0; follow = true; ui.say('James. We have seats.', 3.2); await wait(0.25);
    three.forEach((w, i) => { sitIn(M[w], boat.root, boat.seats[i], 'sit', 0.35); M[w].toy.turn(0.1); }); sitIn(J, boat.root, boat.hang, 'hang', 0.7); J.toy.turn(0, true); await wait(0.6); sound.loop('boat', true); boat.run(1);
    const a = b.base, z = START.thailand + 45.3, w = world.play.waves; let i = 0, jump = null, go = 0, tapped = false, slow = 1, done; const over = new Promise((ok) => (done = ok));
    const ask = async () => { while (i < w.length) { await press(i === 0 ? 'Tap to jump the wave' : null); if (i >= w.length) return; tapped = true; } }; ask();
    const spare = b.sway; b.sway = null;
    const sail = (dt) => { const left = i < w.length ? START.thailand + w[i].s - b.base : 99; slow += ((left < 1.35 && left > 0.2 && !tapped && !jump ? 0.3 : 1) - slow) * (1 - Math.exp(-dt * 9)); go = Math.min(1, go + dt / 0.8);
      const end = clamp((z - b.base) / 2.2, 0.16, 1); b.base = Math.min(z, b.base + dt * 3.0 * soft(go) * slow * end); focusTo = b.base + mix(0.25, step(), soft(clamp((b.base - z + 3) / 3)));
      if (!jump && tapped && left < 2.5) { jump = { t: 0, sec: 0.78, up: 1.15 }; tapped = false; sound.note(n++); sound.sfx('wave'); score.hops++; for (const q of three) M[q].toy.act('cheer'); at(clock + 0.8, () => { for (const q of three) M[q].toy.act('sit'); }); } else if (tapped && left >= 2.5) tapped = false;
      if (!jump && left < 0.32) { jump = { t: 0, sec: 0.5, up: 0.32, wet: true }; sound.note(n++); sound.sfx('splash'); world.play.pop?.(i); planet.where(b.base + 0.9, 0.4, 0.1, v); splash.hit(v.x, v.y, v.z, 1.2); }
      if (jump) { jump.t += dt / jump.sec; const k = Math.min(1, jump.t); b.h = h0 + jump.up * 4 * k * (1 - k); boat.pitch?.((0.5 - k) * (jump.wet ? 0.35 : 0.75)); if (!jump.popped && k > 0.45) { jump.popped = true; if (!jump.wet) world.play.pop?.(i); if (i === 1) { speed = 0.02; sound.duck?.(0.5, 3); snap('boat', 'He had a seat.', { sticker: 'Hold on!', low: true, stay: 3.2, then: () => { speed = 1; } }); } i++; if (i >= w.length && waiting) { const q = waiting; waiting = null; ui.hint(null); q.ok({}); } } if (k >= 1) { planet.where(b.base, 0.5, 0, v); splash.hit(v.x, v.y, v.z, jump.wet ? 0.5 : 0.9); if (!jump.wet) sound.sfx('splash', { gain: 0.5, rate: 1.15 }); b.dipV = (b.dipV || 0) - 1.4; jump = null; b.h = h0; boat.pitch?.(0); } }
      if (b.base >= z - 0.01 && !jump) { each.delete(sail); done(); } }; each.add(sail);
    await over; boat.run(0); sound.loop('boat', false); b.sway = spare && ((t) => { const d = spare(t); return [0, d[1], d[2]]; }); const S = slots(); all((m, k) => { const p = m.toy.root.position; stand(m, b, S[k], 0); m.toy.act('idle'); }); follow = true; kept = null; await wait(0.15);
  }

  // ---- the hidden cats: tap one
  function look(p) { for (const c of cats) { if (c.found || !c.tabby.root.visible || !planet.root.visible || c.off) continue; c.tabby.root.getWorldPosition(v); v.y += 0.22; v.project(stage.camera); const x = (v.x * 0.5 + 0.5) * stage.width, y = (0.5 - v.y * 0.5) * stage.height; if (v.z < 1 && Math.hypot(p.x - x, p.y - y) < 40) { c.found = true; score.cats++; c.tabby.act('found'); sound.sfx('meow'); ui.pop(score.cats === cats.length ? 'All the cats' : `Cat ${score.cats} of ${cats.length}`, c.tabby.root.getWorldPosition(new THREE.Vector3()), 'cat'); return true; } } return false; }

  // ---- the story
  async function title() {
    party = []; LINE.forEach((w, i) => { stand(M[w], worlds.vegas.stops[0], SLOTS[3 - i]); wear(M[w], 'beach'); M[w].toy.act('idle'); M[w].toy.turn(0, true); }); here = worlds.vegas.stops[0]; planet.focus = focusTo = here.base; follow = true; stage.mood('title', 0); stage.go('title', 0); sound.music('title'); ui.open();
    run(1.1, (k) => worlds.vegas.play.sign?.(k)); const who = await ui.choose((w) => M[w].toy.root, (w) => { M[w].toy.act('wave'); }); const a = [who, PAIR[who]], b = LINE.filter((w) => !a.includes(w));
    sound.music('vegas', { fade: 0.8 }); sound.sfx('select'); M[who].toy.act('cheer'); at(clock + 0.25, () => M[a[1]].toy.act('cheer')); ui.player(1, NAME[who]); at(clock + 0.5, () => ui.player(2, NAME[a[1]])); await wait(1.25);
    party = a; b.forEach((w, i) => { const m = M[w]; m.toy.act('wave'); m.toy.turn(1); }); await wait(0.55); stage.go('play', 1.5); focusTo = here.base + step() * 0.9; poofTo(a, 'night'); poofTo(b, 'night');
    // the other two run ahead and show how it is done
    for (let i = 1; i <= 3; i++) { b.forEach((w, k) => leap(M[w], { stop: worlds.vegas.stops[i], slot: TWO[k], sec: 0.36, arc: 0.95, late: k * 0.09 })); sound.sfx('hop', { gain: 0.35, rate: 1.1 }); await wait(0.5); }
    b.forEach((w, k) => leap(M[w], { stop: worlds.vegas.stops[4], slot: TWO[k], sec: 0.36, late: k * 0.09, then: (m) => { stand(m, worlds.vegas.stops[8], WAIT[k]); m.toy.act('dance'); m.toy.turn(-0.6, true); } }));
    all((m, i) => leap(m, { stop: here, slot: TWO[i], sec: 0.3, arc: 0.3, late: i * 0.05 })); return { a, b };
  }
  const poofTo = (list, look) => list.forEach((w) => { const p = M[w].toy.root.position; kit.burst('ball', [p.x, p.y + 0.5, p.z + 0.1], { n: 12, colors: ['#ffffff', '#ff9ad0', '#9be9ff'], speed: 1.8, up: 0.4, size: 0.34, life: 0.5, fall: 0.2, wide: 0.4 }); wear(M[w], look); });

  async function one({ a, b }) {
    const W = worlds.vegas; stage.mood('vegas', 1.6); ui.world(1, 'Las Vegas', 'EDC. Our first time together.');
    await trip(W, 1, 8, { beat: true, S: (i) => (i === 8 ? ARRIVE : undefined), hint: (i) => (i === 1 ? 'Tap to hop' : i === 2 ? 'Every hop is a note' : null), after: (i) => { if (i === 4) ui.say('Hop on the beat. If you can.', 2.6); if (i === 6) ui.say('Wait. Who is that on the main stage?', 2.8); if (i === 7) b.forEach((w) => { M[w].toy.act('wave'); }); } });
    party = [a[0], a[1], b[0], b[1]]; ui.say(null); focusTo = here.base; await wait(0.25); a.forEach((w) => { M[w].toy.turn(0.7); M[w].toy.act('wave'); }); sound.sfx('join'); stage.go('meet', 0.9); ui.player(3, NAME[b[0]], true); await wait(0.6); ui.player(4, NAME[b[1]], true); await wait(1.0); W.play.join?.(1); all((m, i) => { m.toy.turn(0); leap(m, { stop: here, slot: SLOTS[i], sec: 0.5, arc: 0.9, late: 0.03 + i * 0.05, then: (q) => q.toy.act('cheer') }); }); await wait(0.85); ui.players(); ui.big('Party of Four'); stage.go('play', 1.0); await wait(1.0);
    for (let i = 0; i < 3; i++) { await press(i ? null : 'Tap! Tap! Tap!'); sound.note(n++); score.hops++; sound.sfx('hop', { gain: 0.4 }); all((m, k) => leap(m, { stop: here, slot: SLOTS[k], sec: 0.5, arc: 1.25, late: 0.03 + k * 0.04, power: 1 })); W.play.firework?.([-1.3, 1.2, 0][i]); sound.sfx('firework', { gain: 0.6, rate: 1 + i * 0.06 }); await wait(0.42); }
    W.play.drop?.(1); sound.music('drop', { fade: 0.05 }); stage.cam.shake = 0.12; await wait(0.25); act('dance'); for (let i = 0; i < 5; i++) at(clock + 0.3 + i * 0.85, () => { W.play.firework?.(Math.sin(i * 2.4) * 1.7); sound.sfx('firework', { gain: 0.35, rate: 0.9 + i * 0.05 }); }); sound.sfx('cheer', { gain: 0.5 }); await wait(4.6);
    await photo(W, 'vegas', 'Las Vegas'); sound.music('vegas', { fade: 1 }); W.play.drop?.(0); act('idle'); await wait(0.3);
  }
  async function two() {
    const W = await need('thailand'); await fly(W, { look: 'beach', mood: 'sea', music: 'thai', title: [2, 'Thailand', 'Island hopping. Literally.'], colors: ['#ffffff', '#bff4ff', '#fff2b0'] });
    await trip(W, 1, 10, { hint: (i) => (i === 1 ? 'Tap to hop' : i === 4 ? 'Wait for the turtle' : null), after: (i) => { if (i === 6) ui.say('That is a banana.', 2.2); if (i === 8) ui.say('That is a whale shark. He is fine with it.', 2.8); } });
    await ride(W); for (;;) { await press('Tap to go ashore'); if (await hop(W.stops[11], { safe: true })) break; } act('cheer'); focusTo = here.base + 0.2; await wait(0.9);
    await photo(W, 'beach', 'Thailand'); act('idle'); await wait(0.2); stage.mood('moon', 3); sound.music('moon', { fade: 2.5 }); run(3, (k) => W.play.night?.(k)); ui.say('And then the moon came up.', 3.4); await wait(2.4); act('stand'); await snap('moon', 'Full moon'); await wait(0.3);
  }
  async function three() {
    const W = await need('mexico'); await fly(W, { look: 'street', mood: 'mexico', music: 'mexico', title: [3, 'Mexico', 'Same party, better tacos'], colors: ['#ffffff', '#ff9a3d', '#ff4fa3', '#ffd23e'] }); const pin = W.play.pinata;
    await trip(W, 1, 5, { hint: (i) => (i === 1 ? 'Tap to hop' : null), after: (i) => { if (i === 1) ui.say('Yes, that is bread.', 2.2); } }); focusTo = here.base; await wait(0.2);
    for (let i = 1; i <= 3; i++) { await press(i === 1 ? 'Now jump' : null); sound.note(n++); score.hops++; sound.sfx('hop', { gain: 0.4 }); all((m, k) => { leap(m, { stop: here, slot: SLOTS[k], sec: 0.56, arc: 1.05, late: 0.05 + k * 0.03 }); at(clock + 0.33, () => m.toy.act('hit')); }); await wait(0.36); pin?.hit(i); sound.sfx(i < 3 ? 'hit' + i : 'burst'); stage.cam.shake = i < 3 ? 0.08 : 0.2; stage.cam.kick = i < 3 ? 0.02 : 0.05; speed = i < 3 ? 0.12 : 0.06; await wait(i < 3 ? 0.012 : 0.014); speed = 1; await wait(0.28); }
    act('cheer'); sound.sfx('cheer', { gain: 0.4 }); await wait(1.1); await trip(W, 6, 8, { after: (i) => { if (i === 6) run(1.6, (k) => W.play.bones?.(k)); } }); act('dance'); focusTo = here.base + 0.1; await wait(1.5);
    await photo(W, 'skulls', 'Mexico'); act('idle'); await wait(0.2); stage.mood('dusk', 2.6); run(3.2, (k) => W.play.dusk?.(k), soft); ui.say('Dinner with a view.', 3); await wait(2.6); await snap('dinner', 'Mexico, later that night'); await wait(0.2);
  }
  async function four() {
    const W = await need('cruise'); await press('Tap to hop'); await hop(W.stops[0], { safe: true }); stage.mood('gray', 0.12); sound.music('gray', { fade: 0.03 }); sound.sfx('glitch'); kit.gray.value = 1; secret(false); ui.glitch(); stage.cam.shake = 0.1; run(1.2, (k) => W.play.glitch?.(k)); act('tpose'); await wait(1.5); ui.world(4, 'The Cruise', 'Ships soon.', 'dev'); await wait(0.7); act('idle'); await wait(0.5);
    await trip(W, 1, 6, { after: (i) => { sound.sfx('select', { gain: 0.6 }); if (i === 1) ui.say('This level is not finished.', 2.6, 'dev'); if (i === 3) ui.say('We have to go there first.', 2.8, 'dev'); } }); W.play.horn?.(); sound.sfx('toot'); act('wave'); await wait(1.6);
  }
  const bloom = (i, stop) => { sound.sfx('bloom', { gain: 0.7, rate: 1 + i * 0.03 }); run(0.9, (k) => { planet.bloom(i, stop.base, 0, 1.75 * k); worlds.colombia.play.color?.(i, clamp(k)); }, (k) => 1 - Math.pow(1 - k, 3) * Math.cos(k * 7)); planet.where(stop.base, 0, 0.3, v); kit.burst('flat', [v.x, v.y, v.z], { n: 26, colors: ['#ffd23e', '#ff5fa8', '#37c978', '#ff8a3d', '#ffffff'], speed: 2.6, up: 2.2, size: 0.12, life: 1.1, fall: 4 }); };
  async function five() {
    const W = await need('colombia'); stage.mood('plan', 1.2); sound.music('plan', { fade: 0.6 }); sound.sfx('draw'); ui.world(5, 'Colombia', 'Still just a plan', 'plan');
    await trip(W, 0, 5, { hint: (i) => (i === 0 ? 'Tap to hop' : null), after: (i) => { bloom(i, W.stops[i]); if (i === 0) run(0.7, (k) => { kit.gray.value = 1 - k; }); if (i < 5) sound.sfx('draw', { gain: 0.5 }); if (i === 1) ui.say('Only a drawing so far.', 2.4); if (i === 3) ui.say('It gets real wherever the four of us go.', 3.4); } });
    focusTo = here.base; await wait(0.7); act('idle'); face(0); ui.say('That is the end of the map.', 2.6); await wait(2.2);
  }
  async function finale() {
    await need('tree');
    ui.say('Same party in 2027?', 60); await press('Tap to say yes'); ui.say(null); ended = true; sound.note(49); sound.music(null, { fade: 0.4 }); score.hops++; follow = false; focusTo = here.base;
    all((m, i) => leap(m, { stop: here, slot: SLOTS[i], sec: 0.95, arc: 1.5, late: 0.02 + i * 0.03, power: 1 })); at(clock + 0.42, () => poof('xmas', ['#ffffff', '#ff5a5a', '#8fe3a8', '#ffe08a'])); await run(0.6, (k) => { planet.focus = mix(planet.focus, here.base, k); });
    sound.sfx('rise'); arrange(); planet.reach = 4; tree.show(0.001); stage.mood('tree', 4.2); stage.go(tree.shots.half, 3.6); act('cheer'); run(5, (k) => tree.show(k)); at(clock + 2.15, () => sound.music('home', { fade: 1.2 })); await wait(3.0); stage.go(tree.shots.whole, 4.2); at(clock + 0.8, () => sound.sfx('clink')); await wait(3.4); act('wave'); ui.merry(score);
  }
  // the whole trip on one planet: every world gets a fifth of the way around, Colombia stays on top, where the four are
  function arrange() {
    const f = here.base, w = (2 * Math.PI * R) / 5, start = { vegas: 0.5 * w, thailand: 1.5 * w, mexico: -2.5 * w, cruise: -1.5 * w, colombia: -0.5 * w }; planet.focus = focusTo = f;
    planet.zones([{ from: f - 3 * w, kind: 'plaza' }, { from: f - 1.5 * w, kind: 'gray' }, { from: f - 0.5 * w, kind: 'plan' }, { from: f + 0.5 * w, kind: 'festival' }, { from: f + 1.5 * w, kind: 'sea' }], f + 3 * w);
    for (const name in worlds) { const W = worlds[name]; for (const p of W.pieces || []) { if (p.orbit != null) { p.item.on = true; p.item.s = f + start[name] + 0.7 + p.orbit * (w - 1.4); } else p.item.on = name === 'colombia' && Math.abs(p.item.s - f) < 5; } for (const p of W.stops || []) { p.gone = p !== here && !(name === 'colombia' && Math.abs(p.base - f) < 4); p.item.on = !p.gone; } W.around?.(true); } for (const c of cats) { c.off = true; c.tabby.root.visible = false; }
  }

  // ---- every picture
  function update(dt0) {
    const dt = dt0 * speed; clock += dt; real += dt0; for (let i = 0; i < slow.length; i++) if (slow[i].t <= real) slow.splice(i--, 1)[0].fn(); for (let i = 0; i < timers.length; i++) if (timers[i].t <= clock) { const f = timers.splice(i--, 1)[0].fn; f(); }
    for (let i = 0; i < runs.length; i++) { const r = runs[i]; r.t = Math.min(1, r.t + dt / r.sec); r.fn(r.curve(r.t), r.t); if (r.t >= 1) { runs.splice(i--, 1); r.ok(); } } for (const f of each) f(dt);
    if (follow) { const d = focusTo - planet.focus; planet.focus += d * (1 - Math.exp(-dt * 7.5)); }
    const beat = sound.beat(); planet.U.beat.value = beat.level;
    for (const name in worlds) { const W = worlds[name]; if (!ended && (planet.focus < W.s0 - 16 || planet.focus > W.s0 + W.len + 16)) continue; for (const p of W.stops || []) { p.dipV = ((p.dipV || 0) - (p.dip || 0) * 170 * dt) * Math.exp(-dt * 9); p.dip = (p.dip || 0) + p.dipV * dt; if (!p.gone) sway(p, clock); if (p.near) p.near(clamp(1.35 - Math.abs(p.base - planet.focus) / 4.6)); } W.update?.(dt, clock, beat, planet.focus); if (W.set?.on) W.set.update?.(dt, clock); }
    planet.update(dt, clock); let up = 0; for (const w in M) { carry(M[w], dt); if (w === party[0] && M[w].mode === 'air') up = M[w].arc * 4 * ((k) => k * (1 - k))(clamp((clock - M[w].t0) / M[w].sec)); toys[w].update(dt, clock, beat); }
    stage.cam.lift += (up * 0.16 - stage.cam.lift) * (1 - Math.exp(-dt * 10)); for (const c of cats) c.tabby.update(dt, clock); if (plane) { plane.update(dt, clock); clouds.update(dt, clock); splash.update(dt, clock); } if (ended) tree.update(dt, clock, beat); kit.update(dt);
    if (robot && waiting && clock - waiting.since > robot.pause) robot.go();
  }

  const STORY = [title, one, two, three, four, five, finale];
  return {
    M, score, STORY, pressed, look, update, wait, rest, pause, s0: (name) => START[name], get clock() { return clock; }, get here() { return here; }, get party() { return party; }, get note() { return n; }, get waiting() { return waiting?.hint || !!waiting; },
    bring(o) { if (o.tree) tree = o.tree; if (o.plane) ({ plane, clouds, splash } = o); if (o.cat) cats.push(o.cat); },
    add(name, w) { worlds[name] = w; placeWorld(planet, w, START[name]); if (name === 'cruise') secret(true); if (w.set) { w.set.root.visible = false; stage.scene.add(w.set.root); } },
    async play() { const who = await title(); await one(who); await two(); await three(); await four(); await five(); await finale(); },
    // for testing: start anywhere. from: 1 to 6
    async playFrom(k, lead = 'justin') { if (k <= 0) return this.play(); for (const x of ['thailand', 'mexico', 'cruise', 'colombia', 'extras', 'tree']) await need(x); party = [lead, PAIR[lead], ...LINE.filter((w) => w !== lead && w !== PAIR[lead])]; n = [0, 0, 11, 25, 36, 43, 49][k]; if (k > 4) secret(false); const S = [null, [worlds.vegas, 8], [worlds.vegas, 8], [worlds.thailand, 11], [worlds.mexico, 8], [worlds.cruise, 6], [worlds.colombia, 5]][k], look = [0, 'night', 'night', 'beach', 'street', 'street', 'street'][k]; here = S[0].stops[S[1]]; all((m, i) => { stand(m, here, SLOTS[i]); wear(m, look); m.toy.act('idle'); }); planet.focus = focusTo = here.base + step(); stage.mood(['title', 'vegas', 'vegas', 'moon', 'dusk', 'gray', 'plan'][k], 0); stage.go('play', 0); if (k === 5) kit.gray.value = 1; ui.open(true); if (k === 6) for (let i = 0; i < 6; i++) { planet.bloom(i, worlds.colombia.stops[i].base, 0, 1.75); worlds.colombia.play.color?.(i, 1); }
      const a = party.slice(0, 2), b = party.slice(2); if (k === 1) { party = a; a.forEach((w, i) => stand(M[w], worlds.vegas.stops[0], TWO[i])); b.forEach((w, i) => { stand(M[w], worlds.vegas.stops[8], WAIT[i]); M[w].toy.act('dance'); }); here = worlds.vegas.stops[0]; planet.focus = focusTo = here.base + step(); }
      for (const f of STORY.slice(k)) await f({ a, b }); },
    // a patient robot that taps at the right moment, for the tests
    auto(pause = 0.35, bad = 0) { let miss = bad; robot = { pause, go() { const W = here && Object.values(worlds).find((w) => w.stops.includes(here)), nx = W && W.stops[W.stops.indexOf(here) + 1]; if (nx?.sway && planet.root.visible) { const D = (t) => Math.abs((nx.sway(t)[0] || 0) * (nx.calm ?? 1)), d = D(clock + LEAD + HOP), wide = Math.max(...[0, 0.4, 0.8, 1.2, 1.6, 2, 2.4, 2.8].map((x) => D(clock + x))); if (miss > 0 && wide > 0.5 ? d < 0.5 : d > 0.3) return; if (miss > 0 && d >= 0.5) miss--; } pressed({}); } }; },
  };
}
