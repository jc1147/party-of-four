// World 4: the cruise. They have not been there yet, so the level is still a grey box: plain blocks with a grid, a few placeholders, notes for later.
// The ship is built straight and then wound around the planet like everything else, so its decks fit the ground at every step.
export async function makeCruise(stage, planet, kit) {
  const { THREE } = stage, { piece, join } = kit, R = 9, HOT = '#ff7a1c', INK = '#1d2128', roll = kit.dice(41);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), pop = (t) => { t = clamp(t); return t <= 0 ? 0 : 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2); };
  await document.fonts?.load('700 40px "JetBrains Mono"', 'ABC').catch(() => {});

  await kit.rest?.();
  // ---- the grid: 1 unit = 1 square. It lies on every block by itself (spot = place in the piece, side = which way the face looks); uv only says where a face ends, for the light line on every edge
  const px = { value: 1 }, still = { value: 0 }, HOT3 = new THREE.Color(HOT);
  const grid = (pick = still) => kit.edge(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }), 0.5, (s) => {
    s.uniforms.uPick = pick; s.uniforms.uPx = px; s.uniforms.uHot = { value: HOT3 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 spot, side; varying vec3 vSpot, vSide; varying vec2 vEnd;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = spot; vSide = side; vEnd = uv;\n#ifdef USE_INSTANCING\nvSpot = (instanceMatrix * vec4(spot, 1.0)).xyz;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSpot, vSide; varying vec2 vEnd; uniform float uPick, uPx; uniform vec3 uHot;
      float rule(vec2 p, float w) { vec2 f = max(fwidth(p), vec2(1e-5)), d = abs(fract(p - 0.5) - 0.5) / f; return (1.0 - clamp(min(d.x, d.y) - w * uPx + 0.5, 0.0, 1.0)) * smoothstep(0.24, 0.08, max(f.x, f.y)); }
      float check(vec2 p) { vec2 w = fwidth(p) + 1e-4, i = 2.0 * (abs(fract((p - 0.5 * w) * 0.5) - 0.5) - abs(fract((p + 0.5 * w) * 0.5) - 0.5)) / w; return 0.5 - 0.5 * i.x * i.y; }
      vec3 sheet(vec2 p) { return vec3(check(p * 2.0), rule(p, 0.7), rule(p * 2.0, 0.35)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vEnd.x < 1.5) { vec3 a = abs(vSide), X = sheet(vSpot.zy), Y = sheet(vSpot.xz), Z = sheet(vSpot.xy), g = a.y > max(a.x, a.z) ? Y : a.x > a.z ? X : Z;
        diffuseColor.rgb *= mix(0.76, 1.0, g.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), max(g.y * 0.62, g.z * 0.22));
        vec2 e = min(vEnd, 1.0 - vEnd) / max(fwidth(vEnd), vec2(1e-5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), (1.0 - clamp(min(e.x, e.y) - 1.1 * uPx + 0.5, 0.0, 1.0)) * 0.85); }
      diffuseColor.rgb = mix(diffuseColor.rgb, uHot * 0.8, uPick * 0.94); totalEmissiveRadiance += uHot * uPick * 0.06;`);
  });
  const gray = grid(), noEdge = (g) => { g.attributes.uv.array.fill(0.5); return g; }, plain = (g) => { g.attributes.uv.array.fill(2); return g; };      // plain: no grid on it
  const shade = (c, k) => (x, y, z, nx, ny) => [c, ny > 0.7 ? 1 : 1 - k * (0.5 - y)];                                                                       // a little darker toward the ground
  const box = (x0, x1, y0, y1, z0, z1, c, k = 0.24) => piece(new THREE.BoxGeometry(1, 1, 1, Math.max(1, Math.ceil((x1 - x0) / 0.7)), 1, 1), shade(c, k), [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [0, 0, 0], [x1 - x0, y1 - y0, z1 - z0]);
  const can = (r, h, c, p, turn = [0, 0, 0], k = 0.24, top = r) => piece(noEdge(new THREE.CylinderGeometry(top, r, 1, 40)), shade(c, k), p, turn, [1, h, 1]);
  const disc = (r, c, p) => piece(plain(new THREE.CircleGeometry(r, 22)), c, p);
  const around = (g) => { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / R, r = R + p.getY(i), C = Math.cos(a), S = Math.sin(a), nx = n.getX(i), ny = n.getY(i); p.setXY(i, S * r, C * r - R); n.setXY(i, nx * C + ny * S, ny * C - nx * S); } return g; };
  const ruled = (g) => { g.setAttribute('spot', g.attributes.position.clone()); g.setAttribute('side', g.attributes.normal.clone()); return g; };
  const blocks = (list, mat = gray) => kit.solid(ruled(join(list)), mat);

  await kit.rest?.();
  // ---- a thin box around something, with a small handle on every corner: selected
  const wire = (w, h, d, t = 0.022, knob = 0.075) => { const g = [], a = w / 2, b = h / 2, c = d / 2, bar = (x, y, z, p) => g.push(new THREE.BoxGeometry(x, y, z).translate(...p)); for (const i of [-1, 1]) for (const j of [-1, 1]) { bar(w, t, t, [0, i * b, j * c]); bar(t, h, t, [i * a, 0, j * c]); bar(t, t, d, [i * a, j * b, 0]); if (knob) for (const k of [-1, 1]) bar(knob, knob, knob, [i * a, j * b, k * c]); } return join(g); };
  const line = (color, more = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...more });

  await kit.rest?.();
  // ---- what they stand on. Orange means: you can touch this
  const stops = [], TOP = '#d6dade', MID = '#cdd2d8', LOW = '#aab1ba';
  const lid = (w, d, y = 0) => [box(-w / 2, w / 2, y - 0.075, y, -d / 2, d / 2, HOT, 0), box(-w / 2 + 0.065, w / 2 - 0.065, y - 0.07, y + 0.006, -d / 2 + 0.065, d / 2 - 0.065, TOP, 0)];
  function stop(s, h, w, d, list, { turn = 0, tall = h + 0.1, z = 0 } = {}) {
    const root = new THREE.Group(), all = new THREE.Group(), pick = { value: 0 }, mat = grid(pick), ring = new THREE.Mesh(wire(w + 0.16, tall + 0.1, d + 0.16), line(HOT, { transparent: true })); ring.visible = false;
    all.rotation.y = turn; if (list) all.add(blocks(list, mat)); ring.position.set(0, -tall / 2 + 0.07, z); all.add(ring); root.add(all);
    const o = { s, h, w, root, all, mat, dip: 0, v: 0, t: 9, land(p = 1) { o.v -= 1.3 * p; o.t = 0; const at = planet.where(o.item ? o.item.s : s, z + 0.25, h + 0.05); kit.burst('flat', [at.x, at.y, at.z], { n: 10, colors: ['#ffffff', '#c9ced6', HOT], speed: 2.2, up: 1.3, size: 0.13, life: 0.55, wide: w * 0.8 }); },
      tick(dt) { o.t += dt; o.v += (-230 * o.dip - 15 * o.v) * dt; o.dip += o.v * dt; if (o.t > 1.6 && Math.abs(o.dip) < 1e-4) { if (pick.value) { pick.value = 0; ring.visible = false; } return; }
        pick.value = o.t < 0.32 ? 1 : clamp(1 - (o.t - 0.32) / 0.6) ** 2; ring.visible = o.t < 1.5; const k = 1 + 0.35 * Math.pow(1 - clamp(o.t / 0.2), 2); ring.scale.set(k, k, k); ring.material.opacity = clamp((1.5 - o.t) / 0.5); } };
    stops.push(o); return o;
  }
  // 0 a cube, 1 a cylinder, 2 ramps on both sides, 3 a cube that is 10 degrees wrong (the thin white box shows where it should be), 4 a pallet of small cubes
  await kit.rest?.();
  stop(0, 0.42, 1.9, 1.3, [box(-0.95, 0.95, -0.8, -0.07, -0.65, 0.65, MID), lid(1.9, 1.3)]);
  await kit.rest?.();
  stop(2.7, 0.5, 1.9, 1.9, [can(0.95, 0.8, MID, [0, -0.47, 0]), can(0.95, 0.075, HOT, [0, -0.0375, 0], [0, 0, 0], 0), can(0.885, 0.075, TOP, [0, -0.0315, 0], [0, 0, 0], 0)]);
  await kit.rest?.();
  { const slope = kit.at(kit.paint(kit.bend(new THREE.BoxGeometry(1.9, 0.7, 1.24), (x, y, z) => (y < 0 ? [x * 1.46, y, z * 1.24] : [x, y, z])), (x, y) => [MID, y > 0 ? 1 : 0.8]), [0, -0.42, 0]);
    const arrow = (x) => [-1, 1].map((q) => piece(plain(new THREE.BoxGeometry(0.2, 0.055, 0.02)), HOT, [x + 0.05, -0.27 + q * 0.055, 0.69], [-0.21, 0, q * -0.72])); stop(5.4, 0.46, 1.9, 1.24, [slope, lid(1.9, 1.24), arrow(-0.22), arrow(0), arrow(0.22)]); }
  await kit.rest?.();
  { const o = stop(8.1, 0.44, 1.9, 1.3, [box(-0.95, 0.95, -0.8, -0.07, -0.65, 0.65, MID), lid(1.9, 1.3)], { turn: 0.175 }), ghost = new THREE.Mesh(wire(1.98, 0.62, 1.38, 0.022, 0), line('#ffffff')); ghost.position.y = -0.3; o.root.add(ghost); }
  await kit.rest?.();
  const small = []; { const o = stop(10.8, 0.45, 1.9, 1.3, [box(-0.97, 0.97, -0.44, -0.36, -0.67, 0.67, HOT, 0), [-0.8, 0, 0.8].map((x) => box(x - 0.12, x + 0.12, -0.8, -0.44, -0.64, 0.64, LOW))]), geo = ruled(kit.paint(new THREE.BoxGeometry(0.35, 0.35, 0.35), (x, y) => ['#ffffff', y > 0 ? 1 : 0.8])), m = new THREE.InstancedMesh(geo, o.mat, 15), M = new THREE.Matrix4(), A = new THREE.Color('#dfe3e7'), B = new THREE.Color('#8b95a1');
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; for (let i = 0; i < 15; i++) { const x = (i % 5 - 2) * 0.386, z = (Math.floor(i / 5) - 1) * 0.42; small.push([x, z, Math.hypot(x, z)]); m.setMatrixAt(i, M.makeTranslation(x, -0.178, z)); m.setColorAt(i, i % 2 ? B : A); } o.all.add(m);
    const base = o.tick; o.tick = (dt) => { base(dt); if (o.t > 1.7) return; small.forEach(([x, z, d], i) => { const t = o.t - d * 0.13; m.setMatrixAt(i, M.makeTranslation(x, -0.178 + (t > 0 ? -0.12 * Math.exp(-5 * t) * Math.sin(17 * t) : 0), z)); }); m.instanceMatrix.needsUpdate = true; }; }
  // 5 the lower deck, 6 the upper deck of the ship
  await kit.rest?.();
  for (const [s, h, w] of [[14.2, 0.7, 3.4], [17.6, 1.5, 3.2]]) { const g = join([box(-w / 2, w / 2, -0.12, 0, -0.92, 0.84, HOT, 0), box(-w / 2 + 0.065, w / 2 - 0.065, -0.1, 0.006, -0.92, 0.775, TOP, 0)]), o = stop(s, h, w, 1.76, null, { tall: 0.2, z: -0.04 }); ruled(g); around(g); o.all.add(kit.solid(g, o.mat)); }

  await kit.rest?.();
  // ---- the ship, seen from the side, bow to the right. x from -4.3 to 4.3 around s 16.7
  const pieces = [], put = (root, s, z, h, more = {}) => { const p = { root, s, z, h, ...more }; pieces.push(p); return p; }, S0 = 16.7;
  const WHITE = '#eef0f3', PALE = '#dfe3e8', HULL = '#aeb6c0', DARK = '#66707d', ship = new THREE.Group();
  await kit.rest?.();
  {
    const hull = (x0, x1, top, bow) => kit.paint(kit.bend(new THREE.BoxGeometry(1, 1, 1, 14, 1, 1), (x, y, z) => { const u = x + 0.5; let X = x0 + (x1 - x0) * u, zf = 0.82, zb = -4.6, Y = y > 0 ? top : -1.2; if (bow) { const t = clamp((X - 2.5) / (x1 - 2.5)); zf += (-2 - zf) * t; zb += (-2 - zb) * t; if (y > 0) Y += 0.5 * t * t; else X -= 0.9 * t; } else if (y < 0) X += 0.35 * (1 - u); return [X, Y, z > 0 ? zf : zb]; }), (x, y, z, nx, ny) => [HULL, ny > 0.7 ? 1.25 : y > 0 ? 1.06 : 0.62]);
    const g = [hull(-4.3, -0.75, 0.58, false), hull(-0.75, 4.3, 1.38, true)];
    for (let x = -3.85; x < -0.9; x += 0.58) g.push(disc(0.135, WHITE, [x, 0.2, 0.828]), disc(0.098, DARK, [x, 0.2, 0.834]));
    for (let x = -0.35; x < 2.4; x += 0.58) g.push(disc(0.135, WHITE, [x, 0.98, 0.828]), disc(0.098, DARK, [x, 0.98, 0.834]));
    g.push(box(-3.6, 2.95, 0.5, 2.2, -4.1, -1.0, WHITE), box(-3.72, 3.05, 2.2, 2.28, -4.2, -0.9, PALE, 0), box(-2.75, 2.5, 2.28, 2.83, -3.9, -1.45, PALE), box(-2.85, 2.75, 2.83, 2.91, -4, -1.3, WHITE, 0), box(0.85, 2.55, 2.91, 3.41, -3.4, -1.55, WHITE), box(0.72, 2.7, 3.41, 3.49, -3.5, -1.4, PALE, 0), box(0.95, 2.45, 3.04, 3.28, -1.56, -1.53, DARK, 0));
    for (let x = -3.2; x < -0.6; x += 0.6) g.push(disc(0.17, PALE, [x, 1.38, -0.994]), disc(0.125, DARK, [x, 1.38, -0.988]));
    for (let x = -2.3; x < 2.4; x += 0.46) g.push(piece(plain(new THREE.PlaneGeometry(0.28, 0.26)), DARK, [x, 2.56, -1.444]));
    for (const x of [-1.75, -0.35]) g.push(can(0.42, 1.0, WHITE, [x - 0.07, 3.3, -2.4], [0, 0, 0.14]), can(0.425, 0.2, DARK, [x - 0.13, 3.72, -2.4], [0, 0, 0.14], 0), can(0.46, 0.07, PALE, [x - 0.148, 3.84, -2.4], [0, 0, 0.14], 0));
    g.push(can(0.04, 0.9, PALE, [2.1, 3.8, -2.4]), box(1.8, 2.4, 3.92, 3.98, -2.43, -2.37, PALE, 0), box(1.93, 2.27, 4.1, 4.16, -2.43, -2.37, PALE, 0));
    const all = ruled(join(g)); around(all); ship.add(kit.solid(all, gray));
    const name = new THREE.Mesh(around(new THREE.PlaneGeometry(3.1, 0.31, 12, 1).translate(-1.95, 2.01, -0.985)), new THREE.MeshBasicMaterial({ transparent: true, map: kit.texture(kit.canvas(1000, 100, (q) => { q.font = '700 92px "JetBrains Mono", monospace'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#7d8894'; q.fillText('SS PLACEHOLDER', 500, 54, 980); })) })); ship.add(name); put(ship, S0, 0, 0, { orbit: 0.64 });
  }

  await kit.rest?.();
  // ---- notes. A dark plate that always looks at you, with a small tip that points at the thing. "first line|second line"
  const tags = [];
  function tag(text, s, h, z = -1.3, { size = 0.26, say = false } = {}) {
    const rows = text.split('|'), F = 60, pad = say ? 34 : 24, lead = F * 1.2, font = `700 ${F}px "JetBrains Mono", monospace`, probe = kit.canvas(2, 2, () => {}).getContext('2d'); probe.font = font;
    const w = Math.ceil(Math.max(...rows.map((r) => probe.measureText(r).width)) + pad * 2), tall = Math.ceil(rows.length * lead + pad * 1.35), c = kit.canvas(w, tall + 24, (g) => {
      g.fillStyle = say ? '#ffffff' : INK; g.beginPath(); g.roundRect(2, 2, w - 4, tall - 4, say ? 30 : 18); g.fill(); g.beginPath(); g.moveTo(w / 2 - 20, tall - 4); g.lineTo(w / 2, tall + 20); g.lineTo(w / 2 + 20, tall - 4); g.fill();
      if (say) { g.strokeStyle = INK; g.lineWidth = 5; g.setLineDash([18, 12]); g.beginPath(); g.roundRect(12, 12, w - 24, tall - 24, 22); g.stroke(); }
      g.font = font; g.textBaseline = 'middle'; rows.forEach((r, i) => { g.fillStyle = say ? INK : i ? '#ffb066' : '#ffffff'; g.fillText(r, pad, pad * 0.68 + lead * (i + 0.5) + 2); }); });
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.texture(c), transparent: true, depthWrite: false, toneMapped: false })), root = new THREE.Group(), k = size / F; m.scale.set(w * k, (tall + 24) * k, 1); m.center.set(0.5, 0); root.add(m);
    const o = put(root, s, z, h, { tag: true, m, on: 0, wide: w * k, high: (tall + 24) * k }); tags.push(o); return o;
  }

  await kit.rest?.();
  // ---- placeholders
  await kit.rest?.();
  { const m = blocks([kit.paint(new THREE.BoxGeometry(4.6, 0.3, 2.3), (x, y, z, nx, ny) => [ny > 0.7 ? '#6f97c2' : '#4d7099', 1])]); put(m, 0.15, -2.05, 0.02); }
  await kit.rest?.();
  put(blocks([can(0.045, 3.3, LOW, [0, 1.6, 0]), can(0.34, 0.1, MID, [0, 0.03, 0]), piece(noEdge(kit.ball(0.52, 32, 22)), (x, y) => [WHITE, 0.86 + y * 0.28], [0, 3.35, 0])]), 2.55, -2.5, -0.2);
  // the captain: a capsule, a T pose, a hat. He has places to be
  await kit.rest?.();
  const captain = new THREE.Group(), sailor = new THREE.Group(); captain.add(sailor);
  sailor.add(blocks([piece(noEdge(kit.pill(0.3, 0.82, 28, 10)), (x, y) => ['#8f9aa7', 0.92 + y * 0.2], [0, 0.86, 0]), piece(noEdge(kit.pill(0.095, 1.22, 16, 6)), '#8f9aa7', [0, 0.88, 0], [0, 0, Math.PI / 2])]),
    kit.solid([piece(kit.drum(0.31, 0.12, 0.02), '#20242c', [0, 1.4, 0]), piece(kit.drum(0.33, 0.17, 0.05, 28, 0.42), '#ffffff', [0, 1.53, 0]), piece(kit.drum(0.3, 0.035, 0.015), '#20242c', [0, 1.365, 0.1], [0.22, 0, 0]), piece(kit.ball(0.055, 12, 8), '#ffc23a', [0, 1.46, 0.31], [0, 0, 0], [1, 1, 0.5]), piece(kit.ball(0.034, 10, 8), INK, [-0.1, 1.17, 0.275]), piece(kit.ball(0.034, 10, 8), INK, [0.1, 1.17, 0.275])], 'toy'));
  await kit.rest?.();
  put(captain, 4.0, -1.5, 0.1, { orbit: 0 });
  // palm trees out of cardboard: the same one three times, of course
  await kit.rest?.();
  const palms = [], leaf = (s, a, l) => { const c = Math.cos(a), n = Math.sin(a), q = (u, v) => [u * c - v * n, 1.92 + u * n + v * c]; s.push([q(0, -0.07), q(l * 0.5, -0.1), q(l, -0.3), q(l * 0.6, 0.36), q(0, 0.1)]); };
  const palmGeo = () => { const P = []; for (const [a, l] of [[0.25, 0.85], [1.0, 0.7], [Math.PI - 0.25, 0.85], [Math.PI - 1.0, 0.7]]) leaf(P, a, a > 1.5 ? l : l); const g = P.map((q, i) => { const flip = i > 1; return piece(kit.cut((s) => { const pts = q; s.moveTo(...pts[0]); if (flip) { const f = (u) => [-u[0], u[1]]; s.moveTo(...f(P[i - 2][0])); s.quadraticCurveTo(...f(P[i - 2][1]), ...f(P[i - 2][2])); s.quadraticCurveTo(...f(P[i - 2][3]), ...f(P[i - 2][4])); } else { s.quadraticCurveTo(...pts[1], ...pts[2]); s.quadraticCurveTo(...pts[3], ...pts[4]); } }, 0.035, 0.008), (x, y, z, nx, ny, nz) => (Math.abs(nz) > 0.7 ? ['#dcbc8c', 0.9 + y * 0.05] : ['#a87842', 1]), [0, 0, i * 0.012]); });
    g.push(piece(kit.cut((s) => { s.moveTo(-0.15, 0); s.quadraticCurveTo(-0.02, 1, -0.07, 1.95); s.lineTo(0.07, 1.95); s.quadraticCurveTo(0.12, 1, 0.13, 0); }, 0.05, 0.008), (x, y, z, nx, ny, nz) => (Math.abs(nz) > 0.7 ? ['#cda56e', 0.78 + y * 0.12] : ['#a87842', 1])), piece(kit.cut((s) => { s.moveTo(0, 0); s.lineTo(0, 0.7); s.lineTo(-0.5, 0); }, 0.03, 0.006), '#c79a63', [0, 0, -0.03], [0, Math.PI / 2, 0])); return join(g); };
  await kit.rest?.();
  { const g = palmGeo(); for (const [s, z, k, o] of [[6.15, -1.75, 1.12], [7.05, -2.5, 1.35], [10.3, -2.2, 1.15, 0.2]]) { const m = kit.solid(g, 'matte'), r = new THREE.Group(); m.scale.setScalar(k); r.add(m); palms.push(m); put(r, s, z, -0.05, o ? { orbit: o } : {}); } }
  // a seagull made of two boxes, the lost texture, the arrows you move things with
  await kit.rest?.();
  const gull = new THREE.Group(), bird = blocks([box(-0.34, 0.34, -0.1, 0.1, -0.1, 0.1, WHITE, 0.3), box(-0.12, 0.14, 0.07, 0.12, -0.66, 0.66, '#7d8894', 0)].map(plain)); gull.add(bird); put(gull, 9.75, -1.7, 2.75);
  await kit.rest?.();
  const lost = new THREE.Group(), cube = kit.solid(kit.paint(new THREE.BoxGeometry(0.98, 0.98, 0.98), '#ffffff'), kit.edge(new THREE.MeshStandardMaterial({ roughness: 0.6, map: (() => { const t = kit.texture(kit.canvas(4, 4, (g) => { for (let i = 0; i < 16; i++) { g.fillStyle = (i + Math.floor(i / 4)) % 2 ? '#0c0a0e' : '#ff1fe0'; g.fillRect(i % 4, Math.floor(i / 4), 1, 1); } })); t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; })() }), 0.6)); cube.position.y = 0.5; lost.add(cube); put(lost, 11.85, -1.6, 0.04, { orbit: 0.12 });
  await kit.rest?.();
  const gizmo = new THREE.Group(), arm = (c, r) => [piece(new THREE.CylinderGeometry(0.028, 0.028, 0.72, 10), c, [0, 0.42, 0]), piece(kit.cone(0.1, 0.24, 18), c, [0, 0.88, 0])].map((g) => kit.at(g, [0, 0, 0], r));
  await kit.rest?.();
  { const m = kit.lights([arm('#ff3b45', [0, 0, -Math.PI / 2]), arm('#38c95a', [0, 0, 0]), arm('#2f7bff', [Math.PI / 2, 0, 0]), piece(kit.rbox(0.13, 0.13, 0.13, 0.02), '#ffffff')]); m.rotation.y = -0.5; m.position.y = 0.16; gizmo.add(m); put(gizmo, 9.3, -1.35, 0.05); }
  // big quiet blocks at the horizon: somebody had a plan here
  const FAR = '#c6ccd3', far = (s, z, list, more) => put(blocks(list), s, z, 0, more);
  await kit.rest?.();
  far(-1.3, -4.3, [box(-0.8, 0.8, -1, 2.5, -0.8, 0.8, FAR), box(0.8, 1.9, -1, 1.7, -0.7, 0.7, FAR)]); far(3.3, -4.2, [0, 1, 2, 3, 4].map((i) => box(-1.3 + i * 0.5, 1.2, -1 + (i ? 0.9 + i * 0.36 : 0), 1.26 + i * 0.36, -0.7, 0.7, FAR)));
  await kit.rest?.();
  far(8.7, -3.6, [box(-1.35, -0.8, -1, 2.35, -0.35, 0.35, FAR), box(0.8, 1.35, -1, 2.35, -0.35, 0.35, FAR), box(-1.6, 1.6, 2.35, 2.8, -0.45, 0.45, FAR)]);

  await kit.rest?.();
  tag('ocean_placeholder', 0.62, 1.78, -1.6); tag('TODO: sunsets', 1.9, 2.42, -1.3); const his = tag('captain|(missing legs)', 4.0, 1.98, -1.45); tag('palm_v2|final_FINAL', 6.8, 2.95, -1.7);
  await kit.rest?.();
  tag('snap to grid: off', 8.7, 1.8, -1.0); tag('seagull|(good enough)', 9.75, 3.2, -1.6); tag('missing texture|missing you', 11.9, 1.6, -1.5); tag('do not|ship yet', 14.4, 2.98, -1.2); tag('horn.wav|not found', 16.05, 3.6, -1.7); tag('buffet|endless loop', 18.0, 3.62, -1.3); tag('art pass:|after the trip', 19.55, 2.02, -0.6);

  await kit.rest?.();
  // ---- the horn: a bubble instead of a sound, because somebody forgot the file
  const toot = tag('TOOOT', 16.1, 2.86, -1.6, { size: 0.62, say: true }); toot.m.visible = false; let tootT = 9;
  await kit.rest?.();
  // ---- the arrival: things are not there yet, then they are. Small grey boxes flicker in the air meanwhile
  await kit.rest?.();
  const flick = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), 26), F = [], O = new THREE.Object3D(); flick.count = 0; flick.frustumCulled = false; flick.visible = false; { const r = new THREE.Group(); r.add(flick); put(r, 1, 0, 0); }
  await kit.rest?.();
  for (let i = 0; i < 26; i++) { F.push({ p: [(roll() - 0.5) * 5.4, 0.5 + roll() * 3.6, -0.7 - roll() * 1.7], s: 0.12 + roll() * roll() * 0.55, t: roll() }); flick.setColorAt(i, new THREE.Color(['#e9ecef', '#eef0f3', '#c6ccd3', '#9aa3ae', '#aab1ba', HOT, HOT, '#ff1fe0', '#15121a'][(roll() * 9) | 0])); }
  const first = pieces.filter((p) => p.s < 7 && p.root.children[0] !== flick).sort((a, b) => Math.abs(a.s - 0.6) - Math.abs(b.s - 0.6)); let was = 0, seen = 1;
  function glitch(k) {
    k = clamp(k); if (k > 0 && was <= 0) seen = 0; seen = k > 0 ? Math.max(seen, k) : 1; was = k; const n = first.length; first.forEach((p, i) => p.root.scale.setScalar(Math.max(1e-4, pop((seen * (n + 3) - i) / 3))));
    flick.visible = k > 0; flick.count = 26; const step = Math.floor(stage.time * 14); F.forEach((f, i) => { const on = ((i * 7 + step * 5) % 11) / 11 < k * 0.8 ? 1 : 0; O.position.set(...f.p); O.scale.setScalar(on * f.s + 1e-4); O.updateMatrix(); flick.setMatrixAt(i, O.matrix); }); flick.instanceMatrix.needsUpdate = true;
  }
  function horn() {                                                            // the bubble comes up over the funnel, but always where you can see it
    tootT = 0; const it = toot.item, f = planet.focus, far = stage.tall ? 0.85 : 2.2; toot.base ??= it.s; it.s = clamp(toot.base, f - far, f + far); const at = planet.where(it.s + 0.1, -3.2, 3.5); kit.burst('ball', [at.x, at.y, at.z], { n: 12, colors: ['#ffffff', '#e3e7eb', '#c6ccd3'], speed: 1.1, up: 1.6, size: 0.42, life: 1.2, fall: -0.2, wide: 0.5 }); }

  await kit.rest?.();
  // ---- every frame
  function update(dt, t, beat, focus) {
    px.value = stage.dpr; for (const o of stops) o.tick(dt); const orbit = stage.cam.name === 'ball', home = pieces.find((p) => p.root === ship).item; if (!orbit && home && Math.abs(home.s - planet.focus) > 31) return;      // far away: nothing to do
    const x = Math.sin(t * 0.95) * (orbit ? 0.15 : 0.7), v = Math.cos(t * 0.95); sailor.position.x = x; sailor.rotation.z = v * -0.07; his.m.position.x = x * 1.06;
    palms.forEach((m, i) => { m.rotation.y = Math.sin(t * 0.8 + i * 1.9) * 0.5; m.rotation.z = Math.sin(t * 1.3 + i) * 0.02; });
    bird.position.set(Math.cos(t * 1.1) * 0.75, Math.sin(t * 2.3) * 0.09, Math.sin(t * 1.1) * 0.5); bird.rotation.set(Math.sin(t * 9) * 0.35, -t * 1.1 - Math.PI / 2, 0, 'YXZ'); cube.rotation.y = 0.5 + Math.floor(t * 0.7) * 0.26;
    // a lying screen is not as high: notes are smaller there and hang lower
    const wide = !stage.tall, q = wide ? 0.68 : 1; // a note pops up when it fits on the screen as a whole and leaves before it would be cut
    tags.forEach((o, i) => { const at = o.item ? o.item.s - planet.focus : 0, lim = wide ? 3.6 : 1.72; const hush = tootT < 2 && o !== toot && o.h > 2.5 && Math.abs(o.item.s - toot.item.s) < 2.6; o.on = clamp(o.on + (Math.abs(at) < lim && !hush ? dt : -dt * (hush ? 4 : 1.6)) * 4.5); o.root.children[0].visible = o.on > 0; o.m.position.y = Math.sin(t * 1.4 + i * 1.7) * 0.03 + (wide ? Math.min(0, 2.72 - o.h) : 0); o.m.position.z = wide && o.h > 2.72 ? 0.9 : 0; if (o !== toot) o.m.scale.set(o.wide * q * pop(o.on) + 1e-4, o.high * q * pop(o.on) + 1e-4, 1); });
    tootT += dt; toot.m.visible = tootT < 1.9;  if (toot.m.visible) { const k = pop(tootT / 0.3) * clamp((1.9 - tootT) / 0.14) * (wide ? 0.8 : 1), e = tootT < 1.2 ? Math.sin(tootT * 60) * 0.02 : 0; toot.m.scale.set(toot.wide * k * (1 + e), toot.high * k * (1 - e), 1); }
  }
  return { stops, pieces, ground: [{ from: -1.5, kind: 'gray' }], len: 21, update, play: { glitch, horn, ship } };
}
