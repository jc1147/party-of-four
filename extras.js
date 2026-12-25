// Small things with a lot of charm: the plane that carries the four from world to world, the clouds around it, the hidden cat, and the splash of a missed jump.
//   const plane = makePlane(stage, kit);  plane.power(1); plane.loop();        plane.seats: where the four sit, seats[0] is in front. plane.wheels: root is this high when it stands on the ground
//   const clouds = makeClouds(stage, kit); clouds.show(1); clouds.speed(1);    stands at (0, 0, 0), on top of the planet. None are there before show
//   const cat = makeTabby(stage, kit);    cat.act('peek'); cat.wear('santa');  looks toward +z. For 'peek' something has to stand in front of it below y 0
//   const splash = makeSplash(stage, kit); splash.hit(x, y, z, 1);             y: the water there
import { R } from './stage.js';
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, spow = (v, n) => Math.sign(v) * Math.abs(v) ** n;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, pop = (t) => { t = clamp(t) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };      // pop: comes in and swings over a little
const kept = {}, tint = ({ THREE }, c) => (typeof c === 'string' ? (kept[c] ??= new THREE.Color(c)) : c);                    // every colour is read only once
const blender = (stage) => { const A = Array.from({ length: 6 }, () => new stage.THREE.Color()); let i = 0; return (a, b, k) => { const o = A[(i = (i + 1) % 6)]; return o.copy(tint(stage, a)).lerp(tint(stage, b), clamp(k)); }; };      // the answer is only good for a moment: use it at once

// a smooth line through rows [v, a, b, c...]: gives [a, b, c...] for any v
const through = (rows) => (v) => {
  const n = rows.length - 1; v = clamp(v, rows[0][0], rows[n][0]); let i = 1; while (i < n && rows[i][0] < v) i++;
  const q = rows[i - 1], r = rows[i], h = r[0] - q[0], t = (v - q[0]) / h, s = (k, c) => { const a = rows[Math.max(0, k - 1)], b = rows[Math.min(n, k + 1)]; return (b[c] - a[c]) / (b[0] - a[0]); };
  return r.slice(1).map((_, j) => { const c = j + 1, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * q[c] + (t3 - 2 * t2 + t) * h * s(i - 1, c) + (3 * t2 - 2 * t3) * r[c] + (t3 - t2) * h * s(i, c); });
};
const memo = (rows) => { const f = through(rows), M = new Map(); return (v) => { let o = M.get(v); if (!o) M.set(v, (o = f(v))); return o; }; };                    // the same, but remembers its answers
// n points at the same distance from each other along a line of many points
const even = (P, n) => {
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(...P[i].map((v, j) => v - P[i - 1][j]))); let k = 1;
  return Array.from({ length: n }, (_, i) => { const d = (L[L.length - 1] * i) / (n - 1); while (k < P.length - 1 && L[k] < d) k++; const t = (d - L[k - 1]) / (L[k] - L[k - 1] || 1); return P[k].map((v, j) => mix(P[k - 1][j], v, clamp(t))); });
};
// a skin over f(u, v) -> [x, y, z]. The light on it is exact, so two neighbours in two colours meet without a seam
const skin = ({ THREE }, f, [u0, u1, nu], [v0, v1, nv], flip = false) => {
  const P = [], N = [], T = [], I = [], e = 1e-3, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const out = (u, v, o) => { const a = sub(f(u + e, v), o), b = sub(f(u, v + e), o), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) * (flip ? -1 : 1); return Math.abs(l) > 1e-9 ? [n[0] / l, n[1] / l, n[2] / l] : null; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = mix(u0, u1, i / nu), v = mix(v0, v1, j / nv), a = j * (nu + 1) + i, b = a + nu + 1, o = f(u, v), w = mix(v, (v0 + v1) / 2, 0.02); P.push(o[0], o[1], o[2]); T.push(i / nu, j / nv); N.push(...((j < nv || !j) && out(u, v, o) || out(u, w, f(u, w)) || [0, 1, 0]));
    if (i < nu && j < nv) flip ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
};
const many = ({ THREE }, geo, mat, n, cast = false) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = false; return m; };

// smoke and clouds: the light of every ball is pulled toward the light of the whole, so many balls look like one soft body
const soften = ({ THREE }, g, f, k) => { const n = new THREE.Vector3(), c = new THREE.Vector3(), p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) { f(c.fromBufferAttribute(p, i)); n.fromBufferAttribute(q, i).multiplyScalar(1 - k).addScaledVector(c.normalize(), k).normalize(); q.setXYZ(i, n.x, n.y, n.z); } return g; };

// ================================================================ the plane
export async function makePlane(stage, kit) {
  const { THREE } = stage, { piece, ball, pill, lathe, drum, tube, ring, cut } = kit, root = new THREE.Group(), model = new THREE.Group(), blend = blender(stage), roll = kit.dice(24);
  model.rotation.set(0.2, -0.3, 0.05); model.updateMatrix(); root.add(model);      // the nose and the open top come a little toward you, so wing, propeller and cockpit show even straight from the side
  const RED = '#f01a34', DEEP = '#a80c27', CREAM = '#fff0d2', PINE = '#1c7a45';
  const seats = [0.93, 0.31, -0.31, -0.93].map((x) => new THREE.Vector3(x, -0.21, 0).applyMatrix4(model.matrix).toArray());

  await kit.rest?.();
  // ---- the body: a round tub. u goes around it, v from the edge of the cockpit over the side down to the keel. Rows: v, nose, tail, half width, height
  const H = memo([[0, 1.27, 1.25, 0.37, 0.0], [0.07, 1.31, 1.29, 0.415, 0.03], [0.18, 1.4, 1.42, 0.49, -0.05], [0.32, 1.5, 1.68, 0.545, -0.2], [0.52, 1.52, 1.66, 0.565, -0.46], [0.74, 1.38, 1.3, 0.49, -0.76], [0.9, 0.95, 0.85, 0.3, -0.93], [1, 0, 0, 0, -0.97]]);
  const E = 0.74, tail = (x) => smooth(-0.8, -1.72, x), side = (x, z, y) => [x, y * (1 - 0.66 * tail(x)), z * (1 - 0.52 * tail(x))];
  const hull = (u, v) => { const [a, b, w, y] = H(v), c = spow(Math.cos(u), E); return side(c * (c > 0 ? a : b), spow(Math.sin(u), E) * w, y); };
  const onSide = (x, v, s, off = 0) => { const [a, b, w, y] = H(v), c = Math.abs(x) / (x > 0 ? a : b); return side(x, s * (w * (1 - Math.min(0.999, c) ** (2 / E)) ** (E / 2) + off), y); };      // the same skin, found by x
  const red = (x, y) => blend(RED, DEEP, smooth(-0.25, -0.95, y)), cream = (x, y) => blend(CREAM, '#e8c79c', smooth(-0.3, -0.75, y));
  const pit = (u, v) => { const p = hull(u, 0); return [p[0] * (1 - 0.06 * v), p[1] - 0.34 * Math.min(1, v * 1.6), p[2] * (1 - (v > 0.62 ? (v - 0.62) / 0.38 : 0))]; };
  const rim = Array.from({ length: 40 }, (_, i) => { const p = hull((i / 40) * TAU, 0.03); return [p[0], p[1] + 0.012, p[2]]; });
  const cowl = through([[0, 0.38, -0.16], [0.12, 0.475, -0.09], [0.3, 0.505, 0.06], [0.48, 0.49, 0.2], [0.64, 0.425, 0.315], [0.78, 0.31, 0.375], [0.88, 0.2, 0.385], [0.94, 0.15, 0.35], [1, 0, 0.34]]);

  await kit.rest?.();
  // ---- the wing: low, so the four stay in view. v from tip to tip
  const wing = (span, chord, thick, x0, y0, up = 0) => (u, v) => { const k = Math.sqrt(Math.max(0, 1 - Math.abs(v) ** 5)), c = chord * k * (1 - 0.16 * Math.abs(v)), s = Math.sin(u); return [x0 - 0.06 * Math.abs(v) + (c / 2) * Math.cos(u), y0 + up * Math.abs(v) + (thick / 2) * k * (1 - 0.3 * Math.abs(v)) * s * (s < 0 ? 0.7 : 1), v * span]; };
  const W = wing(1.8, 1.14, 0.25, 0.22, -0.7, 0.05), S = wing(0.74, 0.48, 0.12, -1.5, -0.03);
  await kit.rest?.();
  const near = (v) => 1 - (1 - v) ** (1 / 2.6), band = (f, a, b, c, n = 6) => [1, -1].map((s) => piece(skin(stage, (u, q) => f(u, s * (1 - Math.max(0, 1 - q) ** 2.6)), [0, TAU, 24], [near(a), near(b), n], s < 0), c));      // the rows of points come closer together toward the tip, so the tip is round
  await kit.rest?.();
  const bow = (s) => [[-1, 0.5], [1, -0.5]].flatMap(([q, r]) => [piece(ball(0.07, 14, 10), (x, y) => blend('#ff2440', '#a30d26', smooth(0.02, -0.06, y)), [q * 0.075, 0.012, 0], [0, 0, r * 0.7], [1.15, 0.74, 0.55]), piece(pill(0.024, 0.09, 8, 3), '#d8142e', [q * 0.045, -0.085, 0], [0, 0, q * 0.42], [1, 1, 0.6])]).concat(piece(ball(0.035, 10, 8), '#ff4a5e', [0, 0.005, 0.02])).map((g) => kit.at(g, [0, 0, s * 0.075], [0, s > 0 ? 0 : Math.PI, 0]));
  const leaves = (x, y, z) => blend('#0f5a34', '#3aa85c', 0.5 + 0.5 * Math.sin(Math.atan2(y, x) * 17 + z * 60) + y * 0.8);
  const wreath = [piece(kit.bend(ring(0.165, 0.062, 68, 8), (x, y, z) => { const a = Math.atan2(y, x), k = 1 + 0.075 * Math.sin(a * 17 + z * 60); return [x * k, y * k, z * (1.15 + 0.15 * Math.sin(a * 11))]; }), leaves), ...[0.5, 1.35, 2.3, 3.5, 5.9].flatMap((a) => [1, -1].map((s) => piece(ball(0.03, 8, 6), '#ff2b45', [Math.cos(a) * 0.165, Math.sin(a) * 0.165, s * 0.066]))), ...[1, -1].flatMap((s) => bow(s).map((g) => kit.at(g, [0, -0.165, 0])))];
  const body = kit.solid([
    piece(skin(stage, hull, [0, TAU, 72], [0, 0.32, 10]), (x, y) => blend('#ff3a48', RED, smooth(0.03, -0.12, y))), piece(skin(stage, hull, [0, TAU, 72], [0.32, 0.52, 5]), cream), piece(skin(stage, hull, [0, TAU, 72], [0.52, 1, 16]), red),
    piece(skin(stage, pit, [0, TAU, 40], [0, 1, 8], true), (x, y) => blend('#8a4a2c', '#2a1016', smooth(-0.02, -0.26, y))), piece(tube(rim, 0.04, 72, 8, true), (x, y, z, nx, ny) => blend('#7b3f20', '#d08a4c', 0.5 + 0.5 * ny)),
    // the round nose in cream
    piece(lathe(Array.from({ length: 27 }, (_, i) => cowl(i / 26)), 40), (x, y, z) => blend(blend(CREAM, '#eac89c', smooth(0, 0.5, x)), '#7a4a35', smooth(0.2, 0.15, Math.hypot(x, z)) * smooth(0.1, 0.3, y))).rotateZ(-Math.PI / 2).translate(1.3, -0.44, 0),
    // wing, tail and fin
    band(W, 0, 0.56, red, 5), band(W, 0.56, 0.8, CREAM, 3), band(W, 0.8, 1, (x, y) => blend(RED, DEEP, smooth(-0.64, -0.76, y)), 9), band(S, 0, 1, (x, y) => blend(CREAM, '#e2b98c', smooth(0, -0.08, y)), 10),
    piece(cut((s) => { s.moveTo(-1.2, -0.14); s.bezierCurveTo(-1.34, -0.02, -1.33, 0.3, -1.42, 0.55); s.bezierCurveTo(-1.5, 0.78, -1.86, 0.78, -1.88, 0.52); s.bezierCurveTo(-1.89, 0.3, -1.76, 0.12, -1.72, -0.14); s.lineTo(-1.2, -0.14); }, 0.045, 0.03, 14), (x, y) => blend(CREAM, '#e8c79c', smooth(0.2, -0.15, y))),
    // wheels on short legs
    [1, -1].map((s) => [piece(pill(0.045, 0.3, 10, 4), CREAM, [0.8, -0.93, s * 0.34], [s * -0.35, 0, 0.15]), piece(drum(0.17, 0.14, 0.055, 22), '#2b2430', [0.84, -1.12, s * 0.44], [Math.PI / 2, 0, 0]), piece(drum(0.085, 0.17, 0.03, 16), CREAM, [0.84, -1.12, s * 0.44], [Math.PI / 2, 0, 0])]),
    piece(pill(0.025, 0.14, 8, 3), CREAM, [-1.32, -0.42, 0], [0, 0, -0.35]), piece(drum(0.08, 0.08, 0.03, 16), '#2b2430', [-1.36, -0.53, 0], [Math.PI / 2, 0, 0]),
  ], 'gloss'); model.add(body, kit.solid(wreath.map((g) => kit.at(g, [-1.61, 0.36, 0], [0, 0, -0.1])), 'toy'));

  await kit.rest?.();
  // ---- PARTY OF FOUR on the cream stripe, both sides
  const words = kit.texture(kit.canvas(1024, 112, () => {})), write = () => { const c = words.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#d3122e'; g.font = '92px "Titan One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const t = 'PARTY OF FOUR', w = g.measureText(t).width; g.save(); g.translate(512, 60); g.scale(Math.min(1.2, 980 / w), 1); g.fillText(t, 0, 0); g.restore(); words.needsUpdate = true; };
  write(); document.fonts?.load('92px "Titan One"', 'PARTY').then(write, () => {});
  const label = new THREE.Mesh(kit.join([1, -1].map((s) => skin(stage, (a, b) => onSide(s * mix(-0.98, 0.98, a), mix(0.505, 0.335, b), s, 0.004), [0, 1, 26], [0, 1, 3]))), kit.edge(new THREE.MeshStandardMaterial({ map: words, transparent: true, roughness: 0.3, depthWrite: false }))); label.renderOrder = 1; model.add(label);

  await kit.rest?.();
  // ---- the little windshield
  const glassAt = (u, v) => { const p = hull(u, 0.05), k = Math.sqrt(Math.max(0, 1 - (u / 0.5) ** 2)); return [p[0] - 0.05 * v * k, p[1] + 0.02 + 0.31 * v * k, p[2] * (1 - 0.06 * v)]; }, top = Array.from({ length: 21 }, (_, i) => glassAt(-0.5 * Math.cos((i / 20) * Math.PI), 1));
  const glass = new THREE.Mesh(skin(stage, glassAt, [-0.499, 0.499, 22], [0, 1, 6]), new THREE.MeshStandardMaterial({ color: '#d9f3ff', transparent: true, opacity: 0.34, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 })); glass.renderOrder = 2; model.add(glass);
  body.geometry = kit.join([body.geometry, piece(tube(top, 0.022, 44, 7), CREAM)]);

  await kit.rest?.();
  // ---- the propeller: candy cane blades, and the soft disc they turn into
  const prop = new THREE.Group(); prop.position.set(1.74, -0.44, 0); model.add(prop);
  const cane = (x, y, z) => tint(stage, Math.sin((y + z * 0.35) * 30) > 0 ? '#ffffff' : '#f0203a'), blades = kit.solid([0, 1, 2].map((i) => piece(ball(0.5, 10, 30), cane, [0, 0.36, 0], [0, 0.45, 0], [0.09, 0.62, 0.21])).map((g, i) => g.rotateX((i / 3) * TAU)).concat(piece(ball(0.15, 22, 16), (x) => blend('#d10f2b', '#ff2f45', smooth(-0.1, 0.1, x)), [0.05, 0, 0], [0, 0, 0], [1.15, 1, 1])), 'gloss'); prop.add(blades);
  const blur = kit.texture(kit.canvas(256, 256, (g) => {
    g.translate(128, 128); for (let r = 124; r > 0; r -= 1) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.lineWidth = 1.6; g.strokeStyle = Math.sin(r * 0.3) > 0 ? 'rgba(255,255,255,.30)' : 'rgba(255,70,100,.30)'; g.stroke(); }
    for (let i = 0; i < 90; i++) { const a = (i / 90) * TAU, k = Math.max(0, Math.cos(a * 1.5)) ** 3; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 124, a, a + TAU / 90 + 0.01); g.closePath(); g.fillStyle = `rgba(255,250,246,${(0.5 * k).toFixed(3)})`; g.fill(); }
    g.beginPath(); g.arc(0, 0, 121, 0, TAU); g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.8)'; g.stroke(); }));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.68, 40).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ map: blur, transparent: true, side: THREE.DoubleSide, depthWrite: false })); disc.renderOrder = 3; prop.add(disc);

  await kit.rest?.();
  // ---- Christmas lights around the edge of the wing
  const edge = (s) => { const P = []; for (let i = 0; i <= 80; i++) { const a = mix(-1, 1, i / 80), v = 0.45 + 0.542 * (1 - Math.abs(a) ** 2.4), q = W(a < 0 ? 0.75 : Math.PI - 0.75, v); P.push([q[0], q[1] + 0.012, q[2] * s]); } return P; }, spots = [1, -1].flatMap((s) => even(edge(s), 13)), B = spots.length, GLOW = ['#ffd23c', '#39e06a', '#3fb4ff', '#ff5fc0', '#ff8a2a'].map((c) => new THREE.Color(c));
  model.add(kit.solid([1, -1].map((s) => piece(tube(even(edge(s), 40), 0.014, 64, 5), PINE)).concat(spots.map((p) => piece(new THREE.CylinderGeometry(0.03, 0.036, 0.05, 8), PINE, [p[0], p[1] + 0.02, p[2]]))), 'toy', { cast: false }));
  const bulbs = many(stage, piece(lathe([[0, 0], [0.036, 0.008], [0.05, 0.03], [0.054, 0.052], [0.05, 0.078], [0.038, 0.105], [0.02, 0.128], [0, 0.136]], 10), (x, y, z, a, b, c) => blend('#ffffff', '#a8a8a8', smooth(0.1, 0, y)).multiplyScalar(1 + 5 * smooth(0.86, 0.97, a * -0.35 + b * 0.45 + c * 0.82))), new THREE.MeshBasicMaterial({ vertexColors: true }), B), O = new THREE.Object3D(), C = new THREE.Color();
  spots.forEach((p, i) => { O.position.set(p[0], p[1] + 0.035, p[2]); O.rotation.set((roll() - 0.5) * 0.5, 0, (roll() - 0.5) * 0.5); O.updateMatrix(); bulbs.setMatrixAt(i, O.matrix); bulbs.setColorAt(i, GLOW[i % 5]); }); model.add(bulbs);
  const shine = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: kit.dot, vertexColors: true, size: 0.46, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); shine.geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots.flatMap((p) => [p[0], p[1] + 0.09, p[2]]), 3)); shine.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(B * 3), 3)); shine.frustumCulled = false; shine.renderOrder = 4; model.add(shine);

  await kit.rest?.();
  // ---- two soft trails behind the wing tips. They remember where the tips were and the wind carries them back, so in a loop they curl. Ribbons that always turn to the camera
  const LONG = 44, GAP = 1 / 38, AGE = LONG * GAP, WIND = 3.7, way = [], idx = [], path = []; let ink = 1; for (const s of [0, 1]) for (let i = 0; i <= LONG; i++) for (const e of [-1, 1]) { const n = way.length / 2; way.push(e, s); if (i < LONG && e < 0) idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
  const air = new THREE.BufferGeometry(), spot = new THREE.BufferAttribute(new Float32Array(way.length * 2), 4).setUsage(THREE.DynamicDrawUsage), next = new THREE.BufferAttribute(new Float32Array(way.length * 2), 4).setUsage(THREE.DynamicDrawUsage);
  air.setAttribute('position', new THREE.BufferAttribute(new Float32Array((way.length / 2) * 3), 3)); air.setAttribute('spot', spot); air.setAttribute('next', next); air.setAttribute('way', new THREE.Float32BufferAttribute(way, 2)); air.setIndex(idx);      // spot: place and age 0..1. next: where it goes on, and how much smoke. way: which edge, which wing
  const T = { time: { value: 0 }, power: { value: 0 }, shade: { value: new THREE.Color() }, bright: { value: 1 } }, trails = new THREE.Mesh(air, new THREE.ShaderMaterial({ uniforms: T, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 spot; attribute vec4 next; attribute vec2 way; varying vec3 w; varying float ink; void main() { w = vec3(spot.w, way); ink = next.w; vec4 p = modelViewMatrix * vec4(spot.xyz, 1.0), q = modelViewMatrix * vec4(next.xyz, 1.0); vec2 d = q.xy - p.xy; float l = length(d); d = l > 1e-5 ? d / l : vec2(-1.0, 0.0); p.xy += vec2(-d.y, d.x) * way.x * mix(0.055, 0.25, sqrt(spot.w)); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float time, power, bright; uniform vec3 shade; varying vec3 w; varying float ink; void main() { float k = 1.0 - w.y * w.y, puff = 0.82 + 0.18 * sin(w.x * 30.0 - time * 9.0 + w.z * 2.0 + w.y * 1.5); gl_FragColor = vec4(mix(vec3(1.0), shade, smoothstep(-0.1, 1.0, w.y) * 0.75) * bright, min(1.0, k * 1.25) * k * pow(1.0 - w.x, 0.9) * smoothstep(0.0, 0.03, w.x) * puff * power * ink);\n#include <colorspace_fragment>\n }` })); trails.frustumCulled = false; trails.renderOrder = 5; root.add(trails);
  const stay = new THREE.Matrix4(), tip = new THREE.Vector3(), tips = new Float32Array(6), away = (m, home) => { m.updateMatrixWorld = () => { m.matrixWorld.copy(home); if (root.parent) m.matrixWorld.premultiply(root.parent.matrixWorld); }; }; away(trails, stay);      // smoke belongs to the air, not to the plane: it does not turn with it
  const fly = (dt, t) => {
    root.updateMatrix(); [1, -1].forEach((s, i) => tip.set(0.1, -0.64, s * 1.76).applyMatrix4(model.matrix).applyMatrix4(root.matrix).toArray(tips, i * 3)); for (const q of path) q.a += dt; if (!path.length || path[0].a >= GAP) path.unshift({ a: 0, t, ink, p: tips.slice() }); while (path.length > LONG) path.pop();
    for (const s of [0, 1]) { const o = s * (LONG + 1) * 2, put = (i, x, y, z, a, k) => { for (const e of [0, 1]) { spot.setXYZW(o + i * 2 + e, x, y, z, a); next.setW(o + i * 2 + e, k); if (i) next.setXYZ(o + i * 2 - 2 + e, x, y, z); if (i === LONG) next.setXYZ(o + i * 2 + e, x - 0.01, y, z); } }; put(0, tips[s * 3], tips[s * 3 + 1], tips[s * 3 + 2], 0, ink);
      for (let i = 1; i <= LONG; i++) { const q = path[Math.min(i - 1, path.length - 1)], a = q.a, k = a / AGE; put(i, q.p[s * 3] - WIND * now * a, q.p[s * 3 + 1] + Math.sin(q.t * 7 + s * 1.7) * 0.1 * k + 0.1 * k, q.p[s * 3 + 2], Math.min(1, k), q.ink); } }
    spot.needsUpdate = next.needsUpdate = true;
  };

  await kit.rest?.();
  // ---- a heart of smoke behind the plane. Each trail writes one half: from the tip up, over the top and into the middle
  const HALF = 17, half = even(Array.from({ length: 90 }, (_, i) => { const a = Math.PI * (1 - i / 89); return [16 * Math.sin(a) ** 3 * 0.084, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.084, 0]; }), HALF);
  const puffs = half.flatMap((p, i) => (i === 0 || i === HALF - 1 ? [0] : [1, -1]).flatMap((s) => (i > HALF - 3 ? [0] : [0, 1]).map((k) => { const a = roll() * TAU, d = k ? 0.17 + 0.04 * roll() : 0.05 * roll(); return { p: [p[0] * s + Math.cos(a) * d, p[1] + Math.sin(a) * d, k ? 0.06 : (roll() - 0.5) * 0.12], r: k ? 0.1 + 0.05 * roll() : (0.2 + 0.055 * roll()) * (i > HALF - 3 ? 0.8 : 1), at: i / (HALF - 1), go: roll(), turn: roll() * 6 }; })));      // one big puff at every step and a small one at its side
  const smoke = many(stage, soften(stage, piece(ball(1, 12, 9), (x, y) => blend('#ffffff', '#ffc2d6', smooth(0.35, -0.9, y))), (c) => c.set(-0.1, 0.5, 0.6), 0.42), kit.finish('cloth'), puffs.length), home = new THREE.Matrix4(), V = new THREE.Vector3(), hang = () => home.makeTranslation(root.position.x, root.position.y + 1.05, root.position.z - 1.25); away(smoke, home); smoke.visible = false; root.add(smoke);
  const drawHeart = (k, gone = 0, t = 0) => {                               // k: how much of it is written. gone: how much of it the wind has taken
    smoke.visible = k > 0.001 && gone < 0.999; if (!smoke.visible) return;
    puffs.forEach((q, i) => { const g = smooth(q.go * 0.5, q.go * 0.5 + 0.5, gone), s = q.r * pop((k * 1.16 - q.at) / 0.16) * (1 - g) * (1 + 0.04 * Math.sin(t * 2 + q.turn)); O.position.set(q.p[0] - gone * (0.5 + q.go), q.p[1] + gone * 0.35 * q.go, q.p[2]); O.rotation.set(0, 0, 0); O.scale.setScalar(Math.max(0.0001, s)); O.updateMatrix(); smoke.setMatrixAt(i, O.matrix); }); smoke.instanceMatrix.needsUpdate = true;
  };

  let want = 1, now = 1, spin = 0, play = -1, held = 0, gone = true; model.updateMatrixWorld(true); const wheels = -new THREE.Box3().setFromObject(body, true).min.y;
  const plane = {
    root, seats, wheels,                                                     // wheels: so high above the ground is root when the plane stands on it
    power(k = 1, at = false) { want = clamp(k); if (at) now = want; },        // 0: the propeller stands, 1: full flight with trails
    // 1: the two trails write a heart into the air behind the plane (1 second), it stays a while, then the wind takes it. Between 0 and 1: that much of it stands still behind the plane. 0: no heart
    heart(k = 1) { held = 0; play = -1; if (k >= 1) { play = 0; hang(); } else drawHeart((held = clamp(k)) && (hang(), held)); },
    loop() { plane.heart(1); return 4; },                                      // the same, and tells how many seconds it takes
    update(dt, t) {
      if (!root.visible) { if (!gone) { gone = true; play = -1; held = 0; smoke.visible = false; } return; } if (gone) { gone = false; now = want; path.length = 0; }
      now += (want - now) * (1 - Math.exp(-dt * 2.5)); spin += dt * now * 31; blades.rotation.x = spin; disc.rotation.x = -t * 5; disc.material.opacity = smooth(0.3, 0.95, now) * 0.9; disc.visible = now > 0.3;
      T.time.value = t; T.power.value = smooth(0.15, 1, now); T.shade.value.setRGB(1, 1, 1).lerp(stage.sky.mid.value, 0.5); T.bright.value = clamp(0.28 + stage.keyLight.intensity * 0.25, 0.4, 1); trails.visible = now > 0.15; ink += ((play >= 0 && play < 0.95 ? 0 : 1) - ink) * (1 - Math.exp(-dt * 14)); fly(dt, t);      // while the heart is written, all the smoke goes into it
      const col = shine.geometry.attributes.color; for (let i = 0; i < B; i++) { const k = 0.5 + 0.5 * Math.sin(t * 4.2 - i * 1.9); C.copy(GLOW[i % 5]); bulbs.setColorAt(i, C.multiplyScalar(0.8 + 1.0 * k * k)); C.copy(GLOW[i % 5]).multiplyScalar(0.12 + 0.6 * k * k); col.setXYZ(i, C.r, C.g, C.b); } bulbs.instanceColor.needsUpdate = col.needsUpdate = true;
      if (play >= 0) {
        const was = play, k = smooth(-0.15, 1.05, (play += dt)); drawHeart(k, smooth(2.5, 4, play), t); if (play > 1.1) home.elements[12] -= dt * 0.22 * now;
        if (play < 1.05 && Math.floor(play * 26) !== Math.floor(was * 26)) { const h = half[Math.min(HALF - 1, Math.round(k * (HALF - 1)))]; for (const s of [1, -1]) { V.set(h[0] * s, h[1], 0.2).applyMatrix4(home); if (root.parent) V.applyMatrix4(root.parent.matrixWorld); kit.burst('spark', [V.x, V.y, V.z], { n: 2, colors: ['#ffd76a', '#ffffff', '#ff7fa8'], speed: 0.9, up: 0.3, size: 0.07, life: 0.5, fall: 1.5 }); } }
        if (play > 4) { play = -1; smoke.visible = false; }
      } else if (held > 0) { hang(); drawHeart(held, 0, t); }
    },
  };
  return plane;
}

// ================================================================ the clouds
export function makeClouds(stage, kit) {
  const { THREE } = stage, root = new THREE.Group(), blend = blender(stage), roll = kit.dice(5), O = new THREE.Object3D(), W = 9.5;
  // a cloud: a few balls with a flat belly. The light goes over it as over one soft body
  const cloud = (balls) => { const g = kit.join(balls.map(([x, y, z, r]) => kit.ball(r, Math.round(8 + r * 18), Math.round(6 + r * 10)).translate(x, y, z))), p = g.attributes.position; soften(stage, g, (c) => c.set(c.x * 0.5, c.y + 0.16, c.z * 1.1 + 0.1), 0.52);
    for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.16) p.setY(i, -0.16 + (p.getY(i) + 0.16) * 0.28);
    return kit.paint(g, (x, y) => blend('#bcd8f7', '#ffffff', smooth(-0.24, 0.3, y))); };
  const shapes = [
    cloud([[0, 0.24, 0, 0.56], [-0.62, 0.08, 0.05, 0.4], [0.64, 0.1, 0, 0.43], [-0.3, 0.5, -0.12, 0.4], [0.36, 0.46, 0.02, 0.36], [-1.02, -0.02, 0, 0.26], [1.06, 0, 0.05, 0.28], [0.05, 0.02, 0.32, 0.4]]),
    cloud([[-0.12, 0.2, 0, 0.5], [0.44, 0.08, 0.04, 0.38], [-0.6, 0.02, 0.06, 0.33], [0.16, 0.4, -0.1, 0.36], [0.84, -0.02, 0, 0.22], [0.0, 0, 0.26, 0.34]]),
    cloud([[0, 0.14, 0, 0.4], [0.38, 0.02, 0.03, 0.27], [-0.38, 0.0, 0.03, 0.29], [0.1, 0, 0.2, 0.28]])];
  // where they float: [shape, height, depth, size, x]. The plane flies at about 2.7 above the top of the planet
  const fleet = [[0, 5.2, -5.2, 1.1, -5.2], [1, 6.2, -6, 1.15, 1.6], [0, 3.6, -6, 1.3, 6.8], [1, 4.7, -3.6, 0.7, 4.4], [2, 5.9, -3.4, 0.72, -1.5], [1, 2.6, -4.6, 0.95, -3.5], [0, 0.55, -4.6, 1.5, 0.7], [0, 0.35, -3.6, 1.25, 5.3], [1, 0.3, -3.2, 1.3, -4.6], [2, 1.55, -2.3, 0.8, 2.7], [1, 0.95, -3.4, 0.9, 8.9], [2, 0.75, 1.4, 0.5, -2.3], [2, 0.4, 1.8, 0.62, 3.2], [1, 0.2, 1.6, 0.52, 7.8]].map(([k, y, z, s, x]) => ({ k, y, z, s, x, a: roll() * 6, in: roll() }));
  const mesh = shapes.map((g, k) => { const m = many(stage, g, kit.finish('cloth'), fleet.filter((f) => f.k === k).length); root.add(m); return m; });
  let want = 0, now = 0, v = 1, fast = 1;
  const clouds = {
    root,
    show(k = 1, at = false) { want = clamp(k); if (at) now = want; },         // there are none until this is called
    speed(k = 1) { v = k; },                                                  // 1: the pace of the plane, 0: they stand still
    update(dt, t) {
      now += clamp(want - now, -dt * 1.1, dt * 1.1); fast += (v - fast) * (1 - Math.exp(-dt * 3)); root.visible = now > 0.001; if (!root.visible) return; const at = [0, 0, 0];
      for (const f of fleet) { f.x -= dt * fast * (f.z > 0 ? 3.4 : 2.3 + f.z * 0.2); if (f.x < -W) f.x += 2 * W; if (f.x > W) f.x -= 2 * W; const s = f.s * pop((now * 1.5 - f.in * 0.5)) * smooth(W, W - 1, Math.abs(f.x)); O.position.set(f.x, f.y + Math.sin(t * 0.7 + f.a) * 0.06, f.z); O.scale.set(s * (1 + 0.015 * Math.sin(t * 1.3 + f.a)), s, s); O.updateMatrix(); mesh[f.k].setMatrixAt(at[f.k]++, O.matrix); }
      for (const m of mesh) m.instanceMatrix.needsUpdate = true;
    },
  };
  clouds.update(0, 0); return clouds;
}

// ================================================================ the hidden cat
export async function makeTabby(stage, kit) {
  const { THREE } = stage, { piece, ball, pill, tube } = kit, blend = blender(stage), root = new THREE.Group(), all = new THREE.Group(); root.add(all);
  const FUR = '#b09a80', DARK = '#3a2f28', PALE = '#e2d2b9', WHITE = '#fffaf0', PINK = '#ef8f92', line = (v, w) => smooth(w, w * 0.55, Math.abs(v));

  await kit.rest?.();
  // ---- the head, its middle at (0, 0, 0)
  const headFur = (x, y, z) => { const a = Math.abs(x); let k = 0; if (y > 0.035 || z < -0.02) k = Math.max(line(x, 0.012), line(a - 0.036 - Math.max(0, y - 0.05) * 0.15, 0.011) * (y > 0.055 || z < 0 ? 1 : 0)); if (a > 0.075 && z > -0.06 && y < 0.03) k = Math.max(k, line(y + 0.004 + (a - 0.09) * 0.4, 0.0085), line(y + 0.042 + (a - 0.09) * 0.4, 0.0085)); if (z < -0.03) k = Math.max(k, 0.85 * line(((y + 0.2) % 0.05) - 0.025, 0.012)); return blend(blend(FUR, PALE, smooth(-0.01, -0.07, y) * smooth(-0.02, 0.05, z)), DARK, k); };
  const ear = (s) => [piece(kit.bend(kit.cone(0.052, 0.1, 18), (x, y, z) => [x, y, z * 0.55]), (x, y) => blend(FUR, DARK, smooth(0.0, 0.05, y)), [s * 0.079, 0.106, -0.012], [-0.08, 0, s * -0.36]), piece(kit.cone(0.034, 0.07, 14), PINK, [s * 0.077, 0.099, 0.006], [-0.08, 0, s * -0.36], [1, 1, 0.55])];
  const headG = [piece(ball(0.125, 48, 34), headFur, [0, 0, 0], [0, 0, 0], [1.14, 0.94, 0.96]), ear(1), ear(-1), [1, -1].map((s) => piece(ball(0.04, 14, 10), WHITE, [s * 0.028, -0.041, 0.1], [0, 0, 0], [1, 0.84, 0.8])), piece(ball(0.032, 12, 10), WHITE, [0, -0.066, 0.09]), piece(ball(0.017, 12, 8), PINK, [0, -0.012, 0.132], [0, 0, 0], [1.15, 0.8, 0.8]), piece(tube([[0, -0.03, 0.134], [0, -0.044, 0.135]], 0.003, 3, 5), '#7a4b45'), [1, -1].map((s) => piece(tube([[0, -0.044, 0.135], [s * 0.012, -0.05, 0.136], [s * 0.026, -0.045, 0.133]], 0.0032, 6, 5), '#7a4b45'))];
  const head = new THREE.Group(), face = kit.solid(headG, 'toy'); head.add(face); all.add(head);
  const eyes = kit.solid([1, -1].map((s) => [piece(ball(0.037, 16, 10), '#2a211c', [s * 0.057, 0.014, 0.0965], [0, s * 0.42, 0], [1, 1.04, 0.42]), piece(ball(0.0325, 16, 10), (x, y) => blend('#62b52c', '#bdf55e', smooth(0.02, -0.02, y)), [s * 0.0585, 0.014, 0.1025], [0, s * 0.42, 0], [1, 1.05, 0.42]), piece(ball(0.02, 12, 10), '#0d0b0c', [s * 0.06, 0.014, 0.1095], [0, s * 0.42, 0], [0.62, 1.12, 0.4]), piece(ball(0.0085, 8, 6), '#ffffff', [s * 0.0585 + 0.009, 0.029, 0.1155])]), kit.edge(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16 }), 1, (m) => { m.fragmentShader = m.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.6;'); }), { cast: false }); eyes.geometry.translate(0, -0.014, 0); eyes.position.y = 0.014; head.add(eyes);
  const shut = kit.solid([1, -1].map((s) => piece(tube([[-0.028, 0, -0.004], [-0.015, -0.014, 0.003], [0.0, -0.018, 0.005], [0.015, -0.014, 0.003], [0.028, 0, -0.004]], 0.0062, 12, 6), '#2a211c', [s * 0.06, 0, 0.1135], [0, s * 0.42, 0])), 'toy', { cast: false }); shut.position.y = 0.014; head.add(shut);

  await kit.rest?.();
  // ---- bodies: one that sits, one that sleeps
  const B = memo([[0, 0, 0, 0, -0.03], [0.1, 0.004, 0.105, 0.11, -0.03], [0.32, 0.065, 0.147, 0.152, -0.035], [0.62, 0.165, 0.118, 0.115, -0.012], [0.86, 0.25, 0.082, 0.078, 0.014], [1, 0.285, 0, 0, 0.018]]), pear = (u, v) => { const [y, a, b, z] = B(v); return [Math.sin(u) * a, y, Math.cos(u) * b + z]; };
  const coat = (x, y, z) => { const a = Math.abs(Math.atan2(x, z + 0.03)), back = smooth(0.75, 1.1, a), k = back * line(((y + a * 0.02 + 0.5) % 0.052) - 0.026, 0.0155) * smooth(0.012, 0.03, y); return blend(blend(FUR, PALE, smooth(0.95, 0.5, a)), DARK, k); };
  const leg = (s) => [piece(ball(0.5, 14, 30), (x, y) => blend(blend(blend(WHITE, FUR, smooth(-0.3, -0.12, y)), PALE, smooth(0.08, 0.36, y)), DARK, 0.8 * (line(y + 0.02, 0.055) + line(y - 0.17, 0.055))), [s * 0.052, 0.1, 0.086], [-0.12, 0, 0], [0.076, 0.21, 0.08]), piece(ball(0.043, 14, 10), WHITE, [s * 0.053, 0.026, 0.114], [0, 0, 0], [0.95, 0.66, 1.15]), piece(ball(0.05, 14, 10), (x, y, z) => blend(FUR, WHITE, smooth(0, 0.02, z)), [s * 0.128, 0.03, 0.05], [0, s * 0.35, 0], [0.86, 0.62, 1.3])];
  const sat = kit.solid([piece(skin(stage, pear, [0, TAU, 44], [0, 1, 30]), coat), leg(1), leg(-1)], 'toy');
  const roundel = (x, y, z) => { const a = Math.atan2(z, x), k = line(((a + TAU) % 0.52) - 0.26, 0.125) * smooth(-0.02, 0.03, y) * smooth(0.02, 0.07, Math.hypot(x, z)); return blend(blend(PALE, FUR, smooth(-0.05, 0.01, y)), DARK, k); };
  const curl = kit.solid([piece(ball(0.12, 52, 24), roundel, [0, 0.088, -0.02], [0, 0, 0], [1.72, 0.86, 1.36])], 'toy');
  const paws = kit.solid([1, -1].map((s) => [piece(ball(0.043, 16, 12), WHITE, [s * 0.082, 0.02, 0.106], [0, 0, 0], [0.98, 0.78, 1.1]), piece(ball(0.036, 12, 10), FUR, [s * 0.082, 0.012, 0.07]), [-0.012, 0.012].map((q) => piece(pill(0.0032, 0.016, 5, 2), '#b7a58e', [s * 0.082 + q, 0.024, 0.151], [0.2, 0, 0]))]), 'toy');
  all.add(sat, curl, paws);

  await kit.rest?.();
  // ---- the tail: a tube around a line that moves, bent anew in every picture
  const K = 26, SIDE = 9, STEP = 0.0165, wag = kit.paint(new THREE.CylinderGeometry(1, 1, K - 1, SIDE, K - 1, true), (x, y) => { const i = Math.round(y + (K - 1) / 2); return tint(stage, i > K - 6 || i % 7 > 4 ? DARK : FUR); }), tail = kit.solid(wag, 'toy'), line3 = Array.from({ length: K }, () => new THREE.Vector3()), T3 = new THREE.Vector3(), N3 = new THREE.Vector3(), U3 = new THREE.Vector3(); tail.frustumCulled = false; all.add(tail);
  const bendTail = (flat) => {                                                // flat: it lies on the ground
    const p = wag.attributes.position, q = wag.attributes.normal; U3.set(0, flat ? 1 : 0, flat ? 0 : 1);
    for (let i = 0; i < K; i++) { T3.subVectors(line3[Math.min(K - 1, i + 1)], line3[Math.max(0, i - 1)]).normalize(); N3.crossVectors(U3, T3).normalize(); const k = i / (K - 1), e = (K - 1 - i) / 3, r = mix(0.036, 0.03, k) * (e < 1 ? Math.sqrt(1 - (1 - e) ** 2) : 1), row = (K - 1 - i) * (SIDE + 1);
      for (let j = 0; j <= SIDE; j++) { const a = (j / SIDE) * TAU, c = Math.cos(a), d = Math.sin(a), nx = N3.x * c + U3.x * d, ny = N3.y * c + U3.y * d, nz = N3.z * c + U3.z * d, v = row + j; p.setXYZ(v, line3[i].x + nx * r, line3[i].y + ny * r, line3[i].z + nz * r); q.setXYZ(v, nx, ny, nz); } }
    p.needsUpdate = q.needsUpdate = true;
  };

  await kit.rest?.();
  // ---- hats
  const hats = {
    santa: kit.solid([piece(kit.bend(kit.lathe([[0.074, 0], [0.066, 0.04], [0.046, 0.085], [0.022, 0.125], [0, 0.145]], 18), (x, y, z) => [x + y * y * 4.2, y - y * y * 1.6, z]), (x, y) => blend('#b30f27', '#ff2b40', smooth(0, 0.08, y))), piece(kit.ring(0.072, 0.021, 26, 8), '#ffffff', [0, 0.004, 0], [Math.PI / 2, 0, 0]), piece(ball(0.03, 12, 10), '#ffffff', [0.092, 0.112, 0])], 'toy'),
    crown: kit.solid([piece(skin(stage, (u, v) => { const h = 0.034 + 0.038 * Math.abs(Math.cos(u * 2.5)) ** 1.5, r = 0.06 + 0.012 * Math.min(v, 2 - v); return v < 1 ? [Math.sin(u) * (r + 0.004), h * v, Math.cos(u) * (r + 0.004)] : [Math.sin(u) * (r - 0.004), h * (2 - v), Math.cos(u) * (r - 0.004)]; }, [0, TAU, 60], [0, 2, 8]), '#ffc62e'), ...[0, 1, 2, 3, 4].map((i) => piece(ball(0.0125, 8, 6), '#ffdf7a', [Math.sin((i / 5) * TAU) * 0.072, 0.078, Math.cos((i / 5) * TAU) * 0.072])), ...[0.5, 1.5, 4.5].map((i) => piece(ball(0.0105, 8, 6), '#ff2f7d', [Math.sin((i / 5) * TAU) * 0.066, 0.018, Math.cos((i / 5) * TAU) * 0.066]))], 'gloss') };
  hats.santa.position.set(0.004, 0.098, -0.004); hats.santa.rotation.set(-0.12, 0, -0.14); hats.crown.position.set(0, 0.103, -0.002); hats.crown.rotation.set(-0.08, 0, -0.08); for (const h in hats) { hats[h].visible = false; head.add(hats[h]); }

  let act = 'sit', since = 9, blink = 2, wink = 0, gaze = 0, gazeTo = 0, next = 1.5, tilt = 0, joy = 0, flash = false; const roll = kit.dice(11), W3 = new THREE.Vector3();
  const pose = (t) => {                                                       // where every part is right now
    const sit = act === 'sit' || act === 'found', peek = act === 'peek', sleep = act === 'sleep'; sat.visible = sit; curl.visible = sleep; paws.visible = peek; tail.visible = !peek; shut.visible = sleep || joy > 0 || wink > 0.5; eyes.visible = !shut.visible; shut.scale.y = joy > 0 && !sleep ? -1 : 1;
    all.position.set(0, 0, 0); all.rotation.set(0, 0, 0); all.scale.set(1, 1, 1); let sq = 1 + 0.16 * Math.exp(-since * 7) * Math.sin(since * 22);          // every change of act springs a little
    if (act === 'found') { const u = clamp((since - 0.14) / 0.62), up = 4 * u * (1 - u); all.position.y = up * 0.52; all.rotation.y = smooth(0.08, 0.92, u) * TAU; sq = since < 0.14 ? 1 - 0.28 * Math.sin((since / 0.14) * Math.PI / 2) : u < 1 ? 1 + 0.16 * up : 1 - 0.24 * Math.exp(-(since - 0.76) * 8) * Math.cos((since - 0.76) * 20); }
    all.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); const breath = Math.sin(t * (sleep ? 1.7 : 2.4));
    if (sit) { sat.scale.set(1 + 0.012 * breath, 1 + 0.01 * breath, 1); head.position.set(gaze * 0.012, 0.348 + 0.004 * breath, 0.05); head.rotation.set(0.04 - 0.05 * Math.abs(gaze), gaze * 0.7, tilt); }
    else if (peek) { const u = (Math.sin(t * 0.9) * 0.5 + 0.5) ** 0.6, duck = smooth(0.12, 0.45, u); head.position.set(gaze * 0.05, mix(0.0, 0.078, duck), 0.03); head.rotation.set(-0.06, gaze * 0.55, tilt + gaze * 0.1); }
    else { curl.scale.set(1 + 0.012 * breath, 1 + 0.045 * breath, 1 + 0.012 * breath); head.position.set(-0.105, 0.098 + 0.004 * breath, 0.12); head.rotation.set(0.22, -0.32, 0.2); }
    if (peek) return; let x = 0.075, y = 0.036;
    for (let i = 0; i < K; i++) { const k = i / (K - 1); if (sleep) { const a = mix(-0.35, 2.15, k); line3[i].set(Math.cos(a) * 0.222, 0.038 + 0.004 * breath * k, Math.sin(a) * 0.178 - 0.005); continue; }
      const a = -0.1 + k * 2.3 + Math.sin(t * 1.9 - k * 4) * 0.55 * k - Math.max(0, k - 0.62) * 4.6; line3[i].set(x, Math.max(0.034, y), -0.12 + k * 0.05); x += Math.cos(a) * STEP; y += Math.sin(a) * STEP; }
    bendTail(sleep);
  };
  const cat = {
    root, get doing() { return act; },
    act(name = 'sit') { if (!['sit', 'peek', 'sleep', 'found'].includes(name)) name = 'sit'; if (name === act && name !== 'found') return; act = name; since = 0; flash = name === 'found'; joy = name === 'found' ? 2.4 : 0; if (name === 'found') { gazeTo = 0; next = 2.6; } },
    wear(hat = null) { for (const h in hats) hats[h].visible = h === hat; },
    update(dt, t) {
      if (!root.visible) return; since += dt; joy = Math.max(0, joy - dt); if ((next -= dt) < 0) { next = 1.1 + roll() * 2.2; gazeTo = roll() < 0.35 ? 0 : (roll() - 0.5) * 1.7; } if ((blink -= dt) < 0) { blink = 1.4 + roll() * 2.8; wink = 1; } wink = Math.max(0, wink - dt * 5.5);
      gaze += (gazeTo - gaze) * (1 - Math.exp(-dt * 7)); tilt += ((joy > 0 ? 0.16 * Math.sin(t * 9) : gazeTo * -0.09) - tilt) * (1 - Math.exp(-dt * 6));
      if (flash && since > 0.3) { flash = false; root.updateWorldMatrix(true, false); root.localToWorld(W3.set(0, 0.55, 0)); kit.burst('spark', [W3.x, W3.y, W3.z], { n: 16, colors: ['#ffd23c', '#ffffff', '#ff7fb0'], speed: 1.7, up: 1.2, size: 0.09, life: 0.7, fall: 3.5 }); }
      if (act === 'found' && since > 1.6) act = 'sit'; pose(t);
    },
  };
  cat.update(0, 0); return cat;
}

// ================================================================ the splash
export function makeSplash(stage, kit) {
  const { THREE } = stage, { piece, ball, lathe } = kit, root = new THREE.Group(), blend = blender(stage), roll = kit.dice(77), N = 4, D = 13, LIFE = 1.5, O = new THREE.Object3D(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3();
  const wet = kit.finish('gloss', { roughness: 0.12, emissive: '#12a4d2', emissiveIntensity: 0.34 }), TEETH = 8, water = (a, b) => (x, y) => blend('#12b5e2', '#ffffff', smooth(a, b, y));
  // the crown: a thick wall of water with round tongues
  const high = (u) => 0.27 + 0.36 * (0.5 + 0.5 * Math.cos(u * TEETH)) ** 1.4, wide = (k) => 0.44 + 0.27 * k ** 1.7, wall = (u, v) => { const k = v < 1 ? v : 2 - v, r = wide(k) + (v < 1 ? 1 : -1) * 0.06 * Math.sqrt(Math.max(0, 1 - k ** 3)); return [Math.sin(u) * r, k * high(u), Math.cos(u) * r]; };
  const crown = many(stage, kit.join([piece(skin(stage, wall, [0, TAU, 72], [0, 2, 10]), water(0.02, 0.58)), ...Array.from({ length: TEETH }, (_, i) => { const a = (i / TEETH) * TAU, r = wide(1) + 0.012; return piece(ball(0.088, 10, 8), '#ffffff', [Math.sin(a) * r, 0.62, Math.cos(a) * r], [0, 0, 0], [1, 1.2, 1]); })]), wet, N);
  // the column, with a round head
  const col = through([[0, 0.4, 0], [0.08, 0.3, 0.05], [0.24, 0.165, 0.28], [0.45, 0.125, 0.62], [0.66, 0.15, 0.95], [0.82, 0.19, 1.18], [0.94, 0.12, 1.36], [1, 0, 1.4]]), jet = many(stage, piece(lathe(Array.from({ length: 25 }, (_, i) => col(1 - (1 - i / 24) ** 1.5)).map(([r, y]) => [Math.max(0, r), y]), 18), water(0.05, 0.95)), wet, N);
  const drops = many(stage, piece(ball(1, 9, 7), (x, y) => blend('#46d2f0', '#ffffff', smooth(-0.9, 0.7, y))), wet, N * D);
  // foam rings on the water, bent like the planet. They lie a little above it and count as a little nearer, so no wave swallows them
  const flat = new THREE.PlaneGeometry(2, 2, 14, 14).rotateX(-Math.PI / 2), age = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2).setUsage(THREE.DynamicDrawUsage); flat.setAttribute('age', age);
  const rings = many(stage, flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 age; varying vec2 p, a; void main() { p = position.xz; a = age; vec4 w = instanceMatrix * vec4(position, 1.0); float s = length(instanceMatrix[0].xyz), r = length(p) * s; w.xyz += normalize(instanceMatrix[1].xyz) * (0.07 - r * r / ${(2 * R).toFixed(1)}); vec4 v = modelViewMatrix * w, n = projectionMatrix * (v + vec4(0.0, 0.0, 0.1, 0.0)); gl_Position = projectionMatrix * v; gl_Position.z = n.z / n.w * gl_Position.w; }`,
    fragmentShader: `varying vec2 p, a; float ring(float d, float t, float w) { if (t <= 0.0 || t >= 1.0) return 0.0; float r = 0.9 * (1.0 - pow(1.0 - t, 2.2)) + 0.03, h = mix(0.085, 0.004, t); return smoothstep(h, h * 0.5, abs(d - r - w * (0.4 + t))) * (1.0 - t * t); }
      void main() { float d = length(p), g = atan(p.y, p.x), w = (0.016 * sin(g * 5.0 + a.y) + 0.011 * sin(g * 9.0 - a.y * 2.0)) * smoothstep(0.02, 0.3, d), k = max(ring(d, a.x * 1.1, w), ring(d, (a.x - 0.2) * 1.3, -w) * 0.6);
        float f = 0.34 * smoothstep(0.0, 0.12, a.x) * smoothstep(0.75, 0.3, a.x); k = max(k, smoothstep(f, f - 0.05, d + w * 2.0) * 0.8 * smoothstep(0.6, 0.35, a.x)); gl_FragColor = vec4(1.0, 1.0, 1.0, k);\n#include <colorspace_fragment>\n }` }), N); rings.renderOrder = 1;
  root.add(crown, jet, drops, rings); const live = [];
  const put = (m, i, s, x, y, z, q = s.q) => { O.position.copy(s.p); O.quaternion.copy(q); O.scale.set(x, y, z); O.updateMatrix(); m.setMatrixAt(i, O.matrix); };
  const splash = {
    root,
    hit(x = 0, y = 0, z = 0, power = 1) {
      if (live.length >= N) live.shift(); const p = new THREE.Vector3(x, y, z), up = new THREE.Vector3(x, y + R, z).normalize(), k = 0.55 + 0.45 * power;      // up: away from the middle of the planet
      const lean = up.clone().add(A.set(roll() - 0.5, 0, roll() - 0.5).multiplyScalar(0.3)).normalize();
      live.push({ p, q: new THREE.Quaternion().setFromUnitVectors(Y, up).multiply(new THREE.Quaternion().setFromAxisAngle(Y, roll() * TAU)), lean: new THREE.Quaternion().setFromUnitVectors(Y, lean), t: 0, k, seed: roll() * 6, tall: 0.62 + 0.62 * roll(), wide: 0.82 + 0.3 * roll(), late: roll() * 0.07, drops: Array.from({ length: D }, (_, i) => { const a = ((i + roll() * 0.7) / D) * TAU, o = 0.9 + 1.3 * roll(), top = i % 4 === 0; return { a, r: top ? 0.05 : 0.45, o: top ? 0.25 + 0.4 * roll() : o, up: top ? 4.6 + 1.2 * roll() : 2.7 + 1.7 * roll(), s: 0.04 + 0.085 * roll() ** 1.6, at: top ? 0.12 : 0.05 * roll() }; }) });
    },
    update(dt) {
      for (let i = live.length - 1; i >= 0; i--) if ((live[i].t += dt) > LIFE) live.splice(i, 1);
      root.visible = live.length > 0; if (!root.visible) return; let nd = 0;
      live.forEach((s, i) => {
        const t = s.t, c = clamp(t / 0.62), rise = Math.sin(Math.min(1, c * 1.02) ** 0.62 * Math.PI) * (c < 1 ? 1 : 0), w = 0.5 + 0.72 * (1 - (1 - c) ** 2.4); put(crown, i, s, rise > 0.01 ? s.k * w * s.wide : 0.0001, Math.max(0.0001, s.k * rise * 1.15), rise > 0.01 ? s.k * w * s.wide : 0.0001);
        const j = clamp((t - 0.06 - s.late) / 0.74), h = j <= 0 || j >= 1 ? 0 : Math.sin(j ** 0.66 * Math.PI) ** 0.9, b = Math.max(0.0001, s.k * smooth(0, 0.4, h) * (0.8 + 0.2 * s.tall + 0.2 * j)); put(jet, i, s, b, Math.max(0.0001, s.k * h * 1.2 * s.tall), b, s.lean);
        put(rings, i, s, 1.75 * s.k, 1, 1.75 * s.k); age.setXY(i, t / LIFE, s.seed);
        for (const d of s.drops) { const q = t - d.at, r = d.r + d.o * q, y = 0.12 + d.up * q - 5.2 * q * q, vy = d.up - 10.4 * q; if (q < 0 || y < -0.05) continue; A.set(Math.cos(d.a) * d.o, vy, Math.sin(d.a) * d.o); const sp = A.length(); O.position.set(Math.cos(d.a) * r, y, Math.sin(d.a) * r).multiplyScalar(s.k).applyQuaternion(s.q).add(s.p); O.quaternion.copy(s.q).multiply(Q.setFromUnitVectors(Y, A.normalize())); const z = d.s * s.k * smooth(0, 0.07, q); O.scale.set(z, z * (1 + 0.16 * sp), z); O.updateMatrix(); drops.setMatrixAt(nd++, O.matrix); }
      });
      crown.count = jet.count = rings.count = live.length; drops.count = nd; age.needsUpdate = true; for (const m of [crown, jet, drops, rings]) m.instanceMatrix.needsUpdate = true;
    },
  };
  root.visible = false; return splash;
}
