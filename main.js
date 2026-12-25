// Loads the parts, runs the clock, and draws every word and button over the picture. The game itself is in game.js.
import { makeStage } from './stage.js'; import { makeKit } from './kit.js'; import { makePlanet } from './planet.js'; import { makeGame, NAME } from './game.js'; import { HIDE } from './cats.js';
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), later = (ms, v) => new Promise((r) => setTimeout(r, ms, v)), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const quiet = () => { const t0 = performance.now(); return { muted: false, fetchAll() {}, wake() {}, mute(v) { this.muted = v; }, music() {}, note() {}, sfx() {}, loop() {}, duck() {}, has: () => false, beat: () => { const c = ((performance.now() - t0) / 1000) * 2.1; return { bpm: 126, count: c, phase: c % 1, level: Math.exp(-(c % 1) * 4), name: '' }; } }; };      // the game also runs when no sound can be loaded
const COLOR = { justin: ['#14b8c4', '#fff'], cece: ['#ff4f8e', '#fff'], svetlana: ['#ffc93c', '#1c0b4a'], james: ['#8b4df0', '#fff'] }, LINE = ['cece', 'svetlana', 'james', 'justin'], FOUR = ['#ff4f8e', '#ffc93c', '#8b4df0', '#14b8c4'];
const FILES = [['vegas', 'Las Vegas'], ['beach', 'Thailand, the beach'], ['boat', 'Thailand, James'], ['moon', 'Thailand, full moon'], ['skulls', 'Mexico, the skeletons'], ['dinner', 'Mexico, dinner'], [null, 'The cruise'], [null, 'Colombia']], ASPECT = { vegas: 4 / 3, beach: 1, boat: 1080 / 588, moon: 1, skulls: 0.8, dinner: 1 };
const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

// ---- the parts
const { makeSound } = await Promise.race([import('./sound.js').catch(() => ({ makeSound: quiet })), later(8000, { makeSound: quiet })]), sound = makeSound(); sound.fetchAll();
let stage, game, tree, hurry = false; const canvas = $('c'), worlds = {}, S = (window.S = { errors: [], marks: [] }), mark = (n) => S.marks.push([n, Math.round(performance.now())]);
const files = Object.fromEntries(['toys', 'vegas', 'extras', 'thailand', 'mexico', 'cruise', 'colombia', 'tree'].map((f) => [f, import(`./${f}.js`)]));
// building in slices: a part says `await kit.rest()` now and then. While the game runs that waits for the next picture as soon as a few milliseconds are used up
const slice = { t: 0, ms: 1e9, wait: [] }, rest = (now) => (!now && performance.now() - slice.t < slice.ms ? undefined : slice.ms > 1e8 ? undefined : new Promise((ok) => slice.wait.push(ok)));
const parts = Object.fromEntries(['extras', 'thailand', 'mexico', 'cruise', 'colombia', 'tree'].map((n) => { const p = {}; p.promise = new Promise((ok) => (p.ok = ok)); return [n, p]; })), have = (n, v) => { parts[n].done = v; hurry = false; parts[n].ok(v); };
const part = async (file, make, ...a) => { const m = await files[file], t = performance.now(), o = await m[make](...a); (S.built ??= {})[file] = Math.round(performance.now() - t); return o; };

// ---- words over the picture
const go = (el, sec) => { clearTimeout(el.t); if (sec) el.t = setTimeout(() => { el.classList.add('out'); el.t = setTimeout(() => { el.hidden = true; el.classList.remove('out'); }, 380); }, sec * 1000 / fast); }, fast = clamp(+q.get('fast') || 1, 1, 12);
const spot = new (class { at(p) { const v = p.clone().project(stage.camera); return [(v.x * 0.5 + 0.5) * stage.width, (0.5 - v.y * 0.5) * stage.height]; } })();
let film = null;
const ui = {
  open(now) { $('dark').classList.add('gone'); if (!now) $('for').hidden = false; else ui.corner(); }, corner() { $('mem').hidden = false; $('snd').hidden = false; },
  choose(root, wave) {
    const box = $('who'), row = box.querySelector('div'); row.innerHTML = LINE.map((w) => `<button data-w="${w}" style="--c:${COLOR[w][0]};--k:${COLOR[w][1]}">${NAME[w]}</button>`).join(''); box.hidden = false;
    return new Promise((ok) => { const take = (w) => { sound.wake(); canvas.removeEventListener('click', touch); box.hidden = true; $('for').hidden = true; ui.corner(); canvas.focus({ preventScroll: true }); ok(w); };
      const touch = (e) => { if (performance.now() - (S.swiped || 0) < 400) return; let best = null, near = stage.height * 0.12; for (const w of LINE) { const p = root(w).position.clone(); p.y += 0.6; const [x, y] = spot.at(p), d = Math.hypot(e.clientX - x, e.clientY - y); if (d < near) { near = d; best = w; } } if (best) take(best); };
      row.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => take(b.dataset.w))); canvas.addEventListener('click', touch); S.choose = take; });
  },
  player(n, name, joined) { const w = LINE.find((k) => NAME[k] === name), p = document.createElement('p'); p.style.cssText = `--c:${COLOR[w][0]};--k:${COLOR[w][1]}`; p.innerHTML = `<i>P${n}</i>${name}${joined ? ' has joined' : ''}`; $('join').append(p); setTimeout(() => { p.classList.add('out'); setTimeout(() => p.remove(), 400); }, (joined ? 3000 : 2100) / fast); },
  players() { for (const p of $('join').children) { p.classList.add('out'); setTimeout(() => p.remove(), 300); } },
  world(n, name, line, kind = '') { const el = $('world'); el.className = 'over ' + kind; document.body.classList.toggle('low', !!kind); el.style.setProperty('--fit', Math.min(20, 88 / (name.length * 0.64)).toFixed(1) + 'vw'); el.innerHTML = `<small>World ${n}</small><h2 class="${kind === 'plan' ? '' : 'fat'}" style="font-family:var(--big);font-weight:400" aria-label="${esc(name)}">${[...name].map((c, i) => `<span aria-hidden="true" style="--i:${i}">${esc(c)}</span>`).join('')}</h2><p>${esc(line)}</p>`; el.hidden = false; go(el, 3.4); },
  say(text, sec = 3, kind = '') { const el = $('say'); clearTimeout(el.t); if (!text) { el.hidden = true; return; } el.className = 'over ' + (kind === 'dev' ? 'dev' : 'fat'); el.hidden = false; el.innerHTML = `<span>${esc(text)}</span>`; go(el, sec); },
  framed(fn) { S.reframe = fn; },
  hint(text) { if (text === 'photo') text = null; const el = $('hint'); el.innerHTML = text ? `<span>${esc(text)}</span>` : ''; },
  pop(text, p, kind = '') { const [x, y] = spot.at(p), el = document.createElement('div'); el.className = 'pop ' + kind; el.textContent = text; el.style.left = clamp(x, 70, innerWidth - 70) + 'px'; el.style.top = clamp(y - 60, 60, innerHeight) + 'px'; document.body.append(el); setTimeout(() => el.remove(), 1000); },
  oops(n) { ui.say(['Refreshing.', 'Works as intended.', 'Nobody loses in this game.', 'The fish say hello.', 'Again. Beautifully done.'][(n - 1) % 5], 1.6); },
  big(text, top) { const el = $('big'); el.classList.toggle('top', !!top); el.innerHTML = text.split(' ').map((w, i) => `<b style="--i:${i};--c:${['#ff4f8e', '#ffc93c', '#22d3dd'][i % 3]}">${esc(w)}</b>`).join(''); el.hidden = false; go(el, 2.3); },
  glitch() { const el = document.createElement('div'); el.id = 'glitch'; document.body.append(el); setTimeout(() => el.remove(), 520); },
  // the finder of the camera. Gives back where its frame is: x, y in the middle, w, h
  finder(aspect, show) {
    const W = innerWidth, H = innerHeight, top = 78, low = Math.min(150, H * 0.24), w = Math.min(W - 40, (H - top - low) * aspect, 900), h = w / aspect, y = top + (H - top - low) / 2, f = $('frame').style; f.left = (W - w) / 2 + 'px'; f.top = y - h / 2 + 'px'; f.width = w + 'px'; f.height = h + 'px';
    $('shot').style.top = Math.min(H - 92, y + h / 2 + (H - y - h / 2) / 2 - 42) + 'px'; if (show) $('finder').hidden = false; return { x: W / 2, y, w, h };
  },
  async blink(fn) { document.body.classList.add('shut'); await game.rest(0.19); fn(); await game.rest(0.07); document.body.classList.remove('shut'); },
  mem() { const el = $('mem'); el.querySelector('span').textContent = `${game.score.saved + 1} / 8`; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); sound.sfx('saved', { gain: 0.8 }); },
  async away(el) { const r = el.getBoundingClientRect(), m = $('mem').getBoundingClientRect(); el.classList.remove('in', 'side'); void el.offsetWidth; el.classList.add('away'); el.style.transform = `translate(${m.left + m.width / 2 - r.left - r.width / 2}px, ${m.top + m.height / 2 - r.top - r.height / 2}px) scale(.07) rotate(-12deg)`; await game.rest(0.42); ui.mem(); await game.rest(0.2); el.remove(); },
  // the toy picture, and then the real one
  async film(pic, key, words) {
    const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); const r = ui.finder(ASPECT[key]); $('finder').hidden = true; document.body.classList.remove('shut');
    film = key; const el = document.createElement('div'); el.className = 'film in'; el.style.cssText = `left:${r.x - r.w / 2 - 12}px;top:${r.y - r.h / 2 - 12}px;width:${r.w + 24}px`; el.innerHTML = `<div style="height:${r.h}px"></div><p>${esc(words)}</p>`; const img = new Image(); img.src = `art/${key}.webp`; img.alt = words; el.firstChild.append(pic, img); document.body.append(el); await game.wait(0.95); await img.decode?.().catch(() => {}); sound.sfx('develop'); el.classList.add('real'); await game.pause(4.2, 1.9); await ui.away(el); film = null;
  },
  async snap(key, words, { sticker, low, stay = 2.9, then } = {}) {
    const a = ASPECT[key], w = Math.min(innerWidth * 0.8, innerHeight * (low ? 0.27 : 0.44) * a, 620), h = w / a, el = document.createElement('div'); el.className = 'film side real'; el.style.cssText = `left:${(innerWidth - w) / 2 - 12}px;top:${low ? Math.min(innerHeight - h - 92, innerHeight * 0.6) : Math.max(66, innerHeight * 0.13)}px;width:${w + 24}px`; const img = new Image(); img.src = `art/${key}.webp`; img.alt = words; el.innerHTML = `<div style="height:${h}px"></div><p>${esc(words)}</p>${sticker ? `<span class="stick">${esc(sticker)}</span>` : ''}`; await img.decode?.().catch(() => {}); el.firstChild.append(img); document.body.append(el); await game.rest(stay); then?.(); await ui.away(el);
  },
  merry(score) { ui.hint(null); $('merry').hidden = false; $('snd').hidden = false; $('mem').hidden = true; fill(score); },
};

// ---- the card
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l2.900 6.100 6.700.8-4.900 4.600 1.300 6.600L12 17l-6 3.300 1.300-6.600L2.400 9.100l6.700-.8z"/></svg>';
function fill(s) {
  $('slots').innerHTML = FILES.map(([k, name]) => (k ? `<button data-k="${k}" aria-label="Look at ${esc(name)}"><span><img src="art/${k}.webp" alt="" loading="lazy"${k === 'boat' ? ' style="object-position:18% 50%"' : ''}></span><small>${esc(name)}</small></button>` : `<figure class="none"><span>+</span><small>${esc(name)}: empty slot</small></figure>`)).join('');
  $('run').innerHTML = [[s.hops, 'hops', '--c:var(--sea)'], [s.beat, 'on the beat', '--c:var(--grape)'], [s.splash, s.splash === 1 ? 'splash' : 'splashes', '--c:var(--pink)'], [`${s.cats}/3`, 'hidden cats', '--c:#e09a00']].map(([n, t, c]) => `<div style="${c}"><b>${n}</b>${t}</div>`).join('');
}
$('stars').innerHTML = [1, 2, 3, 4, 5].map((i) => `<button aria-label="${i} of 5">${STAR}</button>`).join('');
$('stars').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const n = [...$('stars').children].indexOf(b) + 1; [...$('stars').children].forEach((x, i) => setTimeout(() => { x.querySelector('svg').style.transitionDelay = '0s'; $('stars').classList.add('on'); }, i * 40)); sound.sfx('star'); $('rated').textContent = n === 5 ? '5 out of 5. Thank you, very honest of you.' : `You tapped ${n}. We counted 5. Small bug, great review.`; });
$('slots').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $('zoom').querySelector('img').src = `art/${b.dataset.k}.webp`; $('zoom').hidden = false; }); $('zoom').addEventListener('click', () => { $('zoom').hidden = true; });
$('just').addEventListener('click', () => { fill({ hops: 0, beat: 0, splash: 0, cats: 0 }); $('run').hidden = $('run').previousElementSibling.hidden = $('copy').hidden = true; $('card').classList.remove('down'); });
$('open').addEventListener('click', () => { sound.sfx('whoosh', { gain: 0.5 }); $('card').classList.remove('down'); $('card').scrollTop = 0; setTimeout(paint, 900); }); $('again').addEventListener('click', () => { location.reload(); });
let pic = null, pics = null;
async function paint() {                                                      // the picture for the chat: the ornament on the tree, the names and the run
  if (pic || !game) return; const s = game.score, c = tree.photo ? tree.photo(1080, 1350) : stage.photo(1080, 1350, { ...tree.shots.whole, land: null }), g = c.getContext('2d'), sh = g.createLinearGradient(0, 900, 0, 1350); sh.addColorStop(0, 'rgba(3,20,15,0)'); sh.addColorStop(0.35, 'rgba(3,20,15,.72)'); sh.addColorStop(1, 'rgba(3,20,15,.94)'); g.fillStyle = sh; g.fillRect(0, 900, 1080, 450);
  g.textAlign = 'center'; g.lineJoin = 'round'; const t = (x, y, size, color, font = '"Titan One"') => { g.font = `${size}px ${font}`; g.lineWidth = size * 0.2; g.strokeStyle = '#1c0b4a'; g.strokeText(x, 540, y); g.fillStyle = color; g.fillText(x, 540, y); };
  t('Party of Four', 1072, 128, '#ffe9b8'); g.font = '800 40px Figtree, sans-serif'; g.fillStyle = '#fff'; g.fillText('Merry Christmas, Justin & Cece', 540, 1140); g.font = '700 36px Figtree, sans-serif'; g.fillStyle = '#ffd98a'; g.fillText(`${s.hops} hops, ${s.beat} on the beat, ${s.splash} ${s.splash === 1 ? 'splash' : 'splashes'}, ${s.cats} of 3 cats`, 540, 1212); g.font = '600 32px Figtree, sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('Next: the cruise. Ships soon.', 540, 1276);
  pics = c; pic = await new Promise((ok) => c.toBlob(ok, 'image/png')); S.pic = c;
}
const NAMED = $('copy').textContent;
$('copy').addEventListener('click', async () => { const soon = pic ? Promise.resolve(pic) : paint().then(() => pic); let done = ''; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': pic || soon })]); done = 'Copied. Now paste it.'; } catch { await soon; try { const f = new File([pic], 'party-of-four.png', { type: 'image/png' }); if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); done = 'Sent.'; } } catch (e) { if (e.name === 'AbortError') return; } }
  if (!done) { pics.style.cssText = 'width:100%;border-radius:18px;margin-top:16px'; $('copy').after(pics); done = 'Hold the picture to save it'; } $('copy').textContent = done; setTimeout(() => { $('copy').textContent = NAMED; }, 2800); });

// ---- up, up, down, down, left, right, left, right: big heads. Only on the title screen
let code = '', from = null; const cheat = (d) => { if ($('who').hidden || !game) return; code = (code + d).slice(-8); if (code !== 'UUDDLRLR') return; const on = !S.bigHeads; S.bigHeads = on; for (const w of LINE) { S.toys[w].big(on ? 1.75 : 1); S.toys[w].act('cheer'); } sound.sfx('join'); ui.big(on ? 'Big head mode' : 'Normal heads', true); setTimeout(() => LINE.forEach((w) => S.toys[w].act('idle')), 1600); };
canvas.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; }); addEventListener('pointerup', (e) => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; from = null; if (Math.max(Math.abs(x), Math.abs(y)) > 26) { S.swiped = performance.now(); cheat(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'R' : 'L') : y > 0 ? 'D' : 'U'); } });
addEventListener('keydown', (e) => { const d = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R' }[e.code]; if (d) cheat(d); });

// ---- sound button
const ear = () => { $('snd').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="#fff"/>${sound.muted ? '<path d="M16 9.500l5 5M21 9.500l-5 5"/>' : '<path d="M15.500 9a4 4 0 0 1 0 6M18.200 6.500a8 8 0 0 1 0 11"/>'}</svg>`; $('snd').setAttribute('aria-label', sound.muted ? 'Sound on' : 'Sound off'); }; ear();
$('snd').addEventListener('click', (e) => { e.stopPropagation(); sound.mute(!sound.muted); ear(); canvas.focus({ preventScroll: true }); });

// ---- start
try {
  mark('start'); stage = S.stage = await makeStage(canvas); mark('stage'); const fit = () => { stage.size(innerWidth, innerHeight); if (!$('finder').hidden && S.reframe) S.reframe(); }; fit(); addEventListener('resize', fit); if (calm) stage.cam.sway = 0;
  await Promise.race([Promise.all(['40px "Titan One"', '700 20px Figtree', '700 20px "JetBrains Mono"'].map((f) => document.fonts.load(f, 'ABC'))), later(2500)]); mark('fonts');
  const kit = (S.kit = makeKit(stage)), planet = (S.planet = makePlanet(stage)); stage.scene.add(planet.root, kit.root); kit.rest = rest; Object.values(files).forEach((f) => f.catch(() => {}));
  const toys = (S.toys = await part('toys', 'makeToys', stage, kit)); for (const w in toys) stage.scene.add(toys[w].root);
  const need = (name) => { if (parts[name].done) return parts[name].done; hurry = true; return parts[name].promise; };
  game = S.game = makeGame({ stage, kit, planet, toys, worlds, need, sound, ui }); S.worlds = worlds; game.add('vegas', await part('vegas', 'makeVegas', stage, planet, kit)); stage.add(game.update); mark('built');

  // everything of the first picture once behind the black, so it does not stutter when it opens
  stage.refresh(); stage.go('title', 0); stage.step(0.001); await Promise.race([stage.renderer.compileAsync(stage.scene, stage.camera), later(6000)]); mark('compiled'); stage.draw(); mark('warm');

  // the rest grows while they already play: every world in small slices, a few milliseconds in every picture
  // peek: draws something once, one point small, before anybody sees it. Then the graphics card already knows it and nothing stutters when it comes into view
  const eye = new stage.THREE.PerspectiveCamera(60, 1, 0.1, 300); eye.position.set(0, 0, 40); eye.layers.set(5); stage.scene.traverse((o) => { if (o.isLight) o.layers.enable(5); });
  const peek = (root) => { const r = stage.renderer, was = []; root.traverse((o) => { was.push([o, o.visible, o.frustumCulled, o.layers.mask]); o.visible = true; o.frustumCulled = false; if (!o.isLight) o.layers.set(5); }); let up = []; for (let p = root.parent; p; p = p.parent) { up.push([p, p.visible]); p.visible = true; } const lone = !root.parent; if (lone) stage.scene.add(root);
    r.setScissorTest(true); r.setScissor(0, 0, 1, 1); r.setViewport(0, 0, 1, 1); r.autoClear = false; r.render(stage.scene, eye); r.autoClear = true; r.setScissorTest(false); r.setViewport(0, 0, stage.width, stage.height); if (lone) stage.scene.remove(root); for (const [p, v] of up) p.visible = v; for (const [o, v, f, l] of was) { o.visible = v; o.frustumCulled = f; o.layers.mask = l; } };
  const ready = async (root) => { S.step += '.'; await stage.renderer.compileAsync(root, stage.camera, stage.scene); await rest(1); const maps = new Set(); root.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) for (const k of ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'roughnessMap']) if (m[k]?.image) maps.add(m[k]); }); for (const t of maps) { stage.renderer.initTexture(t); await rest(); } await rest(1); peek(root); };
  const dress = async (look) => { for (const w of LINE) { S.step = `${look} ${w} `; await rest(1); const t = toys[w]; await t.prepare?.(look, rest); const was = game.M[w].look; t.wear(look); const c = stage.renderer.compileAsync(t.root, stage.camera, stage.scene); t.wear(was); await c; await rest(1); const now = game.M[w].look; t.wear(look); peek(t.root); t.wear(now); } };
  const world = async (name, make) => { S.step = `${name} `; const w = await part(name, make, stage, planet, kit); for (const x of [...(w.stops || []), ...(w.pieces || []), w.set].filter(Boolean)) await ready(x.root); game.add(name, w); stage.refresh(); have(name, w); };
  const grow = async () => {
    await dress('night'); const X = await files.extras, bring = async (o) => { for (const k in o) { const r = (k === 'cat' ? o.cat.tabby : o[k]).root; await ready(r); if (k !== 'cat') stage.scene.add(r); } game.bring(o); };
    for (const c of HIDE) { const tabby = await X.makeTabby(stage, kit), cat = { tabby, found: false }; cat.home = () => { planet.root.add(tabby.root); tabby.root.scale.setScalar(c.size || 1); tabby.act(c.act || 'sit'); }; await rest(1); await bring({ cat }); cat.item = planet.add(tabby.root, game.s0(c.world) + c.s, c.z, c.h, { cat }); cat.home(); }
    S.step = 'plane '; const plane = await X.makePlane(stage, kit); await rest(1); const clouds = X.makeClouds(stage, kit); await rest(1); const splash = X.makeSplash(stage, kit); plane.root.visible = false; clouds.show(0); await bring({ plane, clouds, splash }); have('extras', X);
    await world('thailand', 'makeThailand'); await dress('street'); await world('mexico', 'makeMexico'); await world('cruise', 'makeCruise'); await world('colombia', 'makeColombia'); await dress('xmas');
    S.step = 'tree '; tree = S.tree = await part('tree', 'makeTree', stage, planet, kit); await ready(tree.root); stage.scene.add(tree.root); game.bring({ tree }); stage.refresh(); have('tree', tree); mark('all');
  };

  // ---- the clock. On a slow phone the picture gets a little coarser instead of slower
  let last = 0, sum = 0, count = 0, sharp = stage.dpr; const hidden = () => document.hidden;
  const frame = (now) => { requestAnimationFrame(frame); const real = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (hidden() || q.has('step')) return; const covered = !$('card').classList.contains('down') && $('card').scrollTop > innerHeight * 0.25; if (covered) return; for (let i = 0; i < fast; i++) stage.step(Math.min(0.04, real)); stage.draw(); slice.t = performance.now(); slice.ms = hurry ? 60 : !$('who').hidden || film ? 14 : 5; const go = slice.wait; slice.wait = []; for (const f of go) f();
    sum += real; if (++count === 50) { const ms = (sum / count) * 1000; sum = count = 0; S.ms = ms; if (ms > 24 && stage.dpr > 1) stage.ratio(Math.max(1, stage.dpr - 0.25)); else if (ms < 18 && stage.dpr < sharp - 0.01 && (S.up = (S.up || 0) + 1) < 3) stage.ratio(Math.min(sharp, stage.dpr + 0.25)); } }; requestAnimationFrame(frame);
  S.run = (sec, dt = 1 / 60) => { for (let t = 0; t < sec; t += dt) stage.step(dt); stage.draw(); };
  canvas.addEventListener('pointerdown', (e) => { sound.wake?.(true); const p = { x: e.clientX, y: e.clientY }; if (!game.look(p)) game.pressed(p); }); canvas.addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('pointerup', () => sound.wake?.(true));
  addEventListener('keydown', (e) => { if (!['Space', 'Enter', 'ArrowRight', 'ArrowUp', 'KeyW', 'KeyD'].includes(e.code) || e.repeat || (e.target.closest?.('button') && e.code !== 'ArrowRight')) return; if (!$('card').classList.contains('down')) return; e.preventDefault(); game.pressed({ x: -1, y: -1 }); }); addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !calm) { stage.cam.mx = e.clientX / innerWidth - 0.5; stage.cam.my = e.clientY / innerHeight - 0.5; } });
  if (q.has('auto')) game.auto(+q.get('auto') || 0.3, +q.get('bad') || 0); S.ready = true; slice.t = performance.now(); slice.ms = 14; grow().catch((e) => { S.errors.push('grow: ' + (e.stack || e.message)); console.error(e); }); const start = +q.get('from') || 0; (start ? game.playFrom(start, q.get('lead') || 'justin') : game.play()).catch((e) => { S.errors.push(e.stack || e.message); console.error(e); });
} catch (e) { S.errors.push(e.stack || e.message); console.error(e); $('dark').classList.add('gone'); fill({ hops: 0, beat: 0, splash: 0, cats: 0 }); $('run').hidden = $('run').previousElementSibling.hidden = $('copy').hidden = true; $('card').classList.remove('down'); S.ready = true; }      // no 3D on this device: the card itself always opens
