// The four friends: bodies, clothes and every movement. The heads come from heads.js.
//   const toys = await makeToys(stage, kit); toys.james.wear('beach'); toys.james.act('dance'); toys.james.act('jump', { sec: 0.42, power: 1 });
// Each has one skeleton, one set of clothes per place (two or three meshes) and about fifty numbers that say how the body stands.
// An act only writes down where these numbers want to be. Springs bring them there: hips first, then chest, head, arms, hands. So nothing ever jumps and everything overlaps.
//   loops: idle dance cheer wave sit hang tpose float stand selfie hug lean        one shots: crouch jump land flail wobble hit shiver
//   act(name, { sec, power, side, at, snap, spin })   side: -1 | 1, picture left or right (wave, selfie, hug, lean, wobble)   snap: be there at once
//      at: a number is a delay in seconds, [x, y, z] is a point (in the space the root lives in) that the hand reaches for (selfie, wave)   spin: true | false, else now and then
//   sit: the seat is at root y 0. float: the water is at root y 0. hang: the rail is at root (0, 0, 0)
const { sin, cos, abs, min, max, exp, sqrt, floor, acos, atan2, sign, PI } = Math, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const WHO = ['justin', 'cece', 'svetlana', 'james'];

// the joints of a toy that stands with its arms straight out (yes, a T pose)
const HIP = 0.215, WAIST = 0.31, NECK = 0.53, SHOULDER = 0.44, UPPER = 0.13, FORE = 0.115, PALM = 0.042, THIGH = 0.195, KNEE = 0.118, ANKLE = 0.042;
const B = { hips: 0, chest: 1, neck: 2, armL: 3, foreL: 4, handL: 5, armR: 6, foreR: 7, handR: 8, legL: 9, shinL: 10, footL: 11, legR: 12, shinR: 13, footR: 14, charm: 15, hemF: 16, hemB: 17, hemL: 18, hemR: 19 };
// skin and deep (skin in the shade) are the ones of heads.js. sh: where the arms begin. chest, waist, hip: half width, half depth, forward. arm, leg, mitt, neck: how thick
const BUILD = {
  justin: { size: 1.0, sh: 0.15, chest: [0.163, 0.114, 0.004], waist: [0.137, 0.103, 0.004], hip: [0.141, 0.108, 0], arm: 0.05, leg: 0.056, mitt: 0.041, neck: 0.054, gap: 0.077, skin: '#dfa97f', deep: '#c4704a' },
  cece: { size: 0.95, sh: 0.118, chest: [0.127, 0.1, 0.01], waist: [0.102, 0.086, 0.004], hip: [0.138, 0.112, -0.004], arm: 0.037, leg: 0.049, mitt: 0.034, neck: 0.04, gap: 0.066, skin: '#e0aa85', deep: '#c8714e' },
  svetlana: { size: 0.985, sh: 0.118, chest: [0.126, 0.097, 0.009], waist: [0.097, 0.082, 0.003], hip: [0.132, 0.107, -0.004], arm: 0.035, leg: 0.046, mitt: 0.033, neck: 0.039, gap: 0.064, skin: '#fcd2b5', deep: '#ea9c7e' },
  james: { size: 1.01, sh: 0.162, chest: [0.176, 0.125, 0.004], waist: [0.158, 0.122, 0.01], hip: [0.152, 0.118, 0.002], arm: 0.055, leg: 0.06, mitt: 0.044, neck: 0.06, gap: 0.082, skin: '#fac8aa', deep: '#e88f70' },
};
// how fast (swings a second) and how tightly (1: no swinging at all) every number follows
const SPRINGS = [['hx hy hz', 6, 0.62], ['hrx hry hrz', 5, 0.6], ['sq', 4.4, 0.4], ['crx cry crz', 4.3, 0.55], ['nrx nry nrz', 3.5, 0.48], ['La Ra Lf Rf', 3.5, 0.5], ['Lt Rt', 4, 0.75], ['Lb Rb', 3.1, 0.45], ['Lw Rw', 2.8, 0.35], ['Ls Rs', 5, 0.7],
  ['Lx Ly Lz Lp Rx Ry Rz Rp', 10, 0.85], ['ox oy oz orx ory orz fr', 3.6, 0.72], ['lx lz', 3.4, 0.6], ['Li Ri', 4, 0.85]].map(([k, f, z]) => [k.split(' '), f * TAU, z]);
const KEYS = SPRINGS.flatMap((s) => s[0]), REST = { ...Object.fromEntries(KEYS.map((k) => [k, 0])), La: 0.3, Ra: 0.3, Lb: 0.3, Rb: 0.3, Lf: 0.06, Rf: 0.06, k: 1, mouth: 0.35, wide: 0, flare: 0, wind: 0 };
const ONCE = { crouch: 0.3, jump: 0.42, land: 0.35, flail: 0.9, wobble: 1.2, hit: 0.34, shiver: 1.1 };

export async function makeToys(stage, kit) {
  const { THREE } = stage, X1 = new THREE.Vector3(1, 0, 0), Y1 = new THREE.Vector3(0, 1, 0), Z1 = new THREE.Vector3(0, 0, 1);
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), m = new THREE.Matrix4(), m2 = new THREE.Matrix4();
  let makeHead = null; try { ({ makeHead } = await import('./heads.js')); } catch (e) { if (!/Failed to fetch/.test(e.message)) console.warn('heads.js: ' + e.message); }

  // ------------------------------------------------------------------ shapes that can bend
  // a soft closed shape from rings, bottom to top: [y, half width, half depth, z]. u goes around from the back, the front is u 0.5
  function loft(rows, { n = 18, m: steps = 3, box = 2, warp = null, from = 0, to = 1 } = {}) {
    const get = (i, k) => { const r = rows[clamp(i, 0, rows.length - 1)]; return r[k] ?? (k === 2 ? r[1] : 0); }, R = [], P = [], U = [], I = [], w = n + 1, full = to - from >= 1, e = 2 / box;
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < steps; j++) { const t = j / steps; R.push([0, 1, 2, 3].map((k) => { const a = get(i - 1, k), b = get(i, k), c = get(i + 1, k), d = get(i + 2, k); return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); })); }
    R.push([0, 1, 2, 3].map((k) => get(rows.length - 1, k))); const h = R.length;
    R.forEach(([y, a, b, z]) => { for (let j = 0; j <= n; j++) { const u = from + ((to - from) * j) / n, s = sin(u * TAU), c = cos(u * TAU), p = [-sign(s) * abs(s) ** e * max(a, 0.002), y, -sign(c) * abs(c) ** e * max(b, 0.002) + z]; P.push(...(warp ? warp(p, u) : p)); U.push(u, y); } });
    const N = new Float32Array(P.length), at = (i, j) => (i * w + j) * 3;
    for (let i = 0; i < h; i++) for (let j = 0; j <= n; j++) {
      const a = at(i, full ? (j + n - 1) % n : max(0, j - 1)), b = at(i, full ? (j + 1) % n : min(n, j + 1)), c = at(max(0, i - 1), j), d = at(min(h - 1, i + 1), j);
      v.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]).normalize().cross(v2.set(P[d] - P[c], P[d + 1] - P[c + 1], P[d + 2] - P[c + 2]).normalize()); if (v.lengthSq() < 1e-6) v.set(0, i < h / 2 ? -1 : 1, 0); v.normalize().toArray(N, at(i, j));
      if (i < h - 1 && j < n) { const k = i * w + j; I.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
  }
  // one painted piece of a body. bones: one bone, or f(x, y, z) -> [bone, share, bone, share, ...]. map: where on the picture of the clothes it takes its pattern from (nothing: plain)
  function bit(g, colour, bones, map) {
    const p = g.attributes.position, u = g.attributes.uv, n = p.count, U = new Float32Array(n * 2), I = new Uint16Array(n * 4), W = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), o = typeof bones === 'function' ? bones(x, y, z) : [bones, 1]; U.set(map ? map(u.getX(i), x, y, z) : [0.5, 0.05], i * 2); for (let j = 0; j < o.length; j += 2) { I[i * 4 + j / 2] = o[j]; W[i * 4 + j / 2] = o[j + 1]; } }
    g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); kit.paint(g, colour); g.tie = [I, W]; return g;
  }
  const melt = (list) => { const g = kit.join(list), n = g.attributes.position.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4); let o = 0; for (const p of list) { I.set(p.tie[0], o); W.set(p.tie[1], o); o += p.tie[0].length; } g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); return g; };

  // ------------------------------------------------------------------ the picture of an outfit, 512 x 512: chest and dress above, arms below left, legs below right, the last rows stay white
  const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], FLAKE = ['#..#..#', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '#..#..#'], TREE = ['...#...', '..###..', '.#####.', '..###..', '.#####.', '#######', '...#...'];
  const sheet = (draw) => kit.texture(kit.canvas(512, 512, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512); draw(g); }));
  const fill = (g, c, x = 0, y = 0, w = 512, h = 256) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const pixels = (g, rows, c, x, y, w = 8, h = 11) => { g.fillStyle = c; rows.forEach((r, j) => [...r].forEach((k, i) => { if (k === '#') g.fillRect(x + i * w, y + j * h, w + 0.5, h + 0.5); })); };
  const zigzag = (g, c, y, w = 8, h = 11, W = 512, x0 = 0) => { for (let x = 0; x < W; x += w * 4) pixels(g, ['#...', '##.#', '.###'], c, x0 + x, y, w, h); };
  const folds = (g, c, seed, n = 9) => { const r = kit.dice(seed); g.save(); g.strokeStyle = c; g.lineCap = 'round'; g.filter = 'blur(7px)'; for (let i = 0; i < n; i++) { const x = r() * 512, y = 70 + r() * 170; g.lineWidth = 6 + r() * 9; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 20 - r() * 40, y - 25, x + 34 - r() * 68, y - 50 - r() * 30); g.stroke(); } g.restore(); };
  const stitches = (g, c, x, y, w, h, sx = 10, sy = 9) => { g.strokeStyle = c; g.lineWidth = 2.4; g.lineCap = 'round'; for (let j = y; j < y + h; j += sy) for (let i = x; i < x + w; i += sx) { g.beginPath(); g.moveTo(i + 1.5, j); g.lineTo(i + sx / 2, j + sy * 0.6); g.lineTo(i + sx - 1.5, j); g.stroke(); } };
  const honeycomb = (g) => {                                                 // James's left forearm: a sleeve of dark hexagons, each with a little drawing inside
    const R = 24.6, W = 256 / 6, H = R * 1.5, hex = (x, y, r, a = 0) => { g.beginPath(); for (let i = 0; i <= 6; i++) { const b = a + (i * PI) / 3 + PI / 6; g[i ? 'lineTo' : 'moveTo'](x + cos(b) * r, y + sin(b) * r); } };
    g.save(); g.beginPath(); g.rect(0, 256, 256, 192); g.clip();
    for (let j = 0; j < 4; j++) for (let i = -1; i < 7; i++) { const x = i * W + (j % 2) * W / 2 + W / 2, y = 268 + j * H, k = (i + 6 + j * 2) % 3; if (j === 3 && (i + 6) % 3 !== 1) continue; hex(x, y, R * 0.93); g.fillStyle = k === 0 ? '#3c4352' : k === 1 ? '#5a6172' : '#474e5e'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.6; hex(x, y, R * 0.6); g.stroke(); if (k !== 1) { g.beginPath(); for (let a = 0; a < 3; a++) { const b = (a * PI) / 3 + PI / 6; g.moveTo(x + cos(b) * R * 0.6, y + sin(b) * R * 0.6); g.lineTo(x - cos(b) * R * 0.6, y - sin(b) * R * 0.6); } g.lineWidth = 1.8; g.stroke(); } else { hex(x, y, R * 0.28); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill(); } }
    g.restore();
  };
  const sweater = (c, zig, pic, seed) => (g) => { fill(g, c); fill(g, c, 0, 256, 256, 192); stitches(g, 'rgba(0,0,0,.10)', 0, 0, 512, 256); stitches(g, 'rgba(0,0,0,.10)', 0, 256, 256, 192); zigzag(g, zig, 62); zigzag(g, zig, 176); pic(g); zigzag(g, zig, 318, 8, 9, 256); fill(g, zig, 0, 300, 256, 6); fill(g, zig, 0, 350, 256, 6); };

  // ------------------------------------------------------------------ the wardrobe: who, look -> { skin, cloth, shine } lists of pieces and the picture for them
  function dress(who, look) {
    const P = BUILD[who], skin = [], cloth = [], shine = [], x0 = P.sh, SIDES = [[1, 'L'], [-1, 'R']], girl = who === 'cece' || who === 'svetlana'; let picture = null, shineLook = 'metal';
    const onTop = (u, x, y) => [u, 0.5 + 0.5 * clamp((y - 0.2) / 0.32, 0.06, 0.99)], onDress = (u, x, y) => [u, 0.5 + 0.5 * clamp((y - 0.08) / 0.37, 0.06, 0.99)], onArm = (u, x) => [0.01 + u * 0.48, 0.125 + 0.375 * clamp((abs(x) - x0) / (UPPER + FORE), 0.05, 0.95)], onLeg = (u, x, y) => [0.515 + 0.47 * clamp(u), 0.125 + 0.375 * clamp((y - 0.03) / 0.27, 0.05, 0.95)];
    const tone = (c, lo = 0.74, y0 = 0.1, y1 = 0.45) => (x, y, z, nx, ny) => [c, mix(lo, 1, soft(y0, y1, y)) + 0.06 * ny], skinC = new THREE.Color(P.skin), deepC = new THREE.Color(P.deep), mixC = new THREE.Color(), shaded = (k) => mixC.copy(deepC).lerp(skinC, clamp(k)), flesh = (x, y, z, nx, ny) => shaded(0.86 + 0.22 * ny - (y < 0.3 ? 0.62 * soft(0.09, 0.19, y) : 0));
    // which bones move what
    const torso = (x, y) => { const w = soft(0.25, 0.36, y); return [B.hips, 1 - w, B.chest, w]; };
    const hem = (y0, y1, k = 1) => (x, y, z) => { const w = soft(0.25, 0.36, y), h = k * (1 - soft(y0, y1, y)), a = (x * x) / (x * x + z * z * 1.4 + 1e-6); return [B.hips, (1 - w) * (1 - h), B.chest, w * (1 - h), z > 0 ? B.hemF : B.hemB, h * (1 - a), x > 0 ? B.hemL : B.hemR, h * a]; };
    const arm = (s) => (x) => { const w = soft(x0 + UPPER - 0.03, x0 + UPPER + 0.03, abs(x)); return [B['arm' + s], 1 - w, B['fore' + s], w]; };
    const leg = (s) => (x, y) => { const w = soft(KNEE - 0.024, KNEE + 0.024, y); return [B['leg' + s], w, B['shin' + s], 1 - w]; };
    // how thick a bare arm is, t from the shoulder on
    const thick = (t) => { const T = [[0, 1], [0.03, 1.01], [0.08, 0.95], [0.13, 0.85], [0.165, 0.9], [0.21, 0.74], [0.25, 0.62]]; let i = 0; while (i < T.length - 2 && t > T[i + 1][0]) i++; return P.arm * mix(T[i][1], T[i + 1][1], clamp((t - T[i][0]) / (T[i + 1][0] - T[i][0]))); };
    const cap = (R) => [[-R * 0.995, 0.005], [-R * 0.92, R * 0.4], [-R * 0.71, R * 0.71], [-R * 0.38, R * 0.93], [0, R]];           // half a ball around the joint: a shoulder may turn any way
    const outward = (g, d) => kit.at(g, [d * x0, SHOULDER, 0], [0, 0, (-d * PI) / 2]);

    const arms = (from = -0.02, ink = false) => { for (const [d, s] of SIDES) {
const rows = from < 0 ? cap(P.arm) : [[from - 0.004, 0.012], [from - 0.002, thick(from) * 0.75]]; for (let t = max(from, 0.035); t < 0.245; t += 0.033) rows.push([t, thick(t)]); rows.push([0.25, thick(0.25)], [0.262, 0.01]);
      skin.push(bit(outward(loft(rows, { n: 13, m: 2 }), d), flesh, arm(s), ink && d > 0 ? (u, x, y, z) => (abs(x) > x0 + 0.105 ? onArm(u, x) : [0.5, 0.05]) : null)); } hands(); };
    const hands = () => { for (const [d, s] of SIDES) { const r = P.mitt, x = d * (x0 + UPPER + FORE); skin.push(bit(kit.at(kit.ball(r, 12, 9), [x + d * r * 0.72, SHOULDER, 0], [0, 0, 0], [1.18, 0.78, 1]), flesh, B['hand' + s]), bit(kit.at(kit.ball(r * 0.42, 8, 6), [x + d * r * 0.55, SHOULDER - r * 0.05, r * 0.92], [0, d * 0.7, 0], [1.5, 1, 1]), flesh, B['hand' + s])); } };
    const neck = () => skin.push(bit(loft([[0.455, 0.02], [0.46, P.neck], [0.5, P.neck * 0.98], [0.55, P.neck * 0.94], [0.56, 0.01]], { n: 14, m: 1 }), () => shaded(0.35), (x, y) => { const w = soft(0.49, 0.54, y); return [B.chest, 1 - w, B.neck, w]; }));
    const legs = () => { for (const [d, s] of SIDES) skin.push(bit(kit.at(loft([[0.03, 0.012], [0.034, P.leg * 0.55], [0.05, P.leg * 0.6], [0.085, P.leg * 0.82], [0.12, P.leg * 0.84], [0.17, P.leg], [0.205, P.leg * 0.95], [0.215, 0.01]], { n: 12, m: 2 }), [d * P.gap, 0, 0]), flesh, leg(s))); };

    // a shirt: chest with a loose hem. sleeve: how far the sleeves go
    const shirt = (c, { grow = 0, low = 0.2, flap = 0.6, map = onTop, open = 0.062, wrap = null } = {}) => { const [a, b, cc] = [P.hip, P.waist, P.chest], g = 0.006 + grow;
      cloth.push(bit(loft([[low + 0.016, a[0] - 0.03, a[1] - 0.03, a[2]], [low, a[0] - 0.004 + grow, a[1] - 0.004 + grow, a[2]], [low + 0.008, a[0] + g, a[1] + g, a[2]], [0.3, b[0] + g + 0.004, b[1] + g + 0.004, b[2]], [0.37, mix(b[0], cc[0], 0.75) + g, mix(b[1], cc[1], 0.8) + g, cc[2]], [0.425, cc[0] + g, cc[1] + g * 0.6, cc[2]], [0.46, cc[0] * 0.95 + g, cc[1] * 0.86 + grow], [0.484, cc[0] * (girl ? 0.72 : 0.8) + grow, cc[1] * 0.66 + grow], [0.5, open + 0.016 + grow, open + 0.012 + grow], [0.507, open, open], [0.5, open - 0.014, open - 0.014]], { n: 24, m: 2, box: girl ? 2 : 2.25, ...wrap }), c, hem(0.2, 0.3, flap), map)); };
    const sleeves = (c, len, { grow = 0.011, puff = 0, cuff = null, map = null } = {}) => { for (const [d, s] of SIDES) { const e = thick(len) + grow, mid = len * 0.55;
      cloth.push(bit(outward(loft([...cap(P.arm + grow), [mid, thick(mid) + grow + puff * 0.7], [len - 0.035, thick(len - 0.035) + grow + puff], [len - 0.006, e + puff * (cuff ? 0 : 0.9)], [len, e - grow * 0.5 + puff * (cuff ? 0 : 0.85)], [len - 0.012, e - grow]], { n: 14, m: 2 }), d), c, arm(s), map));
      if (cuff) cloth.push(bit(outward(kit.drum(e + 0.006, 0.03, 0.012, 14), d).translate(d * (len - 0.004), 0, 0), cuff, arm(s))); } };
    const trousers = (c, low = 0.045, { wide = 0.008, map = null, cuffs = null } = {}) => { const [a, b] = [P.hip, P.waist];
      cloth.push(bit(loft([[0.158, 0.02], [0.162, a[0] * 0.55, a[1] * 0.55], [0.178, a[0] * 0.9, a[1] * 0.9, a[2]], [0.21, a[0] - 0.004, a[1] - 0.004, a[2]], [0.24, a[0] - 0.012, a[1] - 0.012, a[2]], [0.285, b[0] - 0.012, b[1] - 0.012]], { n: 24, m: 2, box: girl ? 2 : 2.25 }), c, B.hips, map));
      for (const [d, s] of SIDES) { const r = (y) => P.leg * mix(0.8, 1, soft(0.05, 0.17, y)) + wide * (y < 0.12 ? 1.25 : 1); cloth.push(bit(kit.at(loft([[low + 0.014, r(low) - 0.012], [low, r(low) - 0.002], [low + 0.006, r(low) + 0.004], [mix(low, 0.17, 0.5), r(mix(low, 0.17, 0.5)) + 0.003], [0.17, r(0.17)], [0.205, r(0.2) * 0.95], [0.222, 0.02]], { n: 14, m: 2 }), [d * P.gap, 0, 0]), c, leg(s), map)); } };
    // a dress: skirt with folds, body, and what is needed for the shoulders
    const gown = (c, { low = 0.095, back = 0, flare = 0.06, top = 0.432, map = null, n = 40, pleats = 9, depth = 0.05, puffy = 0 } = {}) => { const [a, b, cc] = [P.hip, P.waist, P.chest], R = a[0] + flare, Z = a[1] + flare * 0.92, e = 0.006 + puffy;
      const g = loft([[0.22, a[0] - 0.03, a[1] - 0.03], [low + 0.03, R - 0.024, Z - 0.024], [low + 0.004, R - 0.012, Z - 0.012], [low, R - 0.002, Z - 0.002], [low + 0.01, R + 0.002, Z + 0.002], [mix(low, 0.25, 0.5), mix(R, a[0], 0.42), mix(Z, a[1], 0.42)], [0.25, a[0] + e, a[1] + e, a[2]], [0.313, b[0] + e, b[1] + e, b[2]], ...(top ? [[0.375, cc[0] * 0.96 + e, cc[1] * 0.98 + e, cc[2]], [top - 0.012, cc[0] + e, cc[1] + e, cc[2]], [top, cc[0] + e - 0.004, cc[1] + e - 0.004, cc[2]], [top - 0.004, cc[0] - 0.012, cc[1] - 0.012, cc[2]]] : [[0.33, b[0] - 0.01, b[1] - 0.01, b[2]]])],
        { n, m: 2, warp: (p, u) => { const h = 1 - soft(low, 0.25, p[1]), k = 1 + depth * h * cos(u * TAU * pleats); return [p[0] * k, p[1] - back * h * soft(0.1, -0.12, p[2]) + back * 0.35 * h * soft(0.02, 0.14, p[2]), p[2] * k]; } });
      const paint = typeof c === 'function' ? c : (x, y, z, nx, ny) => { const h = 1 - soft(low, 0.25, y); return [c, mix(0.8, 1, soft(0.06, 0.4, y)) + 0.07 * ny + 0.1 * h * cos(atan2(-x, -z) * pleats) - (nx * x + (ny < -0.5 ? 0.3 : 0) < -0.001 ? 0.25 : 0)]; };
      cloth.push(bit(g, paint, hem(low + 0.02, 0.265), map));
      for (const [d, s] of SIDES) cloth.push(bit(kit.at(loft([[0.13, P.leg * 0.9], [0.128, P.leg + 0.004], [0.17, P.leg + 0.008], [0.21, P.leg], [0.225, 0.01]], { n: 12, m: 1 }), [d * P.gap, 0, 0]), typeof c === 'function' ? '#d8b8a0' : (x, y) => [c, 0.7], leg(s))); };      // short trousers under it: a dress may fly
    const bust = (top = 0.05) => { const c = P.chest; skin.push(bit(loft([[0.36, 0.03], [0.365, c[0] - 0.01, c[1] - 0.01, c[2]], [0.415, c[0] - 0.003, c[1] - 0.005, c[2]], [0.45, c[0] * 0.95, c[1] * 0.84, 0.002], [0.476, c[0] * 0.74, c[1] * 0.68], [0.498, top + 0.012, top + 0.008], [0.515, top - 0.02, top - 0.02]], { n: 22 }), (x, y, z, nx, ny) => shaded(0.95 - 0.75 * soft(0.47, 0.5, y) * soft(0.12, 0.05, abs(x)) - (z < 0 ? 0.15 : 0)), B.chest)); };
    const straps = (c, x = 0.066, r = 0.0075, y = 0.43) => { const z = P.chest[1]; for (const d of [1, -1]) cloth.push(bit(kit.tube([[d * x * 0.94, y - 0.01, z + 0.012], [d * x * 1.06, y + 0.028, z * 0.86 + 0.006], [d * x * 1.18, 0.482, z * 0.42], [d * x * 1.18, 0.489, 0], [d * x * 1.08, 0.47, -z * 0.55], [d * x, y - 0.01, -z + 0.004]], r, 16, 6), c, B.chest)); };

    // shoes
    const each = (f) => { for (const [d, s] of SIDES) f(d * P.gap, B['foot' + s], d, s); }, k = girl ? 0.86 : 1;
    const shoe = (x, g = 0) => kit.at(loft([[0.003, 0.02 * k, 0.05 * k, 0.02], [0, 0.041 * k, 0.071 * k, 0.021], [0.01, 0.0465 * k, 0.0775 * k, 0.021], [0.024, 0.0465 * k, 0.0775 * k, 0.021], [0.028, 0.0435 * k + g, 0.0735 * k + g, 0.02], [0.046, 0.042 * k + g, 0.066 * k + g, 0.014], [0.062, 0.037 * k + g, 0.052 * k + g, 0.002], [0.078, 0.034 * k + g, 0.038 * k + g, -0.01], [0.088, 0.031 * k + g, 0.033 * k + g, -0.013], [0.086, 0.022 * k, 0.024 * k, -0.013]], { n: 18, m: 2, box: 2.5 }), [x, 0, 0]);      // one soft shape: a thick sole, low at the toes, high at the heel
    const sneakers = (c, sole = '#f4f2ee', toe = null) => each((x, b) => cloth.push(bit(shoe(x), (px, py, pz, nx, ny) => (py < 0.026 ? [sole, 0.8 + py * 9] : toe && (pz > 0.066 * k || py > 0.08) ? toe : [c, 0.88 + 0.14 * ny]), b)));
    const sandals = (c, sole, { bands = [0.052, 0.006], wide = 2.6, heel = true } = {}) => each((x, b) => {
      skin.push(bit(kit.at(kit.ball(0.5, 12, 9), [x, 0.036, 0.018], [0, 0, 0], [0.068 * k, 0.05, 0.128 * k]), flesh, b)); cloth.push(bit(kit.at(loft([[0.002, 0.02 * k, 0.05 * k], [0, 0.038 * k, 0.07 * k], [0.008, 0.0425 * k, 0.076 * k], [0.018, 0.0425 * k, 0.076 * k], [0.022, 0.036 * k, 0.068 * k], [0.021, 0.02 * k, 0.05 * k]], { n: 18, m: 1, box: 2.5 }), [x, 0, 0.02]), sole, b));
      for (const z of bands) cloth.push(bit(kit.at(kit.ring(0.036 * k, 0.0065, 12, 6, PI), [x, 0.016, z * k + 0.004], [-0.12, 0, 0], [1, 1.12 - z * 2.6, wide]), c, b)); if (heel) cloth.push(bit(kit.at(kit.ring(0.036 * k, 0.007, 14, 6), [x, 0.056, -0.012], [PI / 2 - 0.1, 0, 0], [1, 1.05, 1.5]), c, b)); });
    const boots = (c, sole = '#2a2320', high = 0.1, fur = null) => each((x, b, d, s) => { cloth.push(bit(shoe(x, 0.002), (px, py, pz, nx, ny) => (py < 0.026 ? sole : [c, 0.86 + 0.16 * ny]), b), bit(kit.at(loft([[0.03, 0.02], [0.035, 0.04 * k], [0.06, 0.041 * k], [high, 0.044 * k + 0.004], [high + 0.006, 0.038 * k], [high + 0.002, 0.02]], { n: 13, m: 1 }), [x, 0, -0.006]), c, high > 0.09 ? leg(s) : b)); if (fur) cloth.push(bit(kit.at(kit.ring(0.041 * k, 0.014, 14, 7), [x, high, -0.004], [PI / 2, 0, 0]), fur, leg(s))); });

    // around the neck and the wrist
    const charm = (cord, thing, y = 0.352, r = 0.0055) => { const z = P.chest[1] + 0.022, w = P.neck + 0.018; shine.push(bit(kit.tube([[0, 0.505, -w], [w * 0.95, 0.51, -w * 0.3], [w * 0.98, 0.492, w * 0.62], [w * 0.55, 0.43, z - 0.014], [0.006, y + 0.03, z], [0, y + 0.024, z], [-0.006, y + 0.03, z], [-w * 0.55, 0.43, z - 0.014], [-w * 0.98, 0.492, w * 0.62], [-w * 0.95, 0.51, -w * 0.3]], r, 40, 5, true), cord, B.charm)); for (const [g, c] of thing) shine.push(bit(kit.at(g, [0, y, z + 0.004], [-0.06, 0, 0]), c, B.charm)); };
    const chain = (c, y, r) => { const z = P.chest[1], w = P.neck + 0.03, q = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, f = (cos(a) + 1) / 2; q.push([sin(a) * w * mix(0.9, 1.05, f), mix(0.512, y, f ** 1.6), mix(-0.05, z + 0.017, soft(0, 0.8, f))]); } shine.push(bit(kit.tube(q, r, 52, 5, true), (x, py, pz) => [c, 0.72 + 0.28 * sign(sin(atan2(x, pz) * 26))], B.chest)); };       // a chain lies on the chest
    const watch = (c = '#17181c', face = '#3b4a66') => { const x = x0 + UPPER + FORE - 0.014, r = thick(0.23) + 0.006; shine.push(bit(kit.at(kit.ring(r, 0.008, 16, 6), [x, SHOULDER, 0], [0, PI / 2, 0], [1, 1, 1.5]), c, B.foreL), bit(kit.at(kit.rbox(0.03, 0.012, 0.032, 0.006), [x, SHOULDER + r + 0.004, 0]), c, B.foreL), bit(kit.at(kit.rbox(0.022, 0.006, 0.024, 0.003), [x, SHOULDER + r + 0.011, 0]), face, B.foreL)); };

    const blackTee = (seed, more) => (g) => { fill(g, '#2b2f3a'); folds(g, 'rgba(150,165,205,.20)', seed); more?.(g); };
    const denim = (c, l) => (g) => { fill(g, c, 256, 256, 256, 192); const r = kit.dice(5); for (let i = 0; i < 900; i++) { g.fillStyle = l; g.globalAlpha = 0.25; g.fillRect(256 + r() * 256, 256 + r() * 192, 1.6, 5); } g.globalAlpha = 1; };
    neck();
    const W = {
      justin: {
        beach() { picture = blackTee(3, (g) => { g.strokeStyle = '#7f8ff0'; g.lineWidth = 4; g.beginPath(); g.arc(310, 116, 9, 0, TAU); g.moveTo(310, 108); g.lineTo(310, 124); g.moveTo(302, 116); g.lineTo(318, 116); g.stroke(); fill(g, 'rgba(255,255,255,.07)', 0, 26, 512, 6); }); shineLook = 'gloss';
          shirt(tone('#ffffff', 0.8), {}); sleeves(tone('#2b2f3a', 0.95), 0.1); arms(0.08); trousers(tone('#4a433f', 0.75, 0.05, 0.22), 0.082, { wide: 0.012 }); legs(); sandals('#24262c', '#1c1d22', { bands: [0.03], wide: 5.4, heel: false });
          charm('#101114', [[kit.drum(0.033, 0.014, 0.006, 22).rotateX(PI / 2), '#3a2415'], [kit.drum(0.025, 0.02, 0.006, 20).rotateX(PI / 2), (x, y) => (sin(x * 190) * cos(y * 170 + 1) > 0.15 ? '#f0dcc2' : '#c98a55')]]); watch(); },
        night() { picture = (g) => { fill(g, '#22335f'); folds(g, 'rgba(130,160,235,.16)', 9); denim('#3d4657', '#73809a')(g); };
          shirt(tone('#ffffff', 0.85), { grow: -0.004, flap: 0.2 }); trousers(tone('#ffffff', 0.8, 0.04, 0.2), 0.04, { map: onLeg }); sneakers('#24262c', '#f0eeea');
          const c = tone('#262932', 0.84), a = 0.105; shirt(c, { grow: 0.014, low: 0.192, map: null, wrap: { from: 0.5 + a, to: 1.5 - a, n: 26 } }); sleeves(c, 0.235, { grow: 0.016, puff: 0.004 }); hands(); const e = P.chest[1] + 0.022, hx = P.hip[1] + 0.012;
          for (const d of [1, -1]) cloth.push(bit(kit.tube([[d * 0.105, 0.198, hx - 0.016], [d * 0.1, 0.3, hx - 0.012], [d * 0.094, 0.4, e - 0.012], [d * 0.086, 0.455, e - 0.03], [d * 0.074, 0.5, 0.045], [d * 0.05, 0.515, -0.04], [0, 0.518, -0.07]], 0.013, 22, 7), '#343844', torso)); charm('#dfe5ee', [[kit.rbox(0.017, 0.062, 0.012, 0.005), '#f3f6fb']], 0.362, 0.0042); watch('#22252d', '#4a78d8'); },
        street() { picture = (g) => { fill(g, '#7d828c'); folds(g, 'rgba(30,34,44,.22)', 6, 12); denim('#343842', '#5d6474')(g); }; shineLook = 'gloss';
          shirt(tone('#ffffff', 0.82), {}); sleeves(tone('#7d828c', 0.95), 0.1); arms(0.08); trousers(tone('#ffffff', 0.8, 0.05, 0.22), 0.082, { wide: 0.012, map: onLeg }); legs(); sneakers('#e9e6df', '#ffffff', '#9aa0aa');
          for (const d of [1, -1]) cloth.push(bit(kit.at(kit.tube([[0.1, 0.27, 0.085], [0.108, 0.36, P.chest[1] + 0.008], [0.106, 0.44, P.chest[1] - 0.004], [0.1, 0.488, 0.05], [0.1, 0.492, -0.03], [0.1, 0.44, -0.115], [0.104, 0.32, -0.12]], 0.013, 26, 7), [0, 0, 0], [0, 0, 0], [d, 1, 1]), '#24262d', torso));
          cloth.push(bit(kit.at(kit.rbox(0.23, 0.25, 0.1, 0.045), [0, 0.365, -0.17]), tone('#30333d', 0.75, 0.2, 0.45), torso), bit(kit.at(kit.rbox(0.17, 0.1, 0.03, 0.014), [0, 0.315, -0.222]), '#3b3f4b', torso));
          charm('#1b1c20', [[kit.rbox(0.052, 0.052, 0.014, 0.004).rotateZ(PI / 4).scale(0.86, 1.2, 1), '#c9a23c'], [kit.rbox(0.04, 0.04, 0.018, 0.003).rotateZ(PI / 4).scale(0.86, 1.2, 1), '#1d2a22']], 0.345, 0.0075); watch(); },
        xmas() { picture = sweater('#1d8a4c', '#f7f3e6', (g) => { for (const x of [-1, 0, 1]) { pixels(g, HEART, '#ff3b52', 256 + x * 72 - 28, 104); pixels(g, ['.', '..#'], '#ffd9de', 256 + x * 72 - 28, 104); } for (const x of [10, 84, 388, 460]) pixels(g, TREE, '#f7f3e6', x, 98); }, 1); jumper('#1d8a4c', '#17713f'); trousers(tone('#33405a', 0.8, 0.04, 0.2), 0.05); boots('#6b4427'); },
      },
      cece: {
        beach() { picture = (g) => { fill(g, '#312a38'); for (let i = 0; i < 512; i += 8) fill(g, 'rgba(190,170,220,.13)', i, 0, 3, 256); }; bust(); gown((x, y, z, nx, ny) => ['#ffffff', mix(0.78, 1.05, soft(0.06, 0.4, y)) + 0.08 * ny + 0.2 * (1 - soft(0.09, 0.25, y)) * cos(atan2(-x, -z) * 8)], { low: 0.088, back: 0.03, flare: 0.066, map: onDress, pleats: 8 }); straps('#312a38', 0.062, 0.0085); arms(); legs(); sandals('#26222b', '#1d1a21', { bands: [0.05, 0.022], wide: 1.6 }); },
        night() { picture = (g) => { fill(g, '#1f1b25'); denim('#33415f', '#6478a4')(g); }; bust(); shirtLow('#1f1b25'); trousers(tone('#ffffff', 0.8, 0.04, 0.2), 0.04, { map: onLeg }); const c = tone('#2f2a37', 0.84), a = 0.1; shirt(c, { grow: 0.012, low: 0.185, map: null, flap: 0.8, wrap: { from: 0.5 + a, to: 1.5 - a, n: 26 } }); sleeves(c, 0.232, { grow: 0.013, puff: 0.004 }); hands(); lapels('#3a3444'); straps('#1f1b25', 0.05, 0.006); boots('#26222b', '#1a171d', 0.075); charm('#e8b64c', [[kit.ball(0.0115, 10, 8), '#ffd980']], 0.402, 0.003); },
        street() { picture = (g) => { fill(g, '#2f2a36'); folds(g, 'rgba(190,170,220,.16)', 14); denim('#4c6da6', '#8fb0e0')(g); }; bust(0.05); shirt(tone('#ffffff', 0.82), { flap: 0.6, open: 0.05 }); sleeves(tone('#2f2a36', 0.95), 0.085, { grow: 0.01 }); arms(0.065); trousers(tone('#ffffff', 0.82, 0.04, 0.2), 0.05, { map: onLeg }); legs(); sneakers('#f4f1ee', '#ffffff', '#ff4d79'); },
        xmas() { shirt(tone('#d5202f', 0.8, 0.06, 0.4), { low: 0.27, flap: 0, map: null, open: 0.05 }); gown('#d5202f', { low: 0.1, flare: 0.075, top: 0, pleats: 7, depth: 0.04, puffy: 0.006 }); sleeves(tone('#d5202f', 0.95), 0.225, { grow: 0.013, puff: 0.004, cuff: '#fffaf2' }); hands(); fur(0.106, P.hip[0] + 0.074, 0.0235); collar('#fffaf2', 0.02); cloth.push(bit(belt(), '#241d20', torso)); shine.push(bit(kit.at(kit.rbox(0.05, 0.036, 0.014, 0.005), [0, 0.3, P.waist[1] + 0.026]), '#ffd36b', torso)); legs(); boots('#241d20', '#120e10', 0.092, '#fffaf2'); },
      },
      svetlana: {
        beach() { picture = (g) => { fill(g, '#f7b51f'); const r = kit.dice(8); for (let i = 0; i < 700; i++) { g.fillStyle = r() > 0.5 ? '#ffd766' : '#e99a12'; g.globalAlpha = 0.5; g.fillRect(r() * 512, r() * 256, 3, 3); } g.globalAlpha = 1; }; bust(); gown((x, y, z, nx, ny) => ['#ffffff', mix(0.8, 1.04, soft(0.06, 0.4, y)) + 0.07 * ny + 0.13 * (1 - soft(0.1, 0.25, y)) * cos(atan2(-x, -z) * 9)], { low: 0.1, flare: 0.075, map: onDress, pleats: 9 }); straps('#f0a814', 0.06, 0.007); cloth.push(bit(belt(0.008, 0.006), '#ffc63d', torso)); arms(); legs(); sandals('#b98556', '#8d5f3a', { bands: [0.056, 0.03, 0.006], wide: 1.15 }); },
        night() { picture = (g) => { fill(g, '#f3f1ee'); folds(g, 'rgba(110,120,160,.22)', 4, 12); denim('#7fa8dc', '#c9defa')(g); }; shirt(tone('#ffffff', 0.86), { flap: 0.7 }); sleeves(tone('#f3f1ee', 0.95), 0.085, { grow: 0.012 }); arms(0.065); trousers(tone('#ffffff', 0.84, 0.04, 0.2), 0.046, { map: onLeg }); sneakers('#f6f4f1', '#ffffff', '#ffc9d6'); legs(); },
        street() { picture = (g) => { for (const a of [[0, 0, 512, 256], [0, 256, 256, 192], [256, 256, 256, 192]]) { fill(g, '#7cb4ea', ...a); stitches(g, 'rgba(255,255,255,.42)', ...a, 9, 8); } }; bust(); skin.push(bit(loft([[0.26, 0.03], [0.262, P.waist[0], P.waist[1], P.waist[2]], [0.31, P.waist[0], P.waist[1], P.waist[2]], [0.36, P.chest[0] - 0.012, P.chest[1] - 0.012, P.chest[2]], [0.365, 0.03]], { n: 20, m: 2 }), flesh, torso));
          const c = P.chest, w = P.waist; cloth.push(bit(loft([[0.334, w[0] - 0.004, w[1] - 0.004], [0.33, w[0] + 0.012, w[1] + 0.012, w[2]], [0.345, w[0] + 0.018, w[1] + 0.016, w[2]], [0.39, c[0] + 0.012, c[1] + 0.012, c[2]], [0.43, c[0] + 0.014, c[1] + 0.01, c[2]], [0.44, c[0] + 0.006, c[1] + 0.004, c[2]], [0.434, c[0] - 0.012, c[1] - 0.012]], { n: 24 }), tone('#ffffff', 0.85, 0.3, 0.42), torso, onTop));
          sleeves(tone('#ffffff', 0.97), 0.236, { grow: 0.012, puff: 0.034, map: onArm, cuff: '#8dc0f0' }); hands(); trousers(tone('#ffffff', 0.84, 0.02, 0.2), 0.03, { wide: 0.016, map: onLeg }); cloth.push(bit(kit.tube([[0.105, 0.478, 0.0], [0.07, 0.44, c[1] + 0.012], [-0.01, 0.38, c[1] + 0.024], [-0.075, 0.31, w[1] + 0.02], [-0.125, 0.25, 0.05], [-0.13, 0.24, -0.02], [-0.06, 0.32, -w[1] - 0.02], [0.05, 0.43, -c[1] - 0.006]], 0.0085, 40, 6, true), '#26272d', torso)); sneakers('#f6f4f1', '#ffffff'); },
        xmas() { picture = (g) => { fill(g, '#f3e6cd'); fill(g, '#f3e6cd', 0, 256, 256, 192); for (let x = 16; x < 512; x += 64) for (let y = -10; y < 256; y += 22) { g.strokeStyle = 'rgba(150,110,60,.42)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 24, y + 6, x + 24, y + 16, x, y + 22); g.moveTo(x + 24, y); g.bezierCurveTo(x, y + 6, x, y + 16, x + 24, y + 22); g.stroke(); fill(g, 'rgba(150,110,60,.18)', x + 38, y, 4, 22); } stitches(g, 'rgba(150,110,60,.2)', 0, 256, 256, 192); };
          knitDress(); sleeves(tone('#ffffff', 0.97), 0.23, { grow: 0.016, puff: 0.012, map: onArm, cuff: '#fdf4e2' }); hands(); collar('#fdf4e2', 0.024); legs(); boots('#9a6238', '#5d381d', 0.1); },
      },
      james: {
        beach() { picture = (g) => { blackTee(21)(g); honeycomb(g); fill(g, '#7a3fd2', 256, 256, 256, 192); const r = kit.dice(2); for (let y = 258; y < 448; y += 7) for (let x = 258; x < 512; x += 7) { g.fillStyle = r() > 0.3 ? '#b48cf2' : '#5a27a8'; g.beginPath(); g.ellipse(x + (y % 2) * 3.5 + r() * 1.5, y + r() * 1.5, 2.1, 1.5, r() * 3, 0, TAU); g.fill(); } }; tank(); arms(-0.02, true); trousers(tone('#ffffff', 0.78, 0.05, 0.22), 0.086, { wide: 0.014, map: onLeg }); legs(); sandals('#8a6238', '#5d4125', { bands: [0.054, 0.004], wide: 3 }); },
        night() { picture = (g) => { fill(g, '#f4f3f1'); folds(g, 'rgba(110,120,150,.24)', 12, 12); honeycomb(g); denim('#3a4048', '#6b7480')(g); }; shirt(tone('#ffffff', 0.86), {}); sleeves(tone('#f4f3f1', 0.95), 0.1); arms(0.08, true); trousers(tone('#ffffff', 0.8, 0.04, 0.2), 0.04, { map: onLeg }); sneakers('#f3f1ee', '#ffffff', '#d8d5d0'); },
        street() { picture = (g) => { blackTee(33)(g); honeycomb(g); denim('#8c9099', '#c3c7cf')(g); }; tank(); arms(-0.02, true); trousers(tone('#ffffff', 0.8, 0.05, 0.22), 0.084, { wide: 0.013, map: onLeg }); legs(); sneakers('#f3f1ee', '#ffffff'); chain('#eef2f8', 0.408, 0.0062); },
        xmas() { picture = sweater('#d42a34', '#fff6ea', (g) => { for (let i = 0; i < 7; i++) pixels(g, FLAKE, '#fff6ea', 256 - 28 + (i - 3) * 73, 98); }, 2); jumper('#d42a34', '#b01f2a'); trousers(tone('#333a48', 0.8, 0.04, 0.2), 0.05); boots('#6b4427'); },
      },
    };
    // parts that several outfits share
    function tank() { shirt(tone('#ffffff', 0.8), { flap: 0.75, open: 0.064 }); }
    function jumper(c, rib) { shirt(tone('#ffffff', 0.84), { grow: 0.013, low: 0.196, flap: 0.3 }); cloth.push(bit(loft([[0.19, P.hip[0] - 0.01, P.hip[1] - 0.01], [0.186, P.hip[0] + 0.01, P.hip[1] + 0.01], [0.2, P.hip[0] + 0.021, P.hip[1] + 0.021], [0.22, P.hip[0] + 0.02, P.hip[1] + 0.02], [0.226, P.hip[0] + 0.008, P.hip[1] + 0.008]], { n: 48, m: 1 }), (x, y, z) => [rib, 0.95 + 0.13 * sign(cos(atan2(x, z) * 24))], hem(0.2, 0.3, 0.3))); sleeves(tone('#ffffff', 0.97), 0.23, { grow: 0.017, puff: 0.006, map: onArm, cuff: rib }); hands(); collar(rib, 0.018); }
    function collar(c, r) { cloth.push(bit(kit.at(kit.ring(P.neck + 0.022, r, 22, 8), [0, 0.497, 0.004], [PI / 2 + 0.12, 0, 0], [1, 1, 1.15]), c, B.chest)); }
    function belt(h = 0.016, out = 0.007) { const w = P.waist; return loft([[0.313 - h, w[0] + out - 0.004, w[1] + out - 0.004, w[2]], [0.313 - h * 0.8, w[0] + out + 0.003, w[1] + out + 0.003, w[2]], [0.313 + h * 0.8, w[0] + out + 0.003, w[1] + out + 0.003, w[2]], [0.313 + h, w[0] + out - 0.004, w[1] + out - 0.004, w[2]]], { n: 28, m: 2 }); }
    function fur(y, r, t) { const n = 34; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; cloth.push(bit(kit.at(kit.ball(t * (1 + 0.12 * sin(i * 5)), 8, 6), [sin(a) * r, y, cos(a) * r * 0.93]), (x, py) => ['#fffaf2', 0.94 + py * 3], hem(0.1, 0.265))); } }
    function knitDress() { const a = P.hip, b = P.waist, c = P.chest; cloth.push(bit(loft([[0.2, a[0] - 0.02, a[1] - 0.02], [0.11, a[0] + 0.004, a[1] + 0.004], [0.1, a[0] + 0.016, a[1] + 0.016], [0.112, a[0] + 0.024, a[1] + 0.024], [0.2, a[0] + 0.022, a[1] + 0.022], [0.25, a[0] + 0.016, a[1] + 0.016], [0.315, b[0] + 0.022, b[1] + 0.022, b[2]], [0.375, c[0] + 0.012, c[1] + 0.014, c[2]], [0.425, c[0] + 0.016, c[1] + 0.012, c[2]], [0.46, c[0] * 0.95 + 0.014, c[1] * 0.86 + 0.012], [0.484, c[0] * 0.72 + 0.012, c[1] * 0.66 + 0.012], [0.502, 0.07, 0.066], [0.505, 0.04, 0.04]], { n: 30 }), tone('#ffffff', 0.84, 0.06, 0.4), hem(0.12, 0.265), (u, x, y) => [u, 0.53 + 0.46 * clamp((y - 0.08) / 0.43)])); for (const [d, s] of SIDES) cloth.push(bit(kit.at(loft([[0.128, P.leg + 0.004], [0.17, P.leg + 0.008], [0.21, P.leg], [0.225, 0.01]], { n: 12, m: 1 }), [d * P.gap, 0, 0]), '#d9c4a0', leg(s))); }
    function shirtLow(c) { const a = P.chest, b = P.waist, h = P.hip; cloth.push(bit(loft([[0.21, h[0] - 0.02, h[1] - 0.02], [0.205, h[0] + 0.003, h[1] + 0.003, h[2]], [0.313, b[0] + 0.004, b[1] + 0.004, b[2]], [0.375, a[0] * 0.96, a[1] * 0.98 + 0.004, a[2]], [0.415, a[0] + 0.003, a[1] + 0.004, a[2]], [0.424, a[0] - 0.004, a[1], a[2]], [0.42, a[0] - 0.016, a[1] - 0.014, a[2]]], { n: 22, m: 2 }), c, torso)); }
    function lapels(c) { const e = P.chest[1] + 0.02, hx = P.hip[1] + 0.012; for (const d of [1, -1]) cloth.push(bit(kit.tube([[d * 0.094, 0.19, hx - 0.012], [d * 0.088, 0.3, hx - 0.018], [d * 0.082, 0.4, e - 0.006], [d * 0.074, 0.45, e - 0.026], [d * 0.062, 0.494, 0.034], [d * 0.04, 0.506, -0.034], [0, 0.508, -0.056]], 0.011, 22, 7), c, torso)); }
    (W[who][look] || W[who].beach)(); return { skin, cloth, shine, shineLook, picture };
  }

  // ------------------------------------------------------------------ a simple head for as long as the real one is missing
  function ballHead(who) {
    const T = { justin: ['#17120f', '#c98d63'], cece: ['#1b1216', '#c68a66'], svetlana: ['#efcf86', '#f0c3a2'], james: ['#f6f3ee', '#efb795'] }[who], root = new THREE.Group(), eyes = new THREE.Group();
    root.add(kit.solid([kit.piece(kit.ball(0.275), T[1], [0, 0.26, 0], [0, 0, 0], [1, 1.02, 0.96]), kit.piece(kit.ball(0.29), T[0], [0, 0.3, -0.03], [0, 0, 0], [1, 0.93, 0.93])], kit.person('toy')));
    for (const d of [1, -1]) { const e = kit.solid([kit.piece(kit.ball(0.032, 12, 9), '#17120f')], kit.person('gloss')); e.position.set(d * 0.092, 0.27, 0.245); eyes.add(e); } root.add(eyes); const mouth = kit.solid([kit.piece(kit.ball(0.05, 12, 8), '#7a1f2a')], kit.person('toy')); mouth.position.set(0, 0.16, 0.232); root.add(mouth);
    return { root, simple: true, wear() {}, update() {}, blink(k) { eyes.children.forEach((e) => (e.scale.y = max(0.1, 1 - k))); }, mouth(k) { mouth.scale.set(1, 0.2 + k * 0.7, 0.3); }, gaze(x, y) { eyes.position.set(x * 0.02, y * 0.02, 0); } };
  }

  // ------------------------------------------------------------------ one friend
  function makeToy(who, index) {
    const P = BUILD[who], girl = who === 'cece' || who === 'svetlana', roll = kit.dice(101 + index * 17), seed = index * 1.7 + 0.4, root = new THREE.Group(), lean = new THREE.Group(), body = new THREE.Group(), flip = new THREE.Group(), squash = new THREE.Group(), skull = new THREE.Group();
    root.add(lean); lean.add(body); body.add(flip); flip.add(squash); flip.position.y = 0.5; squash.position.y = -0.5;
    const bones = [], at = [], joint = (name, parent, x, y, z = 0) => { const b = new THREE.Bone(), p = parent ? at[B[parent]] : [0, 0, 0]; b.position.set(x - p[0], y - p[1], z - p[2]); (parent ? bones[B[parent]] : squash).add(b); bones[B[name]] = b; at[B[name]] = [x, y, z]; return b; };
    const hips = joint('hips', null, 0, HIP), chest = joint('chest', 'hips', 0, WAIST), neck = joint('neck', 'chest', 0, NECK), hands = {}, side = {};
    for (const [d, s] of [[1, 'L'], [-1, 'R']]) {
      side[s] = { d, arm: joint('arm' + s, 'chest', d * P.sh, SHOULDER), fore: joint('fore' + s, 'arm' + s, d * (P.sh + UPPER), SHOULDER), hand: joint('hand' + s, 'fore' + s, d * (P.sh + UPPER + FORE), SHOULDER), leg: joint('leg' + s, 'hips', d * P.gap, THIGH), shin: joint('shin' + s, 'leg' + s, d * P.gap, KNEE), foot: joint('foot' + s, 'shin' + s, d * P.gap, ANKLE), goal: new THREE.Vector3(), from: 'hips' };
      const h = (hands[d > 0 ? 'left' : 'right'] = new THREE.Object3D()); h.position.set(d * PALM, -P.mitt * 0.7, 0); side[s].hand.add(h);
    }
    joint('charm', 'chest', 0, 0.5, 0.02); joint('hemF', 'hips', 0, 0.27, 0.06); joint('hemB', 'hips', 0, 0.27, -0.06); joint('hemL', 'hips', 0.08, 0.27); joint('hemR', 'hips', -0.08, 0.27); neck.add(skull); root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones), looks = {}, size = { v: 0, x: 1, to: 1 }; root.scale.setScalar(1); lean.scale.setScalar(P.size);
    let head = null; if (makeHead) try { head = makeHead(stage, kit, who); if (!head?.root) head = null; } catch (e) { console.warn(`head of ${who}: ${e.message}`); head = null; } head ||= ballHead(who); skull.add(head.root);
    const safe = (f) => { try { f(); } catch (e) { if (!head.broken) { head.broken = true; console.warn(`head of ${who}: ${e.message}`); } } };

    // ---- clothes
    let worn = null;
    function ready(look) {                                                     // makes a set of clothes without putting it on
      if (!looks[look]) {
        const o = dress(who, look), map = o.picture ? sheet(o.picture) : null, mat = (finish, part) => { const x = kit.person(finish, { name: `${who} ${look} ${part}` }); if (map && part !== 'shine') x.map = map; return x; };       // the picture is put in afterwards: kit.person would write it out as text to remember it
        looks[look] = [[o.skin, 'toy', 'skin'], [o.cloth, 'cloth', 'cloth'], [o.shine, o.shineLook, 'shine']].filter((x) => x[0].length).map(([list, finish, part]) => { const x = new THREE.SkinnedMesh(melt(list), mat(finish, part)); x.bind(skeleton, new THREE.Matrix4()); x.frustumCulled = false; x.castShadow = part !== 'shine'; x.receiveShadow = true; return x; });
      }
      return looks[look];
    }
    function wear(look) {
      ready(look); if (worn) root.remove(...worn); worn = looks[look]; root.add(...worn); safe(() => head.wear?.(look)); toy.look = look; stage.refresh?.();
    }

    // ---- the numbers: T is where the body wants to be, X where it is, V how fast it moves
    const T = { ...REST }, X = { ...REST }, V = Object.fromEntries(KEYS.map((k) => [k, 0])), hem = { F: [0, 0], B: [0, 0], L: [0, 0], R: [0, 0] }, charm = { a: 0, va: 0, b: 0, vb: 0 };
    let loop = { name: 'idle', o: {}, u: 0 }, shot = null, wait = [], snap = 0, yaw = 0, yawV = 0, yawTo = 0, twirl = 0, tumble = 0, steps = 0, last = null, vx = 0, vy = 0, headSq = 0, headSqV = 0, jumps = index;
    const eyes = { next: 1 + index * 0.7, u: 9 }, look = { yaw: 0, pitch: 0, next: 0.8 + index * 0.6, hold: 0, x: 0, y: 0, now: [0, 0] };
    const set = (s, a, f = 0, b = 0.2, t = 0, st = 0, w = 0) => { T[s + 'a'] = a; T[s + 'f'] = f; T[s + 'b'] = b; T[s + 't'] = t; T[s + 's'] = st; T[s + 'w'] = w; }, both = (...n) => { set('L', ...n); set('R', ...n); };
    const foot = (s, x, y, z, p = 0) => { T[s + 'x'] = x; T[s + 'y'] = y; T[s + 'z'] = z; T[s + 'p'] = p; }, reach = (s, from, x, y, z, w = 1, front = 0) => { T[s + 'i'] = w; side[s].from = from; side[s].front = front; side[s].goal.set(x, y, z); }, onHip = (s, w = 1) => reach(s, 'hips', side[s].d * (P.waist[0] + 0.03), 0.075, 0.03, w);
    const breathe = (t, k = 1) => { const b = sin(t * 1.9 + seed) * k; T.sq += 0.012 * b; T.crx -= 0.02 * b; T.La += 0.025 * b; T.Ra += 0.025 * b; };

    // ---- how each of them stands around
    const TEMPER = {
      justin(t) { const b = sin(t * TAU * 1.55); T.hy = -0.014 + 0.013 * b; T.sq += 0.014 * b; T.hx = 0.014 * sin(t * 1.3); T.hrz = -0.03 * sin(t * 1.3); T.crz = 0.05 * sin(t * 1.3 - 0.5); T.nrx = -0.03 * sin(t * TAU * 1.55 - 1.1); set('L', 0.44, 0.12 + 0.1 * b, 0.85, 0, 0, 0.1 * b); set('R', 0.44, 0.12 - 0.05 * b, 0.85, 0, 0, 0.1 * b); foot('L', 0.012, 0, 0); foot('R', -0.012, 0, 0); T.mouth = 0.6; },
      cece(t) { const w = t * TAU * 0.36, b = sin(w); T.hx = 0.034 * b; T.hrz = -0.12 * b; T.hry = 0.12 * cos(w); T.crz = 0.17 * sin(w - 0.35); T.nrz = -0.13 * sin(w - 0.8); T.sq += 0.012 * cos(2 * w); set('L', 0.46 + 0.1 * b, 0.12 * cos(w), 0.35, 0, 0, 0.3 * sin(w - 1)); set('R', 0.46 - 0.1 * b, -0.12 * cos(w), 0.35, 0, 0, -0.3 * sin(w - 1)); foot('L', 0, 0.012 * soft(0.2, 1, -b), 0, 0.25 * soft(0.2, 1, -b)); foot('R', 0, 0.012 * soft(0.2, 1, b), 0, 0.25 * soft(0.2, 1, b)); T.mouth = 0.45; },
      svetlana(t) { const d = floor(t / 6.5) % 2 ? 1 : -1, s = d > 0 ? 'L' : 'R', o = d > 0 ? 'R' : 'L', b = sin(t * 1.4); T.hx = d * 0.032; T.hrz = -d * 0.15; T.crz = d * (0.19 + 0.02 * b); T.cry = -d * 0.12; T.nrz = -d * (0.1 + 0.03 * b); T.hry = -d * 0.1; onHip(s); set(o, 0.4 + 0.03 * b, 0.1, 0.4, 0, 0, 0.25); foot(o, -d * 0.012, 0.01, 0.04, 0.22); T.mouth = 0.3; },
      james(t) { const n = floor(t / 2.7), u = t / 2.7 - n, e = soft(0, 0.2, u) * (1 - soft(0.8, 1, u)), kind = (n * 7 + 3) % 5, f = sin(t * TAU * 1.25); set('L', 0.36, 0.05, 0.35); set('R', 0.36, 0.05, 0.35); foot('L', 0.014, 0, 0); foot('R', -0.014, 0, 0); T.mouth = 0.75; T.hx = 0.01 * sin(t * 1.1);
        if (kind === 0) { T.lx = 0.075 * f * e; T.Lp = T.Rp = -0.075 * f * e * (f > 0 ? -3 : 2); T.Ly = T.Ry = 0.016 * max(0, f) * e; both(0.4, 0.35 * f * e, 0.4); }
        else if (kind === 1) { const k = abs(sin(u * TAU * 1.5)) * e; both(0.5 + 0.45 * k, 0.2, 0.4 + 1.1 * k, -0.7 * k); T.nrz = 0.16 * k; T.hy = 0.004 * k; }
        else if (kind === 2) { both(0.34, 0.75 * f * e, 0.3 + 0.5 * e, 0, 0, 0.3 * f); T.hy = -0.012 * abs(f) * e; T.crx = 0.05 * f * e; }
        else if (kind === 3) { onHip('L', e); onHip('R', e); T.crx = -0.1 * e; T.nrx = 0.1 * sin(t * TAU * 1.6) * e; }
        else { T.crz = 0.12 * f * e; T.nrz = -0.1 * f * e; set('R', 0.7 * e + 0.36, 0.7 * e, 0.35 + 1.5 * e, 0, 0, 0.4 * f * e); } },
    };
    // ---- how each of them jumps: a leap, a hop with the heels up, a ballet jump, a star
    const LEAP = {
      justin(k, f) { set('R', 0.5 + 2.05 * f, -0.2, 0.5 - 0.3 * f, 0, 0.5 * f); set('L', 0.75 + 0.35 * k, -0.75 * f, 0.7); foot('L', 0, 0.1 * k, 0.065 * k, -0.2 * k); foot('R', 0, 0.075 * k, -0.075 * k, 1 * k); T.crz = 0.1 * f; },
      cece(k, f) { both(0.5 + 1.75 * f, 0.05, 0.3, 0, 0.18 * f, 0.4 * sin(f * 9)); foot('L', 0, 0.095 * k, -0.07 * k, 1.2 * k); foot('R', 0, 0.08 * k, -0.05 * k, 1.1 * k); T.nrz = 0.12 * k; },
      svetlana(k, f) { set('L', 0.5 + 1.95 * f, 0.1, 0.18, 0, 0.35 * f); set('R', 0.5 + 1.2 * f, -0.1, 0.2, 0, 0.2 * f); foot('L', 0, 0.075 * k, 0.11 * k, 0.5 * k); foot('R', 0, 0.07 * k, -0.12 * k, 1.2 * k); T.crz = -0.08 * f; },
      james(k, f) { both(0.5 + 1.85 * f, 0, 0.15, 0, 0.4 * f); foot('L', 0.075 * k, 0.07 * k, 0.03 * k); foot('R', -0.075 * k, 0.07 * k, 0.03 * k); },
    };
    const MOVES = {                                                          // b: beats since the start, h: 0..1 hands up, d: 1 at the beat and falling
      justin(b, h, d) { const s = sin(b * PI), r = s > 0 ? 'R' : 'L', o = s > 0 ? 'L' : 'R'; T.hx = 0.05 * s; T.crz = -0.1 * s; T.hry = 0.3 * s; set(r, 1.2 + 1.2 * abs(s), 0.5, 0.8 - 0.6 * abs(s), -0.8, 0.3 * abs(s)); set(o, 0.6, 0.5, 1.6); foot(o, 0, 0.035 * abs(s), 0, 0.5 * abs(s)); },
      cece(b, h, d) { const w = b * PI, s = sin(w); T.hx = 0.05 * s; T.hrz = -0.24 * s; T.hry = 0.3 * cos(w); T.crz = 0.26 * sin(w - 0.4); T.nrz = -0.16 * sin(w - 0.9); set('L', 1.95 + 0.4 * sin(w), 0.3, 0.5 + 0.35 * cos(w), -1.3, 0.45, 0.6 * sin(w - 1)); set('R', 1.95 - 0.4 * sin(w), 0.3, 0.5 - 0.35 * cos(w), -1.3, 0.45, -0.6 * sin(w - 1)); },
      svetlana(b, h, d) { const s = sin(b * PI), n = floor(b / 2) % 2 ? 'R' : 'L', o = n === 'L' ? 'R' : 'L', e = soft(0, 0.35, (b / 2) % 1); T.hry = 0.45 * s; T.cry = -0.55 * s; T.hx = 0.03 * s; T.hrz = 0.1 * s; set(n, mix(0.6, 2.35, e), 0.35, 0.15, 0, 0.35 * e); onHip(o); foot('L', 0, 0.02 * max(0, s), 0, 0.4 * max(0, s)); foot('R', 0, 0.02 * max(0, -s), 0, 0.4 * max(0, -s)); T.nry = 0.4 * s; },
      james(b, h, d) { const s = sin(b * PI), u = abs(s); both(1.75, 0.35, 1.7 - 1.35 * u, -1.35, 0.35 * u, -0.5 + u); foot('L', 0.02, 0.07 * max(0, s), 0.06 * max(0, s)); foot('R', -0.02, 0.07 * max(0, -s), 0.06 * max(0, -s)); T.hrz = -0.12 * s; T.crx = 0.12 * d; T.nrx = 0.28 * d - 0.1; T.nrz = 0.1 * s; },
    };

    const ACTS = {
      stand(u, t) { breathe(t, 0.7); both(0.34, 0.06, 0.28); T.mouth = 0.55; },
      idle(u, t) { breathe(t); TEMPER[who](t + seed * 3); },
      dance(u, t, o, beat) { const b = (floor(beat.count) || 0) + beat.phase + (o.shift || 0), p = b % 1, d = exp(-p * 4.5), bar = b % 8, h = bar > 7.5 || bar < 1.2 ? 1 : 0; T.k = 1.35; MOVES[who](b, h, d); T.hy = -0.042 * d + 0.012 * (1 - d); T.sq = -0.085 * d + 0.035 * (1 - d); T.mouth = 0.8; if (h) { both(2.4, 0.05, 0.15, 0, 0.42, 0.2); T.nrx = -0.2; T.hy += 0.012; T.sq += 0.04; T.mouth = 1; T.oy = 0.05 * abs(sin(b * PI)); } },
      cheer(u, t) { const w = (t * 2.3 + seed) * PI, j = abs(sin(w)), s = sign(sin(w)); T.k = 1.3; T.oy = 0.085 * j; T.sq = 0.1 * j - 0.07 * (1 - j) ** 2; T.hy = -0.03 * (1 - j) ** 2; set('L', 2.38 + 0.12 * s, 0.05, 0.2 + 0.25 * (1 - j), 0, 0.4, 0.3 * s); set('R', 2.38 - 0.12 * s, 0.05, 0.2 + 0.25 * (1 - j), 0, 0.4, -0.3 * s); foot('L', 0.01, 0.03 * j, 0, 0.7 * j); foot('R', -0.01, 0.03 * j, 0, 0.7 * j); T.nrx = -0.16 * j; T.nrz = 0.08 * s; T.mouth = 1; },
      wave(u, t, o) { const d = o.side || (index % 2 ? -1 : 1), s = d > 0 ? 'L' : 'R', w = sin(u * TAU * 2.2); breathe(t); both(0.36, 0.05, 0.3); set(s, girl ? 1.8 : 1.95, girl ? 0.25 : 0.12, (girl ? 0.55 : 0.75) + 0.5 * w, -1.5, girl ? 0.5 : 0.3, 0.55 * sin(u * TAU * 2.2 - 0.8)); T.crz = d * 0.06; T.nrz = -d * 0.1; T.hx = -d * 0.02; T.hy = -0.006 + 0.008 * abs(w); T.mouth = 0.8; if (o.at?.length) reach(s, 'space', ...o.at, 0.5); },
      sit(u, t) { const w = sin(t * 1.7 + seed); breathe(t); T.hy = -0.148; T.crx = -0.06; both(0.5, 0.25 + 0.03 * w, 0.45); if (index % 2) for (const s of 'LR') reach(s, 'hips', side[s].d * 0.095, 0.05, 0.135); const z = girl ? 0.215 : 0.165; foot('L', 0.012, 0.022, z, -0.95 + 0.22 * w); foot('R', -0.012, 0.022, z, -0.95 - 0.22 * w); T.nrz = 0.05 * w; T.mouth = 0.55; if (girl) T.flare = 0.88; },
      hang(u, t) {                                                           // the head points to -x, both hands hold the rail at the root, the legs dangle: James in the photo
        const w = sin(t * 2.1 + seed), k = sin(t * 7), z = 1.1 + 0.05 * w, c = cos(z), s = sin(z), px = -0.4, py = -0.005 + 0.014 * sin(t * 3.4);
        const dangle = (n, x, y, f) => { x -= px; y -= py; foot(n, c * x + s * y - side[n].d * P.gap, 0.5 - s * x + c * y - ANKLE, f, 0.35); };             // from the root into the lying body
        T.ox = px; T.oy = py - 0.5; T.oz = -0.09; T.orz = z; T.fr = -z; T.crz = 0.44 + 0.04 * w; T.cry = 0.16; T.nrz = 0.1 - 0.08 * w; T.nrx = -0.12; T.nry = 0.1 * w;
        reach('L', 'root', 0, 0.05, 0.012); reach('R', 'root', 0, -0.045, 0.02, 1, 0.9); dangle('L', -0.02 + 0.02 * k, -0.33 + 0.03 * k, -0.04 + 0.06 * k); dangle('R', -0.16 - 0.02 * k, -0.35 - 0.03 * k, -0.04 - 0.06 * k); T.wind = 1; T.mouth = 1; },
      tpose() { T.k = 3; both(PI / 2, 0, 0); T.mouth = 0; T.wide = 1; },
      float(u, t) { const w = t * 3.4 + seed, b = sin(t * 2.4 + seed * 2); T.oy = -0.4 + 0.022 * b; T.lz = 0.06 * sin(t * 1.3 + seed); T.crx = -0.05; set('L', 1.32 + 0.2 * sin(w), 0.45 + 0.4 * cos(w), 0.35, 0, 0.1, 0.4 * sin(w - 1)); set('R', 1.32 + 0.2 * sin(w + 2.4), 0.45 + 0.4 * cos(w + 2.4), 0.35, 0, 0.1, 0.4 * sin(w + 1.4)); foot('L', 0, 0.03, 0.06 * sin(w * 1.5), 0.6); foot('R', 0, 0.03, -0.06 * sin(w * 1.5), 0.6); T.nrx = -0.1 - 0.05 * b; T.nrz = 0.07 * sin(t * 1.3 + seed + 1); T.flare = 0.5; T.mouth = 0.75; },
      selfie(u, t, o) { const d = o.side || -1, s = d > 0 ? 'L' : 'R'; breathe(t, 0.6); both(0.36, 0.05, 0.3); if (o.at?.length) reach(s, 'space', ...o.at); else reach(s, 'root', d * (P.sh + 0.13), 0.36, 0.46); T.cry = -d * 0.22; T.crz = -d * 0.05; T.nrz = -d * 0.09; T.hx = d * 0.01; T.mouth = 0.9; },
      hug(u, t, o) { const w = sin(t * 1.5 + seed); breathe(t, 0.8); for (const [s, d] of [['L', 1], ['R', -1]]) if (!o.side || o.side === d) set(s, 1.42 + 0.03 * w, -0.32, 0.42, -0.25, 0.22, 0.45); T.crz = 0.03 * w; T.nrz = (o.side || 0) * -0.12 + 0.04 * w; T.nrx = -0.04; T.mouth = 0.95; },
      lean(u, t, o) { const d = o.side || 1; breathe(t, 0.8); both(0.34, 0.06, 0.3); T.nrz = -d * 0.36; T.crz = -d * 0.1; T.hx = d * 0.018; T.hrz = d * 0.04; T.mouth = 0.6; },

      crouch(u) { const e = 1 - (1 - clamp(u / 0.09)) ** 2; T.k = 2.5; T.hy = -0.07 * e; T.sq = -0.17 * e; T.hrx = 0.12 * e; T.crx = 0.34 * e; T.nrx = -0.36 * e; both(0.42, -1.15 * e, 0.35); foot('L', 0.012, 0, 0); foot('R', -0.012, 0, 0); T.mouth = 0.2; },
      jump(u, t, o) { const p = clamp(u / o.sec), up = 1 - soft(0.1, 0.42, p), k = soft(0.14, 0.4, p) * (1 - soft(0.58, 0.85, p)), down = soft(0.6, 0.95, p), f = soft(0, 0.2, p), w = 0.6 + 0.4 * o.power;
        T.k = 1.75; LEAP[who](k * w, f * (0.75 + 0.25 * o.power)); T.La += 0.22 * down; T.Ra += 0.22 * down; T.sq = 0.21 * up * w - 0.05 * k + 0.1 * down; T.hy = 0.022 * up; T.hrx = 0.08 * up; T.crx = -0.22 * up + 0.24 * k; T.nrx = -0.2 * up + 0.12 * k + 0.2 * down;
        for (const s of 'LR') { T[s + 'p'] += 0.95 * up - 0.35 * down; T[s + 'z'] += -0.03 * up + 0.035 * down; T[s + 'y'] += -0.012 * down; } T.mouth = 0.55 + 0.45 * k; const turn = soft(0.06, 0.9, p) * TAU; if (o.spin === 'twirl') { twirl = turn; both(mix(1.3, 0.5, soft(0.1, 0.35, p) * (1 - soft(0.6, 0.85, p))), 0.5, 1.5); } if (o.spin === 'flip') { tumble = turn; both(0.9, 0.9, 1.5); foot('L', 0, 0.13 * k, 0.09 * k); foot('R', 0, 0.13 * k, 0.09 * k); T.crx = 0.55 * k; T.nrx = 0.3 * k; } },
      land(u, t, o) { const e = (1 - soft(0.2, 1, u / 0.35)) * o.power; T.hy = -0.055 * e; T.crx = 0.2 * e; T.nrx = 0.12 * e; both(mix(0.34, 1.35, e), 0.1, 0.3 + 0.2 * e, 0, 0, -0.3 * e); foot('L', 0.02 * e, 0, 0.008); foot('R', -0.02 * e, 0, -0.008); T.mouth = 0.5 + 0.3 * e; },
      flail(u, t) { const w = u * TAU * 3.1; T.k = 2.4; set('L', 1.75 + 0.8 * sin(w), 0.95 * cos(w), 0.35, 0, 0.3, 0.6 * sin(w - 1)); set('R', 1.75 + 0.8 * sin(w + 2.5), 0.95 * cos(w + 2.5), 0.35, 0, 0.3, 0.6 * sin(w + 1.5)); foot('L', 0.02, 0.06 + 0.04 * cos(w), 0.11 * sin(w), 0.5); foot('R', -0.02, 0.06 - 0.04 * cos(w), -0.11 * sin(w), 0.5); T.hrz = 0.14 * sin(w); T.crz = -0.22 * sin(w); T.cry = 0.3 * cos(w); T.nry = 0.4 * sin(w * 1.5); T.nrz = 0.2 * cos(w); T.nrx = -0.25; T.sq = 0.06; T.mouth = 1; T.wide = 1; },
      wobble(u, t, o) { const p = u / o.sec, e = 1 - soft(0.55, 1, p), w = u * TAU * 2.6, d = o.side || 1, s = d > 0 ? 'R' : 'L', a = d * (0.34 * sin(u * TAU * 1.15) + 0.06) * e; T.k = 1.8; T.lz = -a; T.crz = 1.0 * a; T.nrz = 0.35 * a; T.hx = d * 0.03 * e; set('L', 1.6 + 0.75 * e * sin(w), 0.85 * e * cos(w), 0.25, 0, 0.2 * e); set('R', 1.6 + 0.75 * e * sin(w + PI), 0.85 * e * cos(w + PI), 0.25, 0, 0.2 * e); foot(s, -d * 0.05 * e, 0.08 * e, 0.03 * e, 0.4 * e); T.mouth = 0.9; T.wide = e; },
      hit(u, t, o) { const p = clamp(u / o.sec), up = 1 - soft(0.08, 0.2, p), bonk = soft(0.1, 0.2, p) * (1 - soft(0.35, 0.8, p)), k = soft(0.3, 0.8, p); T.k = 2.4; T.sq = 0.22 * up - 0.24 * bonk + 0.07 * k; T.nrx = -0.12 * up + 0.34 * bonk; T.crx = -0.12 * up + 0.16 * bonk; both(0.4 + 1.7 * k, -0.8 * up, 0.25 + 0.3 * bonk, 0, 0.15 * k); for (const s of 'LR') foot(s, 0, 0.055 * bonk, -0.03 * up, 1.0 * up + 0.3 * k); T.mouth = 0.4 + 0.6 * k; T.wide = -bonk; },
      shiver(u, t, o) { const e = 1 - soft(0.75, 1, u / o.sec), w = sin(u * TAU * 11); T.k = 2.6; T.sq = -0.06 * e; T.hx = 0.009 * w * e; T.crx = 0.22 * e; T.nrx = 0.16 * e; T.nry = 0.09 * w * e; both(0.32, 0.95 * e, 0.3 + 1.7 * e, 0.35 * e); T.Lw = 0.2 * w; foot('L', -0.014 * e, 0, 0); foot('R', 0.014 * e, 0, 0); T.mouth = 0.25 + 0.2 * w * e; },
    };
    const KICK = { land: (o) => { V.sq -= 8.6 * o.power; V.nrx += 2.2 * o.power; V.hy -= 0.9 * o.power; charm.va += 5 * o.power; }, jump: () => { V.sq += 1.8; }, wobble: (o) => { V.lz -= (o.side || 1) * 2; }, hit: () => { V.sq += 3; } };

    function begin(name, o) {
      if (ONCE[name]) { o = { ...o, power: clamp(o.power ?? 1, 0, 1.15), sec: o.sec || ONCE[name] }; if (name === 'jump') { jumps++; const own = who === 'justin' ? 'flip' : who === 'james' ? (jumps % 2 ? 'flip' : 'twirl') : 'twirl'; o.spin = o.spin === false ? '' : typeof o.spin === 'string' ? o.spin : o.spin || (o.power > 0.6 && roll() < 0.13) ? own : ''; } shot = { name, o, u: 0 }; KICK[name]?.(o); }
      else if (ACTS[name]) { if (loop.name !== name || o.side !== loop.o.side) loop = { name, o, u: 0 }; else loop.o = o; if (shot && shot.name !== 'land') shot = null; look.next = min(look.next, stage.time + 0.4); }
      if (o.snap) snap = 2;
    }
    const act = (name, o = {}) => { if (typeof o.at === 'number' && o.at > 0) wait.push([o.at, name, { ...o, at: 0 }]); else begin(name, o); };

    // ---- the numbers become a body
    function bendArm(s) {
      const a = side[s], d = a.d, up = SHOULDER - WAIST + 0.034 * soft(1.3, 2.4, X[s + 'a']); let bend = X[s + 'b'], k = 1 + max(-0.2, X[s + 's']); a.arm.position.set(d * P.sh, up, 0);
      q.setFromAxisAngle(X1, -X[s + 'f']).multiply(q2.setFromAxisAngle(Z1, d * (X[s + 'a'] - PI / 2))).multiply(q2.setFromAxisAngle(X1, X[s + 't']));
      const w = clamp(X[s + 'i']); if (w > 0.002) {                          // the palm has a goal: the elbow finds its own way
        v.copy(a.goal); chest.updateMatrix(); if (a.from === 'hips') m.copy(chest.matrix); else { if (a.from === 'space') { root.updateMatrix(); v.applyMatrix4(m.copy(root.matrix).invert()); } m.identity(); for (const o of [lean, body, flip, squash, hips, chest]) { o.updateMatrix(); m.multiply(o.matrix); } }
        v.applyMatrix4(m.invert()); v.sub(v2.set(d * P.sh, up, 0)); const l1 = UPPER, l2 = FORE + PALM, D = v.length(), st = clamp(D / (l1 + l2) / 0.985, 1, 3.4), A = l1 * st, C = l2 * st, al = acos(clamp((A * A + D * D - C * C) / (2 * A * D), -1, 1)), be = PI - acos(clamp((A * A + C * C - D * D) / (2 * A * C), -1, 1));
        v.divideScalar(D || 1); v3.set(d * (1 - a.front), -0.25, a.front ? 1 : -0.45); v3.addScaledVector(v, -v3.dot(v)).normalize();                       // v: to the goal. v3: where the elbow points
        v2.copy(v).multiplyScalar(cos(al)).addScaledVector(v3, sin(al)).multiplyScalar(d); v4.copy(v).multiplyScalar(sin(al)).addScaledVector(v3, -cos(al)); v3.crossVectors(v4, v2); q3.setFromRotationMatrix(m2.makeBasis(v2, v3, v4)); q.slerp(q3, w); bend = mix(bend, be, w); k = mix(k, st, w);
      }
      a.arm.quaternion.copy(q); a.arm.scale.x = k; a.fore.rotation.y = -d * bend; a.hand.scale.x = 1 / k; a.hand.rotation.y = -d * X[s + 'w'] * (1 - w);
    }
    function bendLeg(s) {
      const a = side[s], d = a.d, l1 = THIGH - KNEE, l2 = KNEE - ANKLE; q.copy(hips.quaternion).invert(); v.set(d * P.gap + X[s + 'x'], ANKLE + X[s + 'y'], X[s + 'z']).sub(hips.position).applyQuaternion(q); v.x -= d * P.gap; v.y -= THIGH - HIP;
      const L = max(0.012, v.length()), k = max(1, L / (l1 + l2)), D = min(L, (l1 + l2) * 0.9998), al = acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), be = PI - acos(clamp((l1 * l1 + l2 * l2 - D * D) / (2 * l1 * l2), -1, 1));
      v.divideScalar(-L); v3.set(0, -v.z, v.y); if (v3.lengthSq() < 1e-6) v3.set(0, 0, 1); v3.normalize(); v2.crossVectors(v, v3); a.leg.quaternion.setFromRotationMatrix(m2.makeBasis(v2, v, v3)).multiply(q2.setFromAxisAngle(X1, -al)); a.leg.scale.y = k; a.shin.rotation.x = be;
      q2.setFromAxisAngle(X1, be); q3.copy(hips.quaternion).multiply(a.leg.quaternion).multiply(q2).invert(); a.foot.quaternion.copy(q3).multiply(q.setFromAxisAngle(Z1, X.fr)).multiply(q.setFromAxisAngle(Y1, d * 0.17)).multiply(q2.setFromAxisAngle(X1, X[s + 'p'])); a.foot.scale.y = 1 / k;
    }
    const spring = (x, vel, to, w, z, dt) => { const wd = w * sqrt(1 - z * z), e = exp(-z * w * dt), c = cos(wd * dt), s = sin(wd * dt) / wd, d = x - to; return [to + e * (d * (c + z * w * s) + vel * s), e * (vel * (c - z * w * s) - d * w * w * s)]; };      // exact, so 30 and 120 pictures a second look the same

    let now = loop, gazeX = 0, gazeY = 0, held = false, stiff = false;
    function update(dt, t, beat) {
      dt = clamp(dt, 1e-4, 0.1); beat ||= { count: 0, phase: 0, level: 0 };
      // how fast is it carried around? A big leap is a change of scene, then everybody is in place at once
      const p = root.position; let nx = 0, ny = 0; last ||= p.clone(); if (last.distanceToSquared(p) > 2) { vx = vy = 0; snap = 2; } else { const dx = p.x - last.x, dz = p.z - last.z; nx = (dx * cos(yaw) - dz * sin(yaw)) / dt; ny = (p.y - last.y) / dt; } last.copy(p);
      const n = Math.ceil(dt * 70 - 0.2), h = dt / n; for (let i = 1; i <= n; i++) think(h, t - dt + i * h, beat, nx, ny); if (snap) snap--; show(dt, t);
    }
    function think(dt, t, beat, nx, ny) {
      for (let i = wait.length - 1; i >= 0; i--) if ((wait[i][0] -= dt) <= 0) { const [, n, o] = wait.splice(i, 1)[0]; begin(n, o); }
      const p = root.position, f0 = 1 - exp(-dt * 30), ovx = vx, ovy = vy; vx += (nx - vx) * f0; vy += (ny - vy) * f0;
      // what does it want to do?
      Object.assign(T, REST); twirl = 0; tumble = 0; loop.u += dt; if (shot && (shot.u += dt) >= shot.o.sec) shot = null; now = shot || loop; ACTS[now.name](now.u, t, now.o, beat);
      // where does it look? At the viewer most of the time, then at a friend, then somewhere
      const free = now.name === 'idle' || now.name === 'stand' || now.name === 'sit' || now.name === 'float'; stiff = now.name === 'tpose';
      if (t > look.next) { const r = roll(); look.next = t + 1.3 + roll() * 2.8; look.pitch = 0; if (r < 0.5 || !free) look.yaw = 0; else if (r < 0.86) { const f = toys[WHO[(index + 1 + floor(roll() * 3)) % 4]]?.root.position; look.yaw = f ? clamp(atan2(f.x - p.x, f.z - p.z + 0.35), -1.35, 1.35) : 0; } else { look.yaw = (roll() - 0.5) * 1.6; look.pitch = 0.3 * roll(); } }
      if (look.hold > 0) look.hold -= dt; held = look.hold > 0; gazeX = held ? look.x * 0.75 + yaw : look.yaw; gazeY = held ? look.y * 0.45 : look.pitch;
      if (!stiff && now.name !== 'hang' && now.name !== 'flail') { T.nry += clamp(gazeX - yaw, -1, 1) * (free || held ? 0.62 : 0.3); T.nrx -= gazeY * 0.7; } if (abs(yawTo - yaw) > 0.05) T.nry += clamp((yawTo - yaw) * 0.35, -0.4, 0.4);          // the head turns first
      // the springs
      const K = T.k; for (const [keys, f, z0] of SPRINGS) { const w = f * K, z = min(0.97, z0 * (K > 1 ? sqrt(K) : 1)), wd = w * sqrt(1 - z * z), e = exp(-z * w * dt), c = cos(wd * dt), s = sin(wd * dt) / wd, a = e * (c + z * w * s), b = e * s, g = e * (c - z * w * s), h = e * w * w * s; for (const n of keys) { const d = X[n] - T[n], u = V[n]; if (snap) { X[n] = T[n]; V[n] = 0; } else { X[n] = T[n] + a * d + b * u; V[n] = g * u - h * d; } } }
      [yaw, yawV] = snap ? [yawTo, 0] : spring(yaw, yawV, yawTo, 2.5 * TAU, 0.78, dt); [size.x, size.v] = spring(size.x, size.v, size.to, 3 * TAU, 0.34, dt); [headSq, headSqV] = spring(headSq, headSqV, X.sq * 0.62, 5.5 * TAU, 0.5, dt); steps += abs(yawV) * dt * 5;
      // what hangs loose: the hem and the pendant
      const ax = (vx - ovx) / dt, ay = (vy - ovy) / dt, drop = clamp(-vy * 0.13, -0.12, 0.75) + T.flare, slide = clamp(vx * 0.09 + V.hx * 0.5 + yawV * 0.02, -0.45, 0.45), whirl = min(0.5, abs(yawV + (twirl ? 9 : 0)) * 0.05), gust = (n) => T.wind * (0.45 + 0.4 * sin(t * 17 + n) + 0.2 * sin(t * 29 + n * 2));
      for (const [k, n] of [['F', 0], ['B', 1.3], ['L', 2.1], ['R', 3.4]]) { const h = hem[k], to = clamp(drop + whirl + gust(n) + (k === 'L' ? -slide : k === 'R' ? slide : 0) + (k === 'F' ? max(X.Lz, X.Rz) * 2.2 - X.hrx * 0.6 : k === 'B' ? -min(X.Lz, X.Rz) * 2 : 0), -0.1, now.name === 'sit' ? 1.35 : 1.05); [h[0], h[1]] = snap ? [to, 0] : spring(h[0], h[1], to, 2.9 * TAU, 0.32, dt); }
      const pitch = max(0, X.hrx + X.crx + X.lx); charm.vb -= clamp(ax * 0.05 + (V.hx * 2 + V.crz) * 0.05, -8, 8) * dt * 10; charm.va += clamp(-ay * 0.02, -1, 1) * dt * 12; [charm.a, charm.va] = spring(charm.a, charm.va, pitch + clamp(-vy * 0.08, 0, 0.7), 1.9 * TAU, 0.13, dt); [charm.b, charm.vb] = spring(charm.b, charm.vb, -(X.hrz + X.crz + X.lz), 1.5 * TAU, 0.1, dt); if (charm.a < 0) { charm.a = 0; charm.va *= -0.35; }
    }
    function show(dt, t) {
      // the body
      lean.rotation.set(X.lx, 0, X.lz); body.rotation.y = yaw + twirl; flip.position.set(X.ox, 0.5 + X.oy, X.oz); flip.rotation.set(X.orx + tumble, X.ory, X.orz); const sy = max(0.5, 1 + X.sq), sx = 1 / sqrt(sy); squash.scale.set(sx, sy, sx);
      hips.position.set(X.hx, HIP + X.hy, X.hz); hips.rotation.set(X.hrx, X.hry, X.hrz); chest.rotation.set(X.crx, X.cry, X.crz); neck.rotation.set(X.nrx, X.nry, X.nrz); const hy = max(0.6, 1 + headSq), hx = 1 / sqrt(hy); skull.scale.set((size.x * hx) / sx, (size.x * hy) / sy, (size.x * hx) / sx); skull.position.y = -0.14 * max(0, X.sq);
      const step = min(0.03, abs(yawV) * 0.008), ly0 = X.Ly, ry0 = X.Ry; X.Ly += step * max(0, sin(steps * PI)); X.Ry += step * max(0, -sin(steps * PI)); bendLeg('L'); bendLeg('R'); X.Ly = ly0; X.Ry = ry0; bendArm('L'); bendArm('R');      // small steps while it turns
      bones[B.hemF].rotation.x = -max(-0.05, hem.F[0]); bones[B.hemB].rotation.x = max(-0.05, hem.B[0]); bones[B.hemL].rotation.z = max(-0.05, hem.L[0]); bones[B.hemR].rotation.z = -max(-0.05, hem.R[0]); bones[B.charm].rotation.set(-min(1.3, charm.a), 0, clamp(charm.b, -0.8, 0.8));
      // the face
      if (t > eyes.next) { eyes.next = t + (roll() < 0.18 ? 0.24 : 1.6 + roll() * 3.4); eyes.u = 0; } eyes.u += dt; const shut = T.wide > 0.3 ? 0 : T.wide < 0 ? -T.wide : sin(clamp(eyes.u / 0.15) * PI), gx = clamp((gazeX - yaw - X.nry) * 1.2, -1, 1), gy = clamp(gazeY * 1.6 + X.nrx * 0.5, -1, 1), g = look.now, f = 1 - exp(-dt * 22); g[0] += ((stiff ? 0 : gx) - g[0]) * f; g[1] += ((stiff ? 0 : gy) - g[1]) * f; mouthNow += (T.mouth - mouthNow) * (1 - exp(-dt * 16));
      motion.vx = vx + V.hx + V.crz * -0.2; motion.vy = vy + V.hy + V.sq * 0.5 + V.oy; motion.spin = yawV + V.nry + (twirl || tumble ? 8 : 0); safe(() => { head.blink?.(shut); head.mouth?.(mouthNow); head.gaze?.(g[0], g[1]); head.update?.(dt, t, motion); });
    }
    let mouthNow = 0.4; const motion = { vx: 0, vy: 0, spin: 0 };
    // the same in two steps with a pause after each, so nothing stutters while they are already playing
    async function prepare(look, rest = () => {}) { ready(look); await rest(1); const was = toy.look; safe(() => head.wear?.(look)); safe(() => head.wear?.(was)); await rest(1); }
    const toy = { root, who, wear, ready, prepare, act, update, hands, head, look: '', turn(y = 0, now) { yawTo = y; if (now) { yaw = y; yawV = 0; } }, gaze(x, y) { if (x === undefined) look.hold = 0; else { look.x = clamp(x, -1, 1); look.y = clamp(y || 0, -1, 1); look.hold = 4; } }, big(k = 1) { size.to = k; }, get doing() { return (shot || loop).name; } };
    return toy;
  }

  const toys = {}; WHO.forEach((w, i) => (toys[w] = makeToy(w, i))); for (const w of WHO) toys[w].wear('beach'); return toys;
}
