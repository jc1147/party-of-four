// Everything you hear: nine loops, the fifty notes of the tune and the small sounds. All of it was made by tools/music.py out of nothing, no recordings.
//   const sound = makeSound(); sound.fetchAll();          at once, before anybody taps. Gives a promise: true when the start is ready
//   sound.wake();                                         inside the first tap, nothing can sound before that
//   sound.music('vegas', { fade: 0.8 }); sound.music(null) crossfades / stops. title and vegas share one clock: the groove slides in without losing a beat
//   sound.note(i);                                        note 0 to 49 of the tune, at once, on the instrument of its world. 49 is the big last C
//   sound.sfx('splash', { gain, rate, pan, delay });      sound.loop('boat', true, { gain, rate, pan }) and later sound.loop('boat', false). A rate on a sound with a tone in it (bloom) only moves in steps that stay in key
//   sound.duck(0.6, 1.5);                                 the music steps back by 60 percent for one and a half seconds
//   const b = sound.beat();                               every frame: { bpm, count, phase, level, name, bar, time }. Math.floor(b.count) % 4 === 0 is a first beat (mexico: % 2)
// Whoever plays taps the tune whenever they like, so nothing under it ever plays an E, an F or a B: every note fits at every moment.
// When there is no sound (muted, old browser, a file that never arrived) beat() keeps dancing to a clock, so the picture never stands still.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), RATE = 48000, SKEW = 1105 / RATE;

// loop: how long it is. Every file starts PRE before the loop and goes on a little past its end, so the seam falls between two equal moments.
// clock: loops with the same clock keep the beat when one melts into the other. own: except this one, it always begins with its own hit. kick: how the picture dances when there is no sound. from: where it starts the first time
const PRE = 0.1, SONGS = {
  title: { bpm: 126, loop: 30.476188, clock: 'house', kick: 0.35 }, vegas: { bpm: 126, loop: 30.476188, clock: 'house', kick: 1 }, drop: { bpm: 126, loop: 30.476188, clock: 'house', own: true, kick: 1, fade: 0.03 },
  thai: { bpm: 100, loop: 38.4, clock: 'island', kick: 0.75 }, moon: { bpm: 100, loop: 19.2, clock: 'island', kick: 0.3, fade: 2.2 }, mexico: { bpm: 112, loop: 17.142854, kick: 0.85, three: true },
  gray: { bpm: 120, loop: 8, kick: 0.6, fade: 0.05 }, plan: { bpm: 90, loop: 21.333333, kick: 0.25, fade: 1.6 }, home: { bpm: 72, loop: 56.666667, kick: 0.25, fade: 0.5, from: -1.35 },      // home begins with the "should" before its first bar
};
// files: one of them each time, never the same twice. vary: how much the pitch may wander. tone: it has a pitch of its own. duck: [how far the music steps back, seconds]
const SOUNDS = {
  hop: { files: ['hop1', 'hop2', 'hop3'], vary: 0.03 }, land: { files: ['land1', 'land2', 'land3'], vary: 0.06 }, tap: { vary: 0.05 }, perfect: { tone: true }, whoosh: { vary: 0.06 }, join: { tone: true, duck: [0.45, 0.9] }, cheer: { vary: 0.03 }, firework: { vary: 0.07, wide: 0.35 }, star: { tone: true }, poof: { vary: 0.05 },
  shutter: { duck: [0.5, 0.3] }, develop: { tone: true, duck: [0.35, 1.2] }, saved: { tone: true, duck: [0.3, 0.7] }, splash: { vary: 0.05 }, up: { vary: 0.05 }, plane: { loop: 4 }, loopy: { vary: 0.03 }, boat: { loop: 3 }, wave: { vary: 0.05 }, hit1: { vary: 0.05 }, hit2: { vary: 0.05 }, burst: { vary: 0.02, duck: [0.35, 1.2] },
  glitch: { duck: [1, 0.42] }, select: { tone: true }, toot: { duck: [0.4, 1] }, draw: { vary: 0.06 }, bloom: { tone: true }, rise: { tone: true }, clink: { vary: 0.03 }, meow: { vary: 0.05 },
};
// the chorus of Jingle Bells in half steps above C, world by world, and how each instrument lets go of its last note when the next one comes (seconds)
const E = 4, F = 5, G = 7, D = 2, C = 0, LINES = [[E, E, E, E, E, E, E, G, C, D, E], [F, F, F, F, F, E, E, E, E, D, D, E, D, G], [E, E, E, E, E, E, E, G, C, D, E], [F, F, F, F, F, E, E], [E, E, G, G, F, D, C]], LET = [0.5, 0.16, 0.05, 0.012, 1.1];
export const TUNE = LINES.flatMap((l, w) => l.map((half) => ({ world: w + 1, half })));
// moments inside the sounds, in seconds from their start, so that the picture can hit them
export const CUES = { firework: 0.62, wave: 0.78, rise: 3.5, join: 0.21, burst: 0.02, develop: 1.24, loopy: 0.47, up: 0.268, shutter: 0.074, saved: 0.23, bloom: 0.35 };
// what is loaded, in the order the story needs it. The first line has to be there before the first tap
const ORDER = ['title', 'vegas', 'drop', 'thai', 'moon', 'mexico', 'gray', 'plan', 'home'], CHAPTERS = [
  ['title', 'tap', 'hop1', 'hop2', 'hop3', 'land1', 'land2', 'land3', 'n1c', 'n1g', 'vegas'], ['join', 'perfect', 'whoosh', 'drop', 'firework', 'cheer', 'shutter', 'develop', 'saved', 'star', 'poof'],
  ['n2c', 'n2g', 'thai', 'splash', 'up', 'boat', 'wave', 'plane', 'loopy', 'moon'], ['n3c', 'n3g', 'mexico', 'hit1', 'hit2', 'burst'], ['glitch', 'gray', 'n4c', 'n4g', 'select', 'toot'], ['plan', 'n5c', 'n5g', 'draw', 'bloom'], ['end', 'rise', 'home', 'clink', 'meow']];

// An iPhone treats what a page plays like a ringtone: with the ring switch on silent you hear nothing. Two things move the sound to the channel that
// videos use: a silent clip on repeat beside it (works everywhere), and asking for a "playback" session (Safari ignores that inside a frame).
const PHONE = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function silence(rate) {
  const n = 2 * Math.round(rate / 2), b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), put = (at, w) => [...w].forEach((c, i) => (b[at + i] = c.charCodeAt(0)));
  put(0, 'RIFF'); v.setUint32(4, 36 + n, true); put(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); put(36, 'data'); v.setUint32(40, n, true);
  let t = ''; for (let i = 0; i < b.length; i += 4096) t += String.fromCharCode(...b.subarray(i, i + 4096)); return 'data:audio/wav;base64,' + btoa(t);
}

export function makeSound({ base = './snd/' } = {}) {
  const AC = window.AudioContext || window.webkitAudioContext, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let ctx = null, out = null, band = null, back = null, fx = null, lead = null, ear = null, clip = null, quiet = false, woke = -99, gone = 0, left = document.hidden ? performance.now() : 0;
  let song = null, live = null, voices = [];                               // song: what should be playing, by the clock. live: what really is. voices: the notes of the tune that still ring
  const bytes = {}, ready_ = {}, buffers = {}, loops = {}, last = {}, on = () => !!ctx && ctx.state === 'running';
  // seconds that somebody was looking at the page: time stands still while it is hidden, like the picture does
  const clock = () => ((left || performance.now()) - gone) / 1000;

  // ---- loading: files come in the order of the story and are unpacked before the first tap, without an audio device
  const get = (f) => (bytes[f] ??= fetch(`${base}${f}.mp3`).then((r) => { if (!r.ok) throw new Error(f); return r.arrayBuffer(); }));
  const bench = () => { if (ctx && (ctx.sampleRate === RATE || !OAC)) return ctx; try { return new OAC(2, 1, RATE); } catch { return new OAC(2, 1, 44100); } };          // a place to unpack without a loudspeaker
  const unpack = (data) => new Promise((ok, no) => { const p = bench().decodeAudioData(data, ok, no); p?.then?.(ok, no); });
  function measure(b, long) {                                              // some phones leave the packer's 23 milliseconds of nothing at the front: step over them
    const r = b.sampleRate; if (!long) { let i = 0; const n = Math.min(b.length, Math.round(0.03 * r)), all = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c)); while (i < n && all.every((d) => Math.abs(d[i]) < 0.0015)) i++; b.skew = Math.max(0, i / r - 0.001); return b; }
    b.skew = b.duration > PRE + long + 0.3 + 0.012 ? SKEW : 0; const a = Math.round((PRE + b.skew) * r), n = Math.round(long * r), x = Math.min(Math.round(0.22 * r), b.length - a - n - 1); if (x < 2) return b;
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < x; i++) { const w = i / x; d[a + i] = d[a + n + i] * (1 - w) + d[a + i] * w; } } return b;            // MP3 changes every moment a little, so the end of a loop slides into its beginning
  }
  function load(f) {                                                       // the packed file stays, the unpacked one may be thrown away and made again
    return (ready_[f] ??= get(f).then((d) => unpack(d.slice(0))).then((b) => { buffers[f] = measure(b, SONGS[f]?.loop ?? SOUNDS[f]?.loop); begin(); keepLoops(); return b; }).catch(() => { delete ready_[f]; delete bytes[f]; return null; }));
  }
  const forget = (f) => { if (buffers[f] && live?.name !== f && song?.name !== f) { delete buffers[f]; delete ready_[f]; } };
  // a phone has little memory: only the piece that plays and the one after it wait unpacked. The festival goes title, vegas, drop, vegas again, and then on
  const coming = () => (!song ? null : song.name === 'drop' ? 'vegas' : song.name === 'vegas' && dropped ? 'thai' : ORDER[ORDER.indexOf(song.name) + 1]);
  const near = () => { if (!song) return; const after = coming(); for (const f of ORDER) if (f !== song.name && f !== after) forget(f); if (after) load(after); };
  let opened = null, allIn = null, dropped = false, tell; const ready = new Promise((ok) => (tell = ok));
  function fetchAll() {
    if (opened) return ready; if (!OAC) { tell(false); return (opened = ready); }
    opened = Promise.all(CHAPTERS[0].map(load)); opened.then((l) => tell(l.every(Boolean))); setTimeout(() => tell(false), 9000);       // a slow network must not lock the door
    allIn = (async () => { let good = (await opened).every(Boolean); for (const c of CHAPTERS.slice(1)) good = (await Promise.all(c.map((f) => (SONGS[f] ? get(f).then(() => { if (f === coming()) load(f); return true; }, () => { delete bytes[f]; return false; }) : load(f))))).every(Boolean) && good; return good; })(); return ready;
  }

  // ---- waking up: only ever from a tap
  function carry() {
    if (!PHONE || quiet || !ctx) return;
    if (!clip) { clip = document.createElement('audio'); clip.loop = true; clip.preload = 'auto'; clip.disableRemotePlayback = true; clip.setAttribute('playsinline', ''); clip.setAttribute('x-webkit-airplay', 'deny'); clip.src = silence(ctx.sampleRate); }
    if (clip.paused) clip.play()?.catch(() => {});
  }
  const rouse = () => { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed' && !document.hidden) ctx.resume()?.then?.(settle, () => {}); };
  function wake() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* an older browser */ }
    if (!ctx) {
      if (!AC) return false;
      try { ctx = PHONE ? new AC() : new AC({ sampleRate: RATE, latencyHint: 'interactive' }); } catch { try { ctx = new AC(); } catch { return false; } }
      const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
      // the very end: untouched below 0.85, round above it, so ten things at once never crackle
      const soft = ctx.createWaveShaper(), c = new Float32Array(4097); for (let i = 0; i < c.length; i++) { const x = (i / 2048 - 1) * 2.5, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.85 ? a : 0.85 + 0.13 * Math.tanh((a - 0.85) / 0.13)); }
      soft.curve = c; soft.connect(ctx.destination); out = g(quiet ? 0 : 1, soft); const half = g(1 / 2.5, out);
      ear = ctx.createAnalyser(); ear.fftSize = 1024; ear.smoothingTimeConstant = 0.35; ear.minDecibels = -92; ear.maxDecibels = -14; back = g(1, half); band = g(1, back); band.connect(ear); fx = g(1, half); lead = g(1, half);
      // the festival has walls: what the first instrument plays comes back three sixteenths later, a little darker each time
      const send = g(0.34), wait = ctx.createDelay(1), dark = ctx.createBiquadFilter(), again = g(0.42); wait.delayTime.value = 0.75 * 60 / 126; dark.type = 'lowpass'; dark.frequency.value = 2600; send.connect(wait); wait.connect(dark); dark.connect(again); again.connect(wait); dark.connect(half); lead.echo = send;
      ctx.addEventListener?.('statechange', () => { if (ctx.state === 'running') settle(); });
    }
    woke = clock(); carry(); rouse(); begin(); keepLoops(); setTimeout(rouse, 300); setTimeout(rouse, 1200); return true;
  }
  // a call, a locked screen or another app can stop the sound: rest while the page is hidden, start again on return or on the next touch
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { left ||= performance.now(); clip?.pause(); if (ctx) ctx.suspend()?.catch?.(() => {}); }
    else { if (left) { gone += performance.now() - left; left = 0; } if (ctx) { carry(); rouse(); } }
  });
  for (const e of ['pointerup', 'touchend', 'click']) addEventListener(e, () => { if (ctx) { carry(); rouse(); } }, { capture: true, passive: true });

  // ---- music
  const round = (t, l) => ((t % l) + l) % l, place = (s) => s.from + clock() - s.start;      // where the piece is by the clock. It just counts on, round() folds it into the loop
  function stop(v, fade = 0.05, t = ctx.currentTime) { try { const g = v.gain.gain, now = g.value; g.cancelScheduledValues(t); g.setValueAtTime(now, t); g.linearRampToValueAtTime(0, t + fade); v.src.stop(t + fade + 0.02); } catch { /* it had already ended */ } }
  function begin() {                                                        // start what should be playing, at the moment it should be at
    if (!song || !ctx || live?.song === song || !buffers[song.name]) return;
    const m = SONGS[song.name], b = buffers[song.name], late = clock() - song.start, t = ctx.currentTime + Math.max(0, -late), at = round(song.from + Math.max(0, late), m.loop), src = ctx.createBufferSource(), gain = ctx.createGain(), f = song.fresh && late > 0.25 ? Math.max(0.25, song.fade) : song.fade;
    src.buffer = b; src.loop = true; src.loopStart = PRE + b.skew; src.loopEnd = src.loopStart + m.loop; song.fresh = false;
    if (f > 0) { gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(song.gain * 0.72, t + f * 0.5); gain.gain.linearRampToValueAtTime(song.gain, t + f); } else gain.gain.value = song.gain;
    src.connect(gain); gain.connect(band); src.start(t, src.loopStart + at); if (live) stop(live, Math.max(0.03, song.out), t); live = { song, name: song.name, src, gain, t0: t - at };
  }
  function settle() {                                                       // after a pause: if the sound has fallen behind the picture, pick it up again at the right place
    keepLoops(); if (!song) return; if (!live || live.song !== song) return begin(); const l = SONGS[song.name].loop, d = Math.abs(round(ctx.currentTime - live.t0, l) - round(place(song), l));
    if (d > 0.12 && d < l - 0.12) { stop(live, 0.02); live = null; song.fade = Math.max(song.fade, 0.05); begin(); }
  }
  /** name or null. fade: seconds in and out, gain: 1 is the normal level, delay: seconds from now. The same name again changes nothing */
  function music(name, { fade, gain = 1, delay = 0 } = {}) {
    const m = SONGS[name]; fade ??= m?.fade ?? 0.9; if (!m) { song = null; if (live) { stop(live, Math.max(fade, 0.05)); live = null; } return; }
    if (song?.name === name) { if (gain !== song.gain) { song.gain = gain; live?.gain.gain.setTargetAtTime(gain, ctx.currentTime, 0.2); } return; }
    const old = song, same = old && !delay && m.clock && !m.own && SONGS[old.name].clock === m.clock; if (name === 'drop') dropped = true; if (!old && back) { back.gain.cancelScheduledValues(ctx.currentTime); back.gain.setTargetAtTime(1, ctx.currentTime, 0.05); }          // out of silence: nothing is left to step back for
    song = { name, start: clock() + delay, from: same ? place(old) : m.from ?? 0, fade, out: Math.max(fade, 0.06), gain, fresh: true }; load(name).then(begin); begin();
    const now = song; setTimeout(() => { if (song === now) near(); }, Math.max(2500, (fade + delay) * 1000 + 1500));
  }

  // ---- the tune
  const free = () => ctx && (on() || clock() - woke < 1.5);
  function play(b, { rate = 1, gain = 1, pan = 0, delay = 0, to = fx } = {}) {
    const src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + Math.max(0, delay); src.buffer = b; src.playbackRate.value = rate; g.gain.value = gain; src.connect(g);
    if (pan && ctx.createStereoPanner) { const w = ctx.createStereoPanner(); w.pan.value = clamp(pan, -1, 1); g.connect(w); w.connect(to); } else g.connect(to); src.start(t, b.skew || 0); return { src, g, t };
  }
  /** note 0 to 49, right now. Returns { world, half } so the picture can answer it */
  function note(i, { gain = 1 } = {}) {
    const n = TUNE[i]; if (!n || !free()) return n ?? null; const w = n.world, t = ctx.currentTime, let_ = (sec) => { for (const v of voices) { try { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, sec / 3); v.src.stop(t + sec * 2); } catch { /* it is over */ } } voices = []; };
    if (i === TUNE.length - 1) { let_(0.6); if (buffers.end) { duck(0.8, 3.5); play(buffers.end, { gain, to: lead }); return n; } load('end'); }
    let_(LET[w - 1]); const high = n.half > 3, b = buffers[`n${w}${high ? 'g' : 'c'}`], v = gain * (0.97 + 0.06 * Math.random());
    if (b) { const p = play(b, { rate: 2 ** ((n.half - (high ? 7 : 0)) / 12), gain: v, to: lead }); if (w === 1) p.g.connect(lead.echo); voices.push(p); return n; }
    load(`n${w}c`); load(`n${w}g`); const src = ctx.createOscillator(), g = ctx.createGain(); src.type = 'triangle'; src.frequency.value = 523.25 * 2 ** (n.half / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.4 * v, t + 0.006); g.gain.setTargetAtTime(0, t + 0.01, 0.16); src.connect(g); g.connect(lead); src.start(t); src.stop(t + 1.2); voices.push({ src, g }); return n;       // the sample is still on its way: a plain tone, so that every tap is answered
  }

  // ---- small sounds
  const chance = (k) => (Math.random() * 2 - 1) * k, inKey = (r) => { const h = 12 * Math.log2(r); return 2 ** ([-12, -5, 0, 7, 12].reduce((a, b) => (Math.abs(b - h) < Math.abs(a - h) ? b : a)) / 12); };        // C, G and D moved by a fifth or an octave still fit everything
  function voice(name, { gain = 1, rate = 1, pan = 0, delay = 0 } = {}) {
    const s = SOUNDS[name]; if (!s || !free()) return null; const l = s.files ?? [name]; let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === last[name]) i = (i + 1) % l.length; last[name] = i;
    const b = buffers[l[i]]; if (!b) { load(l[i]); return null; } const v = play(b, { rate: s.tone ? inKey(rate) : rate * (1 + chance(s.vary ?? 0)), gain: gain * (1 + chance(s.vary ? 0.09 : 0)), pan: pan + chance(s.wide ?? 0), delay }); if (s.duck) duck(s.duck[0] * clamp(gain), s.duck[1], delay); return v;
  }
  /** plays once. Returns { stop(fade) } */
  function sfx(name, o) { const v = SOUNDS[name]?.loop ? null : voice(name, o); return { stop(fade = 0.05) { if (!v) return; const t = ctx.currentTime; v.g.gain.setTargetAtTime(0, t, fade / 3); try { v.src.stop(t + fade * 2); } catch { /* over */ } } }; }
  function keepLoops() {
    for (const k in loops) {
      const l = loops[k], b = buffers[k]; if (l.on && !l.v && b && free()) { l.v = {}; const src = (l.v.src = ctx.createBufferSource()), g = (l.v.g = ctx.createGain()), w = (l.v.w = ctx.createStereoPanner?.()); src.buffer = b; src.loop = true; src.loopStart = PRE + b.skew; src.loopEnd = src.loopStart + SOUNDS[k].loop; g.gain.value = 0; src.connect(g); if (w) { g.connect(w); w.connect(fx); } else g.connect(fx); src.start(ctx.currentTime, src.loopStart); }
      if (l.on && l.v) { const t = ctx.currentTime; l.v.g.gain.setTargetAtTime(l.gain, t, 0.12); l.v.src.playbackRate.setTargetAtTime(l.rate, t, 0.1); l.v.w?.pan.setTargetAtTime(clamp(l.pan, -1, 1), t, 0.1); }
      else if (!l.on && l.v) { l.v.g.gain.setTargetAtTime(0, ctx.currentTime, 0.14); try { l.v.src.stop(ctx.currentTime + 0.9); } catch { /* over */ } l.v = null; }
    }
  }
  /** plane and boat: loop('boat', true, { gain, rate, pan }) starts it or changes it while it runs, loop('boat', false) lets it fade */
  function loop(name, yes, { gain = 1, rate = 1, pan = 0 } = {}) { if (!SOUNDS[name]?.loop) return; const l = (loops[name] ??= { v: null }), same = l.on === !!yes && l.gain === gain && l.rate === rate && l.pan === pan; Object.assign(l, { on: !!yes, gain, rate, pan }); if (yes && !buffers[name]) load(name); if (!same) keepLoops(); }
  /** the music steps back: amount 0 to 1 (1 is silence), for sec seconds */
  function duck(amount = 0.5, sec = 1, delay = 0) { if (!back) return; const d = back.gain, t = ctx.currentTime + Math.max(0, delay); d.cancelScheduledValues(t); d.setTargetAtTime(1 - clamp(amount), t, 0.03); d.setTargetAtTime(1, t + Math.max(0.05, sec), 0.2); }

  // ---- the beat, for the picture
  const bins = new Uint8Array(512), out_ = { bpm: 126, count: 0, phase: 0, level: 0, name: null, bar: 0, time: 0, live: false }; let seen = -1, heard = null, top = 0.35, level = 0, idle = { at: 0, count: 0 };
  function beat() {
    const now = clock(), dt = clamp(now - seen, 0.001, 0.1), b = out_; if (now - seen < 0.004 && heard === song) return b; seen = now; heard = song;           // asked twice in one frame: the same answer
    const playing = !!song && live?.song === song && on(); b.live = playing && !quiet; b.name = song?.name ?? null;
    if (!song) { b.count = idle.count + ((now - idle.at) * b.bpm) / 60; b.phase = b.count % 1; level *= Math.exp(-dt * 5); b.level = level; return b; }       // between two pieces the last beat goes on, quietly
    const m = SONGS[song.name]; let t = place(song);
    if (playing) { const slip = round(ctx.currentTime - live.t0 - clamp(ctx.outputLatency || ctx.baseLatency || 0, 0, 0.3) - t + m.loop / 2, m.loop) - m.loop / 2; if (Math.abs(slip) < 0.4) t += slip; }      // what the ear hears now, not what the machine is preparing
    const beats = (t * m.bpm) / 60, n = Math.floor(beats), ph = beats - n; b.time = t; b.bpm = m.bpm; b.count = beats; b.phase = ph; b.bar = Math.floor(beats / (m.three ? 2 : 4)); idle = { at: now, count: Math.max(0, beats) };
    const drum = m.kick * Math.exp(-ph * (m.kick > 0.7 ? 5 : 3)) * (m.kick > 0.9 || n % 2 === 0 ? 1 : 0.7); let want = 0.12 + 0.8 * drum;                          // a drummer made of arithmetic
    if (playing) { ear.getByteFrequencyData(bins); const hz = ctx.sampleRate / 1024, sum = (lo, hi) => { let s = 0; const a = Math.max(1, Math.round(lo / hz)), z = Math.round(hi / hz); for (let k = a; k < z; k++) s += bins[k]; return s / ((z - a) * 255); }; const e = 0.55 * sum(40, 220) + 0.3 * sum(220, 1400) + 0.15 * sum(3000, 9000); top = Math.max(e, top - dt * 0.03, 0.18); want = 0.55 * want + 0.45 * clamp(e / top) ** 1.6 * (0.4 + 0.6 * m.kick); }
    level = want > level ? level + (want - level) * (1 - Math.exp(-dt * 50)) : Math.max(want, level - dt * 3.8); b.level = clamp(level); return b;
  }

  function mute(v = true) { quiet = !!v; if (out) out.gain.setTargetAtTime(quiet ? 0 : 1, ctx.currentTime, 0.04); if (quiet) clip?.pause(); else if (ctx) { carry(); rouse(); } return quiet; }
  return { fetchAll, wake, ready, get all() { return allIn; }, music, note, sfx, loop, duck, beat, mute, get muted() { return quiet; }, /** true when somebody can really hear something */ has: () => on() && !quiet, get playing() { return song?.name ?? null; }, tune: TUNE, cues: CUES, get context() { return ctx; }, get loaded() { return Object.keys(buffers); } };
}
