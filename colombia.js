// World 5: Colombia. Only a plan so far: white lines on blue. Where the four land, the drawing turns into a real, coloured place.
// Every thing is built once in full colour. As long as it is a plan it is shown as flat blue paper with its lines on top; then the colour rises from the ground.
export async function makeColombia(stage, planet, kit) {
  const { THREE } = stage, { rbox, ball, piece, join } = kit, R = 9, TAU = Math.PI * 2, V = (a) => new THREE.Vector3(...a);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const YELLOW = '#ffc21c', CORAL = '#ff6448', COBALT = '#1f4fe0', LEAF = '#2fae4e', PINK = '#f2307f', CREAM = '#fff6e4', WOOD = '#8a4b27', ROOF = '#dc5a30', WHITE = '#ffffff', THIN = '#a9cbff';

  await kit.rest?.();
  // ---- lines. stroke: a thin square rod along points. rim: the outline of any shape, whatever side you look from (the shape again, a little bigger, inside out)
  const stroke = (pts, w = 0.024, closed = false, c = WHITE) => {
    const q = pts.map(V), n = closed ? q.length : q.length - 1, P = [], I = [], d = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % q.length]; d.subVectors(b, a).normalize(); u.crossVectors(d, Math.abs(d.z) > 0.9 ? v.set(1, 0, 0) : v.set(0, 0, 1)).normalize().multiplyScalar(w / 2); v.crossVectors(d, u).normalize().multiplyScalar(w / 2); d.multiplyScalar(w * 0.36); const k = P.length / 3;
      for (const [e, s] of [[a, -1], [b, 1]]) for (const [f, g] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) P.push(e.x + d.x * s + u.x * f + v.x * g, e.y + d.y * s + u.y * f + v.y * g, e.z + d.z * s + u.z * f + v.z * g);
      for (let j = 0; j < 4; j++) { const x = k + j, y = k + (j + 1) % 4; I.push(x, y, x + 4, y, y + 4, x + 4); } I.push(k, k + 2, k + 1, k, k + 3, k + 2, k + 4, k + 5, k + 6, k + 4, k + 6, k + 7); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(I); return kit.paint(g, c);
  };
  const rim = (g, t = 0.022) => {
    const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = (i) => `${Math.round(p.getX(i) * 400)},${Math.round(p.getY(i) * 400)},${Math.round(p.getZ(i) * 400)}`, K = [], P = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const k = (K[i] = key(i)), s = sum.get(k) || sum.set(k, [0, 0, 0]).get(k); s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); }
    for (let i = 0; i < p.count; i++) { const s = sum.get(K[i]), l = Math.hypot(...s) || 1, f = t / Math.max(0.45, (s[0] * n.getX(i) + s[1] * n.getY(i) + s[2] * n.getZ(i)) / l); P[i * 3] = p.getX(i) + (s[0] / l) * f; P[i * 3 + 1] = p.getY(i) + (s[1] / l) * f; P[i * 3 + 2] = p.getZ(i) + (s[2] / l) * f; }
    const o = new THREE.BufferGeometry(), I = []; o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', n.clone()); const x = g.index, m = x ? x.count : p.count; for (let i = 0; i < m; i += 3) { const f = (j) => (x ? x.getX(i + j) : i + j); I.push(f(0), f(2), f(1)); } o.setIndex(I); return kit.paint(o, WHITE);
  };
  const circle = (r, y = 0, n = 40, a = 0, b = TAU, rz = r) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * (i / n); return [Math.cos(t) * r, y, Math.sin(t) * rz]; });

  await kit.rest?.();
  // ---- the hand of the person who drew the plan: capital letters from single strokes, on a grid of 4 by 6
  const ABC = { A: '002640 1232', B: '00063645443303 3342413000', C: '453616050110304 1', D: '000626444220 00', E: '46060040 0333', F: '460600 0333', G: '45361605011030414323', H: '0006 4046 0343', I: '1016', K: '0006 4602 1340', L: '060040', M: '0006234640', N: '00064046', O: '100105163645413010', P: '00063645443303', R: '00063645443303 2340', S: '453616050413334241301001', T: '0646 2620', U: '060110304146', V: '062046', W: '0610243046', X: '0046 0640', Y: '062346 2320', Z: '06460040', 0: '100105163645413010', 1: '152620', 2: '0516364544004 0', 4: '30360242', ':': '1112 1415', '?': '05163645442322 2120', '+': '0343 2125', '.': '1011', '=': '0242 0444' };
  const wide = (c) => (c === 'I' || c === ':' || c === '.' ? 2 : c === ' ' ? 3 : 4), long = (text, size) => [...text].reduce((n, c) => n + wide(c) + 1.7, -1.7) * size / 6;
  const write = (text, x, y, size = 0.22, w = 0.026, z = 0, c = WHITE) => { const k = size / 6, g = []; let at = x - long(text, size) / 2; for (const l of text) { for (const s of (ABC[l] || '').replace(/(\d) (\d)$/, '$1$2').split(' ')) { const p = []; for (let i = 0; i + 1 < s.length; i += 2) p.push([at + (+s[i] + +s[i + 1] * 0.16) * k, y + +s[i + 1] * k, z]); if (p.length > 1) g.push(stroke(p, w, false, c)); } at += (wide(l) + 1.7) * k; } return g; };
  const arrow = (a, b, w = 0.022, h = 0.1, both = true) => { const A = V(a), B = V(b), d = B.clone().sub(A).normalize(), n = new THREE.Vector3(-d.y, d.x, 0), tip = (P, s) => [1, -1].map((q) => stroke([P.toArray(), P.clone().addScaledVector(d, -h * s).addScaledVector(n, q * h * 0.45).toArray()], w)); return [stroke([a, b], w), both ? tip(A, -1) : null, tip(B, 1)]; };

  await kit.rest?.();
  // ---- a sketch: things put together in the order they are drawn. add: a body with its outline, fill: a body without one, line: a line on it
  const sketch = () => { const o = { full: [], ink: [], add(g, c, p, r, s, t) { const q = piece(g, c, p, r, s); o.full.push(q); o.ink.push(rim(q, t)); return o; }, fill(g, c, p, r, s) { o.full.push(piece(g, c, p, r, s)); return o; }, line(pts, w, closed, c) { o.ink.push(stroke(pts, w, closed, c)); return o; }, box(x, y, w, h, z, t = 0.02, c = WHITE) { return o.line([[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], t, true, c); } }; return o; };
  const HEAD = 'varying vec3 vPos; uniform float uK, uD, uH;\nfloat part() { return uH > 0.0 ? clamp(vPos.y / uH, 0.0, 1.0) : clamp(length(vPos.xz) / -uH, 0.0, 1.0); }', wire = (s, own) => { Object.assign(s.uniforms, { uK: own.k, uD: own.d, uH: own.h }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPos = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD); };
  const paper = (own, look = 0.55) => kit.edge(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: look }), 1, (s) => { wire(s, own); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ float q = part(); if (q > uD * 1.03) discard; float a = smoothstep(0.0, 0.14, uK * 1.16 - q); vec3 blue = mix(vec3(0.012, 0.105, 0.50), vec3(0.008, 0.075, 0.40), q);
      outgoingLight = mix(blue, outgoingLight * 1.06 + diffuseColor.rgb * 0.30, a) + vec3(1.0, 0.96, 0.8) * a * (1.0 - a) * 2.2; }\n#include <opaque_fragment>`); });
  const pen = (own) => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); m.onBeforeCompile = (s) => { wire(s, own); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ float q = part(); if (q > uD * 1.03 - (uD < 1.0 ? 0.13 : 0.0) || q < uK * 1.16 - 0.07) discard; }'); }; m.customProgramCacheKey = () => 'pen'; return m; };
  // one thing in both states. k: 0 plan .. 1 real, d: how much of it is drawn
  function thing(q, high, look) {
    const own = { k: { value: 0 }, d: { value: 0 }, h: { value: high } }, root = new THREE.Group(), all = new THREE.Group(); root.add(all); const o = { root, all, own, k: 0, d: 0, set: [] };
    o.join = (q, to = all) => { const full = q.full.length ? kit.solid(join(q.full), paper(own, look)) : null, g = join(q.ink), ink = new THREE.Mesh(g, pen(own)); if (full) to.add(full); to.add(ink); o.set.push([full, ink, g.index.count]); return [full, ink]; }; if (q) o.join(q);
    o.show = () => { const { k, d } = o; own.k.value = k; own.d.value = d; for (const [full, ink, n] of o.set) { if (full) { full.castShadow = k > 0.25; full.visible = d > 0; } ink.visible = d > 0 && k < 1; ink.geometry.setDrawRange(0, Math.ceil((n * soft(d)) / 3) * 3); } const b = k > 0 && k < 1 ? Math.sin(k * 9.4) * Math.exp(-k * 3) * 0.24 : 0; all.scale.set(1 - b * 0.45, 1 + b, 1 - b * 0.45); }; o.show(); return o;
  }
  const pieces = [], put = (o, s, z, h, stop, more = {}) => { Object.assign(o, { s, z, h, stop, half: 0.8, sec: 0.9 }, more); pieces.push(o); return o; };
  const roll = kit.dice(88), ico = (r, k = 1) => new THREE.IcosahedronGeometry(r, k), puff = (c, r, dark = 0.7) => (x, y) => [c, dark + (1 - dark) * (y / r * 0.5 + 0.5) + 0.06], plank = (w, h, d) => new THREE.BoxGeometry(w, h, d), lift = (c, h, k = 0.2) => (x, y) => [c, 1 - k * (0.5 - y / h)];

  await kit.rest?.();
  // ---- the street: houses with wooden balconies, like in the old town of Cartagena
  function house(w, h, C) {
    const q = sketch(), z = 0.015, a = w / 2, by = 1.16, bw = w * 0.88;
    q.add(rbox(w, h + 0.5, 0.9, 0.025, 1), lift(C.wall, h + 0.5, 0.26), [0, h / 2 - 0.25, -0.45]); q.fill(plank(w + 0.03, 0.62, 0.93), C.base, [0, -0.13, -0.45]); q.line([[-a, 0.18, 0.02], [a, 0.18, 0.02]], 0.018, false, THIN);
    // door and window
    const arch = (dw, dh) => (s) => { s.moveTo(-dw, 0); s.lineTo(-dw, dh); s.absarc(0, dh, dw, Math.PI, 0, true); s.lineTo(dw, 0); }, bow = (x, dw, dh, zz) => [[x - dw, 0, zz], ...Array.from({ length: 11 }, (_, i) => [x - Math.cos(i / 10 * Math.PI) * dw, dh + Math.sin(i / 10 * Math.PI) * dw, zz]), [x + dw, 0, zz]], dx = -w * 0.2, wx = w * 0.24;
    q.fill(kit.cut(arch(0.265, 0.62), 0.05, 0), CREAM, [dx, 0, 0.01]).fill(kit.cut(arch(0.2, 0.62), 0.06, 0), (x, y) => [C.door, 0.75 + y * 0.3], [dx, 0, 0.02]).line(bow(dx, 0.265, 0.62, 0.045), 0.022).line(bow(dx, 0.2, 0.62, 0.06), 0.016, false, THIN).line([[dx, 0, 0.06], [dx, 0.8, 0.06]], 0.016, false, THIN).fill(ball(0.022, 8, 6), YELLOW, [dx + 0.05, 0.42, 0.06]);
    q.fill(plank(0.42, 0.56, 0.05), CREAM, [wx, 0.6, 0.02]).fill(plank(0.32, 0.46, 0.06), '#20304a', [wx, 0.6, 0.02]).box(wx, 0.6, 0.42, 0.56, 0.05); for (const i of [-1, 0, 1]) { q.fill(plank(0.026, 0.48, 0.03), C.door, [wx + i * 0.09, 0.6, 0.055]); q.line([[wx + i * 0.09, 0.37, 0.07], [wx + i * 0.09, 0.83, 0.07]], 0.014, false, THIN); }
    // the tall doors behind the balcony
    for (const x of [-w * 0.24, w * 0.24]) { q.fill(plank(0.36, 0.78, 0.04), CREAM, [x, by + 0.42, 0.01]).fill(plank(0.27, 0.72, 0.05), (u, y) => [C.door, 0.9 + y * 0.25], [x, by + 0.4, 0.015]).box(x, by + 0.42, 0.36, 0.78, 0.045, 0.018).line([[x, by + 0.05, 0.05], [x, by + 0.78, 0.05]], 0.014, false, THIN); }
    // balcony
    const bz = 0.42, rail = by + 0.42; q.add(rbox(bw, 0.08, bz, 0.02, 1), C.wood, [0, by, bz / 2]); for (const i of [-1, 1]) q.fill(plank(0.05, 0.16, 0.3), C.wood, [i * bw * 0.36, by - 0.1, 0.12]);
    for (let i = 0; i <= 10; i++) { const x = mix(-bw / 2 + 0.03, bw / 2 - 0.03, i / 10); q.fill(plank(0.026, 0.38, 0.026), C.wood, [x, by + 0.2, bz - 0.03]); if (i % 10) q.line([[x, by + 0.05, bz], [x, rail - 0.03, bz]], 0.013, false, THIN); }
    q.add(rbox(bw, 0.05, 0.06, 0.02, 1), C.wood, [0, rail, bz - 0.03]); for (const x of [-bw / 2 + 0.03, bw / 2 - 0.03]) q.add(plank(0.05, 0.88, 0.05), C.wood, [x, by + 0.48, bz - 0.03], [0, 0, 0], 1, 0.018);
    q.add(rbox(bw + 0.14, 0.06, 0.56, 0.02, 1), ROOF, [0, by + 0.95, 0.24], [0.2, 0, 0]);
    // roof, tile by tile
    q.add(rbox(w + 0.07, 0.08, 0.12, 0.02, 1), CREAM, [0, h - 0.03, 0.02]); const n = Math.round(w / 0.165), tw = (w + 0.12) / n; q.fill(plank(w + 0.1, 0.05, 0.86), '#b8431f', [0, h + 0.17, -0.27], [0.5, 0, 0]);
    for (let i = 0; i < n; i++) q.add(new THREE.CylinderGeometry(tw * 0.5, tw * 0.5, 0.9, 9), [i % 3 ? ROOF : '#e8713f', 1][0], [-(w + 0.12) / 2 + tw * (i + 0.5), h + 0.19, -0.26], [Math.PI / 2 + 0.5, 0, 0], 1, 0.018);
    // bougainvillea falls over the rail
    const side = C.side; for (let i = 0; i < 17; i++) { const u = roll(), x = side * (bw / 2 - 0.02 - u * bw * 0.62), drop = (1 - u) * (1 - u) * 0.85 * roll(), r = 0.075 + roll() * 0.06, c = i % 5 === 4 ? LEAF : i % 3 ? C.bloom : C.bloom2; q.add(ico(r), puff(c, r), [x, rail + 0.07 - drop, bz + 0.02 + roll() * 0.07], [roll() * 3, roll() * 3, 0], 1, 0.018); }
    return thing(q, h + 0.45, 0.7);
  }
  await kit.rest?.();
  put(house(1.42, 2.12, { wall: YELLOW, base: '#e48a12', door: COBALT, wood: CREAM, bloom: PINK, bloom2: '#ff6fae', side: -1 }), 1.2, -1.72, 0, 0, { orbit: 0.06 });
  await kit.rest?.();
  put(house(1.42, 2.36, { wall: CORAL, base: '#c93a2a', door: '#1f8f78', wood: WOOD, bloom: '#ffb21c', bloom2: '#ffe08a', side: 1 }), 2.67, -1.72, 0, 1, { orbit: 0.195 });
  await kit.rest?.();
  put(house(1.42, 2.0, { wall: '#ff8fc0', base: '#d8427f', door: COBALT, wood: CREAM, bloom: PINK, bloom2: '#d41c8e', side: 1 }), 4.14, -1.72, 0, 1, { orbit: 0.33 });

  await kit.rest?.();
  // ---- wax palms: the tallest palms there are
  await kit.rest?.();
  { const q = sketch(); for (const [x, z, tall, bendy] of [[-0.75, 0.1, 3.35, -0.12], [0.05, -0.5, 4.15, 0.05], [0.78, 0.15, 2.85, 0.14]]) {
      const lean = (g) => kit.bend(g, (a, y, c) => [a + bendy * Math.pow((y + tall / 2) / tall, 2) , y, c]); q.add(lean(new THREE.CylinderGeometry(0.05, 0.085, tall, 10, 14)), (a, y) => [Math.floor((y + 9) * 4.5) % 2 ? '#f3ead2' : '#cfc09c', 0.86 + 0.14 * (y / tall + 0.5)], [x, tall / 2 - 0.1, z]);
      for (let y = 0.4; y < tall - 0.3; y += 0.34) { const k = bendy * Math.pow(y / tall, 2), r = mix(0.085, 0.05, y / tall) + 0.004; q.line([[x + k - r, y, z + 0.03], [x + k, y - 0.02, z + r + 0.008], [x + k + r, y, z + 0.03]], 0.014, false, THIN); }
      const top = [x + bendy, tall - 0.12, z]; for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + 0.3, up = i % 2 ? 0.34 : 0.12, l = 0.62 + (i % 3) * 0.06; const g = kit.bend(new THREE.BoxGeometry(1, 0.03, 0.17, 5, 1, 1), (u, y, c) => { const t = u + 0.5; return [t * l, up * Math.sin(t * Math.PI * 0.62) * 1.25 - t * t * 0.36 + y - Math.abs(c) * 0.35, c * Math.sin(Math.min(1, t * 1.35 + 0.14) * Math.PI * 0.93) * 1.1]; }); q.add(g, (u, y, c) => [i % 2 ? '#2c9b4a' : '#1f8443', 0.78 + 0.5 * u / l], top, [0, a, 0], 1, 0.018); }
      q.add(ico(0.085), '#ffb021', [top[0], top[1] - 0.1, z + 0.06]); }
    put(thing(q, 4.3, 0.7), 6.45, -2.15, 0, 2, { orbit: 0.405, sec: 1.2, half: 1.1, tick: null }); }

  await kit.rest?.();
  // ---- green coffee hills. As a plan they are a map: lines of equal height
  function hill(a, b, c, home, seed) {
    const q = sketch(), r2 = kit.dice(seed), P = (y, t, k = 1) => { const f = Math.sqrt(Math.max(0, 1 - (y / b) ** 2)) * k; return [Math.cos(t) * a * f, y, Math.sin(t) * c * f]; };
    q.add(kit.at(new THREE.SphereGeometry(1, 34, 12, 0, TAU, 0, Math.PI / 2), [0, 0, 0], [0, 0, 0], [a, b, c]), (x, y) => [Math.floor(y / 0.17) % 2 ? '#46b955' : '#2f9f49', 0.8 + 0.3 * y / b], [0, 0, 0], [0, 0, 0], 1, 0.03);
    for (let y = 0.95; y < b - 0.1; y += 0.34) { q.line(Array.from({ length: 21 }, (_, i) => P(y, 0.12 + (i / 20) * (Math.PI - 0.24), 1.004)), 0.02, false, THIN); const n = Math.round(9 * Math.sqrt(1 - (y / b) ** 2)) + 1; for (let i = 0; i < n; i++) { const t = 0.35 + ((i + r2() * 0.3) / n) * (Math.PI - 0.6), p = P(y + 0.16, t); q.fill(ico(0.1 + r2() * 0.03), puff(i % 4 ? '#17813a' : '#1f9445', 0.12, 0.6), p); } }
    if (home) { const [hx, hy] = home, p = P(hy, Math.PI / 2 - hx); q.add(rbox(0.44, 0.34, 0.3, 0.02, 1), CREAM, [p[0], hy + 0.12, p[2]], [0, 0, 0], 1, 0.018).add(kit.at(new THREE.CylinderGeometry(0.02, 0.34, 0.2, 4), [0, 0, 0], [0, Math.PI / 4, 0]), ROOF, [p[0], hy + 0.38, p[2]], [0, 0, 0], [1, 1, 0.8], 0.018).fill(plank(0.1, 0.17, 0.02), COBALT, [p[0] - 0.08, hy + 0.06, p[2] + 0.155]).fill(plank(0.1, 0.1, 0.02), COBALT, [p[0] + 0.1, hy + 0.14, p[2] + 0.155]); }
    return thing(q, b, 0.85);
  }
  await kit.rest?.();
  put(hill(2.3, 2.75, 1.2, [0.12, 2.05], 5), 7.95, -4.3, 0, 3, { half: 2, sec: 1.3, orbit: 0.66 }); put(hill(2.0, 2.35, 1.1, null, 9), 10.75, -4.1, 0, 4, { half: 1.8, sec: 1.3 }); put(hill(1.8, 2.3, 1.1, null, 12), 5.0, -4.2, 0, 2, { half: 1.6, sec: 1.2 });

  await kit.rest?.();
  // ---- the chiva: a painted bus with open sides, bananas on the roof
  await kit.rest?.();
  { const q = sketch(), z = 0.42, wheel = (x) => { q.add(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 22), '#23262e', [x, 0.2, z - 0.04], [Math.PI / 2, 0, 0]).fill(new THREE.CylinderGeometry(0.11, 0.11, 0.15, 16), YELLOW, [x, 0.2, z - 0.03], [Math.PI / 2, 0, 0]).fill(ball(0.045, 10, 8), CORAL, [x, 0.2, z + 0.045]).line(circle(0.11, 0, 16).map(([a, , b]) => [x + a, 0.2 + b, z + 0.05]), 0.018); };
    q.add(rbox(2.05, 0.42, 0.84, 0.05, 1), CORAL, [-0.2, 0.46, 0]); q.fill(plank(1.9, 0.62, 0.05), '#3a2530', [-0.22, 0.92, -0.34]);
    // painted panels under every bench
    [YELLOW, COBALT, LEAF, YELLOW, PINK].forEach((c, i) => { const x = -1.02 + i * 0.37; q.fill(plank(0.34, 0.3, 0.02), c, [x, 0.47, z + 0.005]).fill(kit.star(8, 0.12, 0.07, 0.02, 0), i % 2 ? YELLOW : CORAL, [x, 0.47, z + 0.02]).fill(ball(0.036, 10, 6), WHITE, [x, 0.47, z + 0.03], [0, 0, 0], [1, 1, 0.5]); q.box(x, 0.47, 0.34, 0.3, z + 0.02, 0.016, THIN); });
    q.fill(plank(2.0, 0.05, 0.02), YELLOW, [-0.2, 0.285, z + 0.005]).fill(plank(2.0, 0.045, 0.02), COBALT, [-0.2, 0.652, z + 0.005]);
    for (let i = 0; i <= 5; i++) { const x = -1.2 + i * 0.385; q.add(plank(0.045, 0.52, 0.05), i % 2 ? COBALT : YELLOW, [x, 0.92, z - 0.04], [0, 0, 0], 1, 0.016); if (i < 5) q.fill(rbox(0.3, 0.09, 0.7, 0.02, 1), '#c98544', [x + 0.19, 0.74, 0]).fill(rbox(0.05, 0.3, 0.7, 0.02, 1), '#c98544', [x + 0.08, 0.86, 0]); }
    q.add(rbox(2.2, 0.09, 0.96, 0.035, 1), LEAF, [-0.17, 1.2, 0]).fill(plank(2.12, 0.035, 0.02), YELLOW, [-0.17, 1.2, 0.485]).line([[-1.24, 1.2, 0.5], [0.9, 1.2, 0.5]], 0.013, false, THIN);
    // the nose
    q.add(rbox(0.46, 0.36, 0.66, 0.08, 2), COBALT, [1.0, 0.46, 0]).fill(plank(0.06, 0.34, 0.6), '#bfe6ff', [0.83, 0.86, 0]).add(rbox(0.05, 0.24, 0.5, 0.02, 1), '#dfe4ea', [1.235, 0.46, 0]).add(ball(0.075, 14, 10), '#fff3b8', [1.2, 0.6, 0.27]).fill(plank(0.12, 0.07, 0.74), '#dfe4ea', [1.22, 0.27, 0]); wheel(-0.75); wheel(0.86);
    // bananas, and one suitcase for each of the four
    for (let i = 0; i < 6; i++) { const x = -0.28 + i * 0.2, zz = 0.2 - (i % 2) * 0.24; for (let j = 0; j < 4; j++) { const a = (j - 1.5) * 0.34; q.add(kit.tube([[0, 0.24, 0], [Math.sin(a) * 0.1 + 0.02, 0.17, 0.09], [Math.sin(a) * 0.17, 0.05, 0.13], [Math.sin(a) * 0.17, -0.06, 0.08]], 0.036, 5, 6), (u, y) => [y > 0.2 ? '#7aa62a' : i % 3 === 2 ? '#b9d23a' : '#ffd21f', 0.85 + y * 0.8], [x, 1.33, zz], [0, 0, 0], 1, 0.014); } }
    [['#8a4be0', 0.24], ['#ffc21c', 0.3], ['#1f9d55', 0.22], ['#e8344e', 0.27]].forEach(([c, h], i) => { const x = -1.08 + i * 0.185; q.add(rbox(0.16, h, 0.4, 0.03, 1), c, [x, 1.245 + h / 2, 0.12]).fill(plank(0.165, 0.03, 0.41), CREAM, [x, 1.245 + h * 0.6, 0.12]); });
    const o = put(thing(q, 1.62, 0.4), 9.35, -1.62, 0.02, 3, { half: 1.25, orbit: 0.735, sec: 1.1 }); o.tick = (t, beat) => { if (o.k >= 1) { o.all.position.y = Math.abs(Math.sin(t * 7)) * 0.012 + beat.level * 0.03; o.all.rotation.z = Math.sin(t * 3.5) * 0.008; } }; }

  await kit.rest?.();
  // ---- a humming bird at a flower
  await kit.rest?.();
  { const q = sketch(); q.add(kit.tube([[-0.3, -0.2, 0], [-0.36, 0.5, 0.02], [-0.3, 1.1, 0], [-0.14, 1.42, 0.04]], 0.028, 12, 7), '#2f9a45'); for (const [y, a] of [[0.35, 0.7], [0.62, 2.5], [0.9, 0.5]]) q.add(kit.bend(new THREE.BoxGeometry(1, 0.03, 0.22, 6, 1, 2), (u, v, c) => { const t = u + 0.5; return [t * 0.42, Math.sin(t * 2.6) * 0.13 + v, c * Math.sin(Math.min(1, t + 0.06) * Math.PI)]; }), LEAF, [-0.34, y, 0.02], [0, 0, a > 1.5 ? Math.PI - 0.5 : 0.5]);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; q.add(ball(0.13, 14, 9), (x) => [x < 0 ? '#ff7db4' : PINK, 0.9 + x], [-0.12 + Math.cos(a) * 0.13, 1.5 + Math.sin(a) * 0.13, 0.05], [0, 0, a], [1, 0.72, 0.32]); } q.add(ball(0.055, 10, 8), YELLOW, [-0.1, 1.5, 0.12]);
    const o = put(thing(q, 1.75), 5.12, -1.0, 0, 2, { half: 0.5 }), b = sketch(), w = sketch(), fly = new THREE.Group();
    b.add(kit.at(ball(0.13, 18, 12), [0, 0, 0], [0, 0, -0.65], [0.85, 1.45, 0.85]), (x, y) => [x < -0.035 + y * 0.2 ? '#eafbf0' : '#0fae7a', 0.95], [0, 0, 0]).add(ball(0.098, 16, 12), (x, y) => [y < -0.02 && x < 0.03 ? PINK : '#12c08a', 1], [-0.115, 0.17, 0]).add(kit.cone(0.017, 0.3, 8), '#22252c', [-0.33, 0.18, 0], [0, 0, Math.PI / 2 + 0.08], 1, 0.012).add(kit.cone(0.085, 0.3, 10), COBALT, [0.2, -0.17, 0], [0, 0, 0.95], [1, 1, 0.4]).fill(ball(0.018, 8, 6), '#111', [-0.15, 0.2, 0.085]);
    for (const s of [1, -1]) w.add(ball(0.2, 14, 8), (x) => ['#8fe9d2', 1 - x], [0.1, 0.17, s * 0.1], [s * 0.5, 0, 0.5], [0.42, 1, 0.1]); o.join(b, fly); const [wf, wi] = o.join(w, fly); fly.position.set(0.5, 1.42, 0.12); fly.scale.setScalar(1.15); o.all.add(fly);
    o.tick = (t) => { fly.position.set(0.47 + Math.sin(t * 1.7) * 0.04, 1.36 + Math.sin(t * 2.9) * 0.05, 0.12); fly.rotation.z = Math.sin(t * 1.7) * 0.06; const f = Math.sin(t * 44); for (const m of [wf, wi]) { m.scale.y = 0.35 + 0.65 * Math.abs(f); m.rotation.x = f * 0.25; } }; }

  await kit.rest?.();
  // ---- the toucan
  await kit.rest?.();
  { const q = sketch(), h = sketch(); q.add(kit.tube([[-0.95, 0.42, -0.1], [-0.4, 0.5, 0], [0.2, 0.46, 0.02], [0.95, 0.62, -0.05]], 0.062, 16, 8), (x, y) => [WOOD, 0.9 + y * 0.2]).add(kit.tube([[-0.7, -0.4, -0.12], [-0.62, 0.1, -0.1], [-0.72, 0.6, -0.1], [-0.6, 1.0, -0.12]], 0.075, 12, 8), (x, y) => [WOOD, 0.75 + y * 0.25]);
    const leaf = (x, y, z, a, k = 1) => q.add(kit.bend(new THREE.BoxGeometry(1, 0.03, 0.34, 6, 1, 2), (u, v, c) => { const t = u + 0.5; return [t * 0.55 * k, Math.sin(t * 2.4) * 0.1 + v, c * k * Math.sin(Math.min(1, t * 0.95 + 0.07) * Math.PI)]; }), (u, v, c) => [Math.abs(c) < 0.03 ? '#8be07a' : LEAF, 0.8 + u * 0.4], [x, y, z], [0.9, 0, a]); leaf(-0.6, 0.98, -0.1, 0.9, 1.1); leaf(-0.62, 0.95, -0.12, 2.3, 1.1); leaf(-0.6, 1, -0.14, 1.6); leaf(0.92, 0.62, -0.03, 0.5); leaf(0.9, 0.6, -0.03, -0.5, 0.9); leaf(-0.9, 0.42, -0.08, 2.8, 0.9);
    q.add(kit.at(ball(0.29, 22, 16), [0, 0, 0], [0, 0, 0.32], [0.86, 1.28, 0.86]), (x, y) => ['#1b1d26', 1 + y], [0.1, 0.88, 0.06]).add(kit.at(rbox(0.17, 0.62, 0.07, 0.03, 1), [0, 0, 0], [0, 0, 0.3]), '#15161d', [0.34, 0.32, 0]).add(ball(0.17, 16, 12), (x, y) => ['#262935', 1 + y], [0.22, 0.84, 0.26], [0, 0, 0.34], [0.72, 1.35, 0.4]).fill(ball(0.06, 10, 8), CORAL, [0.24, 0.56, 0.06], [0, 0, 0], [1.4, 0.8, 1]); for (const x of [-0.03, 0.12]) q.add(kit.pill(0.028, 0.06, 8, 4), '#3b7bff', [x, 0.53, 0.09], [0.5, 0, 0]);
    h.add(ball(0.235, 22, 16), (x, y, z) => (x < 0.06 - y * 0.35 && y < 0.1 ? [y < -0.13 ? YELLOW : '#fffbe8', 1] : ['#1b1d26', 1.1]), [0, 0, 0]).add(kit.bend(new THREE.SphereGeometry(1, 20, 14), (x, y, z) => { const t = (1 - x) / 2; return [x * 0.36, y * 0.135 * (1 - t * 0.28) - t * t * 0.2, z * 0.085]; }), (x, y) => (x < -0.25 ? ['#e2262f', 1] : x > 0.2 ? ['#1b1d26', 1] : y < -0.03 - (0.25 - x) * 0.12 ? ['#ff8a1c', 1] : ['#ffd21f', 1]), [-0.45, 0.02, 0.03]).fill(ball(0.075, 14, 10), '#3fd0ff', [-0.075, 0.06, 0.19], [0, 0, 0], [1, 1, 0.5]).fill(ball(0.043, 12, 8), '#0b0c10', [-0.085, 0.06, 0.215]).fill(ball(0.014, 6, 5), WHITE, [-0.1, 0.075, 0.253]).line(circle(0.075, 0, 14).map(([a, , b]) => [-0.075 + a, 0.06 + b, 0.232]), 0.016); h.line(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [-0.24 - t * 0.5, 0.0 - t * t * 0.16, 0.125 - t * 0.05]; }), 0.016, false, THIN);
    const o = put(thing(q, 1.5, 0.35), 11.85, -1.5, 0, 4, { half: 0.95, orbit: 0.93 }), head = new THREE.Group(); o.join(h, head); head.position.set(-0.02, 1.36, 0.1); head.scale.setScalar(1.12); o.all.add(head); o.tick = (t, beat) => { const b = Math.floor(beat.count / 4) % 3; head.rotation.z += ((b === 1 ? 0.22 : b === 2 ? -0.12 : 0) + Math.sin(beat.phase * TAU) * 0.03 - head.rotation.z) * 0.18; head.rotation.y += ((b === 2 ? 0.75 : 0.18) - head.rotation.y) * 0.12; }; }

  await kit.rest?.();
  // ---- the sun
  await kit.rest?.();
  { const q = sketch(), r = sketch(); q.add(ball(0.42, 30, 20), (x, y) => ['#ffc928', 1.02 + y * 0.35], [0, 0, 0], [0, 0, 0], [1, 1, 0.4]); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; r.add(kit.pill(0.045, i % 2 ? 0.1 : 0.2, 10, 4), i % 2 ? CORAL : '#ffb01c', [Math.cos(a) * (i % 2 ? 0.6 : 0.65), Math.sin(a) * (i % 2 ? 0.6 : 0.65), 0], [0, 0, a - Math.PI / 2]); }
    const o = put(thing(null, -1.2), 13.75, -3.4, 3.55, 5, { half: 0.8 }), spin = new THREE.Group(); o.join(q); o.join(r, spin); o.all.add(spin); o.tick = (t) => { spin.rotation.z = t * 0.12; }; }

  await kit.rest?.();
  // ---- what they stand on: a round slab. As a plan it comes with the line of the jump that leads to it
  const stops = [], small = (c) => (x, y) => [c, 0.92 + y * 2];
  function slab(i, s, h, w, kind) {
    const r = w / 2, q = sketch(), tall = h + 0.12;
    if (i) { const n = 11, dot = (t) => { const x = mix(-1.92, -r + 0.42, t), y = 0.1 + Math.sin(t * Math.PI) * 0.86, a = x / R; return [Math.sin(a) * (R + y), Math.cos(a) * (R + y) - R, 0.5]; }; for (let j = 0; j < n; j++) q.ink.push(kit.paint(kit.at(ico(0.034, 1), dot(j / n)), WHITE)); const e = dot(1); q.ink.push(...arrow([e[0] - 0.05, e[1] + 0.2, 0.5], e, 0.03, 0.15, false)); }
    const top = kind === 'grass' ? '#58c04a' : kind === 'stone' ? '#e0b88a' : '#6cc84f'; q.add(kit.drum(r, tall, 0.06, 40), (x, y, z, nx, ny) => (ny > 0.6 ? [top, 0.86 + 0.14 * Math.min(1, Math.hypot(x, z) / r)] : [kind === 'stone' ? '#a86a45' : '#8c5a38', 0.75 + 0.5 * (y / tall + 0.5)]), [0, -tall / 2, 0]);
    if (kind !== 'stone') q.fill(kit.ring(r - 0.045, 0.055, 40, 8), (x, y) => ['#3fa53c', 1], [0, -0.05, 0], [Math.PI / 2, 0, 0]);
    q.line(circle(r + 0.004, -h + 0.03, 30, 0.12, Math.PI - 0.12), 0.022); const up = 0.036; q.line(circle(r - 0.03, up, 44), 0.026).line(circle(r * 0.7, up, 34), 0.015, false, THIN); for (const a of [0, Math.PI / 2]) q.line([[Math.cos(a) * -r * 0.88, up, Math.sin(a) * -r * 0.88], [Math.cos(a) * r * 0.88, up, Math.sin(a) * r * 0.88]], 0.013, false, THIN);
    // stones and flowers
    const d = kit.dice(60 + i); if (kind !== 'grass') { const rings = i === 5 ? [[0, 1], [0.27, 6], [0.53, 12]] : [[0, 1], [0.24, 6], [0.47, 12], [0.71, 17]]; for (const [rr, n] of rings) for (let j = 0; j < n; j++) { const a = (j / n) * TAU + rr * 3; q.fill(ball(0.118, 9, 6), (x, y) => [['#f4d9b4', '#e9a97c', '#d9835f', '#f7e8cf', '#cfa98a'][(d() * 0) + ((j * 3 + n) % 5)], 0.9 + y], [Math.cos(a) * rr, -0.02, Math.sin(a) * rr], [0, d() * 3, 0], [1, 0.38, 0.92]); } }
    if (kind !== 'stone') for (let j = 0; j < (i === 5 ? 13 : 9); j++) { const m = i === 5 ? 13 : 9, u = (j + d() * 0.3) / m * 2, a = (u < 1 ? 0.72 + u * 1.7 : 3.86 + (u - 1) * 1.7), rr = r - 0.13 - d() * 0.05, c = [PINK, WHITE, YELLOW, CORAL][j % 4], x = Math.cos(a) * rr, z = Math.sin(a) * rr; for (let k = 0; k < 5; k++) q.add(ico(0.042, 0), small(c), [x + Math.cos(k / 5 * TAU) * 0.055, 0.04, z + Math.sin(k / 5 * TAU) * 0.055], [0, k, 0], [1, 0.55, 1], 0.012); q.fill(ico(0.034, 0), c === YELLOW ? CORAL : YELLOW, [x, 0.058, z]); }
    const o = thing(q, -r * 1.02, 0.75); Object.assign(o, { s, h, w, dip: 0, v: 0, t: 99, went: false, half: r, sec: 0.7 }); o.near = (k) => { o.led = true; o.d = Math.max(o.d, clamp(k)); };          // once the story draws it, it no longer draws itself
    o.land = (p = 1) => { o.v -= 1.5 * p; if (!o.went) { o.went = true; o.t = 0; o.d = 1; } const at = planet.where(o.item ? o.item.s : s, 0.1, h + 0.08); kit.burst('flat', [at.x, at.y, at.z], { n: 22, colors: [PINK, YELLOW, WHITE, CORAL, LEAF], speed: 2.6, up: 2.4, size: 0.11, life: 0.95, fall: 4, wide: w * 0.75 }); }; o.leave = () => {};
    o.spring = (dt) => { o.v += (-210 * o.dip - 13 * o.v) * dt; o.dip += o.v * dt; if (o.went && o.t < 9) { o.t += dt; o.k = clamp(o.t / 0.55); if (o.k >= 1) o.t = 99; } }; stops.push(o);
  }
  await kit.rest?.();
  [['stone'], ['grass'], ['grass'], ['stone'], ['grass'], ['both']].forEach(([kind], i) => slab(i, i * 2.7, i === 5 ? 0.42 : 0.36, i === 5 ? 2.4 : 1.9, kind));

  await kit.rest?.();
  // ---- notes on the plan
  const note = (s, z, h, make, more) => { const q = sketch(); q.ink.push(...[make()].flat(9).filter(Boolean)); return put(thing(q, 50), s, z, h, -1, { note: true, ...more }); }, oval = (a, b, n = 34) => Array.from({ length: n + 3 }, (_, i) => { const t = 2.2 + (i / n) * TAU, k = 1 + i * 0.0022; return [Math.cos(t) * a * k, Math.sin(t) * b * k, 0]; });
  await kit.rest?.();
  note(-0.1, -0.7, 2.4, () => [write('YOU ARE', 0, 0.05, 0.21), write('HERE', 0, -0.25, 0.21), stroke(oval(0.78, 0.44), 0.026), arrow([0.05, -0.5, 0], [0.1, -0.86, 0], 0.026, 0.14, false)], { reach: 0.6 });
  await kit.rest?.();
  note(1.35, 0.98, 0.1, () => [arrow([-0.62, 0, 0], [-0.4, 0.02, 0], 0.022, 0.1, false).slice(0, 0), arrow([-1.2, -0.02, 0], [1.2, -0.02, 0]), stroke([[-1.2, -0.12, 0], [-1.2, 0.1, 0]]), stroke([[1.2, -0.12, 0], [1.2, 0.1, 0]]), write('1 HOP', 0, 0.09, 0.2)], { late: 3.1 });
  await kit.rest?.();
  note(5.12, -1.9, 0, () => [arrow([0.12, 0.1, 0], [0.12, 4.0, 0]), stroke([[0, 4.03, 0], [0.75, 4.03, 0]], 0.018), write('200 FT', -0.55, 3.35, 0.21), write('FOR REAL', -0.55, 3.05, 0.16, 0.022)], { sec: 1.2 });
  await kit.rest?.();
  note(9.55, -1.2, 2.2, () => [write('SEATS 4', 0, 0.3, 0.23), write('+ BANANAS', 0, 0, 0.19, 0.023), arrow([-0.1, -0.08, 0], [-0.22, -0.38, 0], 0.024, 0.12, false)]);
  await kit.rest?.();
  note(11.75, -1.0, 2.15, () => [write('BEAK', 0, 0.3, 0.22), write('TO SCALE', 0, 0, 0.19, 0.023), arrow([-0.28, -0.08, 0], [-0.4, -0.36, 0], 0.024, 0.12, false)]);

  await kit.rest?.();
  // ---- the edge of the map: the grid thins out, and a pencil is still drawing the next stop
  const EDGE = 15.0, NEXT = 16.1;                                           // where the grid begins to end, and where the pencil is
  await kit.rest?.();
  { const g = new THREE.PlaneGeometry(9, 9, 36, 30), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const a = (p.getX(i) + 4.5) / R, z = 0.4 - p.getY(i), r = Math.sqrt(Math.max(0, R * R - z * z)), v = new THREE.Vector3(Math.sin(a) * r, Math.cos(a) * r - R, z); n.setXYZ(i, Math.sin(a) * r / R, Math.cos(a) * r / R, z / R); p.setXYZ(i, v.x + n.getX(i) * 0.014, v.y + n.getY(i) * 0.014, v.z + n.getZ(i) * 0.014); }
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.020, 0.115, 0.42), roughness: 0.85, envMapIntensity: 0.6, transparent: true, depthWrite: false }); m.onBeforeCompile = (s) => { s.uniforms.uHaze = planet.U.haze; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt; uniform vec3 uHaze;').replace('#include <color_fragment>', 'diffuseColor.a = smoothstep(0.0, 0.13, vAt.x);').replace('#include <emissivemap_fragment>', '{ float e = 1.0 - saturate(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += uHaze * pow(e, 5.0) * 0.75; diffuseColor.rgb *= 1.0 - 0.6 * pow(e, 5.0); }'); };
    const patch = new THREE.Mesh(g, m); patch.receiveShadow = true; const root = new THREE.Group(); root.add(patch); pieces.push({ root, s: EDGE, z: 0, h: 0, fixed: true }); }
  await kit.rest?.();
  let round, pencil; {
    const q = sketch(); for (let i = 0; i < 22; i++) { const a = -Math.PI / 2 + (i / 22) * TAU; q.line(circle(0.9, 0.05, 2, a, a + TAU / 22 * 0.58), 0.034); } round = put(thing(q, 50), NEXT, 0, 0, -1, { hand: true, half: 0.9 });
    const c = sketch(), hex = (r, h) => new THREE.CylinderGeometry(r, r, h, 6); c.add(new THREE.ConeGeometry(0.13, 0.32, 6), (x, y) => (y < 0 ? ['#f3cf9a', 1] : ['#23262e', 1]), [0, 0.16, 0], [Math.PI, 0, 0]).add(hex(0.13, 1.25), (x, y, z, nx) => [YELLOW, nx > 0.2 ? 0.82 : nx < -0.4 ? 1.08 : 0.96], [0, 0.945, 0]).add(new THREE.CylinderGeometry(0.137, 0.137, 0.14, 14), '#cfd6de', [0, 1.64, 0]).add(kit.drum(0.13, 0.2, 0.05, 14), CORAL, [0, 1.8, 0]); for (const x of [-0.065, 0.065]) c.line([[x, 0.33, 0.122], [x, 1.56, 0.122]], 0.014, false, THIN);
    pencil = put(thing(c, 1.9, 0.4), NEXT, 0, 0, 5, { half: 0.9 }); pencil.all.rotation.order = 'YXZ'; pencil.tick = (t) => { const k = (t * 0.21) % 1, u = soft(k / 0.8), a = -Math.PI / 2 + u * TAU, up = k > 0.8 ? Math.sin((k - 0.8) / 0.2 * Math.PI) * 0.35 : 0; pencil.all.position.set(Math.cos(a) * 0.9, 0.07 + up, Math.sin(a) * 0.9); pencil.all.rotation.set(0.12, 0, -0.42 + Math.sin(t * 13) * 0.03 * (k < 0.8 ? 1 : 0)); round.d = Math.max(0.02, k > 0.8 ? 1 : u); }; }
  await kit.rest?.();
  note(15.3, -0.9, 2.42, () => [write('NEXT TRIP:', 0, 0.3, 0.21), write('YOU PICK', 0, -0.02, 0.25, 0.03)]);

  await kit.rest?.();
  // ---- the moments the story calls. Colour starts with what is closest to the stop
  const tint = (o, k) => { if (o.k === k) return; if (k > 0.25 && o.k <= 0.25 && o.item && k < 1) { const at = planet.where(o.item.s, o.z + 0.5, o.h + 0.9); kit.burst('flat', [at.x, at.y, at.z], { n: 9, colors: [PINK, YELLOW, WHITE, LEAF], speed: 1.6, up: 1.8, size: 0.1, life: 0.9, fall: 3, wide: 1 }); } o.k = k; o.show(); };
  function color(i, k) { k = clamp(k); for (const o of pieces) if (o.stop === i) { const late = clamp(Math.abs(o.s - stops[i].s) / 1.8) * 0.4; o.d = Math.max(o.d, clamp(k * 2)); tint(o, clamp((k - late) / (1 - 0.4))); } }
  function all(k) { k = clamp(k); for (const o of pieces) if (o.stop >= 0) { o.d = Math.max(o.d, k); tint(o, k); } for (const o of stops) { o.d = Math.max(o.d, k); o.went = k > 0; o.t = 99; o.k = k; o.show(); } }

  await kit.rest?.();
  // ---- every frame
  function update(dt, t, beat, focus) {
    const orbit = stage.cam.name === 'ball', view = orbit ? 99 : stage.tall ? 2.35 : 4.6;
    for (const o of stops) o.spring(dt);
    for (const o of [...pieces, ...stops]) { if (o.fixed || !o.item) continue; const x = o.item.s - planet.focus; if (Math.abs(x) > 14) continue;
      if (!o.hand && !(o.led && !orbit) && o.d < 1 && (o.busy ||= x - o.half < (orbit ? view : o.reach ?? view))) { o.age = (o.age || 0) + (Math.abs(x) < 2.6 ? dt : 0); if (orbit || o.age >= (o.late || 0)) o.d = orbit ? 1 : Math.min(1, o.d + dt / o.sec); } o.tick?.(t, beat); if (o.d !== o.wasD || o.k !== o.wasK) { o.show(); o.wasD = o.d; o.wasK = o.k; } }
  }
  return { stops, pieces, ground: [{ from: -1.5, kind: 'plan' }], len: 17, update, play: { color, all } };
}
