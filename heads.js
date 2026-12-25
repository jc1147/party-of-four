// The four heads, vinyl toys with a likeness. Everything is sculpted here: one smooth lump per person (a distance field), and hair, hats, glasses and mouths laid onto it.
//   const h = makeHead(stage, kit, 'justin'); h.wear('beach'); h.mouth(0.6); h.blink(0); h.gaze(0.3, 0); h.update(dt, t, { vx, vy, spin });
// root's origin is the neck joint, the face looks to +z. One look is one mesh with everything, one for eyes and mouth, and one for Cece's and James's glasses: 2 or 3 draw calls.
// What moves is a morph: hair (x, z, flare), jaw, mouth, blink, gaze (gx, gy).
const { abs, min, max, sin, cos, asin, sqrt, exp, pow, PI, atan2, sign } = Math, TAU = PI * 2, RAD = PI / 180;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, ramp = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, bell = (v, w) => exp(-((v / w) ** 2));
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k], blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const dir = (a, b) => [sin(a) * cos(b), sin(b), cos(a) * cos(b)], swing = (a, b, t) => { const c = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1), o = Math.acos(c), s = sin(o); return s < 1e-4 ? a : unit(add([a[0] * sin((1 - t) * o) / s, a[1] * sin((1 - t) * o) / s, a[2] * sin((1 - t) * o) / s], b, sin(t * o) / s)); };
// a smooth curve through points (t 0..1, round: it closes), and a smooth y(x) through [x, y] pairs
const curve = (P, round = false) => (t) => { const m = P.length, n = round ? m : m - 1, x = (round ? t - Math.floor(t) : clamp(t)) * n, i = min(n - 1, x | 0), f = x - i, q = (k) => (round ? P[(k + m) % m] : P[clamp(k, 0, m - 1)]), a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2); return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
const line = (P) => (x) => { let i = 0; while (i < P.length - 2 && x > P[i + 1][0]) i++; const m = (k) => { const a = P[max(0, k - 1)], b = P[min(P.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }, a = P[i], b = P[i + 1], h = b[0] - a[0], t = clamp((x - a[0]) / h), t2 = t * t, t3 = t2 * t; return a[1] * (2 * t3 - 3 * t2 + 1) + m(i) * h * (t3 - 2 * t2 + t) + b[1] * (3 * t2 - 2 * t3) + m(i + 1) * h * (t3 - t2); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const egg = (x, y, z, rx, ry, rz) => { const a = x / rx, b = y / ry, c = z / rz, l = sqrt(a * a + b * b + c * c), p = a / rx, q = b / ry, r = c / rz, m = sqrt(p * p + q * q + r * r); return m > 1e-9 ? (l * (l - 1)) / m : -min(rx, ry, rz); };

// ---- how each finish shines: [roughness, metal]. A tiny picture holds them, so one mesh can have them all
const FINISH = { skin: [0.56, 0], hair: [0.4, 0], vinyl: [0.55, 0], cloth: [0.9, 0], fur: [1, 0], gloss: [0.13, 0], satin: [0.3, 0], gold: [0.3, 0.3], chrome: [0.12, 1] }, NAMES = Object.keys(FINISH);

// ---- the people. skull: half width. jaw: half width, height. angle: the corner of the jaw, x, y, size. chin: half width, half height, height. smile: height of the corners, then [calm, laughing]: half width, how deep the upper and the lower edge hang
export const SKIN = { justin: '#dfa97f', cece: '#e0aa85', svetlana: '#fcd2b5', james: '#fac8aa' };           // for arms, legs and necks too
const WHO = {
  justin: { skin: SKIN.justin, deep: '#c4704a', blush: '#d8603e', rosy: 0.3, lip: '#b5674c', hair: '#1c1412', shine: '#5a4c45', brow: '#1f1512', eye: ['#140a07', '#5b3420'], skull: 0.21, jaw: [0.194, 0.166], angle: [0.1, 0.1, 0.08], chin: [0.086, 0.06, 0.038], cheek: 0.062, nose: [0.035, 0.028, 0.208],
    eyes: { x: 0.086, y: 0.272, rx: 0.0235, ry: 0.031 }, brows: { p: [[0.036, 0.341], [0.084, 0.349], [0.138, 0.323]], r: 0.0112 }, smile: { y: 0.149, w: [0.098, 0.102], up: [0.005, 0.004], low: [0.054, 0.1], teeth: 0.046, lip: [0.0046, 0.0072] } },
  cece: { skin: SKIN.cece, deep: '#c8714e', blush: '#e0574a', rosy: 0.4, lip: '#c9625f', hair: '#171012', shine: '#74505a', brow: '#1d1110', eye: ['#120808', '#54301f'], skull: 0.216, jaw: [0.196, 0.17], angle: [0.086, 0.112, 0.068], chin: [0.062, 0.05, 0.043], cheek: 0.068, nose: [0.032, 0.025, 0.208], lashes: 1.1,
    eyes: { x: 0.089, y: 0.267, rx: 0.026, ry: 0.0335 }, brows: { p: [[0.04, 0.342], [0.092, 0.355], [0.146, 0.327]], r: 0.0066 }, smile: { y: 0.147, w: [0.081, 0.087], up: [0.003, 0.003], low: [0.044, 0.084], teeth: 0.038, lip: [0.0078, 0.0108] } },
  svetlana: { skin: SKIN.svetlana, deep: '#ea9c7e', blush: '#f08377', rosy: 0.42, lip: '#dc7f7a', hair: '#d2ad74', shine: '#fff2d0', root: '#8f6f49', tip: '#f3dcaf', brow: '#96734f', eye: ['#141a22', '#4f8494'], skull: 0.206, jaw: [0.176, 0.17], angle: [0.074, 0.112, 0.068], chin: [0.054, 0.05, 0.04], cheek: 0.056, nose: [0.027, 0.024, 0.206], lashes: 0.9,
    eyes: { x: 0.085, y: 0.268, rx: 0.0245, ry: 0.0325 }, brows: { p: [[0.038, 0.339], [0.088, 0.35], [0.14, 0.325]], r: 0.0062 }, smile: { y: 0.146, w: [0.063, 0.073], up: [0.003, 0.004], low: [0.028, 0.07], teeth: 0.03, lip: [0.0062, 0.009] } },
  james: { skin: SKIN.james, deep: '#e88f70', blush: '#f0705c', rosy: 0.6, lip: '#cf7a68', hair: '#33201a', shine: '#7b5140', brow: '#3a241b', eye: ['#17110f', '#54645a'], skull: 0.218, jaw: [0.21, 0.166], angle: [0.118, 0.092, 0.084], chin: [0.098, 0.057, 0.042], cheek: 0.064, nose: [0.034, 0.028, 0.212],
    eyes: { x: 0.087, y: 0.272, rx: 0.0235, ry: 0.031 }, brows: { p: [[0.036, 0.34], [0.086, 0.35], [0.142, 0.323]], r: 0.0116 }, smile: { y: 0.15, w: [0.071, 0.08], up: [0.004, 0.005], low: [0.037, 0.092], teeth: 0.031, lip: [0.0046, 0.0068] } },
};

// ---- clay: painted nets, melted into one mesh
class Clay {
  constructor(four = false) { this.at = []; this.color = []; this.shine = []; this.index = []; this.moves = {}; this.poles = []; this.four = four; }
  get size() { return this.at.length / 3; }
  // nu x nv cells: at(u, v) gives a point, look(u, v, p) a colour. round, loop: the net closes along u, along v. out: a direction the outside looks to (else: away from its own middle). moves: name -> (p, u, v) => how far a point goes
  grid(nu, nv, at, look, { round = false, loop = false, finish = 'vinyl', out = null, moves = null, skip = null } = {}) {
    const base = this.size, w = round ? nu : nu + 1, h = loop ? nv : nv + 1, A = this.at, shine = (NAMES.indexOf(finish) + 0.5) / NAMES.length, go = Object.entries(moves || {}).filter(([, f]) => f).map(([k, f]) => { const a = []; (this.moves[k] ??= []).push([base, a]); return [f, a]; }), gone = skip ? [] : null, T = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = i / nu, v = j / nv, p = at(u, v), c = look(u, v, p); A.push(p[0], p[1], p[2]); this.color.push(c[0], c[1], c[2]); if (this.four) this.color.push(c[3] ?? 1); this.shine.push(shine, 0.5); for (const [f, a] of go) { const q = f(p, u, v); a.push(q[0], q[1], q[2]); } gone?.push(skip(p, u, v)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = j * w + ((i + 1) % w), J = ((j + 1) % h) * w, c = J + ((i + 1) % w), d = J + i; if (gone && gone[a] && gone[b] && gone[c] && gone[d]) continue; T.push(a, b, c, a, c, d); }
    // which side is outside
    const m = [0, 0, 0], n = this.size - base; for (let i = 0; i < n * 3; i++) m[i % 3] += A[base * 3 + i] / n; let s = 0;
    for (let i = 0; i < T.length; i += 3) { const P = (k) => { const q = (base + T[i + k]) * 3; return [A[q] - m[0], A[q + 1] - m[1], A[q + 2] - m[2]]; }, a = P(0), b = P(1), c = P(2); if (out) { const q = cross(sub(b, a), sub(c, a)); s += q[0] * out[0] + q[1] * out[1] + q[2] * out[2]; } else { const q = cross(b, c); s += a[0] * q[0] + a[1] * q[1] + a[2] * q[2]; } }
    for (let i = 0; i < T.length; i += 3) s < 0 ? this.index.push(base + T[i], base + T[i + 2], base + T[i + 1]) : this.index.push(base + T[i], base + T[i + 1], base + T[i + 2]);
    for (const j of loop ? [] : [0, nv]) { const q = (base + j * w) * 3; if (abs(A[q] - A[q + 3]) + abs(A[q + 1] - A[q + 4]) + abs(A[q + 2] - A[q + 5]) < 1e-6) this.poles.push([base + j * w, w]); }
    return this;
  }
  // a round limb along a path. ref: where its front looks (or a function of the point), size(v) gives the radius to the side and to the front
  limb(nu, nv, path, ref, size, look, more = {}) {
    const K = []; for (let j = 0; j <= nv; j++) { const v = j / nv, p = path(v), T = unit(sub(path(more.loop ? v + 0.01 : min(1, v + 0.01)), path(more.loop ? v - 0.01 : max(0, v - 0.01)))), S = unit(cross(T, typeof ref === 'function' ? ref(p, v) : ref)), F = cross(S, T); K.push([p, S, F, size(v)]); }
    return this.grid(nu, nv, (u, v) => { const [p, S, F, r] = K[Math.round(v * nv)], a = u * TAU, k = r[2] ? r[2](a) : 1, x = sin(a) * r[0] * k, z = cos(a) * r[1] * k; return [p[0] + S[0] * x + F[0] * z, p[1] + S[1] * x + F[1] * z, p[2] + S[2] * x + F[2] * z]; }, look, { round: true, ...more });
  }
  ball(c, r, color, more = {}, nu = 10, nv = 7) { const R = Array.isArray(r) ? r : [r, r, r]; return this.grid(nu, nv, (u, v) => { const b = v * PI, a = u * TAU; return [c[0] + sin(b) * sin(a) * R[0], c[1] + cos(b) * R[1], c[2] + sin(b) * cos(a) * R[2]]; }, typeof color === 'function' ? color : () => color, { round: true, ...more }); }
  mesh(THREE, material, order, cast) {
    const g = new THREE.BufferGeometry(), n = this.size, set = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); set('position', this.at, 3); set('color', this.color, this.four ? 4 : 3); set('uv', this.shine, 2); g.setIndex(this.index); g.computeVertexNormals();
    const N = g.attributes.normal.array; for (const [b, w] of this.poles) { const s = [0, 0, 0]; for (let i = 0; i < w * 3; i++) s[i % 3] += N[b * 3 + i]; const u = unit(s); for (let i = 0; i < w * 3; i++) N[b * 3 + i] = u[i % 3]; }
    if (order.length) { g.morphTargetsRelative = true; g.morphAttributes.position = order.map((k) => { const a = new Float32Array(n * 3); for (const [b, d] of this.moves[k] || []) a.set(d, b * 3); return new THREE.BufferAttribute(a, 3); }); }
    const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = true; m.userData.order = order; return m;
  }
}

// ---- the lump: the head without hair, and ways to find its skin
const MID = [0, 0.24, 0], lumps = {};
const lump = (who) => (lumps[who] ??= (() => {
  const P = WHO[who], [jw, jy] = P.jaw, [ax, ay, ar] = P.angle, [cw, ch, cy] = P.chin, [nw, nh, ny] = P.nose, k = P.cheek;
  const f = (x, y, z) => { const X = abs(x); let d = egg(x, y - 0.303, z + 0.012, P.skull, 0.23, 0.232); d = smin(d, egg(x, y - jy, z - 0.022, jw, 0.155, 0.188), 0.1); d = smin(d, egg(X - ax, y - ay, z - 0.045, ar, ar * 0.95, 0.105), 0.09); d = smin(d, egg(x, y - cy, z - 0.118, cw, ch, 0.072), 0.075); d = smin(d, egg(X - 0.122, y - 0.194, z - 0.142, k, k * 0.85, 0.052), 0.08); d = smin(d, egg(x, y - 0.255, z - 0.212, 0.016, 0.05, 0.02), 0.035); return smin(d, egg(x, y - ny, z - 0.236, nw, nh, 0.034), 0.022); };
  const hit = (d, lift = 0) => { let r = 0.3; for (let i = 0; i < 14; i++) { const q = f(MID[0] + d[0] * r, MID[1] + d[1] * r, MID[2] + d[2] * r); r -= q * 0.96; if (abs(q) < 4e-4) break; } return add(MID, d, r + lift); };      // the skin in a direction, seen from the middle
  // the face from the front: how far out it is at x, y
  const NX = 24, NY = 34, S = 0.0105, Z = new Float32Array((NX + 1) * (NY + 1)); for (let j = 0; j <= NY; j++) { let z = 0.3; for (let i = 0; i <= NX; i++) { z = max(z + 0.02, 0.1); for (let q = 0; q < 16; q++) { const d = f(i * S, 0.01 + j * S * 1.3, z); z -= d * 0.92; if (abs(d) < 4e-4 || z < -0.05) break; } Z[j * (NX + 1) + i] = max(z, -0.05); } }
  const deep = (x, y) => { const a = clamp(abs(x) / S, 0, NX - 0.001), b = clamp((y - 0.01) / S / 1.3, 0, NY - 0.001), i = a | 0, j = b | 0, u = a - i, v = b - j, q = j * (NX + 1) + i; return mix(mix(Z[q], Z[q + 1], u), mix(Z[q + NX + 1], Z[q + NX + 2], u), v); };
  const on = (x, y, lift = 0) => { const z = deep(x, y); if (!lift) return [x, y, z]; const e = 0.012, n = unit([(deep(x - e, y) - deep(x + e, y)) / (2 * e), (deep(x, y - e) - deep(x, y + e)) / (2 * e), 1]); return [x + n[0] * lift, y + n[1] * lift, z + n[2] * lift]; };
  // the jaw drops when they laugh: jaw(p) is how far a point goes, onOpen the face with an open mouth
  const drop = 0.03, w = (y) => ramp(0.165, 0.055, y), jaw = (p) => [0, -drop * w(p[1]) * ramp(-0.08, 0.08, p[2]), 0], onOpen = (x, y, lift = 0) => { let q = y; for (let i = 0; i < 4; i++) q = y + drop * w(q); const p = on(x, q, lift); p[1] += y - q; return p; };
  return { P, f, hit, on, onOpen, jaw };
})());

export function makeHead(stage, kit, who) {
  const { THREE } = stage, F = lump(who), { P, f, hit, on, onOpen, jaw } = F, root = new THREE.Group(), looks = {}, C = new THREE.Color(), tone = (h) => { C.set(h); return [C.r, C.g, C.b]; }, side = [-1, 1];
  const T = Object.fromEntries(['skin', 'deep', 'blush', 'lip', 'hair', 'shine', 'brow'].map((k) => [k, tone(P[k])])), WHITE = tone('#fffdf8'), BLACK = tone('#17171b'), GOLD = tone('#ffc552'), RED = tone('#d3202c'), roots = tone(P.root || P.hair), tips = tone(P.tip || P.hair);
  const material = () => kit.person('toy', { roughness: 1, metalness: 1, roughnessMap: palette(THREE), metalnessMap: palette(THREE) });
  // things that hang swing: w is how loose a point is (0 fixed .. 1 the tip)
  const loose = (w) => ({ x: (p, u, v) => { const k = w(p, u, v); return [k * 0.13, -k * k * 0.02, 0]; }, z: (p, u, v) => { const k = w(p, u, v); return [0, -k * k * 0.02, k * 0.13]; }, flare: (p, u, v) => { const k = w(p, u, v), l = sqrt(p[0] * p[0] + p[2] * p[2]) || 1; return [(p[0] / l) * k * 0.1, k * 0.075, (p[2] / l) * k * 0.1]; } });
  const hang = loose((p) => pow(clamp((0.16 - p[1]) / 0.42), 1.4));

  // ---- skin and ears. The neck comes with the body
  const COLS = [0, 3, 6, 9.5, 13.5, 18, 23, 28.5, 34, 40, 47, 55, 64, 75, 88, 102, 118, 136, 157, 180], ROWS = [-90, -74, -61, -51, -44, -38, -33, -28.5, -24, -19.5, -15, -11, -7, -3.5, 0, 4, 8.5, 14, 20.5, 28, 37, 48, 61, 76, 90];
  const around = [...COLS.slice(1, -1).reverse().map((d) => -d), ...COLS].map((d) => d * RAD);
  function skin(K, { shade = null, ears = true, skip = null, under = null } = {}) {                                // under: a hairline. Behind it the skin goes in a little, far behind it there is none
    const edge = under && line(under), at = (u, v) => [abs(around[Math.round(u * around.length) % around.length]) / RAD, ROWS[Math.round(v * (ROWS.length - 1))]];
    K.grid(around.length, ROWS.length - 1, (u, v) => { const a = around[Math.round(u * around.length)], b = ROWS[Math.round(v * (ROWS.length - 1))] * RAD, d = dir(a, b), inside = edge ? b / RAD - edge(abs(a) / RAD) : 0; return hit(d, inside > 8 ? -0.016 : 0); }, (u, v, p) => {
      const [x, y, z] = p, e = 2e-3, d = f(x, y, z), n = unit([f(x + e, y, z) - d, f(x, y + e, z) - d, f(x, y, z + e) - d]), X = abs(x); let o = 0, w = 1; for (let i = 1; i <= 3; i++) { const h = 0.03 * i; o += max(0, h - f(x + n[0] * h, y + n[1] * h, z + n[2] * h)) * w; w *= 0.7; }
      let k = clamp(1 - o * 3.5, 0.3, 1) * mix(0.55, 1, ramp(-1, -0.45, n[1])); if (shade) k *= shade(p);
      let c = blend(T.deep, T.skin, k); const low = ramp(0.45, -0.7, n[1]); c = [c[0] * (1 + 0.12 * low), c[1] * (1 - 0.14 * low), c[2] * (1 - 0.22 * low)]; if (z > 0) c = blend(c, T.blush, P.rosy * (bell(X - 0.132, 0.05) * bell(y - 0.186, 0.038) + 0.45 * bell(X, 0.03) * bell(y - P.nose[2], 0.024)) * k);
      return c;
    }, { round: true, finish: 'skin', moves: { jaw }, skip: (p, u, v) => { if (skip?.(p)) return true; if (!edge) return false; const [a, b] = at(u, v); return b > edge(a) + 16; } });
    if (ears) for (const s of side) { const ear = curve([[0.02, -0.006], [0.5, -0.008], [0.72, 0.004], [0.9, 0.014], [1, 0.004], [0.93, -0.014], [0.6, -0.034]]); K.grid(12, 7, (u, v) => { const [r, d] = ear(v), a = u * TAU, h = cos(a) * r * (0.056 + 0.008 * cos(a)), w = sin(a) * r * 0.038; return [s * (P.skull + 0.008 + d + 0.012 * r * cos(a) - w * 0.75), 0.243 + h, -0.012 - w]; }, (u, v) => blend(v < 0.45 ? T.deep : T.skin, T.blush, v < 0.45 ? 0.35 : 0.18), { round: true, finish: 'skin', out: [s, 0, 0.4] }); }
  }

  // ---- hair, combed: strands run from the hairline to one point (pole). edge: the hairline as [angle, height] pairs in degrees, from the front around her or his left side to the back
  const half = (E) => { const R = E.map(([a, b]) => dir(a * RAD, b * RAD)), L = E.slice(1, -1).reverse().map(([a, b]) => dir(-a * RAD, b * RAD)); return curve([...R, ...L], true); };
  function combed(K, edge, pole, { n = 14, cols = 56, rows = 9, thick = 0.022, groove = 0.4, lift = () => 0, paint, twist = 0, bumps = 0, to = 1, skip = null }) {
    const E = half(edge), g = (u, v) => pow(abs(sin(PI * (n * u + twist * v))), 0.6);
    K.grid(cols, rows, (u, v0) => { const v = pow(v0, 1.25) * to, d = swing(unit(E(u)), pole, v), r = g(u, v); return hit(d, -0.004 + thick * pow(clamp(v / 0.1), 0.5) * (1 - groove * (1 - r) * clamp((1 - v) * 3) + bumps * sin(v * 30 + (((n * u + 1) % 1) < 0.5 ? 0 : PI)) * r) + lift(d, v, u)); }, (u, v0, p) => paint(u, pow(v0, 1.25) * to, g(u, pow(v0, 1.25) * to), p), { round: true, finish: 'hair', skip });
  }
  const HAIRLINE = [[0, 43], [15, 45], [31, 50], [47, 44], [60, 27], [68, 6], [75, -5], [83, 2], [92, 15], [106, 11], [120, -8], [138, -26], [160, -33], [180, -35]];
  const SLEEK = [[0, 30], [30, 34], [52, 24], [64, 8], [76, 4], [92, 12], [106, 7], [120, -10], [140, -28], [180, -33]], ROWED = [[0, 47], [20, 46], [40, 41], [56, 28], [66, 13], [77, 7], [92, 11], [106, 5], [120, -10], [140, -25], [180, -30]], BACK = [[0, 46], [20, 46], [40, 42], [56, 30], [66, 12], [75, 0], [84, 4], [93, 12], [106, 7], [120, -10], [140, -28], [180, -33]];
  const short = (K, { cap = false, grey = 0.5 } = {}) => combed(K, HAIRLINE, dir(PI, 38 * RAD), { n: 17, cols: 68, rows: cap ? 6 : 10, to: cap ? 0.86 : 1, thick: cap ? 0.013 : 0.024, groove: 0.42, twist: 0.35, lift: (d, v) => (cap ? -0.003 : 0.034 * bell(atan2(d[0], d[2]), 0.62) * bell(v - 0.19, 0.16) - 0.011 * ramp(0.7, 0.95, abs(d[0]))), skip: cap ? (p) => p[1] > 0.45 : null,
    paint: (u, v, g, p) => { const a = abs(p[0]), k = 0.55 + 0.45 * g, s = ramp(0.15, 0.21, a) * ramp(0.46, 0.32, p[1]); let c = blend(dim(T.hair, k), tone('#a49c95'), grey * 0.24 * pow(abs(sin(u * 61 + v * 5)), 6) * g); c = blend(c, T.shine, (0.75 * bell(v - 0.24, 0.15) * ramp(0.38, 0.5, p[1]) + 0.18) * g); return blend(c, tone('#a49c95'), grey * s * (0.45 + 0.55 * g)); } });

  // long hair with a parting: strands go from the parting over the head to its widest place and fall. Left and right are two nets, and a thick lock hangs in front of each shoulder
  function mane(K, { part = 0, len = -0.27, open: wide = [62, 62], thick = 0.04, fall = [1, 1], locks = [1, 1], paint, hat = false }) {
    for (const s of side) {
      const N = 27, V = 16, col = [], strands = 4.5, g = (u) => pow(abs(sin(PI * strands * clamp(u))), 0.6), L = len * (s < 0 ? fall[0] : fall[1]), big = locks[s < 0 ? 0 : 1], open = wide[s < 0 ? 0 : 1], rise = (d, a, q) => unit([d[0] + s * 0.05 * sin(PI * a) * (1 - q) ** 3, d[1] + 0.3 * sin(PI * pow(a, 0.8)) * (1 - q) ** 3, d[2]]);
      for (let i = 0; i <= N; i++) {
        const u = (i - 1) / (N - 1), q = clamp(u), t = pow(q, 0.85), S = unit([part, sin(mix(47, 128, t) * RAD), cos(mix(47, 128, t) * RAD)]), W = dir(s * mix(open, 180, t) * RAD, -6 * RAD), r = thick * (0.55 + 0.45 * g(q)) * (u < 0 ? 0 : pow(clamp(u / 0.05 + 0.4), 0.5)), way = [];
        for (const a of [0, 0.22, 0.45, 0.68, 0.88]) way.push(hit(rise(swing(S, W, a), a, q), (hat && a < 0.6 ? 0.45 : 1) * mix(thick * 0.95, r, u < 0.06 ? 1 : ramp(0.1, 0.7, a)) * (a ? 1 : 0.6) + 0.012 * bell(a - 0.35, 0.3)));
        const w = hit(W, r), l = L + 0.03 * (1 - g(q)) + 0.06 * bell(q, 0.1), out = 1 + 0.16 * bell(q, 0.09), put = (y, k) => [w[0] * k * out, y, w[2] * k * out + (q > 0.5 ? 0.02 * (1 - k) : 0)]; way.push(w, put(0.1, 1.04), put(-0.04, 1.06), put(mix(-0.04, l, 0.55), 1.03), put(mix(-0.04, l, 0.88), 0.96), put(l, 0.86));
        const c = curve(way); col.push(Array.from({ length: V + 1 }, (_, j) => c(j < 11 ? (j / 11) * 0.52 : 0.52 + ((j - 11) / (V - 11)) * 0.48)));
      }
      K.grid(N, V, (u, v) => col[Math.round(u * N)][Math.round(v * V)], (u, v, p) => { const q = clamp((u * N - 1) / (N - 1)); return paint(q, v, g(q), p, s); }, { finish: 'hair', moves: hang, skip: hat ? (p) => p[1] > 0.4 : null });
      const x = s * sin(open * RAD) * 0.245, z = cos(open * RAD) * 0.245, S0 = unit([part + s * 0.02, sin(47 * RAD), cos(47 * RAD)]), W0 = dir(s * open * RAD, -4 * RAD), A = (a, l) => hit(rise(swing(S0, W0, a), a, 0), l), lock = curve([A(0, 0.01), A(0.3, 0.018), A(0.62, 0.02), [x * 1.0, 0.24, z * 1.06], [x * 1.07, 0.13, z * 1.1], [x * 1.1, -0.02, z * 1.16], [x * 1.04, L * 0.6, z * 1.24], [x * 0.94, L * 1.06, z * 1.14]]), G = (a, v) => pow(abs(sin(a * 2.5 + v * 1.6 * s + 0.6)), 0.55), fat = line([[0, 0.012], [0.18, 0.022], [0.4, 0.038], [0.62, 0.049], [0.86, 0.043], [0.95, 0.03], [1, 0.012]]);
      K.limb(14, 15, lock, (p) => [p[0], 0.05, p[2]], (v) => { const k = fat(v) * big; return [k, k * 0.8, (a) => 0.79 + 0.21 * G(a, v)]; }, (u, v, p) => paint(0.02, v, G(u * TAU, v), p, s), { finish: 'hair', moves: hang });
    }
    K.grid(14, 4, (u, v) => { const a = mix(-136, 136, u) * RAD + PI, y = mix(0.2, len * 0.9, v); return [sin(a) * 0.226, y, cos(a) * 0.222 - 0.004]; }, (u, v) => dim(blend(roots, T.hair, 0.5), mix(0.36, 0.55, v)), { finish: 'hair', moves: hang, out: [0, 0, 1] });      // the dark inside
  }

  // ---- hats. A cap: crown, brim, button. turn: PI is worn backwards
  const TOP = 0.612, rimAt = (a, back) => (back ? 0.362 + 0.03 * cos(a) + 0.034 * bell(a, 0.5) : 0.375 + 0.042 * cos(a) + 0.01 * bell(a, 0.7)), crown = (a, e, back = false) => { const q = atan2(sin(a), cos(a)), fr = back ? 0 : bell(q, 0.85), r = pow(max(0, cos(e)), 0.72 - 0.17 * fr) * (1 - 0.012 * (1 - pow(abs(sin(q * 3)), 0.25)) * (1 - e / 1.6)), y = rimAt(q, back), h = pow(sin(e), 0.92); return [sin(q) * r * 0.23, mix(y, TOP - (back ? 0.016 : 0), h), cos(q) * r * (0.25 + 0.006 * fr) - 0.012]; };
  const front = (x, y, lift = 0, back = false) => { const a = x / 0.232, r = rimAt(a, back), e = asin(pow(clamp((y - r) / (TOP - r)), 1 / 0.92)), p = crown(a, e, back), n = unit([p[0], (p[1] - 0.36) * 0.35, p[2] + 0.012]); return add(p, n, lift); };                   // a point on the cap, x to the side, y up
  function cap(K, { felt, brim = felt, under = dim(brim, 0.6), back = false, stitch = null, long = 0.15 }) {
    K.grid(42, 9, (u, v) => { const a = u * TAU; if (!v) { const p = crown(a, 0, back); return [p[0] * 0.93, p[1] + 0.004, (p[2] + 0.012) * 0.93 - 0.012]; } return crown(a, pow((v - 1 / 9) / (8 / 9), 1.1) * PI / 2, back); }, (u, v) => (v ? blend(dim(felt, mix(0.8, 1, ramp(0.1, 0.35, v))), WHITE, 0.035 * bell(v - 0.5, 0.2)) : dim(felt, 0.4)), { round: true, finish: 'cloth' });
    K.ball([0, TOP - (back ? 0.014 : -0.002), -0.012], [0.017, 0.01, 0.017], felt, { finish: 'cloth' }, 8, 4);
    const m = back ? -1 : 1, lid = (x, q) => { const a = x * 1.12 + (back ? PI : 0), p = crown(a, 0.03, back), out = long * pow(max(0, 1 - x * x), 0.5); return [p[0] * (0.985 + 0.12 * q * (1 - x * x)), p[1] + 0.004 - ((back ? 0.45 : 0.27) + 0.7 * x * x) * q * out, p[2] + m * (q * out - 0.006)]; };
    K.grid(18, 8, (u, v) => { const x = u * 2 - 1, j = Math.round(v * 8), q = [0, 0.4, 0.8, 0.97, 1, 0.97, 0.8, 0.4, 0][j], p = lid(x, q); p[1] += [0.007, 0.009, 0.008, 0.005, -0.001, -0.007, -0.01, -0.01, -0.01][j] * sqrt(1 - pow(x, 8) * 0.96); return p; }, (u, v) => (v < 0.6 ? dim(brim, mix(0.82, 1.04, ramp(0, 0.35, v))) : under), { finish: 'cloth' });
    if (stitch) K.limb(4, 22, (v) => { const p = lid(v * 2 - 1, 0.9); p[1] += 0.009; return p; }, [0, 1, 0], () => [0.003, 0.003], () => stitch, { finish: 'cloth' });
  }
  function santa(K, s) {                                                      // s: the side its tip falls to
    const way = curve([[0, 0.41, -0.012], [0, 0.488, -0.018], [s * 0.022, 0.57, -0.026], [s * 0.1, 0.632, -0.02], [s * 0.2, 0.615, 0.005], [s * 0.272, 0.54, 0.035], [s * 0.3, 0.45, 0.055]]), wide = curve([[0.25], [0.236], [0.188], [0.128], [0.086], [0.055], [0.03]]), tip = loose((p, u, v) => pow(clamp((v - 0.5) / 0.5), 1.5) * 0.7), end = way(1);
    K.limb(22, 16, way, (p, v) => [0, 0.2, 1], (v) => [wide(v)[0], wide(v)[0] * 0.98, (a) => 1 + 0.045 * sin(a * 3 + v * 9) * v], (u, v) => dim(RED, mix(0.72, 1.06, 0.5 + 0.5 * cos(u * TAU * 3 + v * 9)) * mix(0.75, 1, ramp(0, 0.2, v))), { finish: 'cloth', moves: tip });
    K.ball(end, 0.052, (u, v) => dim(WHITE, mix(0.86, 1, ramp(1, 0.2, v))), { finish: 'fur', moves: loose(() => 0.72) }, 12, 8);
    const puff = (a, b) => 1 + 0.07 * sin(a * 13 + 2 * sin(b * 2)) * cos(b * 3 + a * 5), ring = (v) => { const a = v * TAU; return [sin(a) * 0.256, 0.4 + 0.026 * cos(a), cos(a) * 0.262 - 0.012]; };
    K.grid(46, 9, (u, v) => { const a = u * TAU, b = v * TAU, c = ring(u), r = puff(a, b), n = [sin(a), 0, cos(a)]; return [c[0] + n[0] * cos(b) * 0.03 * r, c[1] + sin(b) * 0.041 * r, c[2] + n[2] * cos(b) * 0.03 * r]; }, (u, v) => dim(WHITE, 0.9 + 0.1 * sin(v * TAU)), { round: true, loop: true, finish: 'fur' });
  }

  // ---- glasses. A lens is a shape around its middle; all of it bends around the head
  const bent = (x, y, lift, z = 0.258, R = 0.33) => { const a = x / R; return [sin(a) * (R + lift), y, cos(a) * (R + lift) - R + z]; };
  const SHAPE = {
    square: (a) => { const c = cos(a), s = sin(a), y = 0.069 * sign(s) * pow(abs(s), 0.42); return [sign(c) * pow(abs(c), 0.42) * (0.086 + 0.09 * y), y]; },
    pilot: (a) => { const c = cos(a), s = sin(a), y = (s > 0 ? 0.052 : 0.086) * sign(s) * pow(abs(s), s > 0 ? 0.55 : 0.98); return [sign(c) * pow(abs(c), 0.78) * (0.086 + 0.16 * y) + (s < 0 ? 0.004 : 0), y]; },
    big: (a) => { const c = cos(a), s = sin(a), y = (s > 0 ? 0.062 : 0.083) * sign(s) * pow(abs(s), s > 0 ? 0.55 : 0.92); return [sign(c) * pow(abs(c), 0.7) * (0.094 + 0.13 * y) + (s < 0 ? -0.012 * s * s : 0), y]; },
    heart: (() => { const Q = [], bz = (a, b, c, d, t) => { const m = 1 - t; return [0, 1].map((k) => m * m * m * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * c[k] + t * t * t * d[k]); }, B = [[[1, 0.28], [1.02, 0.98], [0.22, 1.12], [0, 0.46]], [[0, 0.46], [-0.22, 1.12], [-1.02, 0.98], [-1, 0.28]], [[-1, 0.28], [-0.98, -0.26], [-0.36, -0.6], [0, -1]], [[0, -1], [0.36, -0.6], [0.98, -0.26], [1, 0.28]]]; for (const b of B) for (let i = 0; i < 10; i++) Q.push(bz(...b, i / 10)); return (a) => { const i = Math.round((((a / TAU) % 1) + 1) % 1 * 40) % 40, q = Q[i]; return [q[0] * 0.114, q[1] * 0.108]; }; })(),
  };
  // lens(t, x): its colour from bottom (0) to top (1), x from the nose (-1) to the ear (1)
  function glasses(K, { shape, mid = [0.107, 0.263], frame = null, thick = 0.008, lens, glint = 0.5, finish = 'gloss', bar = null, bridge = 0.285, arm = frame, armY = 0.29, n = 32, z = 0.258, mottle = null }) {
    const E = SHAPE[shape], paint = mottle || (() => frame);
    for (const s of side) {
      const set = (x, y, lift) => bent(s * (mid[0] + x), mid[1] + y, lift, z);
      K.grid(n, 3, (u, v) => { const [x, y] = E(u * TAU), q = v; return set(x * q, y * q, 0.012 * (1 - q * q)); }, (u, v) => { const [x, y] = E(u * TAU); return lens(clamp((y * v + 0.09) / 0.17), (x * v) / 0.1); }, { round: true, finish, out: [0, 0, 1] });
      if (glint) for (const [x0, w] of [[-0.03, 0.02], [0.004, 0.008]]) K.grid(1, 4, (u, v) => { const y = mix(0.036, -0.03, v), x = (x0 + u * w) - (0.5 - v) * -0.03; return set(s * x, y, 0.0125 * (1 - (x * x + y * y) / 0.008) + 0.0012); }, (u, v) => { const c = lens(clamp((mix(0.036, -0.03, v) + 0.09) / 0.17), 0), k = glint * mix(1, 0.25, v); return [mix(c[0], 1, k), mix(c[1], 1, k), mix(c[2], 1, k), max(c[3] ?? 1, k)]; }, { finish, out: [0, 0, 1] });
      if (frame) K.grid(n, 5, (u, v) => { const [x, y] = E(u * TAU), l = sqrt(x * x + y * y), b = v * TAU, k = 1 + (cos(b) * thick) / l; return set(x * k, y * k, sin(b) * thick * 0.9 + 0.002); }, (u, v, p) => paint(p), { round: true, loop: true, finish });
      const o = E(0)[0], a0 = set(o, armY - mid[1], 0), temple = curve([a0, add(set(o + 0.008, armY - mid[1], -0.02), [0, 0, 0]), [s * 0.236, armY - 0.006, 0.05], [s * 0.244, armY - 0.014, -0.02], [s * 0.238, armY - 0.04, -0.06]]);
      K.limb(6, 7, temple, [0, 1, 0], (v) => [0.0045, mix(thick * 1.15, 0.007, v)], (u, v, p) => (arm ? (mottle ? paint(p) : arm) : lens(0.8, 1)), { finish });
    }
    const b = curve([bent(-0.03, bridge, 0, z), bent(0, bridge + 0.012, 0.004, z), bent(0.03, bridge, 0, z)]); K.limb(6, 5, b, [0, 0, 1], () => [thick * 0.85, thick * 0.8], (u, v, p) => (frame ? paint(p) : lens(0.75, -1)), { finish });
    if (bar) { const t = curve([bent(-bar[0], bar[1] - 0.004, 0.001, z), bent(-bar[0] * 0.5, bar[1], 0.002, z), bent(0, bar[1], 0.003, z), bent(bar[0] * 0.5, bar[1], 0.002, z), bent(bar[0], bar[1] - 0.004, 0.001, z)]); K.limb(6, 10, t, [0, 0, 1], () => [bar[2], thick * 0.8], (u, v, p) => paint(p), { finish }); }
  }

  // ---- eyes, brows, mouth (and James's beard around it): a mesh of its own, because it moves
  function face(K, { eyes = true, brows = true, lip = T.lip }) {
    const E = P.eyes, S = P.smile, dark = tone(P.eye[0]), iris = tone(P.eye[1]);
    for (const s of side) {
      if (eyes) {
        const cx = s * E.x, at = (x, y, l) => on(cx + x, E.y + y, l), arc = (x) => 0.002 + 0.015 * (1 - (x / E.rx) ** 2), look = (o, l) => ({ gx: ([, , ], u, v) => { const [x, y] = o(u, v); return sub(at(x + 0.011, y, l), at(x, y, l)); }, gy: (p, u, v) => { const [x, y] = o(u, v); return sub(at(x, y + 0.009, l), at(x, y, l)); } });
        const O = (u, v) => [cos(u * TAU) * v * E.rx, sin(u * TAU) * v * E.ry], up = (v) => 0.0015 + 0.0085 * (1 - v * v);
        K.grid(22, 4, (u, v) => at(...O(u, v), up(v)), (u, v) => { const [x, y] = O(u, v); return blend(dark, iris, ramp(0.1, -0.85, y / E.ry) * ramp(1, 0.75, v) * 0.85); }, { round: true, finish: 'gloss', out: [0, 0, 1], moves: { ...look(O, 0), blink: (p, u, v) => { const [x, y] = O(u, v); return sub(at(x * 1.15, arc(x) + (y / E.ry) * (0.0098 - 0.005 * (x / E.rx) ** 2), up(v) * 0.5 + 0.0068), p); }, mouth: (p, u, v) => [0, -O(u, v)[1] * 0.07 + 0.002, 0] } });
        for (const [x0, y0, r] of [[-0.0072, 0.0115, 0.0072], [0.0085, -0.0125, 0.0034]]) { const o = (u, v) => [x0 + cos(u * TAU) * v * r, y0 + sin(u * TAU) * v * r]; K.grid(10, 1, (u, v) => at(...o(u, v), 0.0092), () => [1.7, 1.7, 1.7], { round: true, finish: 'skin', out: [0, 0, 1], moves: { ...look(o, 0), blink: (p) => sub(at(0, 0.006, -0.012), p) } }); }
        if (P.lashes) { const o = (v) => { const a = mix(168, 8, v) * RAD, k = ramp(0.72, 1, v); return [s * (-cos(a) * -E.rx * 1.02 + k * 0.012) , sin(a) * E.ry * 1.03 + k * 0.007]; }; K.limb(5, 12, (v) => at(...o(v), 0.004), [0, 0, 1], (v) => { const r = 0.0052 * P.lashes * (0.35 + 0.65 * sin(PI * clamp(v * 0.8 + 0.12))) * ramp(1.02, 0.9, v); return [r, r]; }, () => dark, { finish: 'satin', moves: { blink: (p, u, v) => { const [x] = o(v), q = o(v); return sub(at(x, arc(clamp(x, -E.rx, E.rx)) + 0.002 - ramp(0.75, 1, v) * 0.004, 0.004), at(...q, 0.004)); } } }); }
      }
      if (brows) { const b = curve(P.brows.p); K.limb(6, 9, (v) => { const [x, y] = b(v); return on(s * x, y, 0.003); }, [0, 0, 1], (v) => { const r = P.brows.r * pow(sin(PI * clamp(0.16 + v * 0.8)), 0.55) * mix(1.1, 0.8, v); return [r, min(r, 0.008)]; }, () => T.brow, { finish: 'hair', moves: { mouth: () => [0, 0.009, 0.001] } }); }
    }
    // the mouth in its two shapes, k 0: calm, 1: laughing
    const M = [0, 1].map((k) => { const w = S.w[k], y = S.y + k * 0.002, q = (x) => max(0, 1 - (x / w) ** 2); return { w, y, up: (x) => y - S.up[k] * q(x), low: (x) => y - S.low[k] * pow(q(x), 0.56), at: k ? onOpen : on }; });
    const two = (nu, nv, g, look, more) => K.grid(nu, nv, (u, v) => g(M[0], u, v, 0), look, { ...more, moves: { mouth: (p, u, v) => sub(g(M[1], u, v, 1), p) } });
    const xs = (m, u) => -m.w * cos(u * PI);
    two(18, 4, (m, u, v) => { const x = xs(m, u); return m.at(x, mix(m.up(x), m.low(x), v), 0.0022); }, (u, v) => blend(tone('#2a060c'), tone('#6d1420'), v), { finish: 'satin', out: [0, 0, 1] });
    two(20, 4, (m, u, v, k) => { const x = xs(m, u) * 0.985, t = m.up(x), h = min(S.teeth * pow(max(0, 1 - (x / m.w) ** 4), 0.7), t - m.low(x)); return m.at(x, t - h * v, 0.0045 + 0.0045 * sin(PI * clamp(v * 0.9 + 0.1))); }, (u, v) => dim(WHITE, mix(1.12, 0.8, pow(abs(cos(u * PI)), 5))), { finish: 'gloss', out: [0, 0, 1] });
    two(12, 3, (m, u, v, k) => { const a = u * TAU, w = m.w * 0.52, y = m.low(0) + (k ? 0.017 : 0.004); return m.at(cos(a) * v * w, y + sin(a) * v * (k ? 0.02 : 0.002) + 0.06 * (cos(a) * v * w) ** 2, k ? 0.0032 + 0.003 * (1 - v * v) : 0.0005); }, (u, v) => blend(tone('#e8606c'), tone('#b93a4a'), v), { round: true, finish: 'satin', out: [0, 0, 1] });
    const ring = (m, u, grow = 0) => { const a = u * TAU, c = cos(a), x = c * m.w, y = sin(a) >= 0 ? m.up(x) : m.low(x), o = unit([c * 0.55, sin(a) + (c * c > 0.98 ? 0.2 : 0), 0]); return [x + o[0] * grow, y + o[1] * grow, o]; };
    two(34, 6, (m, u, v, k) => { const [x, y, o] = ring(m, u), b = v * TAU, sn = sin(u * TAU), r = (sn >= 0 ? S.lip[0] * (who === 'justin' || who === 'james' ? 1 : 1 - 0.2 * bell(cos(u * TAU), 0.12)) : S.lip[1]) * (0.5 + 0.5 * pow(abs(sn), 0.5)); return m.at(x + o[0] * cos(b) * r, y + o[1] * cos(b) * r, 0.0025 + (0.5 + 0.5 * sin(b)) * r * 0.95); }, (u, v) => dim(lip, mix(0.9, 1.12, sin(v * TAU) * 0.5 + 0.5)), { round: true, loop: true, finish: who === 'justin' || who === 'james' ? 'skin' : 'satin' });
    if (who !== 'james') for (const s of side) two(5, 6, (m, u, v, k) => { const t = v * 2 - 1, x = m.w + 0.013 + 0.007 * (1 - t * t), y = m.y + 0.002 + t * 0.021, a = u * TAU, q = 0.0034 * (1 - t * t) + 0.0002; return m.at(s * (x + cos(a) * q), y + sin(a) * q * 0.4, 0.0003 + sin(a) * 0.0012); }, () => blend(T.skin, T.deep, who === 'justin' ? 0.8 : 0.55), { round: true, finish: 'skin', out: [0, 0, 1] });
    if (who === 'james') {                                                    // chin beard and moustache in one, a ring around the mouth
      const top = line([[0, 0.176], [0.03, 0.184], [0.07, 0.172], [0.108, 0.146]]);
      two(44, 5, (m, u, v, k) => { const a = u * TAU, c = cos(a), sn = sin(a), q = ring(m, u, sn < -0.2 ? 0.01 + 0.012 * bell(abs(c) - 0.45, 0.22) : 0.007), X = 0.112 * sign(c) * pow(abs(c), 0.72), Y = sn >= 0 ? mix(0.14, top(abs(X)) + k * 0.003, pow(sn, 0.6)) : mix(0.14, 0.022 - k * 0.026, pow(-sn, 0.72)), t = 0.0175 * pow(sin(PI * mix(0.1, 0.98, v)), 0.6) - 0.001; return m.at(mix(q[0], X, v), mix(q[1], Y, v), t); }, (u, v) => { const l = 0.5 + 0.5 * sin(u * TAU * 11 + v * 2); return blend(dim(T.hair, 0.85), T.shine, 0.16 + 0.2 * l * sin(PI * v)); }, { round: true, finish: 'hair', out: [0, 0, 1] });
    }
  }
  // James's beard along the jaw, up to the ears
  function strap(K) {
    const up = line([[0, -40], [35, -37], [58, -27], [76, -9], [86, 12], [98, 24]]), dn = line([[0, -66], [35, -64], [58, -52], [76, -36], [86, -16], [98, 0]]);
    K.grid(34, 5, (u, v) => { const a = mix(-96, 96, u), A = abs(a); return hit(dir(a * RAD, mix(up(A), dn(A), v) * RAD), 0.0125 * pow(sin(PI * mix(0.04, 0.96, v)), 0.55) * ramp(97, 84, A) - 0.001); }, (u, v) => { const l = 0.5 + 0.5 * sin(u * 90); return blend(blend(dim(T.hair, 0.95), T.shine, 0.14 + 0.16 * l), T.skin, 0.3 * ramp(0.3, 0, v)); }, { finish: 'hair', moves: { jaw } });
  }
  const stud = (K, color = tone('#ffffff')) => { for (const s of side) K.ball([s * (P.skull + 0.012), 0.183, -0.006], 0.0115, color, { finish: 'chrome', moves: loose(() => 0.05) }, 7, 5); };
  // a braid: plump strands, left and right in turn, around a core
  function braid(K, way, r, n, color, nu = 9, nv = 6) {
    K.limb(nu > 6 ? 7 : 5, nu > 6 ? 10 : 7, way, [0, 0, 1], (v) => { const k = r * mix(1, 0.72, v) * ramp(1.01, 0.93, v); return [k * 0.62, k * 0.5]; }, (u, v) => dim(color(v, 0.5), 0.6), { finish: 'hair', moves: hang });
    for (let i = 0; i < n; i++) { const v = (i + 0.4) / n, p = way(v), D = unit(sub(way(min(1, v + 0.02)), way(max(0, v - 0.02)))), S = unit(cross(D, [0, 0, 1])), O = cross(S, D), s = i % 2 ? 1 : -1, R = r * mix(1, 0.72, v), A = unit(add(D, S, -s * 0.62)), c = add(add(p, S, s * R * 0.4), O, R * 0.12), B = unit(cross(A, O));
      K.grid(nu, nv, (a, b) => { const t = b * PI, k = sin(t) ** 0.8, x = k * cos(a * TAU) * R * 0.66, z = k * sin(a * TAU) * R * 0.8, y = cos(t) * R * 1.42; return [0, 1, 2].map((q) => c[q] + A[q] * y + B[q] * x + O[q] * z); }, (a, b) => color(v, b), { round: true, finish: 'hair', moves: hang }); }
  }

  // ====================================================================================== the looks
  const straight = (red = 0) => (q, v, g, p, s) => { const y = p[1], k = 0.5 + 0.5 * g, hi = bell(y - 0.4 + 0.1 * q, 0.05) * 0.75 + 0.35 * bell(y - 0.02, 0.09); let c = blend(roots, T.hair, ramp(0.5, 0.3, y)); c = blend(c, tips, ramp(0.2, -0.2, y)); c = blend(dim(c, k), T.shine, hi * g * (0.75 - 0.45 * q)); return red ? blend(c, dim(tone('#e02a4a'), 0.7 + 0.3 * g), red * ramp(-0.05, -0.24, y) * (0.6 + 0.4 * sin(q * 23 + s))) : c; };
  const underCap = (p) => mix(1, 0.72, ramp(0.33, 0.4, p[1])), underHair = (p) => mix(1, 0.7, ramp(0.18, 0.225, abs(p[0]))) * mix(1, 0.75, ramp(0.36, 0.44, p[1]));
  const DRESS = {
    justin: {
      beach(K, B) { skin(K, { under: HAIRLINE }); short(K); glasses(K, { shape: 'square', frame: tone('#0d0d0f'), thick: 0.0085, bar: [0.032, 0.318, 0.006], bridge: 0.272, lens: (t) => blend(tone('#3b3f47'), tone('#0c0d10'), ramp(0.1, 0.75, t)), glint: 0.32, armY: 0.3 }); },
      night(K) { skin(K, { under: HAIRLINE }); short(K); },
      street(K) { skin(K, { shade: underCap, skip: (p) => p[1] > 0.45, under: HAIRLINE }); short(K, { cap: true }); cap(K, { felt: tone('#23252c'), brim: tone('#23252c') });
        K.grid(10, 1, (u, v) => { const a = u * TAU + PI / 2, r = (Math.round(u * 10) % 2 ? 0.0145 : 0.032) * v; return front(-0.012 + cos(a) * r, 0.508 + sin(a) * r, 0.004); }, () => GOLD, { round: true, finish: 'gold', out: [0, 0, 1] }); },
      xmas(K) { skin(K, { shade: underCap, skip: (p) => p[1] > 0.45, under: HAIRLINE }); short(K, { cap: true }); santa(K, 1); },
    },
    james: {
      beach(K, B, L) { skin(K, { shade: underCap, skip: (p) => p[1] > 0.45, under: HAIRLINE }); strap(K); short(K, { cap: true, grey: 0 }); const w = tone('#f3efe6'); cap(K, { felt: w, brim: w, under: tone('#b9b4a8') });
        const b = curve([[-0.047, -0.052], [-0.047, 0], [-0.047, 0.052], [-0.01, 0.056], [0.03, 0.05], [0.043, 0.027], [0.022, 0.002], [0.05, -0.024], [0.034, -0.052], [-0.008, -0.056]].map((q) => [q[0] * 1.3, q[1] * 1.1 + 0.508]), true), r = tone('#dc1f28'); K.limb(6, 40, (v) => front(...b(v), 0.003), (p) => p, () => [0.0098, 0.006], () => r, { loop: true, finish: 'cloth' });
        for (const [y, x] of [[0.535, 0.016], [0.482, 0.022]]) K.limb(5, 5, (v) => front(mix(-0.026, x, v), y, 0.002), (p) => p, (v) => [0.0085 * sqrt(sin(PI * mix(0.05, 0.95, v))), 0.005], () => r, { finish: 'cloth' });
        glasses(L, { shape: 'pilot', mid: [0.102, 0.272], frame: tone('#eef1f5'), thick: 0.0072, bar: [0.1, 0.333, 0.005], bridge: 0.292, glint: 0.85, lens: (t, x) => { const g = line([[0, 0.85], [0.26, 0.62], [0.4, 0.13], [0.56, 0.2], [0.74, 0.62], [1, 0.95]])(t + 0.05 * sin(x * 5)); return [g * 0.86, g * 0.95, g * 1.08]; }, arm: tone('#d9dee5') }); },
      night(K) { skin(K, { shade: underCap, skip: (p) => p[1] > 0.45, under: HAIRLINE }); strap(K); short(K, { cap: true, grey: 0 }); cap(K, { felt: tone('#1c1c21'), brim: tone('#c81f2b'), under: tone('#8d1420'), long: 0.135 });
        for (const [c, o, r] of [[tone('#e2303a'), 0, 0.005], [tone('#f4e9e4'), 1, 0.0032]]) { const z = Array.from({ length: 9 }, (_, i) => [mix(-0.13, 0.13, i / 8), 0.472 + ((i + o) % 2 ? 0.024 : -0.024)]); K.limb(4, 32, (v) => front(...curve(z)(v), 0.002), (p) => p, () => [r, r], () => c, { finish: 'cloth' }); } },
      street(K, B, L) { const w = tone('#f5f3ee'); skin(K, { shade: (p) => mix(1, 0.8, ramp(0.37, 0.41, p[1])), skip: (p) => p[1] > 0.47, under: HAIRLINE }); strap(K); short(K, { cap: true, grey: 0 }); cap(K, { felt: w, back: true, under: tone('#c4c0b6') }); shield(L); },
      xmas(K) { skin(K, { shade: underCap, skip: (p) => p[1] > 0.45, under: HAIRLINE }); strap(K); short(K, { cap: true, grey: 0 }); santa(K, -1); },
    },
    cece: {
      beach(K, B, L) { skin(K, { shade: underCap, skip: (p) => p[1] > 0.45, under: SLEEK }); const pink = tone('#ee3f68'), knot = dir(167 * RAD, -5 * RAD);
        combed(K, SLEEK, knot, { n: 15, cols: 60, rows: 8, thick: 0.017, groove: 0.45, paint: (u, v, g) => blend(dim(T.hair, 0.5 + 0.5 * g), T.shine, 0.3 * g * bell(v - 0.4, 0.2)), skip: (p) => p[1] > 0.43 });
        const way = curve([[0.05, 0.215, -0.225], [0.165, 0.21, -0.235], [0.268, 0.135, -0.13], [0.294, 0, 0.03], [0.275, -0.12, 0.115], [0.262, -0.23, 0.13], [0.262, -0.31, 0.115]]);
        for (let i = 0; i < 6; i++) { const turn = (i / 6) * TAU + 0.5, end = 1 - 0.07 * (i % 3), rose = i === 1 || i === 4; K.limb(8, 12, (v) => { const w = v * end, k = 0.03 * pow(sin(PI * clamp(0.1 + 0.8 * w)), 0.7), a = turn + w * 2.2; return add(way(w), [cos(a) * k * 1.15, sin(a) * k * 0.5, sin(a) * k]); }, (p) => [p[0], 0.1, p[2] + 0.3], (v) => { const r = (rose ? 0.027 : 0.034) * pow(sin(PI * clamp(0.16 + 0.83 * v)), 0.6); return [r, r * 0.85]; }, (u, v) => { const h = bell(v - 0.4, 0.13) + 0.5 * bell(v - 0.75, 0.08); return rose ? blend(blend(T.hair, pink, ramp(0.06, 0.24, v)), tone('#ff9db0'), 0.4 * h) : blend(T.hair, T.shine, 0.5 * h); }, { finish: 'hair', moves: hang }); }
        K.limb(8, 6, (v) => add([0.098, 0.216, -0.236], [cos(v * TAU) * 0.012, sin(v * TAU) * 0.04, cos(v * TAU) * 0.036]), [1, 0, 0], () => [0.012, 0.012], () => BLACK, { loop: true });
        cap(K, { felt: tone('#1e1e23'), brim: tone('#26262c'), stitch: tone('#a5a5ad') }); stud(K); hearts(L, ['#f0b4c6', '#c086d6', '#7446b8', '#40297c'], [0.45, 0.72, 0.93, 0.97], '#cdb2ee'); },
      night(K) { skin(K, { shade: underHair, ears: false, skip: (p) => p[1] > 0.5 || p[2] < -0.08 }); mane(K, { part: -0.09, len: -0.29, open: [60, 50], locks: [0.9, 1.25], paint: straight(0) }); },
      street(K, B, L) { skin(K, { shade: underHair, ears: false, skip: (p) => p[1] > 0.5 || p[2] < -0.08 }); mane(K, { part: -0.05, len: -0.28, open: [60, 60], paint: straight(0.85) }); hearts(L, ['#ff5268', '#f5386c', '#a82a9c', '#5a2296'], [0.74, 0.8, 0.88, 0.94], '#d889e6'); },
      xmas(K) { skin(K, { shade: (p) => underHair(p) * underCap(p), ears: false, skip: (p) => p[1] > 0.46 || p[2] < -0.08 }); mane(K, { part: -0.04, len: -0.28, open: [60, 60], thick: 0.03, paint: straight(0.6), hat: true }); santa(K, 1); },
    },
    svetlana: {
      beach(K, B) { skin(K, { shade: (p) => mix(1, 0.85, ramp(0.38, 0.45, p[1])), under: ROWED });
        const honey = tone('#d29a4c'), light = tone('#f2cf90'), dark = tone('#7a5229'), sun = tone('#ffe6ac'); combed(K, ROWED, dir(PI, -2 * RAD), { n: 21, cols: 84, rows: 11, thick: 0.026, groove: 0.9, bumps: 0.22, paint: (u, v, g) => blend(blend(dim(dark, 0.6), honey, pow(g, 1.1)), sun, 0.55 * g * (0.5 + 0.5 * sin(v * 30 + (((21 * u + 1) % 1) < 0.5 ? 0 : PI)))) });
        const gold = (p) => K.ball(p, 0.0115, GOLD, { finish: 'gold' }, 6, 4), E = [[-22, 58], [-46, 51], [8, 62], [36, 56], [60, 40], [-66, 36], [-12, 75], [28, 76]]; for (const [a, b] of E) gold(hit(dir(a * RAD, b * RAD), 0.021));
        for (const [x, z, l, o] of [[-0.21, -0.075, -0.2, -0.035], [-0.15, -0.165, -0.25, -0.03], [0.15, -0.165, -0.21, 0.03], [0.21, -0.075, -0.24, 0.035]]) { const way = curve([[x * 0.86, 0.21, z * 0.98], [x * 1.1, 0.12, z * 1.04], [x * 1.12 + o * 0.5, -0.03, z], [x * 1.02 + o, l, z * 0.96 + 0.02]]); braid(K, way, 0.0335, 10, (v, b) => blend(blend(dim(honey, 0.66 + 0.34 * sin(PI * b)), light, v * 0.6), sun, 0.5 * bell(b - 0.45, 0.2)), 6, 4); K.ball(way(0.8), [0.026, 0.015, 0.025], GOLD, { finish: 'gold', moves: hang }, 8, 4); }
        const tort = (p) => { const n = sin(p[0] * 90 + sin(p[1] * 70) * 2) * sin(p[1] * 110 + p[2] * 60); return blend(tone('#3a170c'), tone('#b5622a'), ramp(0.1, 0.8, n)); }; glasses(K, { shape: 'big', mid: [0.108, 0.262], frame: tone('#4a1e10'), mottle: tort, thick: 0.0105, bar: [0.09, 0.327, 0.009], bridge: 0.3, n: 28, lens: (t) => blend(tone('#a4614c'), tone('#2c1614'), ramp(0.12, 0.85, t)), glint: 0.38, armY: 0.295 }); },
      night(K, B) { skin(K, { under: BACK }); const knot = dir(167 * RAD, -8 * RAD);
        combed(K, BACK, knot, { n: 17, cols: 68, rows: 10, thick: 0.026, groove: 0.34, lift: (d, v) => 0.012 * bell(v - 0.35, 0.25) * ramp(0.2, 0.8, d[1]), paint: (u, v, g, p) => blend(blend(dim(roots, 0.6 + 0.4 * g), T.hair, ramp(0.02, 0.35, v)), T.shine, (0.6 * bell(p[1] - 0.47, 0.045) + 0.12) * g) });
        const way = curve([[0.05, 0.2, -0.225], [0.17, 0.175, -0.215], [0.262, 0.07, -0.085], [0.266, -0.05, 0.07], [0.235, -0.17, 0.135], [0.225, -0.27, 0.13]]); braid(K, way, 0.062, 14, (v, b) => blend(blend(dim(T.hair, 0.6 + 0.4 * sin(PI * b)), tips, v * 0.7), T.shine, 0.55 * bell(b - 0.45, 0.18)));
        const e = way(1), low = [e[0] - 0.004, e[1] - 0.085, e[2] - 0.004]; K.ball(e, [0.026, 0.014, 0.026], BLACK, { moves: hang }, 9, 5); K.limb(9, 6, curve([e, [e[0], e[1] - 0.045, e[2] + 0.004], low]), [0, 0, 1], (v) => { const r = 0.031 * pow(sin(PI * clamp(0.2 + 0.78 * v)), 0.7); return [r, r * 0.8]; }, (u, v) => blend(tips, T.shine, 0.5 * (0.5 + 0.5 * sin(u * TAU * 3))), { finish: 'hair', moves: hang }); stud(K, GOLD); },
      street(K, B) { skin(K, { shade: underHair, ears: false, skip: (p) => p[1] > 0.5 || p[2] < -0.08 }); mane(K, { part: 0, len: -0.31, open: [63, 63], thick: 0.034, paint: straight(0) });
        const tort = (p) => { const n = sin(p[0] * 80 + sin(p[1] * 60) * 2) * sin(p[1] * 100 + p[2] * 50); return blend(tone('#1e0b0c'), tone('#6e1c1c'), ramp(0.1, 0.8, n)); }; glasses(K, { shape: 'big', mid: [0.104, 0.262], frame: tone('#2a0f10'), mottle: tort, thick: 0.0105, bar: [0.17, 0.326, 0.0095], bridge: 0.296, lens: (t) => blend(tone('#a02c40'), tone('#3a0c18'), ramp(0.05, 0.9, t)), glint: 0.36, armY: 0.3 }); },
      xmas(K) { skin(K, { shade: (p) => underHair(p) * underCap(p), ears: false, skip: (p) => p[1] > 0.46 || p[2] < -0.08 }); mane(K, { part: 0, len: -0.31, open: [63, 63], thick: 0.028, paint: straight(0), hat: true }); santa(K, -1); },
    },
  };
  function hearts(L, colors, alpha, edge) { const c = colors.map(tone), lens = (t) => { const x = clamp(t) * 2.999, i = x | 0, k = x - i; return [...blend(c[i], c[min(3, i + 1)], k), mix(alpha[i], alpha[min(3, i + 1)], k)]; }; glasses(L, { shape: 'heart', mid: [0.118, 0.262], lens, glint: 0.62, bridge: 0.276, armY: 0.3, thick: 0.0042, frame: tone(edge), arm: tone(edge), n: 40, z: 0.268 }); }
  function shield(L) {                                                        // one lens from ear to ear, mirrored in pink, violet and a little orange
    const W = 0.232, black = tone('#101014'), hue = [['#ff7a3c', 0], ['#ff3f74', 0.16], ['#e92f96', 0.36], ['#8a2bc4', 0.56], ['#6a2fd0', 0.76], ['#ff8a3a', 1]].map(([c, x]) => [tone(c), x]), edge = (a) => { const c = cos(a), s = max(0, sin(a)); if (a <= PI) return [W * sign(c) * pow(abs(c), 0.62), 0.066 * pow(s, 0.45)]; const t = ((a / TAU) % 1) * 2 - 1, x = W * clamp((t * 2 - 1) * 1.04, -1, 1); return [x, -0.08 * pow(max(0, 1 - pow(abs(x / W), 5)), 0.6) + 0.062 * bell(x, 0.04)]; }, set = (x, y, l) => bent(x, 0.27 + y, l, 0.262, 0.25);
    L.grid(48, 5, (u, v) => { const [x, y] = edge(u * TAU), q = v; return set(x * q, y * q, 0.004 * (1 - q * q)); }, (u, v) => { const [x0, y0] = edge(u * TAU), x = (x0 * v) / W * 0.5 + 0.5, y = y0 * v; let i = 0; while (i < hue.length - 2 && x > hue[i + 1][1]) i++; const c = blend(hue[i][0], hue[i + 1][0], ramp(hue[i][1], hue[i + 1][1], x)); return dim(c, mix(0.62, 1.25, ramp(-0.05, 0.05, y))); }, { round: true, finish: 'gloss', out: [0, 0, 1] });
    L.grid(48, 6, (u, v) => { const [x, y] = edge(u * TAU), b = v * TAU, l = sqrt(x * x + y * y), t = sin(u * TAU) > 0 ? 0.0115 : 0.0075; return set(x * (1 + cos(b) * t / l), y * (1 + cos(b) * t / l), sin(b) * 0.008); }, () => black, { round: true, loop: true, finish: 'gloss' });
    for (const s of side) L.limb(6, 6, curve([set(s * W, 0.02, 0), [s * 0.236, 0.292, 0.04], [s * 0.246, 0.285, -0.02], [s * 0.24, 0.262, -0.06]]), [0, 1, 0], (v) => [0.006, mix(0.014, 0.008, v)], () => black, { finish: 'gloss' });
  }

  // ====================================================================================== wearing, moving
  const SWING = ['x', 'z', 'flare', 'jaw'], FACE = ['mouth', 'blink', 'gx', 'gy'], state = { x: 0, z: 0, flare: 0, jaw: 0, mouth: 0, blink: 0, gx: 0, gy: 0 }, hidden = { beach: 1, street: who === 'justin' || who === 'cece' ? 0 : 1 }; let on1 = null;
  const show = () => { if (on1) for (const m of on1.children) m.userData.order.forEach((k, i) => { m.morphTargetInfluences[i] = state[k]; }); };
  function build(look) {
    const g = new THREE.Group(), K = new Clay(), B = new Clay(), L = new Clay(who === 'cece'); DRESS[who][look](K, B, L); face(B, { eyes: !hidden[look], lip: who === 'cece' && look === 'street' ? tone('#cf4f66') : T.lip });
    g.add(K.mesh(THREE, material(), SWING, true), B.mesh(THREE, material(), FACE, false)); if (L.size) { const m = L.mesh(THREE, who === 'cece' ? kit.person('gloss', { transparent: true }) : kit.person('gloss', { metalness: 0.4, envMapIntensity: 1.7 }), [], false); g.add(m); }
    return g;
  }
  const spring = (k, want, stiff, damp, dt) => { const s = (sp[k] ??= { v: 0 }); s.v += ((want - state[k]) * stiff - s.v * damp) * dt; state[k] = clamp(state[k] + s.v * dt, -1.6, 1.6); }, sp = {};
  const head = {
    root,
    wear(look) { if (!DRESS[who][look]) look = 'beach'; if (!looks[look]) { root.add((looks[look] = build(look))); if (root.parent) stage.refresh(); } for (const k in looks) looks[k].visible = k === look; on1 = looks[look]; head.look = look; show(); return head; },
    update(dt, t, motion) {
      const { vx = 0, vy = 0, spin = 0 } = motion || {}, n = max(1, Math.ceil(dt / 0.012)), wait = P.skull * 40;
      for (let i = 0; i < n; i++) { spring('x', clamp(-vx * 0.22 + 0.05 * sin(t * 1.3 + wait), -1, 1), 95, 7, dt / n); spring('z', clamp(0.04 * sin(t * 1.1 + wait * 2) - abs(vx) * 0.03, -0.5, 0.5), 80, 7, dt / n); spring('flare', clamp(-vy * 0.13 + abs(spin) * 0.09, -0.35, 1.2), 120, 8, dt / n); }
      show();
    },
    blink(k) { state.blink = clamp(k); show(); }, mouth(k) { state.mouth = state.jaw = clamp(k); show(); }, gaze(x, y) { state.gx = clamp(x, -1, 1); state.gy = clamp(y, -1, 1); show(); },
  };
  return head;
}
let picture = null; const palette = (THREE) => { if (picture) return picture; const d = new Uint8Array(NAMES.length * 4); NAMES.forEach((n, i) => d.set([255, FINISH[n][0] * 255, FINISH[n][1] * 255, 255], i * 4)); picture = new THREE.DataTexture(d, NAMES.length, 1); picture.needsUpdate = true; picture.toJSON = () => 'finish'; return picture; };
