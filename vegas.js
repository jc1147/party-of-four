// World 1: Las Vegas at night, and the festival where the four spent their first time together.
// Hot pink, electric cyan, violet, warm bulb gold. Everything that shines shares one finish (neon) and one clock, so a stop or a building is one single mesh.
import { R } from './stage.js';
const TAU = Math.PI * 2, PINK = '#ff2a8a', CYAN = '#1fd2ff', VIOLET = '#8a3cff', GOLD = '#ffbf45', CREAM = '#fff0d2', PLUM = '#2f1470', INK = '#180b40';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, LIE = [Math.PI / 2, 0, 0], UP = [-Math.PI / 2, 0, 0];

// ---- lettering: a word is painted in the card's font, its outline is traced (marching squares), and then it can be cut out of thick material like any other shape
const SIDES = ['', 'LB', 'BR', 'LR', 'RT', 'RTLB', 'BT', 'LT', 'TL', 'TB', 'TLBR', 'TR', 'RL', 'RB', 'BL', ''];
function trace(c) {                                                          // closed loops of points in pixels
  const W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, v = (x, y) => d[(y * W + x) * 4 + 3] / 255, inside = new Uint8Array(W * H), next = new Map(), spot = new Map(), loops = [];
  for (let i = 0; i < inside.length; i++) inside[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  const side = { T: (x, y) => [(y * W + x) * 2, x, y, 1, 0], B: (x, y) => [((y + 1) * W + x) * 2, x, y + 1, 1, 0], L: (x, y) => [(y * W + x) * 2 + 1, x, y, 0, 1], R: (x, y) => [(y * W + x + 1) * 2 + 1, x + 1, y, 0, 1] };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const i = y * W + x, k = SIDES[inside[i] * 8 + inside[i + 1] * 4 + inside[i + W + 1] * 2 + inside[i + W]];
    for (let j = 0; j < k.length; j += 2) { const [a, ax, ay, dx, dy] = side[k[j]](x, y), p = v(ax, ay), q = v(ax + dx, ay + dy), t = clamp((0.5 - p) / (q - p || 1)); next.set(a, side[k[j + 1]](x, y)[0]); spot.set(a, [ax + dx * t, ay + dy * t]); }
  }
  while (next.size) { const loop = []; let k = next.keys().next().value; while (next.has(k)) { loop.push(spot.get(k)); const n = next.get(k); next.delete(k); k = n; } if (loop.length > 12) loops.push(loop); }
  return loops;
}
function thin(L, e) {                                                        // fewer points for the same line
  const part = (a, b) => { const [x0, y0] = L[a], [x1, y1] = L[b], l = Math.hypot(x1 - x0, y1 - y0) || 1; let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const q = Math.abs((x1 - x0) * (y0 - L[i][1]) - (x0 - L[i][0]) * (y1 - y0)) / l; if (q > m) { m = q; k = i; } } return m > e ? [...part(a, k), ...part(k, b)] : [L[a]]; };
  const h = L.length >> 1; return [...part(0, h), ...part(h, L.length - 1)];
}
const even = (pts, n) => {                                                   // n points with equal steps along a closed line
  const L = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }), all = L.reduce((a, b) => a + b, 0), out = []; let i = 0, gone = 0;
  for (let k = 0; k < n; k++) { const want = (k / n) * all; while (gone + L[i] < want) gone += L[i++]; const t = (want - gone) / L[i], p = pts[i], q = pts[(i + 1) % pts.length]; out.push([mix(p[0], q[0], t), mix(p[1], q[1], t)]); } return out;
};

// is a light on right now? k: its moment (-1 steady, 0..1 a light that runs, 2..3 comes on, flickering, when the switch gets there)
const LIGHT = `uniform float uT, uB, uOn, uFlash, uSpeed;
  float lightOn(float k) { if (k >= 2.0) { float m = floor((k - 2.0) * 200.0 + 0.5) / 200.0; return smoothstep(m, m + 0.05, uOn) * (uOn < 0.999 ? 0.35 + 0.65 * step(0.32, fract(sin(floor(uT * 17.0) * 7.13 + m * 91.7) * 4375.85)) : 1.0); }
    return uOn * (k < 0.0 ? 1.0 : 0.14 + 1.1 * smoothstep(0.32, 0.06, abs(fract(k - uT * uSpeed) - 0.5))); }`;

export async function makeVegas(stage, planet, kit) {
  const { THREE } = stage, { rbox, ball, pill, lathe, drum, cone, ring, tube, cut, star, heart } = kit, roll = kit.dice(77), V = new THREE.Vector3(), O = new THREE.Object3D();
  const T = { value: 0 }, B = { value: 0 }, N = { value: 0 }, HOP = { value: 0.1 }, WILD = { value: 0 }, jobs = [], stops = [], pieces = [];
  const every = (s, f) => jobs.push({ s, f }), pick = (a) => a[(roll() * a.length) | 0], group = (...m) => { const g = new THREE.Group(); g.add(...m); return g; };
  const add = (root, s, z, more = {}) => { const p = { root, s, z, h: 0, ...more }; pieces.push(p); return p; };
  const ground = (x, z, h = 0, z0 = 0) => { const a = x / R, r = Math.sqrt(R * R - z * z) + h; return [Math.sin(a) * r, Math.cos(a) * r - Math.sqrt(R * R - z0 * z0), z - z0]; };     // a place on the ball for a piece whose own origin is at (0, z0)

  await kit.rest?.();
  // ---- colours that run from one to the other
  const fade = (a, b, f) => { const A = new THREE.Color(a), Z = new THREE.Color(b), C = new THREE.Color(); return (...p) => C.lerpColors(A, Z, clamp(f(...p))); };

  await kit.rest?.();
  // ---- the finish for everything that shines: a toy surface that also gives off light.
  // Every piece carries a tag [strength, moment]: strength 0 is plain paint, over 1 is a neon tube with a hot core. moment -1 steady, 0..1 a light that runs, 2..3 comes on when the switch (u.on) gets there
  const tag = (g, m, w) => { const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 2), v = (f, i) => (typeof f === 'function' ? f(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)) : f); for (let i = 0; i < p.count; i++) { a[i * 2] = v(m, i); a[i * 2 + 1] = v(w, i); } g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); return g; };
  const P = (g, c, p, r, s, m = 0, w = -1) => kit.piece(tag(g, m, w), c, p, r, s), L = (g, c, p, r, s, m = 1, w = -1) => P(g, c, p, r, s, m, w);
  const neon = (look = {}) => {
    const u = { on: { value: 1 }, flash: { value: 0 }, speed: { value: 1 } }, m = kit.edge(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, ...look }), 1, (s) => {
      Object.assign(s.uniforms, { uT: T, uB: B, uOn: u.on, uFlash: u.flash, uSpeed: u.speed });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTag;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTag = uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTag;' + LIGHT).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vTag.x > 0.001) { float on = lightOn(vTag.y), f = saturate(dot(normal, normalize(vViewPosition))), hot = max(0.0, vTag.x - 1.0), own = min(vTag.x, 1.0);
          totalEmissiveRadiance += diffuseColor.rgb * ((own + hot * 0.8) * on * (0.85 + 0.3 * uB) + vTag.x * uFlash * 1.5) + vec3(1.0, 0.94, 0.88) * hot * 2.2 * f * f * f * f * on; diffuseColor.rgb *= 1.0 - 0.6 * own; }`);
    }); m.userData.u = u; return m;
  };
  // the shine around lights: one more mesh per thing. A card that always faces you { at, r, c }, a band along a neon tube { line, r, c, closed }, a pool on the ground { at, flat: [half width, half depth], c }. k: strength, f: how much it answers a flash, w: its moment
  const auraMats = new Map(), aura = (list, u) => {
    const p = [], q = [], o = [], c = [], h = [], I = [], C = new THREE.Color(); let n = 0; const put = (at, uv, off, how) => { p.push(...at); q.push(...uv); o.push(...off); c.push(C.r, C.g, C.b); h.push(...how); n++; };
    for (const a of list) {
      C.set(a.c).convertLinearToSRGB(); const how = (t) => [typeof a.w === 'function' ? a.w(t) : a.w ?? -1, a.k ?? 0.6, a.f ?? 0];
      if (a.line) { const L = a.line, N = L.length, m = a.closed ? N + 1 : N; for (let i = 0; i < m; i++) { const [x, y, z = 0] = L[i % N], A = a.closed ? L[(i - 2 + N) % N] : L[Math.max(0, i - 1)], Z = a.closed ? L[(i + 2) % N] : L[Math.min(N - 1, i + 1)], l = Math.hypot(Z[0] - A[0], Z[1] - A[1]) || 1, nx = (-(Z[1] - A[1]) / l) * a.r, ny = ((Z[0] - A[0]) / l) * a.r; for (const g of [-1, 1]) put([x + nx * g, y + ny * g, z], [g, 0], [0, 0], how(i / N)); if (i) I.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2); } }
      else { const s = n; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(a.flat ? [a.at[0] + x * a.flat[0], a.at[1], a.at[2] - y * a.flat[1]] : a.at, [x, y], a.flat ? [0, 0] : [x * a.r, y * a.r], how(0)); I.push(s, s + 1, s + 2, s + 1, s + 3, s + 2); }
    }
    const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', p, 3], ['uv', q, 2], ['off', o, 2], ['tone', c, 3], ['how', h, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); g.setIndex(I); g.computeBoundingSphere(); g.boundingSphere.radius += 1;
    if (!auraMats.has(u)) auraMats.set(u, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: T, uB: B, uOn: u.on, uFlash: u.flash, uSpeed: u.speed },
      vertexShader: 'attribute vec2 off; attribute vec3 tone, how; varying vec2 q; varying vec3 c;' + LIGHT + ' void main() { q = uv; c = tone * (how.y * lightOn(how.x) * (0.85 + 0.3 * uB) + how.z * uFlash); vec4 m = modelViewMatrix * vec4(position, 1.0); m.xy += off; m.xyz *= 1.0 - 0.09 / length(m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec2 q; varying vec3 c; void main() { float d = 1.0 - min(1.0, length(q)); gl_FragColor = vec4(c * d * d * (0.55 + 0.75 * d * d), 1.0); }' }));
    const m = new THREE.Mesh(g, auraMats.get(u)); m.renderOrder = 2; return m;
  };
  const common = neon(), put = (g, p, r) => g.map((q) => kit.at(q, p, r)), pile = (list) => list.flat(9).filter(Boolean);
  const mesh = (list, mat = common, shadow = false, shine = []) => {         // melts pieces into one mesh. Every bulb among them brings its own shine
    const all = pile(list), m = new THREE.Mesh(kit.join(all), mat), cards = pile(shine); m.castShadow = m.receiveShadow = shadow;
    for (const g of all) if (g.userData.shine) { const a = g.attributes.position, c = [0, 0, 0]; for (let i = 0; i < a.count; i++) { c[0] += a.getX(i); c[1] += a.getY(i); c[2] += a.getZ(i); } cards.push({ at: c.map((v) => v / a.count), ...g.userData.shine }); }
    if (cards.length) m.add(aura(cards, mat.userData.u)); return m;
  };
  const soft = (color, w, d) => new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: kit.dot, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  const bulb = (r, c, p, w = -1, { halo = c, m = 1.3, k = 0.62, size = 3.6 } = {}) => { const g = L(ball(r, 7, 5), c, p, [0, 0, 0], 1, m, w); g.userData.shine = { r: r * size, c: halo, w, k }; return g; };
  const bulbs = (pts, r, f, o) => pts.map(([x, y, z = 0], i) => { const [c, w] = f(i); return bulb(r, c, [x, y, z], w, o); });
  const helix = (r, y0, y1, turns, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * turns * TAU; return [Math.sin(a) * r, mix(y0, y1, t), Math.cos(a) * r]; });
  const FAIRY = [PINK, GOLD, CYAN, '#5dff9b', '#ff5a3c'];
  const string = (a, b, sag, n) => { const at = (t) => [mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * 4 * t * (1 - t), mix(a[2] || 0, b[2] || 0, t)]; return [P(tube([0, 0.25, 0.5, 0.75, 1].map(at), 0.011, 14, 4), '#1d0f45'), bulbs(Array.from({ length: n }, (_, i) => at((i + 0.5) / n)).map(([x, y, z]) => [x, y - 0.03, z]), 0.045, (i) => [FAIRY[i % 5], (i % 3) / 3])]; };       // a string of Christmas lights

  // ================================================================ the stops
  function stop(s, h, w, colour, list, { look, pool = 0.42, hard = 1, shine = [] } = {}) {
    const mat = neon(look), body = group(mesh(list, mat, true, [{ at: [0, 0.05 - h, 0.1], flat: [w * 0.98, 1.65], c: colour, k: pool, f: 0.8 }, shine])), root = group(body);
    const st = { s, h, w, root, body, colour, dust: [colour, CREAM], dip: 0, v: 0, give: 0, flash: 0, u: mat.userData.u, land(power = 1) { st.v += 2.4 * power * hard; st.flash = Math.max(st.flash, 0.45 + 0.55 * power); if (st.item) { planet.where(st.item.s, 0, st.item.h, V); kit.burst('spark', [V.x, V.y + 0.05, 0.3], { n: Math.round(8 + 10 * power), colors: [colour, CREAM, GOLD], speed: 2.2, up: 1.2, size: 0.07, life: 0.55, fall: 5, wide: w * 0.7 }); } st.more?.(power); } };
    every(s, (dt, t, beat) => {
      for (let i = 0; i < 2; i++) { const e = dt / 2; st.v += (-260 * st.give - 10 * st.v) * e; st.give += st.v * e; } st.flash *= Math.exp(-dt * 3.2); st.u.flash.value = st.flash;
      if (st.dipV === undefined) st.dip = -st.give * h;                      // nobody else lets it dip: then it does so by itself. Its foot stays on the ground
      body.scale.set(1 + st.give * 0.45, Math.max(0.3, 1 + st.dip / h), 1 + st.give * 0.45); st.live?.(dt, t, beat);
    });
    stops.push(st); return st;
  }
  const poly = (s, pts) => { pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; }, around = (n, r, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i, r)).flat();

  // 0: the round podium of the title
  await kit.rest?.();
  stop(0, 0.36, 2.1, GOLD, [
    P(drum(1.22, 0.2, 0.05, 44), fade('#47199c', '#6a2fd0', (x, y) => y * 5 + 0.5), [0, -0.32, 0]), P(drum(1.06, 0.3, 0.05, 44), fade('#8f1766', '#f0408f', (x, y) => y * 3 + 0.6), [0, -0.15, 0]),
    L(ring(1.05, 0.028, 44, 6), GOLD, [0, -0.02, 0], LIE, 1, 1.25), L(ring(1.2, 0.022, 44, 6), CYAN, [0, -0.235, 0], LIE, 1, 1.25),
    around(24, 1.075, (a, i, r) => bulb(0.05, CREAM, [Math.sin(a) * r, -0.145, Math.cos(a) * r], (i % 3) / 3, { halo: GOLD })), P(star(5, 0.86, 0.4, 0.02, 0.006), GOLD, [0, 0.0, 0], [-Math.PI / 2, 0, 0], 1, 0.25),
  ], { pool: 0.3 });

  // 1: a tile of a dance floor that lights up
  const FLOOR = [PINK, CYAN, VIOLET, GOLD];
  await kit.rest?.();
  stop(2.7, 0.32, 1.92, PINK, [
    P(rbox(1.94, 0.36, 1.74, 0.09), fade('#1a0b46', '#4a1fa8', (x, y) => y * 3 + 0.4), [0, -0.2, 0]), [-1, 0, 1].map((i) => [-1, 0, 1].map((j) => L(rbox(0.56, 0.07, 0.5, 0.03, 1), FLOOR[(i * 2 + j + 5) % 4], [i * 0.6, -0.025, j * 0.54], [0, 0, 0], 1, 0.95, ((i + 1) * 2 + (j + 1) * 3) % 5 / 5))),
    [-0.6, 0, 0.6].map((x, i) => L(rbox(0.5, 0.1, 0.03, 0.014, 1), [CYAN, PINK, CYAN][i], [x, -0.2, 0.872], [0, 0, 0], 1, 1.1, i / 3)),
  ]);

  // 2: a fat loudspeaker lying on its back. The cone pumps
  await kit.rest?.();
  { const box = stop(5.4, 0.46, 1.94, VIOLET, [
      P(rbox(1.96, 0.52, 1.74, 0.13, 3), fade('#1d0d4a', '#5626b8', (x, y) => y * 2.2 + 0.45), [0, -0.28, 0]), L(ring(0.8, 0.045, 44, 8), PINK, [0, -0.02, 0], LIE, 1, 1.25), P(ring(0.67, 0.075, 40, 8), '#33206b', [0, -0.04, 0], LIE), P(drum(0.76, 0.04, 0.01, 40), '#150a35', [0, -0.09, 0]),
      [[-0.82, -0.72], [0.82, -0.72], [-0.82, 0.72], [0.82, 0.72]].map(([x, z]) => P(ball(0.07, 10, 7), GOLD, [x, -0.02, z], [0, 0, 0], [1, 0.6, 1])),
      [-0.52, 0.52].map((x) => [L(ring(0.135, 0.028, 26, 6), CYAN, [x, -0.27, 0.875], [0, 0, 0], 1, 1.25), P(ball(0.11, 14, 8), '#0f0628', [x, -0.27, 0.85], [0, 0, 0], [1, 1, 0.5])]), [-0.09, 0, 0.09].map((y) => L(rbox(0.42, 0.035, 0.03, 0.012, 1), PINK, [0, -0.27 + y, 0.875], [0, 0, 0], 1, 0.9)),
    ]), u = neon({ roughness: 0.3 }), membrane = mesh([P(lathe([[0, -0.085], [0.18, -0.09], [0.45, -0.045], [0.63, 0.0], [0.66, -0.02]], 36), fade('#7a35ff', '#3a1a94', (x, y) => y * 12 + 1.1)), L(ball(0.24, 20, 10), GOLD, [0, -0.075, 0], [0, 0, 0], [1, 0.4, 1], 0.45)], u, true);
    const wave = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: PINK, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); let hit = 9; wave.position.y = 0.02; box.body.add(membrane, wave);
    box.more = () => { hit = 0; }; box.live = (dt, t, b) => { hit += dt; membrane.position.y = 0.045 * b.level - 0.02 - 0.08 * Math.exp(-hit * 6) * Math.cos(hit * 30); u.userData.u.flash.value = box.flash; const k = clamp(hit / 0.6); wave.scale.setScalar(0.8 + k * 1.1); wave.material.opacity = 0.8 * (1 - k); wave.visible = k < 1; }; }

  // 3: a giant daisy on a spring
  await kit.rest?.();
  { const petal = (a, r, y, c, l, m) => L(ball(0.5, 12, 7), c, [Math.sin(a) * r, y, Math.cos(a) * r], [0, a - Math.PI / 2, 0], [l, 0.11, l * 0.56], m);
    const daisy = stop(8.1, 0.56, 1.96, GOLD, [
      around(11, 0.66, (a, i, r) => petal(a, r, -0.055, fade('#ff8fc4', '#fff6ea', (x) => x * 1.6 + 0.55), 0.68, 0.42)), around(11, 0.6, (a, i, r) => petal(a + 0.285, r, -0.12, fade('#b0127a', PINK, (x) => x * 1.6 + 0.5), 0.74, 0.5)),
      L(ball(0.42, 24, 10), fade('#ff8a1e', '#ffd45c', (x, y, z, nx, ny) => ny), [0, -0.07, 0], [0, 0, 0], [1, 0.2, 1], 0.55), around(9, 0.24, (a, i, r) => L(ball(0.035, 6, 5), '#ff9a2e', [Math.sin(a) * r, 0.0, Math.cos(a) * r], [0, 0, 0], 1, 0.7)),
      P(new THREE.CylinderGeometry(0.36, 0.36, 0.46, 20, 1), '#1a0b46', [0, -0.36, 0]), L(tube(helix(0.4, -0.53, -0.15, 2.5, 50), 0.05, 66, 7), GOLD, [0, 0, 0], [0, 0, 0], 1, 1.05), P(drum(0.56, 0.08, 0.03, 30), '#6a2fd0', [0, -0.56, 0]),
      [-1, 1].map((q) => P(ball(0.5, 12, 7), fade('#0c7a55', '#27d98a', (x) => x + 0.5), [q * 0.78, -0.5, 0.26], [0, q < 0 ? Math.PI : 0, q * -0.2], [0.6, 0.09, 0.3], 0.15)),
    ], { hard: 1.5 }); let lean = 0, lv = 0; daisy.more = (p) => { lv += 0.9 * p; }; daisy.live = (dt) => { lv += (-150 * lean - 5 * lv) * dt; lean += lv * dt; }; daisy.sway = (t) => [0, 0, lean + Math.sin(t * 1.3) * 0.012]; }

  // 4: a mirror ball, half sunk, with a flat top. Its dots of light wander over the ground
  await kit.rest?.();
  { const h = 0.48, r = 1.12, c = -Math.sqrt(r * r - 0.86 * 0.86), tints = ['#ffffff', '#ffffff', '#ffffff', '#f3b7ff', '#ff8fc8', '#8fe4ff', '#b99aff'], tiles = [];
    const disco = stop(10.8, h, 1.9, '#b18cff', [P(drum(0.87, 0.05, 0.02, 44), '#8d78f0', [0, -0.04, 0]), L(ring(0.875, 0.034, 44, 7), '#c9a4ff', [0, -0.035, 0], LIE, 1, 1.25)], { look: { roughness: 0.2 } });
    for (let j = 0; j < 6; j++) { const y = -h - 0.1 + j * 0.105, rr = Math.sqrt(r * r - (y - c) ** 2), lift = Math.asin((y - c) / r), n = 36; for (let i = 0; i < n; i++) { const a = ((i + (j % 2) / 2) / n) * TAU, g = kit.paint(new THREE.PlaneGeometry(((rr * TAU) / n) * 0.93, 0.098), pick(tints)); g.rotateX(-lift + (roll() - 0.5) * 0.34); g.rotateY(a + (roll() - 0.5) * 0.34); g.translate(Math.sin(a) * rr, y, Math.cos(a) * rr); tiles.push(g); } }
    for (let j = 0; j < 4; j++) { const q = 0.11 + j * 0.2, n = Math.round((q * TAU) / 0.2); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, g = kit.paint(new THREE.PlaneGeometry(0.185, 0.185), pick(tints)); g.rotateX(-Math.PI / 2 + (roll() - 0.5) * 0.12); g.rotateY(a); g.translate(Math.sin(a) * q, -0.006, Math.cos(a) * q); tiles.push(g); } }
    const shell = kit.solid(kit.join([tiles, kit.piece(lathe([0, 1, 2, 3, 4, 5].map((i) => { const y = -h - 0.14 + i * 0.116; return [Math.sqrt(r * r - (y - c) ** 2) - 0.02, y]; }), 40), '#2b1669')]), 'mirror');
    const dots = aura(around(13, 1, (a, i) => { const q = 1.4 + (i % 3) * 0.36; return { at: [Math.sin(a) * q, 0.06 - h - (q * q) / 26, Math.cos(a) * q * 0.9], flat: [0.17, 0.17], c: [PINK, CYAN, GOLD, VIOLET][i % 4], k: 1.3, f: 1.2 }; }), disco.u);
    disco.body.add(shell); disco.root.add(dots); disco.live = (dt, t) => { shell.rotation.y = t * 0.35; dots.rotation.y = -t * 0.5; }; }

  // 5: a cube framed in neon
  await kit.rest?.();
  { const w = 0.88, d = 0.76, y1 = -0.045, y0 = -0.5, E = (a, b, c, m, k) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), axis = b[0] !== a[0] ? [0, 0, Math.PI / 2] : b[2] !== a[2] ? LIE : [0, 0, 0]; return L(pill(0.036, len, 8, 3), c, a.map((v, i) => (v + b[i]) / 2), axis, 1, m, k); };
    const frame = (w, d, y0, y1, c, m) => [[-d, 0], [d, 0.5]].map(([z, k]) => [E([-w, y1, z], [w, y1, z], c, m, -1), E([-w, y0, z], [w, y0, z], c, m, -1)]).concat([-w, w].map((x) => [E([x, y1, -d], [x, y1, d], c, m, -1), E([x, y0, -d], [x, y0, d], c, m, -1), E([x, y0, d], [x, y1, d], c, m, -1), E([x, y0, -d], [x, y1, -d], c, m, -1)]));
    stop(13.5, 0.52, 1.86, CYAN, [P(rbox(1.78, 0.56, 1.54, 0.05), fade('#0c0730', '#1d3f9a', (x, y) => y * 2.2 + 0.4), [0, -0.29, 0]), frame(w, d, y0, y1, CYAN, 1.35), [-0.6, -0.2, 0.2, 0.6].map((x, i) => L(cut((s) => { poly(s, [[0, 0.135], [0.135, -0.005], [0.05, -0.005], [0.05, -0.125], [-0.05, -0.125], [-0.05, -0.005], [-0.135, -0.005]]); s.closePath(); }, 0.03, 0.012), [PINK, GOLD, GOLD, PINK][i], [x, -0.272, 0.785], [0, 0, [Math.PI / 2, Math.PI, 0, -Math.PI / 2][i]], 1, 1.12, i / 4))], { look: { roughness: 0.18 } }); }

  // 6: a giant mushroom with glowing dots
  await kit.rest?.();
  { const cap = [[0.30, -0.27], [0.62, -0.31], [0.92, -0.27], [1.03, -0.2], [1.03, -0.13], [0.95, -0.055], [0.8, -0.015], [0.5, 0], [0, 0]], spots = [[0, 0.52, 0.17], [1.1, 0.72, 0.13], [2.2, 0.55, 0.15], [3.1, 0.75, 0.12], [4.1, 0.56, 0.16], [5.3, 0.74, 0.14]];
    stop(16.2, 0.5, 1.98, '#ff4b6e', [P(lathe(cap, 44), fade('#8e0f58', '#ff3f6f', (x, y) => y * 5.5 + 1.15)), L(lathe([[0.3, -0.262], [0.64, -0.318], [0.9, -0.285]], 40), '#ffb0d4', [0, -0.008, 0], [0, 0, 0], 1, 0.55), P(lathe([[0.5, -0.62], [0.42, -0.5], [0.3, -0.4], [0.33, -0.27]], 24), fade('#c9a5ff', '#fff1df', (x, y) => (y + 0.6) * 3)),
      spots.map(([a, r, s]) => L(ball(s, 14, 6), CREAM, [Math.sin(a) * r, -0.012 - Math.max(0, r - 0.6) * 0.12, Math.cos(a) * r], [0, 0, 0], [1, 0.16, 1], 0.75)), around(9, 0.985, (a, i, r) => L(ball(0.085, 12, 6), i % 2 ? CREAM : '#8ef0ff', [Math.sin(a + 0.2) * r, -0.115, Math.cos(a + 0.2) * r], [0.9 * Math.cos(a + 0.2), 0, -0.9 * Math.sin(a + 0.2)], [1, 0.5, 1], 0.95)),
      [[-0.95, 0.62, 0.2, CYAN], [-0.72, 0.8, 0.13, GOLD], [1.0, 0.66, 0.16, VIOLET]].map(([x, z, k, c]) => [P(pill(k * 0.3, k, 8, 3), '#fff1df', [x, -0.5 + k * 0.4, z]), L(ball(k, 14, 7), c, [x, -0.5 + k * 1.1, z], [0, 0, 0], [1, 0.62, 1], 0.6)])], { hard: 1.35 }); }

  // 7: the round roof of an art car, a glowing beetle on wheels
  await kit.rest?.();
  { const wheel = (x) => [P(ring(0.15, 0.06, 20, 8), '#120833', [x, -0.4, 0.66]), P(drum(0.13, 0.08, 0.02, 18), GOLD, [x, -0.4, 0.67], LIE, 1, 0.3)];
    stop(18.9, 0.54, 1.94, CYAN, [P(ball(0.5, 28, 14), fade('#0a4fa8', '#19c3e8', (x, y) => y * 1.6 + 0.6), [0, -0.33, 0], [0, 0, 0], [2.36, 0.44, 1.42]), P(drum(0.93, 0.1, 0.045, 44), fade('#d11a78', '#ff5aa8', (x, y) => y * 8 + 0.5), [0, -0.05, 0]), L(ring(0.92, 0.03, 44, 6), GOLD, [0, -0.085, 0], LIE, 1, 1.25),
      [-0.62, 0.62].map(wheel), [-0.42, -0.14, 0.14, 0.42].map((x) => L(rbox(0.22, 0.12, 0.04, 0.03, 1), '#ffe2a0', [x, -0.215, 0.655 - Math.abs(x) * 0.12], [-0.5, x * 0.35, 0], 1, 0.95)), [0.3, -0.3].map((z) => bulb(0.1, '#fff6d8', [1.07, -0.33, z], -1, { halo: GOLD, size: 4 })), L(ball(0.07, 12, 7), '#ff3040', [-1.12, -0.33, 0.28], [0, 0, 0], [0.7, 1, 1], 1.2),
      bulbs(Array.from({ length: 13 }, (_, i) => { const x = -1.02 + i * 0.17; return [x, -0.335, Math.sqrt(Math.max(0, 1 - (x / 1.18) ** 2)) * 0.71]; }), 0.032, (i) => [FLOOR[i % 4], (i % 3) / 3]), L(rbox(1.5, 0.03, 0.9, 0.012, 1), PINK, [0, -0.53, 0], [0, 0, 0], 1, 1)]); }

  // 8: the floor of the main stage
  const floor = stop(22.6, 0.52, 3.8, PINK, [P(rbox(3.86, 0.66, 2.5, 0.1), fade('#13082f', '#3b1a8c', (x, y) => y * 2 + 0.4), [0, -0.33, 0]), L(tube([[-1.86, 0, -1.1], [-1.86, 0, 1.1], [-1.78, 0, 1.2], [1.78, 0, 1.2], [1.86, 0, 1.1], [1.86, 0, -1.1]], 0.03, 60, 6), GOLD, [0, -0.03, 0], [0, 0, 0], 1, 1.25),
    Array.from({ length: 13 }, (_, i) => L(rbox(0.235, 0.26, 0.04, 0.03, 1), FLOOR[(i > 6 ? 12 - i : i) % 4], [(i - 6) * 0.28, -0.27, 1.25], [0, 0, 0], 1, 1, Math.abs(i - 6) / 6.5)), L(star(8, 0.86, 0.5, 0.012, 0.004), VIOLET, [0, 0.002, 0], UP, 1, 0.35)], { look: { roughness: 0.22 }, hard: 0.6 });

  // ================================================================ (1) the sign
  const EM = 150, pen = kit.canvas(4, 4, () => {}).getContext('2d'); pen.font = `${EM}px "Titan One", "Arial Black", sans-serif`;
  const word = (text, em, gap = 0, grow = 0) => {                            // em: size of the letters, gap: air between them, grow: a line that far around them. Gives the loops of every letter (or of the whole word, when it grows), middle at x 0, foot of the letters at y 0
    const chars = [...text], wide = chars.map((c) => pen.measureText(c).width + gap * EM), all = wide.reduce((a, b) => a + b, 0) - gap * EM, M = 30 + grow * EM; let x = 0;
    const list = chars.map((c, i) => { const q = { c, x, w: wide[i] }; x += wide[i]; return q; }).filter((q) => q.c !== ' '), run = (l, x0, w) => trace(kit.canvas(Math.ceil(w + 2 * M), Math.ceil(EM + 2 * M), (g) => { g.font = pen.font; g.lineJoin = 'round'; g.lineWidth = grow * 2 * EM; for (const q of l) { if (grow) g.strokeText(q.c, M + q.x - x0, M + EM * 0.85); g.fillText(q.c, M + q.x - x0, M + EM * 0.85); } })).map((o) => thin(o, 0.42).map(([a, b]) => [((a - M + x0 - all / 2) / EM) * em, ((M + EM * 0.85 - b) / EM) * em]));
    return grow ? [run(list, 0, all)] : list.map((q) => run([q], q.x, q.w));
  };
  const area = (l) => l.reduce((a, [x, y], i) => { const q = l[(i + 1) % l.length]; return a + x * q[1] - q[0] * y; }, 0);
  const thick = (loops, depth, bevel, holes = true) => { const sg = Math.sign(area(loops.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a)))); return loops.filter((l) => Math.sign(area(l)) === sg).map((l) => cut((s) => { poly(s, l); if (holes) s.holes = loops.filter((q) => Math.sign(area(q)) !== sg).map((q) => poly(new THREE.Path(), q)); }, depth, bevel)); };
  const line = (l, r, z, step = 0.09) => { const n = Math.max(10, Math.round(l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0) / step)); return tube(even(l, n).map(([x, y]) => [x, y, z]), r, Math.round(n * 1.6), 6, true); };        // a neon tube along a closed line

  const lampMat = neon({ roughness: 0.3 }), lamp = lampMat.userData.u, sign = new THREE.Group(); lamp.speed.value = 1.5;
  const heartLine = (k, n = 44) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [k * 16 * Math.sin(a) ** 3, k * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 1.2)]; });
  await kit.rest?.();
  {
    const Y = 2.88, dia = (a, b, n = 96, q = 1.42) => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU, c = Math.cos(t), s = Math.sin(t); return [Math.sign(c) * Math.abs(c) ** q * a, Math.sign(s) * Math.abs(s) ** q * b]; }), up = (l, y, z) => l.map(([a, b]) => (z == null ? [a, b + y] : [a, b + y, z]));
    const four = word('FOUR', 1.27, 0.02).map((l) => l.map((o) => up(o, Y - 0.60))), round = word('FOUR', 1.27, 0.02, 0.055)[0].map((o) => up(o, Y - 0.60)), party = word('PARTY OF', 0.4, 0.03).map((l) => l.map((o) => up(o, Y + 0.497)));
    const face = (a, b, y, h) => { const f = fade(a, b, (x, yy) => (yy - y) / h), side = new THREE.Color('#d80f66'); return (x, yy, z, nx, ny, nz) => (nz > 0.75 ? f(x, yy) : side); }, shine = (k) => (x, y, z, nx, ny, nz) => (nz > 0.75 ? k : k * 0.45);
    const plaque = (w, h) => cut((s) => { const r = h / 2; s.moveTo(-w / 2 + r, -r); s.lineTo(w / 2 - r, -r); s.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2); s.lineTo(-w / 2 + r, r); s.absarc(-w / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5); }, 0.14, 0.035, 14), pillLine = Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * TAU, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * 0.98 + c * 0.23, s * 0.23]; });
    const post = (x) => [P(new THREE.CylinderGeometry(0.075, 0.09, 4.1, 14, 1), fade('#f7d9ec', '#ffffff', (a, y) => y * 0.3 + 0.5), [x, 2.0, -0.16]), L(tube(helix(0.088, -0.05, 4.0, 11, 110), 0.026, 124, 4), PINK, [x, 0, -0.16], [0, 0, 0], 1, 1.1, 2.04), P(drum(0.2, 0.14, 0.05, 20), '#5a22c4', [x, 0.05, -0.16]), bulb(0.12, GOLD, [x, 4.1, -0.16], 2.3, { m: 1.05, k: 0.5, size: 3 })];
    const outer = round.filter((l) => l.length > 30), rays = Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - 0.5) * 3.7, l = i % 2 ? 0.09 : 0.17; return L(pill(0.021, l, 6, 2), i % 2 ? '#ff8ac4' : '#ffe08a', [Math.sin(a) * (0.45 + l / 2), Y + 1.11 + Math.cos(a) * (0.45 + l / 2), 0.1], [0, 0, -a], 1, 1.3, 2.94); });
    sign.add(mesh([
      [-1.3, 1.3].map(post), P(cut((s) => poly(s, dia(1.95, 1.21)), 0.16, 0.05), fade('#b30d58', '#ff4a9c', (x, y) => y * 0.45 + 0.5), [0, Y, -0.03]), P(cut((s) => poly(s, dia(1.7, 0.99)), 0.16, 0.03), fade('#160749', '#3c1592', (x, y) => y * 0.6 + 0.5), [0, Y, 0.05]),
      L(line(dia(1.7, 0.99), 0.026, 0.165), CYAN, [0, Y, 0], [0, 0, 0], 1, 1.35, 2.18), bulbs(even(dia(1.85, 1.115), 54).map(([x, y]) => [x, Y + y, 0.115]), 0.053, (i) => [CREAM, (i % 3) / 3], { halo: GOLD }),
      thick(round, 0.05, 0.015, false).map((g) => P(g, '#5c0a45', [0, 0, 0.2])), outer.map((l) => L(line(l, 0.026, 0.235, 0.075), PINK, [0, 0, 0], [0, 0, 0], 1, 1.35, 2.52)),
      four.map((l, i) => thick(l, 0.09, 0.02).map((g) => L(g, face('#ffc377', '#fff8ea', Y - 0.6, 0.85), [0, 0, 0.27], [0, 0, 0], 1, shine(1.02), 2.56 + i * 0.07))),
      P(plaque(2.42, 0.46), fade('#8e0a50', '#f0308a', (x, y) => y * 2 + 0.5), [0, Y + 0.64, 0.17]), L(line(pillLine, 0.02, 0.265), GOLD, [0, Y + 0.64, 0], [0, 0, 0], 1, 1.3, 2.3), party.map((l, i) => thick(l, 0.04, 0.012).map((g) => L(g, face('#ffe2ae', '#ffffff', Y + 0.497, 0.29), [0, 0, 0.27], [0, 0, 0], 1, shine(1.04), 2.34 + i * 0.02))),
      [-1.5, -0.5, 0.5, 1.5].map((q, i) => L(heart(0.095, 0.04, 0.014), '#ff2478', [q * 0.27, Y - 0.79, 0.19], [0, 0, 0], 1, 0.95, 2.8 + i * 0.04)),
      L(star(5, 0.36, 0.17, 0.12, 0.035), fade('#ffa312', '#ffe27a', (x, y) => y * 1.3 + 0.6), [0, Y + 1.11, 0.17], [0, 0, 0], 1, 1.12, 2.92), rays,
    ], lampMat, false, [{ at: [0, Y + 0.1, -0.75], r: 4.2, c: '#ff2f95', k: 0.42, w: 2.2 }, outer.map((l) => ({ line: even(l, 150).map(([x, y]) => [x, y, 0.2]), closed: true, r: 0.24, c: PINK, k: 0.62, w: 2.52 })), { line: up(dia(1.7, 0.99), Y, 0.17), closed: true, r: 0.15, c: CYAN, k: 0.55, w: 2.18 }, { line: up(pillLine, Y + 0.64, 0.27), closed: true, r: 0.1, c: GOLD, k: 0.45, w: 2.3 }, { at: [0, Y + 1.11, 0.1], r: 0.95, c: '#ffb02e', k: 0.75, w: 2.92 }, [-1.5, -0.5, 0.5, 1.5].map((q, i) => ({ at: [q * 0.27, Y - 0.79, 0.2], r: 0.22, c: PINK, k: 0.5, w: 2.8 + i * 0.04 }))]));
  }
  add(sign, 0, -2, { orbit: 0.14 });

  // ================================================================ palms, flowers, string lights
  const lit = (g, shine) => { g.userData.shine = shine; return g; };
  const palm = (x, z, h, lean, { top = false, lights = true, turn = 0 } = {}) => {
    const bendX = (y) => lean * (y / h) ** 2, at = (g) => kit.bend(g, (a, b, c) => [a + bendX(b), b, c]), pts = Array.from({ length: 19 }, (_, i) => { const y = (i / 18) * h; return [mix(0.13, 0.075, y / h) * (i % 2 ? 1.12 : 0.94) * (i ? 1 : 1.25), y]; });
    const leaf = (a, l, dr, c) => { const g = ball(1, 9, 5); kit.bend(g, (u, v, w) => { const k = (u + 1) / 2, wide = 0.15 * l * (0.35 + 1.1 * Math.sin(Math.min(1, k * 1.05) * Math.PI) ** 0.8); return [k * l, 0.3 * l * Math.sin(k * 2.3) - dr * k * k * l + v * 0.022 - Math.abs(w) * wide * 0.55, w * wide]; }); return P(g, c, [lean, h, 0], [0, a, 0], 1, 0.1); };
    return put(pile([P(at(lathe(pts, 9)), fade('#4a1d6e', '#c26a8a', (x, y, z, nx, ny) => 0.35 + 0.5 * (y / h) + 0.2 * Math.sin(y * 40))), around(9, 1, (a, i) => leaf(a + turn, i % 2 ? 0.86 : 0.98, i % 2 ? 0.34 : 0.72, i % 2 ? fade('#0b6a58', '#35dca0', (x, y, z) => x) : fade('#0a4f5c', '#1fae8a', (x) => x))), [[0.1, 0.09], [-0.09, 0.1], [0.02, -0.12]].map(([a, b], i) => L(ball(0.075, 12, 8), [PINK, GOLD, CYAN][i], [lean + a, h - 0.07, b], [0, 0, 0], 1, 0.35)),
      lights && bulbs(helix(0.13, 0.2, h - 0.15, 4, 22).map(([a, y, c]) => [a * mix(1.1, 0.75, y / h) + bendX(y), y, c * mix(1.1, 0.75, y / h)]), 0.034, (i) => [FAIRY[i % 5], (i % 3) / 3]), top && lit(L(star(5, 0.25, 0.12, 0.09, 0.03), fade('#ffa312', '#ffe27a', (x, y) => y * 2 + 0.5), [lean, h + 0.33, 0.03], [0, 0, 0], 1, 1.05), { r: 0.6, c: '#ffb02e', k: 0.7 })]), ground(x, z), [0, 0, -x / R]);
  };
  const bloom = (x, z, h, r, c, c2, tilt = 0.25, n = 8) => {                 // a tall glowing flower
    const f = [around(n, 1, (a) => L(ball(0.5, 9, 6), fade(c2, c, (u) => u + 0.55), [Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0], [0, 0, a], [r * 0.86, r * 0.5, r * 0.2], 0.62)), lit(L(ball(r * 0.3, 14, 9), GOLD, [0, 0, r * 0.08], [0, 0, 0], [1, 1, 0.6], 0.85), { r: r * 1.7, c, k: 0.4 })].flat(), sway = (roll() - 0.5) * 0.25;
    return put(pile([put(f, [sway, h, 0.05], [-tilt, 0, 0]), P(tube([[0, -0.05, 0], [sway * 0.2, h * 0.5, -0.03], [sway, h, 0]], 0.036, 10, 6), '#17a37c', [0, 0, 0], [0, 0, 0], 1, 0.25), [0.32, 0.5].map((k, i) => P(ball(0.5, 9, 5), fade('#0c7a55', '#2be096', (u) => u + 0.5), [(i ? -1 : 1) * r * 0.42, h * k, 0], [0, i ? Math.PI : 0, i ? -0.5 : 0.5], [r * 0.9, 0.05, r * 0.36], 0.15))]), ground(x, z), [0, 0, -x / R]);
  };
  // flags like feathers, and the funny things people carry on poles so that their friends find them
  const flag = (x, z, h, a, b) => put([P(new THREE.CylinderGeometry(0.02, 0.026, h, 6), '#d9c8ff', [0, h / 2, 0]), L(kit.bend(cut((s) => { s.moveTo(0, 0.42 * h); s.lineTo(0, h); s.bezierCurveTo(0.34, h * 0.99, 0.4, h * 0.8, 0.36, h * 0.42); s.bezierCurveTo(0.24, h * 0.36, 0.1, h * 0.46, 0, 0.42 * h); }, 0.03, 0, 10), (x, y, z) => [x, y, z + Math.sin(x * 9 + y * 3) * 0.05]), fade(a, b, (x, y) => (y / h - 0.4) / 0.6), [0.01, 0, 0], [0, 0, 0], 1, 0.5)], ground(x, z), [0, 0, -x / R]);
  const totem = (x, z, h, kind) => { const eye = (q, y, zz, r = 0.035) => P(ball(r, 8, 6), '#1b0b33', [q, h + y, zz]), rod = P(new THREE.CylinderGeometry(0.022, 0.022, h, 6), '#e9dcff', [0, h / 2, 0]);
    const cat = () => [L(ball(0.23, 16, 11), fade('#8a6a4c', '#d8b48a', (a, b, c) => 0.5 + 0.5 * Math.sin(a * 34) * (b > 0 ? 1 : 0.2)), [0, h, 0], [0, 0, 0], [1.1, 0.95, 0.6], 0.3), [-1, 1].map((q) => [P(cone(0.085, 0.16, 8), '#9a7856', [q * 0.15, h + 0.22, 0], [0, 0, q * -0.3], [1, 1, 0.6]), eye(q * 0.09, 0.02, 0.13), P(ball(0.07, 8, 6), '#fff4e2', [q * 0.045, h - 0.07, 0.12], [0, 0, 0], [1, 0.8, 0.5])]), P(ball(0.025, 6, 5), PINK, [0, h - 0.035, 0.165])];
    const pine = () => [L(ball(0.2, 12, 10), fade('#f08a1e', '#ffd257', (a, b, c) => 0.5 + 0.5 * Math.sin((a + b) * 40) * Math.sin((a - b) * 40)), [0, h, 0], [0, 0, 0], [0.95, 1.25, 0.8], 0.4), Array.from({ length: 6 }, (_, i) => P(cone(0.05, 0.26, 6), '#1fbf7a', [Math.sin(i * 1.05) * 0.07, h + 0.33, Math.cos(i * 1.05) * 0.05], [0.45 * Math.cos(i * 1.05), 0, -0.5 * Math.sin(i * 1.05)], 1, 0.2)), [-1, 1].map((q) => L(ball(0.075, 12, 8), PINK, [q * 0.082, h + 0.04, 0.14], [0, 0, 0], [1, 0.9, 0.4], 0.7))];
    return put(pile([rod, kind === 'cat' ? cat() : kind === 'pine' ? pine() : lit(L(star(5, 0.27, 0.15, 0.1, 0.03), '#ffcf4a', [0, h, 0], [0, 0, 0], 1, 0.7), { r: 0.5, c: GOLD, k: 0.4 }), kind === 'star' && [eye(-0.06, 0.02, 0.09), eye(0.06, 0.02, 0.09), P(ring(0.055, 0.012, 10, 5, Math.PI), '#1b0b33', [0, h - 0.03, 0.09], [0, 0, Math.PI])]]), ground(x, z), [0, 0, -x / R]); };
  const garden = (s, list) => add(mesh(list), s, 0);
  garden(0, [palm(-1.86, -1.35, 1.42, -0.1, { top: true }), palm(1.95, -1.6, 1.2, 0.14, { turn: 0.4 })]);
  garden(4.05, [bloom(-0.1, -1.5, 1.05, 0.42, '#ff5aa8', '#a80f6a'), bloom(0.55, -1.95, 1.6, 0.52, '#5fe3ff', '#0a5fd0')]); garden(6.9, [bloom(-0.2, -1.9, 1.75, 0.5, '#b98aff', '#5a18d8'), bloom(0.4, -1.35, 0.85, 0.36, '#ffd06a', '#ff6a2a')]);
  garden(9.7, [put([P(rbox(0.46, 0.17, 0.24, 0.03, 1), fade('#a30d56', '#ff4a9c', (x, y) => y * 5 + 0.5), [0, 0.06, 0]), P(rbox(0.09, 0.178, 0.25, 0.02, 1), GOLD, [0, 0.06, 0], [0, 0, 0], 1, 0.3)], ground(-0.3, -1.12), [0, 0, 0.03]), bloom(0.3, -1.75, 1.3, 0.5, '#ff5aa8', '#a80f6a'), bloom(-0.62, -2.1, 0.9, 0.36, '#5fe3ff', '#0a5fd0')]); garden(12.2, [palm(-0.1, -1.9, 1.75, 0.18, {}), bloom(0.75, -1.4, 0.62, 0.3, '#b98aff', '#5a18d8'), string([-0.05, 1.6, -1.9], [1.5, 1.45, -2.2], 0.14, 9), P(new THREE.CylinderGeometry(0.03, 0.045, 1.7, 7), '#d9c8ff', [1.5, 0.6, -2.2])]);
  garden(16.0, [bloom(0.15, -1.35, 0.66, 0.32, '#5fe3ff', '#0a5fd0'), flag(1.35, -1.5, 1.9, PINK, GOLD)]); garden(19.3, [flag(-1.75, -2.2, 1.95, '#5a2be0', CYAN), totem(0.35, -1.75, 1.35, 'cat'), totem(-0.6, -2.0, 1.5, 'pine')]); garden(25.4, [flag(1.0, -1.7, 1.95, PINK, GOLD), totem(-0.1, -1.7, 1.4, 'star'), palm(2.1, -1.5, 1.7, 0.2, {})]);

  // ================================================================ (2) Las Vegas, far behind
  const far = {}, HAZE = '#7a2c9e', NIGHT = '#24105e', WIN = ['#ffd27a', '#ffe9b8', '#ffc04f', '#ffd27a', '#6fe3ff', '#ff7ab8'];
  const house = (x, w, h, d, { cols = 6, rows = 11, crown = PINK, z = 0, tint = NIGHT, on = 0.66, top = 0 } = {}) => {
    const out = [P(rbox(w, h, d, 0.06, 1), fade(HAZE, tint, (a, y) => (y / h + 0.5) * 1.5 - 0.1), [x, h / 2, z]), L(rbox(w * 1.03, 0.07, d * 1.03, 0.03, 1), crown, [x, h - 0.02, z], [0, 0, 0], 1, 1.1), top && [P(rbox(w * 0.55, top, d * 0.7, 0.05, 1), tint, [x, h + top / 2, z]), L(rbox(w * 0.58, 0.05, d * 0.73, 0.02, 1), crown, [x, h + top, z], [0, 0, 0], 1, 1.1), bulb(0.04, '#ff5a5a', [x, h + top + 0.12, z], 0.3)]], cw = (w * 0.88) / cols, ch = (h - 0.5) / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (roll() < on) out.push(L(new THREE.PlaneGeometry(cw * 0.58, ch * 0.56), pick(WIN), [x + (i - (cols - 1) / 2) * cw, 0.32 + (j + 0.5) * ch, z + d / 2 + 0.012], [0, 0, 0], 1, 0.8 + roll() * 0.35)); return out;
  };
  const city = (s, z, list) => add(group(mesh(list)), s, z);
  city(-5.4, -5.2, [house(0, 1.3, 3.9, 0.7, { crown: CYAN, top: 0.35 }), house(1.25, 0.9, 2.7, 0.6, { cols: 4, rows: 8, crown: GOLD, z: 0.1 })]); city(-2.7, -5.6, [house(-0.4, 1.0, 3.3, 0.6, { cols: 5, rows: 10, crown: PINK, top: 0.3 }), house(0.7, 1.3, 2.3, 0.6, { cols: 7, rows: 6, crown: CYAN, z: 0.15 })]);
  city(0.6, -5.8, [house(-0.75, 1.7, 1.9, 0.6, { cols: 8, rows: 5, crown: VIOLET, on: 0.45 }), house(0.9, 1.2, 2.3, 0.6, { cols: 6, rows: 6, crown: PINK, on: 0.45 })]); city(6.7, -5.7, [house(0, 1.15, 3.0, 0.6, { crown: PINK, rows: 9, top: 0.3 })]); city(9.15, -5.6, [house(0.2, 1.0, 2.4, 0.6, { cols: 5, rows: 7, crown: GOLD })]);
  city(17.1, -5.7, [house(0, 1.2, 3.4, 0.6, { crown: CYAN, rows: 10, top: 0.3 }), house(1.15, 0.9, 2.5, 0.6, { cols: 5, rows: 7, crown: PINK, z: 0.1 })]); city(26.9, -5.2, [house(-0.6, 1.1, 3.4, 0.6, { crown: GOLD, rows: 10, top: 0.3 }), house(0.6, 1.2, 2.5, 0.6, { cols: 6, rows: 7, crown: CYAN, z: 0.1 })]);

  const circle = (r, n) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r, 0]);

  // the giant observation wheel
  await kit.rest?.();
  { const r = 1.95, y = 3.75, rim = mesh([L(ring(r, 0.055, 72, 7), CYAN, [0, 0, 0], [0, 0, 0], 1, 1.15, (x, yy) => Math.atan2(yy, x) / TAU * 4 + 4), L(ring(r - 0.2, 0.025, 60, 5), VIOLET, [0, 0, 0], [0, 0, 0], 1, 1), Array.from({ length: 12 }, (_, i) => P(pill(0.016, r - 0.3, 5, 1), '#8a6be0', [Math.cos((i / 12) * TAU) * r / 2, Math.sin((i / 12) * TAU) * r / 2, 0], [0, 0, (i / 12) * TAU - Math.PI / 2], 1, 0.35)), Array.from({ length: 20 }, (_, i) => bulb(0.095, i % 2 ? '#fff3d0' : '#ffd27a', [Math.cos((i / 20) * TAU) * (r + 0.1), Math.sin((i / 20) * TAU) * (r + 0.1), 0.03], -1, { halo: GOLD, m: 1.05, k: 0.45, size: 3 })), L(ball(0.24, 16, 10), PINK, [0, 0, 0.1], [0, 0, 0], [1, 1, 0.6], 0.9)], common, false, [{ line: circle(r, 60), closed: true, r: 0.26, c: '#2f8dff', k: 0.6 }, { at: [0, 0, 0.2], r: 0.8, c: PINK, k: 0.5 }]);
    const legs = mesh([[-1, 1].map((q) => P(new THREE.CylinderGeometry(0.06, 0.13, y + 0.2, 8), fade(HAZE, '#3c1c8c', (a, b) => b / y + 0.5), [q * 0.72, y / 2, -0.1], [0, 0, q * 0.375])), P(rbox(2.6, 0.5, 0.7, 0.1, 1), HAZE, [0, 0.4, 0]), L(rbox(2.62, 0.06, 0.72, 0.02, 1), PINK, [0, 0.66, 0])]); rim.position.y = y;
    far.wheel = add(group(rim, legs), 4.3, -5.6, { orbit: 0.36 }); every(4.3, (dt, t) => { rim.rotation.z = -t * 0.06; }); }

  // the needle tower
  await kit.rest?.();
  { const h = 5.5; far.tower = add(group(mesh([P(lathe([[0.46, 0], [0.2, 1.1], [0.13, 2.6], [0.14, 3.75], [0.5, 4.12], [0.56, 4.3], [0.52, 4.42], [0.3, 4.62], [0.14, 4.74], [0.05, 4.8], [0.022, h]], 26), fade(HAZE, '#5a34c8', (x, y) => y / 3)), [0, 1, 2].map((i) => P(new THREE.CylinderGeometry(0.05, 0.1, 2.0, 7), HAZE, [Math.sin(i * TAU / 3 + 0.5) * 0.42, 0.9, Math.cos(i * TAU / 3 + 0.5) * 0.42], [-0.32 * Math.cos(i * TAU / 3 + 0.5), 0, 0.32 * Math.sin(i * TAU / 3 + 0.5)])),
      L(ring(0.56, 0.035, 34, 6), PINK, [0, 4.3, 0], LIE, 1, 1.25), L(ring(0.45, 0.028, 34, 6), CYAN, [0, 4.5, 0], LIE, 1, 1.25), around(14, 0.52, (a, i, r) => L(ball(0.035, 6, 5), '#ffe9b8', [Math.sin(a) * r, 4.19, Math.cos(a) * r], [0, 0, 0], 1, 1.1)), [1.4, 1.9, 2.4, 2.9, 3.4].map((y, i) => L(ring(0.155, 0.02, 20, 5), GOLD, [0, y, 0], LIE, 1, 1.2, i / 5)), bulb(0.065, '#ff4040', [0, h, 0], 0.2, { size: 6 })], common, false, [{ at: [0, 4.35, 0], r: 1.1, c: PINK, k: 0.42 }])), 8.0, -4.9, { orbit: 0.5 }); }

  // soft beams of light. Every one is a cone that is bright at its foot and fades at its edges
  const beamGeo = new THREE.CylinderGeometry(1, 0.1, 1, 24, 1, true).translate(0, 0.5, 0), beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0.75 } },
    vertexShader: 'varying float y, f; varying vec3 c; void main() { mat4 m = modelViewMatrix * instanceMatrix; y = position.y; vec4 p = m * vec4(position, 1.0); vec3 n = normalize(m[0].xyz / dot(m[0].xyz, m[0].xyz) * normal.x + m[2].xyz / dot(m[2].xyz, m[2].xyz) * normal.z); f = abs(dot(n, normalize(-p.xyz))); c = instanceColor; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float k; varying float y, f; varying vec3 c; void main() { float e = 1.0 - y; gl_FragColor = vec4(c * k * e * e * smoothstep(0.05, 1.0, f) * f, 1.0); }' });
  const beams = (n, colours) => { const m = new THREE.InstancedMesh(beamGeo, beamMat, n); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(colours[i % colours.length]).convertLinearToSRGB()); return m; }, aim = (m, i, x, y, z, side, back, len, wide) => { O.position.set(x, y, z); O.rotation.set(back, 0, side); O.scale.set(wide, len, wide); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.instanceMatrix.needsUpdate = true; };

  // the black pyramid and its light
  await kit.rest?.();
  { const h = 3.35, r = 2.75, up = beams(1, ['#dfe9ff']), edge = (q) => L(tube([[q * r * 0.7071, 0.05, r * 0.7071], [0, h, 0]], 0.022, 14, 5), '#bfe6ff', [0, 0, 0], [0, 0, 0], 1, 1.1, (x, y) => (y / h) * 1.5);
    const sides = new THREE.ConeGeometry(r, h, 4, 5).rotateY(Math.PI / 4).toNonIndexed(); sides.computeVertexNormals(); const faces = [P(sides, fade('#4a1a7c', '#0b0628', (x, y) => y / h + 0.8), [0, h / 2, 0]), [-1, 1].map(edge)]; for (let j = 0; j < 6; j++) { const y = 0.75 + j * 0.38, w = (1 - y / h) * r * 1.4142 * 0.8, n = 9 - j; for (let i = 0; i < n; i++) if (roll() < 0.6) faces.push(L(new THREE.PlaneGeometry(0.11, 0.06), pick(WIN), [((i + 0.5) / n - 0.5) * w, y, (1 - y / h) * r * 0.7071 + 0.03], [-0.52, 0, 0], 1, 0.6)); }
    far.pyramid = add(group(mesh(faces, common, false, [{ at: [0, h, 0], r: 0.75, c: '#bcd0ff', k: 0.8 }]), up), 11.3, -5.4, { orbit: 0.63 }); every(11.3, (dt, t) => aim(up, 0, 0, h - 0.05, 0, Math.sin(t * 0.4) * 0.04, 0, 7, 0.5)); }

  // the big round LED ball. Tonight it smiles and wears a Santa hat
  await kit.rest?.();
  { const u = { t: T, wild: WILD, look: { value: new THREE.Vector2() } }, r = 1.75, led = new THREE.Mesh(ball(r, 48, 32), new THREE.ShaderMaterial({ uniforms: u, toneMapped: false, vertexShader: 'varying vec3 n; void main() { n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 n; uniform float t, wild; uniform vec2 look; float e(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); } float on(float d) { return smoothstep(0.012, -0.012, d); }
        void main() { const float M = 44.0; vec2 q = n.xy, p = (floor(q * M) + 0.5) / M, d = fract(q * M) - 0.5; float px = fwidth(q.x) * M; vec3 c = mix(vec3(1.0, 0.30, 0.02), vec3(1.0, 0.62, 0.07), smoothstep(-1.0, 0.3, p.y)); vec2 f = p - look * 0.10;
          c = mix(c, vec3(1.0, 0.13, 0.20), 0.75 * smoothstep(0.10, -0.08, min(e(f - vec2(-0.58, -0.13), vec2(0.15, 0.11)), e(f - vec2(0.58, -0.13), vec2(0.15, 0.11)))));
          float blink = step(0.96, fract(t * 0.29)), shut = max(blink, step(0.5, wild)); vec2 a = vec2(abs(f.x) - 0.29, f.y - 0.07); vec3 ink = vec3(0.045, 0.006, 0.10);
          c = mix(c, ink, (1.0 - shut) * on(e(a, vec2(0.125, 0.20)))); c = mix(c, vec3(1.0), (1.0 - shut) * on(min(e(vec2(f.x + 0.25, f.y - 0.15), vec2(0.05)), e(vec2(f.x - 0.33, f.y - 0.15), vec2(0.05))))); c = mix(c, ink, shut * on(max(abs(length(a + vec2(0.0, 0.05)) - 0.13) - 0.035, -a.y - 0.05)));
          float m = max(e(f - vec2(0.0, -0.22), vec2(0.40, 0.34 + 0.10 * wild)), f.y + 0.22); c = mix(c, vec3(0.30, 0.0, 0.07), on(m)); c = mix(c, vec3(1.0, 0.95, 0.90), on(max(m, -0.31 - f.y))); c = mix(c, vec3(1.0, 0.16, 0.28), on(max(m, e(f - vec2(0.0, -0.58), vec2(0.23, 0.13)))));
          float hat = p.y - 0.50 + 0.34 * p.x * p.x - 0.10 * p.x; c = mix(c, vec3(0.95, 0.02, 0.09), on(-hat)); c = mix(c, vec3(1.0, 0.95, 0.93), on(max(-hat, hat - 0.17)));
          c *= mix(1.0, 0.70 + 0.55 * smoothstep(0.52, 0.2, length(d)), smoothstep(0.5, 0.15, px)); c *= 0.42 + 0.62 * smoothstep(0.0, 0.8, n.z); gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }` }));
    led.position.y = 2.45; const base = mesh([P(drum(1.5, 0.9, 0.12, 36), HAZE, [0, 0.4, 0]), L(ring(1.5, 0.04, 40, 6), VIOLET, [0, 0.84, 0], LIE, 1, 1.2)], common, false, [{ at: [0, 2.45, -0.9], r: 3.3, c: '#ff8a1e', k: 0.45 }]); far.ball = add(group(led, base), 14.55, -5.2, { orbit: 0.63 }); every(14.55, (dt, t) => { led.position.y = 2.45 + 0.03 * B.value; u.look.value.set(Math.sin(t * 0.5) * 0.8, Math.sin(t * 0.37) * 0.35 - 0.3); }); }

  // ================================================================ (3) the festival
  // a ferris wheel in neon
  await kit.rest?.();
  { const r = 1.5, y = 2.2, n = 10, cols = [PINK, GOLD, CYAN, VIOLET], turn = mesh([L(ring(r, 0.05, 60, 7), PINK, [0, 0, 0.14], [0, 0, 0], 1, 1.25), L(ring(r, 0.05, 60, 7), PINK, [0, 0, -0.14], [0, 0, 0], 1, 1.1), L(ring(r * 0.62, 0.034, 44, 6), CYAN, [0, 0, 0.14], [0, 0, 0], 1, 1.25), Array.from({ length: n * 2 }, (_, i) => { const a = (i / n / 2) * TAU; return L(pill(0.03, r * 0.84, 6, 1), cols[i % 4], [Math.cos(a) * r * 0.54, Math.sin(a) * r * 0.54, 0.13], [0, 0, a - Math.PI / 2], 1, 1.15, (x, yy) => yy * 0.7 + 0.5); }), L(star(5, 0.36, 0.17, 0.1, 0.03), '#ffcf5a', [0, 0, 0.2], [0, 0, 0], 1, 1.05)], common, false, [{ line: circle(r, 60), closed: true, r: 0.24, c: PINK, k: 0.6 }, { line: circle(r * 0.62, 44), closed: true, r: 0.16, c: CYAN, k: 0.5 }, { at: [0, 0, 0.25], r: 0.8, c: GOLD, k: 0.6 }]);
    const legs = mesh([[-1, 1].map((q) => [0.32, -0.32].map((z) => P(new THREE.CylinderGeometry(0.05, 0.075, y + 0.25, 8), fade('#3b1a8c', '#7a3fe0', (a, b) => b / y + 0.5), [q * 0.5, y / 2 - 0.05, z], [0, 0, q * 0.43]))), P(rbox(2.3, 0.22, 1.0, 0.08, 1), '#3b1a8c', [0, 0.04, 0]), bulbs(Array.from({ length: 12 }, (_, i) => [(i - 5.5) * 0.185, 0.08, 0.52]), 0.042, (i) => [CREAM, (i % 3) / 3])]);
    const cabin = new THREE.InstancedMesh(kit.join([P(lathe([[0, -0.2], [0.12, -0.19], [0.17, -0.1], [0.175, 0]], 14), '#ffffff', [0, -0.16, 0], [0, 0, 0], 1, 0.35), P(lathe([[0.2, 0], [0.17, 0.05], [0, 0.12]], 14), '#ffffff', [0, 0.0, 0], [0, 0, 0], 1, 0.35), P(pill(0.018, 0.16, 5, 1), '#ffffff', [0, -0.08, 0], [0, 0, 0], 1, 0.3)]), common, n); cabin.frustumCulled = false; for (let i = 0; i < n; i++) cabin.setColorAt(i, new THREE.Color(cols[i % 4]));
    turn.position.y = legs.position.z = 0; turn.position.y = y; far.ferris = add(group(turn, legs, cabin), 18.0, -3.1, { orbit: 0.76 }); every(18, (dt, t) => { const a0 = t * 0.22; turn.rotation.z = a0; O.scale.setScalar(1.15); for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; O.position.set(Math.cos(a) * r, y + Math.sin(a) * r, 0); O.rotation.set(0, 0, Math.sin(t * 1.4 + i) * 0.08); O.updateMatrix(); cabin.setMatrixAt(i, O.matrix); } cabin.instanceMatrix.needsUpdate = true; }); }

  // small round people who jump to the beat. Three meshes for a whole crowd: shirts, heads, glow sticks
  const hop = (wave) => (s) => { Object.assign(s.uniforms, { uHop: HOP, uN: N }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uHop, uN;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{ float k = fract(instanceMatrix[3].x * 3.71 + instanceMatrix[3].z * 1.93); ${wave ? 'transformed.x += (position.y - 0.42) * 0.7 * sin(3.1416 * uN + k * 5.0);' : ''} transformed.y += uHop * (0.45 + 0.8 * k) * abs(sin(3.1416 * (uN + k * 0.24))) * 2.0; }`); };
  const shirtMat = kit.edge(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 1, hop(false)), stickMat = new THREE.MeshBasicMaterial(); stickMat.onBeforeCompile = hop(true); stickMat.customProgramCacheKey = () => 'stick';
  const bodyGeo = kit.join([kit.at(pill(0.12, 0.13, 8, 1), [0, 0.18, 0]), kit.at(pill(0.035, 0.12, 5, 1), [-0.13, 0.33, 0], [0, 0, 0.5]), kit.at(pill(0.035, 0.12, 5, 1), [0.13, 0.33, 0], [0, 0, -0.5])]), headGeo = kit.join([kit.piece(ball(0.125, 9, 6), '#ffffff', [0, 0.46, 0]), kit.piece(ball(0.135, 9, 5), '#2c1712', [0, 0.483, -0.022])]), stickGeo = kit.at(pill(0.028, 0.17, 5, 1), [0.2, 0.55, 0], [0, 0, -0.25]), hatGeo = kit.join([kit.piece(kit.bend(cone(0.115, 0.2, 9), (x, y, z) => [x + (y + 0.1) ** 2 * 1.4, y, z]), '#e3122e', [0, 0.645, 0]), kit.piece(ring(0.105, 0.03, 12, 5), '#fff6f0', [0, 0.545, 0], LIE), kit.piece(ball(0.04, 7, 5), '#fff6f0', [0.06, 0.755, 0])]), hatMat = kit.edge(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), 1, hop(false));
  const crowd = (s, z0, spots, hats = false) => { const n = spots.length, m = [new THREE.InstancedMesh(bodyGeo, shirtMat, n), new THREE.InstancedMesh(headGeo, shirtMat, n), new THREE.InstancedMesh(stickGeo, stickMat, n)], shirts = ['#6a2be0', '#c01c74', '#1a6fd6', '#e08a1e', '#3a1c94', '#0f9a8c'], skins = ['#f0b892', '#c98a62', '#8a5638', '#e8a880', '#6b4028'], sticks = ['#ff4fa6', '#35dcff', '#ffd24a', '#8cff7a', '#c08aff'];
    spots.forEach(([x, z, k = 1], i) => { O.position.set(...ground(x, z, -0.02, z0)); O.rotation.set(0, (roll() - 0.5) * 0.8, -x / R); O.scale.setScalar((z > 0 ? 0.82 : 1) * k * (0.92 + roll() * 0.25)); O.updateMatrix(); m.forEach((q) => q.setMatrixAt(i, O.matrix)); m[0].setColorAt(i, new THREE.Color(pick(shirts))); m[1].setColorAt(i, new THREE.Color(pick(skins))); m[2].setColorAt(i, new THREE.Color(pick(sticks)).multiplyScalar(1.3)); }); if (hats) { const own = spots.map((_, i) => i).filter((i) => i % 3 === 1), h = new THREE.InstancedMesh(hatGeo, hatMat, own.length); own.forEach((i, k) => { m[0].getMatrixAt(i, O.matrix); h.setMatrixAt(k, O.matrix); }); m.push(h); } add(group(...m), s, z0); };
  const field = (x0, x1, z0, z1, n) => { const out = []; for (let q = 0; out.length < n && q < 400; q++) { const x = mix(x0, x1, roll()), z = mix(z0, z1, roll()); if (out.every((o) => Math.hypot(o[0] - x, (o[1] - z) * 1.2) > 0.32)) out.push([x, z]); } return out; };
  crowd(3.9, 0, field(-0.6, 1.2, -2.4, -2.0, 4)); crowd(9.6, 0, field(0.5, 1.5, -2.3, -1.6, 4)); crowd(13.2, 0, field(-0.6, 1.0, -2.4, -1.7, 5));
  await kit.rest?.();
  const near = [...field(-5.4, -2.3, -2.1, -1.05, 20), ...field(2.35, 4.6, -2.1, -0.95, 15), ...field(-2.7, -1.45, 1.7, 2.3, 5), ...field(1.45, 2.9, 1.7, 2.3, 5)]; crowd(22.6, 0, near, true);

  // the main stage: an arch of light around an LED wall, loudspeakers, towers, moving beams
  const show = new THREE.Group(), archLine = (w, h, y0 = 0, n = 26) => { const hs = h - w * 0.36, out = [[-w / 2, y0]]; for (let i = 0; i <= n; i++) { const a = Math.PI * (1 - i / n); out.push([Math.cos(a) * w / 2, hs + Math.sin(a) * w * 0.36]); } out.push([w / 2, y0]); return out; };
  const wallU = { t: T, beat: B, n: N, wild: WILD, pal: { value: [PINK, CYAN, VIOLET, GOLD].map((c) => new THREE.Color(c)) } };
  await kit.rest?.();
  {
    const wall = new THREE.Mesh(new THREE.ShapeGeometry(poly(new THREE.Shape(), archLine(3.5, 2.95, 0.42))), new THREE.ShaderMaterial({ uniforms: wallU, toneMapped: false, vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 p; uniform float t, beat, n, wild; uniform vec3 pal[4]; float d2(vec2 v) { return dot(v, v); }
        float heart(vec2 q) { q.x = abs(q.x); if (q.y + q.x > 1.0) return sqrt(d2(q - vec2(0.25, 0.75))) - 0.35355; return sqrt(min(d2(q - vec2(0.0, 1.0)), d2(q - 0.5 * max(q.x + q.y, 0.0)))) * sign(q.x - q.y); }
        float starry(vec2 q) { float a = atan(q.x, q.y), s = 6.28318 / 5.0; a = abs(mod(a + s * 0.5, s) - s * 0.5); return length(q) * (cos(a) + 0.75 * sin(a)) - 0.52; }
        vec3 col(float k) { k = mod(k, 4.0); return k < 1.0 ? pal[0] : k < 2.0 ? pal[2] : k < 3.0 ? pal[1] : pal[3]; }
        void main() { float M = 21.0; vec2 q = (floor(p * M) + 0.5) / M, f = fract(p * M) - 0.5; float px = fwidth(p.x) * M; q.y -= 1.62; float step8 = mod(floor(n / 8.0), 3.0), e = floor(n) + pow(fract(n), 0.45);
          float turn = wild * 0.5 * sin(n * 0.785); vec2 r = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q; float big = 1.0 + 0.16 * beat, d = step8 < 1.0 ? heart(r / big * 0.95 + vec2(0.0, 0.58)) : step8 < 2.0 ? starry(r / big) : length(r / big) - 0.55;
          float k = d * mix(2.4, 3.4, wild) - e * mix(0.5, 1.0, wild); vec3 c = col(floor(k) + 40.0) * (0.30 + 0.75 * smoothstep(0.0, 0.85, fract(k))); c = mix(c, vec3(1.0, 0.90, 0.78) * (0.92 + 0.25 * beat), smoothstep(0.02, -0.02, d + 0.03)); 
          float b = floor(q.x * 4.2), h = 0.18 + 0.34 * (0.5 + 0.5 * sin(b * 2.3 + n * 3.1416)) * (0.5 + beat) + 0.16 * sin(b * 1.7 + t * 3.0); if (q.y + 1.2 < h && fract(q.x * 4.2) > 0.18) c = mix(pal[3], pal[0], clamp((q.y + 1.2) / 0.7, 0.0, 1.0)) * 1.15;
          c *= mix(1.0, 0.55 + 0.75 * smoothstep(0.52, 0.2, length(f)), smoothstep(0.55, 0.2, px)); c += wild * vec3(0.5, 0.4, 0.5) * pow(max(0.0, 1.0 - fract(n) * 3.0), 2.0) * 0.6; gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }` })); wall.position.z = 0.17;
    let sweep = 0; const frameMat = neon({ roughness: 0.3 }); frameMat.userData.u.speed.value = 1.05;
    const arcs = [[3.72, 3.08, PINK], [4.1, 3.3, VIOLET], [4.48, 3.52, CYAN]].map(([w, h, c], i) => L(tube(archLine(w, h, 0.1, 18).map(([x, y]) => [x, y, 0.17]), 0.055, 70, 7), c, [0, 0, 0], [0, 0, 0], 1, 1.35, i / 3 + 0.02));
    const lampsAt = [0.24, 0.4, 0.6, 0.76].map((k) => [Math.cos(Math.PI * (1 - k)) * 2.5, 3.76 - 4.9 * 0.36 + Math.sin(Math.PI * k) * 4.9 * 0.37]);
    const box = (x, y, q) => [P(rbox(0.74, 0.55, 0.6, 0.07, 1), fade('#170a3c', '#40209a', (a, b) => b * 1.8 + 0.4), [x, y, 0], [0, -q * 0.14, 0]), [-0.17, 0.17].map((d) => [L(ring(0.115, 0.024, 18, 5), q > 0 ? CYAN : PINK, [x + d - q * 0.04, y, 0.315], [0, -q * 0.14, 0], 1, 1.2, y * 0.42), P(ball(0.1, 10, 6), '#0d0524', [x + d - q * 0.04, y, 0.295], [0, 0, 0], [1, 1, 0.4])])];
    const truss = (x) => { const out = [], h = 4.3; for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) out.push(P(new THREE.CylinderGeometry(0.026, 0.026, h, 6), '#8d7be0', [x + a * 0.15, h / 2, b * 0.15 - 0.3])); for (let i = 0; i < 9; i++) out.push(P(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 5), '#6a55c8', [x, 0.3 + i * 0.47, -0.15], [0, 0, i % 2 ? 0.62 : -0.62])); return [...out, P(rbox(0.5, 0.16, 0.5, 0.05, 1), '#2a1470', [x, h, -0.3]), L(ball(0.12, 12, 8), '#dff6ff', [x, h + 0.12, -0.12], [0, 0, 0], 1, 1.2)]; };
    show.add(mesh([P(cut((s) => poly(s, archLine(4.9, 3.76)), 0.22, 0.05), fade('#1a0a48', '#43189c', (x, y) => y / 3.6), [0, 0, 0]), arcs, bulbs(archLine(4.74, 3.66, 0.2, 22).flatMap((p, i, a) => (i && i < a.length - 1 ? [p] : i ? [p, [p[0], 0.6], [p[0], 1.0], [p[0], 1.4], [p[0], 1.8]] : [p, [p[0], 0.6], [p[0], 1.0], [p[0], 1.4], [p[0], 1.8]])).map(([x, y]) => [x, y, 0.17]), 0.055, (i) => [CREAM, (i % 3) / 3], 1.3),
      [-1, 1].map((q) => [0.32, 0.88, 1.44, 2.0].map((y) => box(q * 2.86, y, q))), [-3.55, 3.55].map(truss), L(cut((s) => poly(s, heartLine(0.0285)), 0.16, 0.04), fade('#c80a5c', '#ff4aa2', (x, y) => y + 0.5), [0, 3.64, 0.2], [0, 0, 0], 1, 0.9), L(line(heartLine(0.0335), 0.03, 0), CREAM, [0, 3.64, 0.24], [0, 0, 0], 1, 1.35), lampsAt.map(([x, y]) => bulb(0.09, '#eaf4ff', [x, y + 0.05, -0.05], -1, { size: 4 }))], frameMat, false, [[[3.72, 3.08, PINK], [4.1, 3.3, VIOLET], [4.48, 3.52, CYAN]].map(([w, h, c], i) => ({ line: archLine(w, h, 0.1, 30).map(([x, y]) => [x, y, 0.2]), r: 0.2, c, k: 0.6, w: i / 3 + 0.02, f: 0.6 })), { at: [0, 3.64, 0.1], r: 1.25, c: PINK, k: 0.75, f: 0.5 }, { at: [0, 1.9, -0.8], r: 5.2, c: '#ff3fa4', k: 0.36, f: 0.5 }, [-3.55, 3.55].map((x) => ({ at: [x, 4.42, -0.1], r: 0.7, c: '#a8dcff', k: 0.8 }))]), wall);
    const rays = beams(8, [PINK, CYAN, VIOLET, GOLD, CYAN, PINK, GOLD, VIOLET]); show.add(rays);
    every(22.6, (dt, t, beat) => { const w = WILD.value; sweep += dt * (0.5 + 0.9 * w); for (let i = 0; i < 8; i++) { const low = i > 3, q = i % 2 ? 1 : -1, [x, y] = low ? lampsAt[i - 4] : [q * 3.55, 4.42], a = low ? -x * 0.1 + Math.sin(sweep * 1.1 + i * 1.9) * (0.24 + 0.2 * w) : q * 0.18 + Math.sin(sweep + i * 1.7) * (0.36 + 0.25 * w); aim(rays, i, x, y, low ? -0.05 : -0.12, a, -0.1 + Math.sin(sweep * 1.3 + i) * 0.14, 6.5, 0.6 + 0.2 * w); }
      beamMat.uniforms.k.value = 0.6 + 0.5 * w * (0.4 + beat.level); frameMat.userData.u.flash.value = w * beat.level * 0.7; });
  }
  show.scale.setScalar(0.94); add(show, 22.6, -2.35, { orbit: 0.92 });

  // ================================================================ the moments of the story
  // fireworks: every spark knows where it started and how fast it flew, the rest is worked out while drawing. Behind every spark runs a short tail
  const SLOTS = 9, SPARKS = 84, TAIL = 10, fire = new THREE.BufferGeometry(), total = SLOTS * SPARKS * TAIL, fa = { position: 3, vel: 3, info: 4, col: 3 };
  await kit.rest?.();
  for (const k in fa) fire.setAttribute(k, new THREE.BufferAttribute(new Float32Array(total * fa[k]), fa[k])); fire.attributes.info.array.fill(-99);
  const sky = new THREE.Points(fire, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: T, px: { value: 600 } }, vertexShader: `attribute vec3 vel, col; attribute vec4 info; uniform float t, px; varying vec3 c;
      void main() { float a = t - info.x - info.z * 0.036, k = a / info.y; vec3 p = position + vel * (1.0 - exp(-2.3 * a)) / 2.3; p.y -= info.w > 1.5 ? 2.3 * a * a : 0.26 * a * a + 0.10 * a * a * a; vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; float on = step(0.0, a) * step(k, 1.0), tail = 1.0 - info.z / ${TAIL}.0;
        c = mix(col, vec3(1.0, 0.72, 0.30), smoothstep(0.35, 0.9, k)) * on * tail * tail * (1.0 - k * k) * (0.8 + 0.5 * sin(t * 38.0 + info.w * 60.0) * smoothstep(0.35, 0.7, k)) * (info.w > 1.5 ? 0.34 : info.z < 0.5 ? 1.5 : 0.8); gl_PointSize = on * px * (0.035 + 0.075 * tail) * (1.15 - 0.45 * k) / -m.z; }`, fragmentShader: 'varying vec3 c; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(c * (0.8 * pow(max(0.0, 1.0 - d), 2.5) + 0.5 * smoothstep(0.38, 0.12, d)), 1.0); \n#include <colorspace_fragment>\n }' })); sky.frustumCulled = false; show.add(sky);
  const rockets = [], flashSky = kit.glow('#ffffff', 5, 0); show.add(flashSky); let shot = 0, bang = 0; const bangColour = new THREE.Color();
  function ignite({ x, y, z, i }) {
    const pal = [[PINK, '#ff9ccf'], [GOLD, '#fff0c0'], [CYAN, '#c4f5ff'], ['#ff5a6e', PINK], [VIOLET, '#e0c2ff']][i % 5].map((c) => new THREE.Color(c)), slot = i % 6, kind = i % 3, A = fire.attributes, now = T.value; bangColour.copy(pal[0]); bang = 1; flashSky.position.set(x, y, z);
    for (let q = 0; q < SPARKS; q++) {
      let v; if (kind === 1) { const a = (q / SPARKS) * TAU; v = [0.155 * 16 * Math.sin(a) ** 3, 0.155 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 0.3, 0]; }       // every third one is a heart
      else { const g = q * 2.39996, w = 1 - (2 * (q + 0.5)) / SPARKS, r = Math.sqrt(1 - w * w), k = q % 3 && kind === 2 ? 1.6 : 2.9; v = [Math.cos(g) * r * k, w * k + 0.35, Math.sin(g) * r * k * 0.7]; }
      const life = 1.55 + roll() * 0.6, c = pal[q % 3 ? 0 : 1], seed = roll(); for (let j = 0; j < TAIL; j++) { const n = (slot * SPARKS + q) * TAIL + j; A.position.setXYZ(n, x, y, z); A.vel.setXYZ(n, ...v); A.info.setXYZW(n, now, life, j, seed); A.col.setXYZ(n, c.r, c.g, c.b); }
    }
    for (const k in fa) A[k].needsUpdate = true;
  }
  let jet = 0; const jets = () => { const slot = 6 + (jet++ % 3), A = fire.attributes, now = T.value, C = [new THREE.Color('#ff8f24'), new THREE.Color('#ffc560')];
    for (let q = 0; q < SPARKS; q++) { V.set([-1.78, -1.36, 1.36, 1.78][q % 4], 0.0, 1.12); floor.root.localToWorld(V); show.worldToLocal(V); const up = 3.0 + roll() * 4.2, v = [(roll() - 0.5) * 1.7, up, (roll() - 0.5) * 1.0], late = roll() * 0.42, life = 0.5 + roll() * 0.5, c = C[q % 2]; for (let j = 0; j < TAIL; j++) { const n = (slot * SPARKS + q) * TAIL + j; A.position.setXYZ(n, V.x, V.y, V.z); A.vel.setXYZ(n, ...v); A.info.setXYZW(n, now + late, life, j * 0.6, 2 + roll() * 0.1); A.col.setXYZ(n, c.r, c.g, c.b); } }
    for (const k in fa) A[k].needsUpdate = true; };
  every(22.6, (dt, t) => {
    sky.material.uniforms.px.value = stage.height * stage.dpr * 0.5 / Math.tan((stage.camera.fov * Math.PI) / 360) * 1.25;
    for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i], k = (r.t += dt) / 0.62; if (k >= 1) { ignite(r); rockets.splice(i, 1); continue; } const e = 1 - (1 - k) ** 2.2; V.set(mix(r.x * 0.5, r.x, e), mix(3.2, r.y, e), r.z); show.localToWorld(V); kit.burst('spark', [V.x, V.y, V.z], { n: 2, colors: [GOLD, CREAM], speed: 0.35, up: -0.5, size: 0.075, life: 0.38, fall: 1.5, wide: 0.05 }); }
    bang *= Math.exp(-dt * 5); flashSky.material.color.copy(bangColour).multiplyScalar(bang * 0.9);
  });

  // the ring of light where the two couples meet
  const meetU = { k: { value: 0 }, t: T }, meet = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 56, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...meetU, a: { value: new THREE.Color(PINK) }, b: { value: new THREE.Color(CYAN) } }, vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 p; uniform float k, t; uniform vec3 a, b; void main() { float s = atan(p.x, p.z), w = 0.5 + 0.5 * sin(s * 2.0 + t * 3.0); vec3 c = mix(a, b, w); float h = pow(1.0 - p.y, 2.4) * (0.75 + 0.25 * sin(s * 24.0 + t * 5.0)) * mix(1.0, 0.07, smoothstep(-0.25, 0.45, p.z)); gl_FragColor = vec4(c * h * k * 0.85 + vec3(1.0, 0.9, 0.8) * smoothstep(0.045, 0.0, p.y) * k * 0.7, 1.0); \n#include <colorspace_fragment>\n }' })), meetGlow = soft('#ff6fc0', 4.6, 3.4); meetGlow.position.y = 0.012; meet.position.y = 0.01; floor.root.add(meet, meetGlow);
  let meetWant = 0, meetAge = 0; every(22.6, (dt, t) => { meetAge += dt; const to = meetWant * (meetAge > 6 || WILD.value > 0.4 ? 0 : 1), k = (meetU.k.value += (to - meetU.k.value) * (1 - Math.exp(-dt * 4.5))); meet.visible = meetGlow.visible = k > 0.002; const r = mix(2.1, 1.3, 1 - (1 - k) ** 3); meet.scale.set(r, 0.25 + 0.95 * k + 0.05 * Math.sin(t * 6), r * 0.8); meetGlow.material.color.set('#ff6fc0').multiplyScalar(0.3 * k); });

  let wild = 0, lastBeat = 0; every(22.6, (dt, t, beat) => { const b = Math.floor(beat.count); if (WILD.value > 0.5 && b !== lastBeat) { floor.root.updateWorldMatrix(true, false); show.updateWorldMatrix(true, false); jets(); } lastBeat = b; });
  const play = {
    sign(k) { lamp.on.value = clamp(k); },
    drop(on = true) { wild = on ? 1 : 0; },
    firework(x = 0) { V.set(0, 0.62, 0.5).unproject(stage.camera); const c = stage.camera.position; V.sub(c).multiplyScalar((-3.6 - c.z) / V.z).add(c); show.updateWorldMatrix(true, false); show.worldToLocal(V); const side = x ? Math.sign(x) : shot % 2 ? 1 : -1; rockets.push(stage.tall ? { x: clamp(x, -2, 2), y: clamp(V.y + (roll() - 0.5) * 0.4, 4.2, 6.6), z: -1.2, i: shot++, t: 0 } : { x: side * (4.2 + Math.abs(x) * 0.5), y: clamp(V.y, 2.4, 6), z: -1.2, i: shot++, t: 0 }); },
    join(k = 1) { if (k > meetWant) meetAge = 0; meetWant = clamp(k); },
  };

  // ================================================================ the photo: a high room at night, a tall white window, and the whole city behind it
  // Everything is measured in the real photo (1080 x 810 pixels): spot(px, py, z) is the place at depth z that the camera sees at that pixel
  function photoRoom() {
    // the cat sleeps on a round cushion in front of Svetlana and next to Cece
    const cam = { p: [0, 1.25, 3.1], l: [0, 0.5775, 0], fov: 34 }, root = new THREE.Group(), S = Math.tan((cam.fov * Math.PI) / 360), tilt = Math.atan2(cam.l[1] - cam.p[1], cam.p[2]), co = Math.cos(tilt), si = Math.sin(tilt);
    const spot = (px, py, z) => { const a = ((px - 540) / 405) * S, b = ((405 - py) / 405) * S, k = (z - cam.p[2]) / (b * si - co); return [a * k, cam.p[1] + (b * co + si) * k, z]; };
    const sheet = (d) => { const g = new THREE.Group(); g.position.set(0, cam.p[1] + si * d, cam.p[2] - co * d); g.rotation.x = tilt; g.scale.setScalar((2 * S * d) / 810); return g; };      // a sheet at distance d that is measured in pixels of the photo, middle at (540, 405)
    const X = (px) => px - 540, Y = (py) => 405 - py;

    // the city: a night sky, a warm haze on the horizon and thousands of lights, small far away, bigger close by
    const K = 1.35, night = kit.canvas(Math.round(1240 * K), Math.round(930 * K), (g, w, h) => {
      const dice = kit.dice(702); g.scale(K, K); g.translate(80, 60); const sky = g.createLinearGradient(0, -60, 0, 870); sky.addColorStop(0, '#04050c'); sky.addColorStop(0.24, '#0a0c18'); sky.addColorStop(0.325, '#231a20'); sky.addColorStop(0.342, '#4a3020'); sky.addColorStop(0.36, '#1b1513'); sky.addColorStop(0.6, '#0b0a0d'); sky.addColorStop(1, '#070709'); g.fillStyle = sky; g.fillRect(-80, -60, 1240, 930);
      const lamp = (x, y, r, c, a) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }, tone = () => { const q = dice(); return q < 0.52 ? '#ffc56b' : q < 0.72 ? '#ffe6b8' : q < 0.88 ? '#ffffff' : q < 0.95 ? '#ff5a3c' : q < 0.98 ? '#8fd0ff' : '#7dffa8'; };
      g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const x = dice() * 1240 - 80, y = 262 + dice() * 26, r = 40 + dice() * 90, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,170,80,.16)'); q.addColorStop(1, 'rgba(255,150,60,0)'); g.globalAlpha = 1; g.fillStyle = q; g.save(); g.translate(0, y * 0.75); g.scale(1, 0.25); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); }
      for (let i = 0; i < 2600; i++) { const v = dice() ** 1.9, y = 256 + v * 205, x = dice() * 1240 - 80, r = 0.7 + v * 1.9 + dice() * 0.7; lamp(x, y, r * 2.4, '#ff9a3c', 0.10); lamp(x, y, r, tone(), 0.45 + 0.55 * dice()); }
      for (let s = 0; s < 9; s++) { const x0 = 90 + s * 125 + dice() * 60, x1 = 540 + (x0 - 540) * 2.4, n = 24; for (let i = 0; i < n; i++) { const v = (i / n) ** 1.8, x = mix(540 + (x0 - 540) * 0.95, x1, v), y = 258 + v * 220; lamp(x, y, 0.9 + v * 2.2, s % 3 ? '#ffd08a' : i % 2 ? '#ffffff' : '#ff5038', 0.9); } }      // streets
      for (const [x, y, w2, h2, c] of [[751, 348, 13, 44, '#fff6dc'], [672, 330, 46, 14, '#e8f6ff'], [404, 352, 30, 12, '#fff1cf'], [990, 316, 40, 10, '#ffe0a0'], [118, 366, 12, 14, '#8fd0ff'], [600, 300, 26, 8, '#ffd890']]) { g.globalAlpha = 0.9; g.shadowColor = c; g.shadowBlur = 16 * K; g.fillStyle = c; g.fillRect(x, y, w2, h2); g.shadowBlur = 0; }
      // the room mirrored in the glass: a warm lamp and its window on the left, a sparkle of the chandelier above
      g.globalAlpha = 1; const warm = g.createRadialGradient(205, 262, 0, 205, 262, 120); warm.addColorStop(0, 'rgba(255,196,110,.62)'); warm.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = warm; g.fillRect(80, 140, 250, 250); for (const x of [172, 200]) { g.fillStyle = 'rgba(255,244,214,.92)'; g.fillRect(x, 218, 23, 52); } g.fillStyle = 'rgba(255,205,120,.55)'; g.fillRect(168, 274, 76, 30);
      for (let i = 0; i < 90; i++) { const a = dice() * TAU, r = dice() * 34; lamp(410 + Math.cos(a) * r * 0.6, 96 + Math.sin(a) * r, 0.8 + dice(), '#cfe0ff', 0.35); }
    });
    const far = sheet(5.4), city = new THREE.Mesh(new THREE.PlaneGeometry(1240, 930), new THREE.MeshBasicMaterial({ map: kit.texture(night) })); far.add(city);
    const twinkle = neon(), r2 = kit.dice(31); twinkle.userData.u.speed.value = 0.23; far.add(aura(Array.from({ length: 46 }, () => { const v = r2() ** 1.6; return { at: [X(r2() * 1080), Y(259 + v * 170), 2], r: (6 + v * 10) * far.scale.x, c: r2() < 0.6 ? '#ffc879' : r2() < 0.7 ? '#ffffff' : '#ff6a48', k: 0.95, w: r2() }; }), twinkle.userData.u));

    // the window: a white grid, a white column, the next window around the corner
    const near = sheet(3.85), white = fade('#a9a6a8', '#f1efec', (x, y, z, nx, ny, nz) => 0.55 + 0.3 * nz + 0.25 * ny), bar = (x0, y0, x1, y1, w, d = 22, z = 0, c = white) => P(rbox(Math.hypot(x1 - x0, y1 - y0), w, d, 3, 1), c, [X((x0 + x1) / 2), Y((y0 + y1) / 2), z], [0, 0, Math.atan2(y0 - y1, x1 - x0)]);
    const matteWhite = neon({ roughness: 0.7 }); near.add(mesh([bar(-60, 40, 860, 58, 21), bar(-40, 512, 860, 512, 24), bar(208, -40, 288, 640, 23), bar(441, -40, 466, 640, 21), bar(654, -40, 642, 640, 21), bar(4, -40, 100, 660, 40, 30), bar(60, 196, 830, 196, 6, 8, -26, '#8d8a92'), bar(884, -60, 868, 700, 92, 60, 8, fade('#b9b6b8', '#efece8', (x, y) => 0.5 + x * 0.008)), bar(950, -60, 908, 700, 22, 26, 16), bar(930, 62, 1160, -22, 22, 22, 18), bar(915, 520, 1160, 560, 26, 24, 18), bar(1122, 60, 1048, 640, 34, 26, 22), bar(-90, -40, -70, 700, 150, 60, 10, '#cfccca')], matteWhite));
    const floorUp = P(new THREE.PlaneGeometry(8, 3.4, 8, 6).rotateX(-Math.PI / 2), fade('#5e5550', '#cfc4ba', (x, y, z) => 0.45 + z * 0.35 - Math.abs(x) * 0.05), [0, 0, 1.05]);
    const wall = P(rbox(8, 0.42, 0.1, 0.02, 1), fade('#8d8784', '#d9d4d0', (x, y) => y * 2 + 0.5), [0, 0.12, -0.62]);
    const ground2 = new THREE.Mesh(kit.join([floorUp, wall]), neon({ roughness: 0.45 })); ground2.receiveShadow = true;

    // black leather sofas, presents, two plants
    const at3 = (px, py, z, dy = 0) => { const q = spot(px, py, z); return [q[0], q[1] + dy, q[2]]; }, leather = fade('#0e0c10', '#38323a', (x, y, z, nx, ny) => 0.3 + 0.6 * ny), sofa = [P(rbox(0.62, 0.34, 0.3, 0.1, 3), leather, at3(62, 742, 0.78)), P(rbox(0.62, 0.34, 0.3, 0.1, 3), leather, at3(262, 742, 0.76)), P(rbox(0.5, 0.2, 0.42, 0.08, 3), leather, at3(20, 720, 1.0)), P(rbox(0.6, 0.62, 0.34, 0.14, 3), leather, at3(1085, 690, 0.3)), P(rbox(0.34, 0.5, 0.5, 0.12, 3), leather, at3(1015, 690, 0.05))];
    const gift = (px, py, z, w, h, c, r) => { const [x, y] = spot(px, py, z); return put(pile([P(rbox(w, h, w, 0.015, 1), c, [0, h / 2, 0]), P(rbox(w * 0.2, h * 1.02, w * 1.02, 0.008, 1), r, [0, h / 2, 0]), P(rbox(w * 1.02, h * 1.02, w * 0.2, 0.008, 1), r, [0, h / 2, 0]), [-1, 1].map((q) => P(ring(w * 0.16, w * 0.05, 14, 6), r, [q * w * 0.15, h + w * 0.12, 0], [0, 0, 0], [1, 0.75, 1]))]), [x, y, z], [0, 0.35, 0]); };
    const leaf = (l, wide, rise, fall, a, c, p) => P(kit.bend(ball(1, 12, 5), (u, v, w) => { const k = (u + 1) / 2, s = wide * Math.sin(Math.min(1, 0.08 + k) * Math.PI) ** 0.7; return [k * l * (1 - 0.25 * k * fall), l * (rise * k - fall * k * k), w * s - 0]; }), c, p, [0, a, 0]), fronds = (p, list) => list.map(([l, rise, fall, a, c = 0]) => leaf(l, 0.032, rise, fall, a, fade(c ? '#3f6b2a' : '#2c5a2a', c ? '#a9c860' : '#6fae52', (x) => x / l), p));
    const bed = spot(604, 655, 0.64), pot = at3(26, 590, 0.12), back = at3(868, 470, -0.42), things = mesh([sofa, P(drum(0.29, bed[1] + 0.01, 0.07, 36), fade('#b9a48c', '#f1e4cf', (x, y) => y * 5 + 0.5), [bed[0], bed[1] / 2, bed[2]]), P(ring(0.292, 0.014, 40, 6), GOLD, [bed[0], bed[1] * 0.5, bed[2]], LIE), gift(452, 806, 0.98, 0.16, 0.13, '#c0142c', GOLD), gift(530, 806, 1.08, 0.12, 0.1, '#e9b84a', '#c0142c'), P(lathe([[0, -0.12], [0.085, -0.12], [0.115, 0.1], [0.098, 0.1], [0.09, 0.07], [0, 0.07]], 26), '#f3f0ec', pot), P(ball(0.09, 12, 6), '#3a2a20', [pot[0], pot[1] + 0.06, pot[2]], [0, 0, 0], [1, 0.3, 1]),
      fronds([pot[0], pot[1] + 0.08, pot[2]], [[0.62, 1.15, 0.72, 0.1], [0.5, 1.5, 0.85, -0.25, 1], [0.66, 0.8, 0.5, 0.32], [0.45, 1.9, 1.0, 0.6, 1], [0.5, 1.7, 0.9, 2.9], [0.55, 1.1, 0.8, 3.4, 1], [0.42, 2.1, 0.9, 1.5]]), fronds(back, [[0.34, 1.6, 0.6, 0.3], [0.34, 1.7, 0.7, 2.8, 1], [0.3, 2.3, 0.8, 1.2, 1], [0.36, 1.1, 0.5, 0.0], [0.36, 1.1, 0.5, 3.14], [0.3, 2.2, 0.6, -0.8]])], neon({ roughness: 0.36, side: THREE.DoubleSide }), true);
    root.add(far, near, ground2, things);
    return { root, cam, aspect: 4 / 3, mood: { top: '#05060c', mid: '#0a0a14', low: '#15101a', key: ['#ffe9d0', 2.35, [1.2, 5.2, 7.5]], fill: ['#fff0dc', '#a8846c', 1.35], rim: ['#ffe0b8', 0.5], stars: 0, disc: [0, 0, 0, 0], sun: '#ffffff', hall: 0.8 },
      cast: {
        justin: { at: [-0.715, 0.0, 0.0], turn: 0.16, pose: 'stand', scale: 1.13, lean: -0.02, look: 'night' }, james: { at: [-0.215, -0.01, -0.02], turn: 0.08, pose: 'stand', scale: 1.05, lean: -0.06, look: 'night' },
        svetlana: { at: [0.375, -0.07, 0.24], turn: -0.12, pose: 'lean', side: -1, scale: 0.98, look: 'night' }, cece: { at: [0.605, -0.2, 0.95], turn: -0.3, pose: 'selfie', side: 1, scale: 1.05, look: 'night' },
      }, cat: { at: bed, turn: -0.45 }, update(dt, t) { T.value = t; } };
  }
  const set = photoRoom();

  await kit.rest?.();
  let round = false; const of = (root) => pieces.find((p) => p.root === root);
  const skyline = [[of(sign), 1.95, -0.4, 0.9], [far.wheel, 4.25, -4.2, 0.92], [far.tower, 5.45, -2.4, 0.78], [far.ferris, 6.35, -0.8, 0.6], [far.pyramid, 3.1, -4.6, 0.85], [far.ball, 7.75, -3.4, 0.8, 1.35], [of(show), 9.4, -0.9, 0.6]];
  const world = { stops, pieces, ground: [{ from: -40, kind: 'festival' }], len: 26.4, play, set,
    // the last picture: the best pieces stand close together on the edge of the planet [piece, along, toward you, size, height]
    around(on = true) { const first = on && !round; round = on; if (first) for (const [p, s, z, k, h = 0] of skyline) { const it = p.item, w = (TAU * R) / 5; if (!it) continue; it.s += s - 0.7 - p.orbit * (w - 1.4); it.z = z; it.h = h; p.root.scale.setScalar(k); } },
    update(dt, t, beat, focus) { const at = focus - (world.s0 || 0); if (!round && (at < -16 || at > 42)) return; T.value = t; B.value = beat.level; N.value = beat.count; WILD.value += (wild - WILD.value) * (1 - Math.exp(-dt * 6)); HOP.value = 0.07 + 0.11 * WILD.value; for (const j of jobs) if (round || Math.abs(j.s - at) < 14) j.f(dt, t, beat); } };
  return world;
}
