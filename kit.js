// The toy box: shapes, paint and finishes that every part of the card shares, so all of it looks like it came out of one box.
//   const g = kit.join([kit.piece(kit.rbox(1, 0.4, 1, 0.08), '#ff5fa8', [0, 0.2, 0]), kit.piece(kit.ball(0.2), '#fff', [0, 0.6, 0])]);
//   const mesh = kit.solid(g, 'toy');                many painted pieces, one mesh, one draw call
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
export const dice = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function makeKit(stage) {
  const { THREE } = stage, V = new THREE.Vector3(), C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

  // ---- shapes. All of them stand around (0, 0, 0)
  const rbox = (w, h, d, r = 0.06, k = 2) => {                               // a box with round edges
    r = Math.min(r, w / 2, h / 2, d / 2); const n = 2 * k + 1, half = 0.5 / n, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, q = g.attributes.normal, b = [w / 2 - r, h / 2 - r, d / 2 - r];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), sx = Math.sign(x), sy = Math.sign(y), sz = Math.sign(z); V.set(x - sx * half, y - sy * half, z - sz * half).normalize(); p.setXYZ(i, b[0] * sx + V.x * r, b[1] * sy + V.y * r, b[2] * sz + V.z * r); q.setXYZ(i, V.x, V.y, V.z); }
    return g;
  };
  const ball = (r = 0.5, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
  const pill = (r, len, s = 12, c = 5) => new THREE.CapsuleGeometry(r, len, c, s);               // len: the straight part
  const lathe = (pts, s = 24) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), s);   // turned on a lathe: [radius, height] from the bottom up
  const drum = (r, h, bevel = 0.05, s = 28, top = r) => { const P = [[0, -h / 2], [r - bevel, -h / 2]], n = 3; for (let i = 1; i <= n; i++) { const a = (i / n) * Math.PI / 2; P.push([r - bevel + Math.sin(a) * bevel, -h / 2 + bevel - Math.cos(a) * bevel]); } for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; P.push([top - bevel + Math.cos(a) * bevel, h / 2 - bevel + Math.sin(a) * bevel]); } P.push([0, h / 2]); return lathe(P, s); };       // a round slab with soft edges
  const cone = (r, h, s = 18) => new THREE.ConeGeometry(r, h, s), ring = (r, t, s = 28, c = 8, arc = TAU) => new THREE.TorusGeometry(r, t, c, s, arc);
  const tube = (pts, r, n = 24, s = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), n, r, s, closed);
  const cut = (draw, depth = 0.1, bevel = 0.02, seg = 10) => { const s = new THREE.Shape(); draw(s); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: seg }); g.translate(0, 0, -depth / 2); return g; };     // draw(shape): a flat shape, cut out thick
  const star = (n = 5, r = 0.5, q = 0.24, depth = 0.1, bevel = 0.03) => cut((s) => { for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * TAU + Math.PI / 2, k = i % 2 ? q : r; i ? s.lineTo(Math.cos(a) * k, Math.sin(a) * k) : s.moveTo(Math.cos(a) * k, Math.sin(a) * k); } }, depth, bevel);
  const heart = (r = 0.5, depth = 0.1, bevel = 0.03) => cut((s) => { const k = r; s.moveTo(0, -0.92 * k); s.bezierCurveTo(-0.5 * k, -0.45 * k, -1.02 * k, -0.05 * k, -1.0 * k, 0.4 * k); s.bezierCurveTo(-0.98 * k, 0.86 * k, -0.3 * k, 1.06 * k, 0, 0.52 * k); s.bezierCurveTo(0.3 * k, 1.06 * k, 0.98 * k, 0.86 * k, 1.0 * k, 0.4 * k); s.bezierCurveTo(1.02 * k, -0.05 * k, 0.5 * k, -0.45 * k, 0, -0.92 * k); }, depth, bevel, 14);

  // ---- put a shape somewhere, bend it, paint it, melt many into one
  const at = (g, p = [0, 0, 0], r = [0, 0, 0], s = 1) => { M.compose(V.set(...p), Q.setFromEuler(E.set(...r)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s]))); return g.applyMatrix4(M); };
  const bend = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = f(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, q[0], q[1], q[2]); } g.computeVertexNormals(); return g; };      // f(x, y, z) gives the new place of a point
  const paint = (g, c) => {                                                  // c: a colour, or f(x, y, z, nx, ny, nz) that gives a colour, or [colour, brightness]
    const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3), f = typeof c === 'function'; if (!f) C.set(c);
    for (let i = 0; i < p.count; i++) { if (f) { const o = c(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); if (Array.isArray(o)) { C.set(o[0]); C.multiplyScalar(o[1]); } else C.set(o); } a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  };
  const piece = (g, c, p, r, s) => at(paint(g, c), p, r, s);                 // painted first (the colour function sees the shape at the origin), then put in its place
  const join = (list) => {
    list = list.flat(9).filter(Boolean); let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), K = new Float32Array(nv * 3).fill(1), U = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0;
    for (const g of list) { const a = g.attributes, n = a.position.count; P.set(a.position.array, v * 3); N.set(a.normal.array, v * 3); if (a.color) K.set(a.color.array, v * 3); if (a.uv) U.set(a.uv.array, v * 2); if (g.index) for (let q = 0; q < g.index.count; q++) I[i++] = g.index.array[q] + v; else for (let q = 0; q < n; q++) I[i++] = q + v; v += n; }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('color', new THREE.BufferAttribute(K, 3)); o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); o.setIndex(new THREE.BufferAttribute(I, 1)); return o;
  };

  // ---- finishes. All take the paint from the points, all get the light edge of the place they are in
  const LOOK = { toy: { roughness: 0.5 }, matte: { roughness: 0.92 }, cloth: { roughness: 1 }, gloss: { roughness: 0.16 }, metal: { roughness: 0.26, metalness: 1, envMapIntensity: 1.9 }, mirror: { roughness: 0.06, metalness: 1, envMapIntensity: 2.4 } };
  const edge = (m, k = 1, more = null) => { m.onBeforeCompile = (s) => { s.uniforms.rimLight = stage.rim; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rimLight;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ float e = 1.0 - saturate(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += rimLight * ${k.toFixed(3)} * (diffuseColor.rgb * 0.7 + 0.12) * e * e * e * (0.45 + 0.55 * normal.y); }`); more?.(s); }; m.customProgramCacheKey = () => 'edge' + k + (more ? more.toString() : ''); return m; };
  const kept = {}, finish = (name = 'toy', more = {}) => { const id = name + JSON.stringify(more); return (kept[id] ??= edge(new THREE.MeshStandardMaterial({ vertexColors: true, ...(LOOK[name] || LOOK.toy), ...more }))); };
  // the four themselves: the same finishes, but kit.gray.value = 1 turns them into grey checkerboard, like everything in an unfinished level
  const gray = { value: 0 }, checker = (s) => { s.uniforms.uGray = gray; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uGray;').replace('#include <color_fragment>', '#include <color_fragment>\n{ vec3 g = floor(vAt * 9.0 + 0.01); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(mix(0.34, 0.52, mod(g.x + g.y + g.z, 2.0))), uGray); }'); };
  const person = (name = 'toy', more = {}) => { const id = 'person' + name + JSON.stringify(more, (k, v) => v?.isTexture ? v.uuid : v); return (kept[id] ??= edge(new THREE.MeshStandardMaterial({ vertexColors: true, ...(LOOK[name] || LOOK.toy), ...more }), 1, checker)); };
  const solid = (g, look = 'toy', { cast = true, take = true } = {}) => { const m = new THREE.Mesh(Array.isArray(g) ? join(g) : g, typeof look === 'string' ? finish(look) : look); m.castShadow = cast; m.receiveShadow = take; return m; };
  const lit = (color = '#ffffff', k = 1, more = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), ...more });           // shines by itself: neon, bulbs, screens. k over 1 burns toward white
  const lights = (g, k = 1) => { const m = new THREE.Mesh(Array.isArray(g) ? join(g) : g, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(k, k, k) })); return m; };      // painted pieces that shine by themselves

  // ---- pictures painted here
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  const texture = (c, { srgb = true, repeat = null } = {}) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } t.anisotropy = 4; return t; };
  const dot = texture(canvas(64, 64, (g) => { const s = g.createRadialGradient(32, 32, 0, 32, 32, 32); s.addColorStop(0, '#fff'); s.addColorStop(0.2, 'rgba(255,255,255,.62)'); s.addColorStop(0.5, 'rgba(255,255,255,.16)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(0, 0, 64, 64); }));
  const glow = (color = '#ffffff', size = 1, k = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(size); return s; };     // a soft shine around a light

  // ---- bits that fly: kit.burst('ball' | 'flat' | 'spark', [x, y, z], { n, colors, speed, up, size, life, fall, wide })
  const root = new THREE.Group(), flying = [], O = new THREE.Object3D(), roll = dice(7), pools = {};
  const pool = (kind, geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.castShadow = false; m.setColorAt(0, C.set('#fff')); root.add(m); return (pools[kind] = { m, n, live: [] }); };
  pool('ball', new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), 160); pool('flat', new THREE.PlaneGeometry(1, 0.6), new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), 260); pool('spark', new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), 260);
  const burst = (kind, p, { n = 14, colors = ['#ffffff'], speed = 2, up = 1.5, size = 0.12, life = 0.7, fall = 5, wide = 0.1, drag = 1.5, flat = 1 } = {}) => {
    const q = pools[kind]; for (let i = 0; i < n; i++) { if (q.live.length >= q.n) q.live.shift(); const a = roll() * TAU, b = Math.acos(2 * roll() - 1), v = speed * (0.35 + 0.65 * roll()); q.live.push({ p: [p[0] + (roll() - 0.5) * wide, p[1] + (roll() - 0.5) * wide * 0.3, p[2] + (roll() - 0.5) * wide], v: [Math.cos(a) * Math.sin(b) * v, Math.cos(b) * v * flat + up, Math.sin(a) * Math.sin(b) * v], r: [roll() * 6, roll() * 6, (roll() - 0.5) * 14], s: size * (0.6 + 0.8 * roll()), t: 0, d: life * (0.7 + 0.6 * roll()), c: colors[(roll() * colors.length) | 0], fall, drag }); }
  };
  const update = (dt) => { for (const k in pools) { const { m, live } = pools[k]; for (let i = live.length - 1; i >= 0; i--) if ((live[i].t += dt) >= live[i].d) live.splice(i, 1); m.count = live.length; if (!live.length) continue;
    live.forEach((b, i) => { const e = Math.exp(-dt * b.drag); b.v[0] *= e; b.v[2] *= e; b.v[1] = b.v[1] * e - b.fall * dt; for (let j = 0; j < 3; j++) b.p[j] += b.v[j] * dt; const u = b.t / b.d; O.position.set(...b.p); O.rotation.set(b.r[0] + b.t * b.r[2], b.r[1] + b.t * 5, 0); O.scale.setScalar(b.s * (k === 'ball' ? Math.sin(Math.min(1, u * 4) * Math.PI / 2) * (1 - u * u) : 1 - u * u * u)); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, C.set(b.c)); });
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } };

  return { THREE, dice, rbox, ball, pill, lathe, drum, cone, ring, tube, cut, star, heart, at, bend, paint, piece, join, finish, person, gray, edge, solid, lit, lights, canvas, texture, glow, dot, burst, update, root };
}
