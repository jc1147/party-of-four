// The last picture: the little planet is an ornament on a Christmas tree and hangs between the real photos.
//   const tree = await makeTree(stage, planet, kit); stage.scene.add(tree.root); then tree.show(0.001 ... 1) while the camera goes to tree.shots.half and on to tree.shots.whole
// The picture is composed on the screen: a thing says where it is seen in the last shot (x 0..1 from the left, y 0..1 from the top) and how deep it hangs (z); spot() makes a place in the world of it.
// So it fits every phone, and a laptop gets its own arrangement. Everything grows in with show(k): cap and bow, branches from the edges, lights one by one, photos last.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, TAU = Math.PI * 2;
const pop = (x) => { const q = clamp(x) - 1; return 1 + 2.6 * q * q * q + 1.6 * q * q; };                  // grows and goes a little too far first

const PICTURES = { beach: 1, vegas: 4 / 3, skulls: 4 / 5, dinner: 1, moon: 1, boat: 1080 / 588 }, WOOD = { vegas: 1, moon: 1, boat: 1 };       // width / height, and who gets a wooden frame
const SHOTS = {
  half: { at: [0, -0.5, 0], from: [0, 0.12, 1], w: 19, h: 24, up: 0.02, land: { at: [0, -2.5, 0], h: 24, up: 0 } },
  whole: { at: [0, -9, 0], from: [0, 0.05, 1], w: 41, h: 58, up: 0.14, land: { h: 51, up: 0.115 } },
};
// branches: points [x, y, z] on the screen, from the thick end to the tip. twig: how long the side twigs are. lit: how bright
const BRANCHES = {
  tall: [
    { pts: [[-0.22, -0.03, -8], [0.12, 0.02, -4], [0.5, 0.05, -1.7], [0.8, 0.045, 1], [1.02, 0.08, 3]], twig: 10, lit: 1 },
    { pts: [[-0.25, 0.09, -4], [-0.02, 0.08, 1], [0.24, 0.105, 3]], twig: 7, lit: 0.95 },
    { pts: [[1.25, 0.05, -5], [1.0, 0.07, 1], [0.76, 0.105, 3]], twig: 7, lit: 0.9 },
    { pts: [[-0.3, 0.375, -6], [0.0, 0.41, 1], [0.24, 0.455, 3]], twig: 7, lit: 0.85 },
    { pts: [[1.3, 0.33, -6], [1.0, 0.36, 1], [0.78, 0.39, 3]], twig: 7, lit: 0.85 },
    { pts: [[1.3, 0.50, -4], [0.95, 0.545, 0], [0.6, 0.55, 1], [0.36, 0.565, 2]], twig: 8, lit: 0.75 },
    { back: 1, pts: [[-0.3, 0.2, -20], [0.1, 0.24, -16], [0.5, 0.3, -14]], twig: 14, lit: 0.6 }, { back: 1, pts: [[1.3, 0.16, -20], [0.9, 0.22, -16], [0.5, 0.26, -14]], twig: 14, lit: 0.6 },
    { back: 1, pts: [[-0.3, 0.55, -20], [0.1, 0.6, -16], [0.55, 0.66, -14]], twig: 13, lit: 0.42 }, { back: 1, pts: [[1.3, 0.66, -18], [0.9, 0.68, -14], [0.4, 0.73, -12]], twig: 13, lit: 0.34 },
    { back: 1, pts: [[-0.3, 0.84, -16], [0.1, 0.84, -12], [0.6, 0.9, -10]], twig: 12, lit: 0.2 },
  ],
  land: [
    { pts: [[-0.08, -0.07, -8], [0.25, -0.02, -4], [0.5, 0.02, -1.7], [0.72, 0.02, 1], [0.9, 0.05, 3]], twig: 10, lit: 1 },
    { pts: [[-0.1, 0.02, -4], [0.08, 0.06, 1], [0.29, 0.09, 3]], twig: 9, lit: 0.95 },
    { pts: [[1.12, 0.03, -5], [0.95, 0.06, 1], [0.72, 0.09, 3]], twig: 9, lit: 0.9 },
    { pts: [[-0.12, 0.42, -4], [0.06, 0.46, 0], [0.22, 0.505, 1], [0.37, 0.55, 2]], twig: 8, lit: 0.85 },
    { pts: [[1.12, 0.41, -4], [0.94, 0.455, 0], [0.78, 0.5, 1], [0.64, 0.545, 2]], twig: 8, lit: 0.85 },
    { back: 1, pts: [[-0.1, 0.18, -22], [0.2, 0.22, -18], [0.42, 0.28, -16]], twig: 15, lit: 0.6 }, { back: 1, pts: [[1.1, 0.14, -22], [0.85, 0.2, -18], [0.6, 0.26, -16]], twig: 15, lit: 0.6 },
    { back: 1, pts: [[-0.1, 0.36, -24], [0.12, 0.38, -20], [0.36, 0.44, -18]], twig: 14, lit: 0.5 }, { back: 1, pts: [[1.1, 0.32, -24], [0.88, 0.36, -20], [0.64, 0.42, -18]], twig: 14, lit: 0.5 },
    { back: 1, pts: [[-0.1, 0.68, -22], [0.2, 0.7, -18], [0.45, 0.75, -16]], twig: 14, lit: 0.36 }, { back: 1, pts: [[1.1, 0.66, -20], [0.8, 0.7, -16], [0.55, 0.76, -14]], twig: 14, lit: 0.34 },
    { back: 1, pts: [[-0.1, 0.92, -16], [0.3, 0.9, -12], [0.7, 0.96, -10]], twig: 12, lit: 0.2 },
  ],
};
// what hangs: [what, x, y, size, colour, depth, from]. size: a part of the picture's width on a phone, of its height on a laptop. It hangs from the next branch above it, or from the height `from` (the lower edge of a frame)
const HANG = {
  tall: [['vegas', 0.165, 0.188, 0.23], ['moon', 0.848, 0.182, 0.21], ['beach', 0.18, 0.593, 0.28], ['skulls', 0.866, 0.5, 0.19], ['boat', 0.515, 0.648, 0.19], ['dinner', 0.85, 0.65, 0.18],
    ['plus', 0.095, 0.345, 0.115, null, 5.2, 0.25], ['plus', 0.918, 0.318, 0.11, null, 5.2, 0.24], ['ball', 0.35, 0.125, 0.085, '#d3122a'], ['ball', 0.66, 0.115, 0.075, '#f0a52a'], ['ball', 0.66, 0.604, 0.07, '#0f7a47'], ['ball', 0.035, 0.468, 0.08, '#d3122a'], ['star', 0.378, 0.607, 0.075, null, 6.4], ['star', 0.965, 0.402, 0.07]],
  land: [['beach', 0.245, 0.35, 0.26], ['vegas', 0.085, 0.25, 0.2], ['skulls', 0.1, 0.665, 0.2], ['moon', 0.755, 0.33, 0.215], ['dinner', 0.915, 0.235, 0.19], ['boat', 0.895, 0.625, 0.2],
    ['plus', 0.24, 0.625, 0.095], ['plus', 0.735, 0.61, 0.095], ['ball', 0.385, 0.13, 0.075, '#d3122a'], ['ball', 0.625, 0.12, 0.07, '#f0a52a'], ['ball', 0.978, 0.5, 0.09, '#0f7a47'], ['ball', 0.01, 0.52, 0.095, '#d3122a'], ['star', 0.335, 0.15, 0.075], ['star', 0.835, 0.13, 0.075], ['ball', 0.335, 0.61, 0.06, '#0f7a47'], ['star', 0.66, 0.605, 0.065]],
};
// big soft branches close to the eye: [x, y, z, width, turn, light]
const FRONT = {
  tall: [[-0.1, -0.035, 40, 0.62, -0.12, 0.34], [1.1, -0.03, 44, 0.6, 3.3, 0.3], [-0.2, 0.86, 38, 0.8, 0.16, 0.2], [1.2, 0.89, 42, 0.85, 2.92, 0.17], [0.45, 1.05, 46, 1.4, 0.05, 0.12]],
  land: [[-0.08, -0.03, 30, 0.55, -0.1, 0.34], [1.08, -0.04, 34, 0.55, 3.28, 0.3], [-0.08, 0.96, 30, 0.75, 0.2, 0.22], [1.08, 0.97, 32, 0.75, 2.92, 0.18], [0.5, 1.13, 34, 1.4, 0.05, 0.12]],
};

export async function makeTree(stage, planet, kit) {
  const { THREE } = stage, root = new THREE.Group(), Y = new THREE.Vector3(0, 1, 0), O = new THREE.Object3D(), C = new THREE.Color(), V = (...a) => new THREE.Vector3(...a);
  const U = { time: { value: 0 }, show: { value: 0 }, beat: { value: 0 }, words: { value: 0 }, low: { value: 0.3 } }, shots = SHOTS; root.visible = false;

  await kit.rest?.();
  // ---- the last shot, and where things are in it
  let F = null; const look = (shot) => { const f = stage.frame(shot), n = f.l.clone().sub(f.p).normalize(), r = V().crossVectors(n, Y).normalize(); F = { ...f, n, r, u: V().crossVectors(r, n), h: 2 * Math.tan((f.fov * Math.PI) / 360), A: stage.aspect, tall: stage.tall }; };
  const spot = (x, y, z) => { const d = F.n.clone().addScaledVector(F.r, (x - 0.5) * F.h * F.A).addScaledVector(F.u, (0.5 - F.up - y) * F.h); return d.multiplyScalar((z - F.p.z) / d.z).add(F.p); };
  const seen = (p) => { const d = p.clone().sub(F.p), k = d.dot(F.n) * F.h; return [0.5 + d.dot(F.r) / k / F.A, 0.5 - F.up - d.dot(F.u) / k]; };
  const unit = () => (F.tall ? Math.min(F.A, 0.62) : Math.min(1, F.A / 1.7)), wide = (part, z) => part * F.h * unit() * (F.p.z - z);         // so big is a part of the picture at this depth

  await kit.rest?.();
  // ---- what gold and glass mirror here: a dark room full of warm lights
  const room = () => {
    const s = new THREE.Scene(), r = kit.dice(5), add = (g, c, k, p) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); }; s.background = new THREE.Color('#1c2a1e');
    add(new THREE.PlaneGeometry(7, 5), '#fff0d8', 9, [-6, 6, 6]); add(new THREE.PlaneGeometry(3, 7), '#ffb46a', 3.2, [9, 1, 3]); add(new THREE.PlaneGeometry(30, 9), '#4a2a14', 1, [0, -7, 8]); add(new THREE.PlaneGeometry(16, 5), '#2b5c3a', 1.2, [0, 1, -9]); add(new THREE.PlaneGeometry(20, 20), '#1a0f08', 1, [0, -8, 0]);
    const g = new THREE.SphereGeometry(0.3, 8, 6); for (let i = 0; i < 70; i++) { const a = r() * TAU, y = r() * 1.6 - 0.6, k = 8 + r() * 3; add(g, r() < 0.12 ? '#ff5a3a' : '#ffd890', 14, [Math.cos(a) * k * 0.9, y * k * 0.7, Math.sin(a) * k * 0.9]); }
    const p = new THREE.PMREMGenerator(stage.renderer), t = p.fromScene(s, 0.01).texture; p.dispose(); return t;
  };
  const shiny = (more) => kit.edge(new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 3, ...more })), gold = shiny({ metalness: 1, roughness: 0.24 }), glass = shiny({ metalness: 0.82, roughness: 0.07, envMapIntensity: 3.4 });
  const mirrorRoom = () => { gold.envMap = glass.envMap = room(); }; mirrorRoom(); stage.back(mirrorRoom);

  await kit.rest?.();
  // ---- needles: a tuft is a short piece of twig with needles all around. Their normals point away from the twig, so a branch is shaded round and soft like a furry tail
  const tuft = (n, long, thick, seed, stem = 5) => {
    const r = kit.dice(seed), P = [], N = [], K = [], I = [], d = V(), b = V(), s = V(), o = V(), put = (p, q, k) => { P.push(p.x, p.y, p.z); N.push(q.x, q.y, q.z); K.push(...k); };
    for (let i = 0; i < n; i++) {
      const t = i / n, a = i * 2.39996 + r() * 0.6, lean = mix(1.12, 0.72, r()) - soft(0.8, 1, t) * 0.45, L = long * (0.78 + 0.44 * r()), v = P.length / 3; o.set(Math.cos(a), 0, Math.sin(a)); d.copy(o).multiplyScalar(Math.sin(lean)).addScaledVector(Y, Math.cos(lean)); s.crossVectors(d, Y).normalize(); b.copy(o).multiplyScalar(0.1).addScaledVector(Y, t * 1.7);
      const w = thick / 2, q = (k) => o.clone().addScaledVector(s, k).addScaledVector(Y, 0.25).normalize(), g = 0.85 + 0.3 * r();
      put(b, q(0), [0.26, 0.34, 0.3]); put(b.clone().addScaledVector(d, L * 0.42).addScaledVector(s, w), q(0.6), [0.72 * g, 0.8 * g, 0.66 * g]); put(b.clone().addScaledVector(d, L * 0.42).addScaledVector(s, -w), q(-0.6), [0.72 * g, 0.8 * g, 0.66 * g]); put(b.clone().addScaledVector(d, L).addScaledVector(Y, -0.12 * L * r()), q(0), [1.32 * g, 1.34 * g, 1.04 * g]);
      I.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    }
    for (let i = 0; i <= stem; i++) { const a = (i / stem) * TAU, v = P.length / 3; o.set(Math.cos(a), 0, Math.sin(a)); put(b.copy(o).multiplyScalar(0.17), o, [0.95, 0.42, 0.3]); put(b.copy(o).multiplyScalar(0.14).addScaledVector(Y, 1.85), o, [0.95, 0.42, 0.3]); if (i < stem) I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); return g;
  };
  const green = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  green.onBeforeCompile = (s) => {
    s.uniforms.uShow = U.show; s.uniforms.uTime = U.time;                                                 // aMore: when it grows, how much snow lies on it, how bright the snow is, its own rhythm
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMore; uniform float uShow, uTime;').replace('#include <begin_vertex>', `vec3 transformed = position * smoothstep(aMore.x, aMore.x + 0.2, uShow); transformed.xz += 0.05 * position.y * sin(uTime * 0.9 + aMore.w);
      { vec3 w = normalize(mat3(instanceMatrix) * objectNormal); vColor.rgb = mix(vColor.rgb, vec3(0.90, 1.0, 1.12) * aMore.z, aMore.y * smoothstep(0.35, 0.8, w.y) * smoothstep(0.4, 1.3, length(position.xz))); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  const leaf = (geo, n) => { const m = new THREE.InstancedMesh(geo, green, n); geo.setAttribute('aMore', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); m.setColorAt(0, C.set('#fff')); m.frustumCulled = false; m.count = 0; root.add(m); return m; };
  await kit.rest?.();
  const near = leaf(tuft(28, 2.55, 0.31, 3), 700), far = leaf(tuft(12, 3.0, 0.52, 4, 3), 700);

  // a hint of snow: small round pillows on the branches (the white needles are made in the shader above)
  await kit.rest?.();
  const snow = new THREE.InstancedMesh(kit.join([[0, 0, 0, 0.62], [0.58, -0.08, 0.1, 0.44], [-0.6, -0.1, 0.05, 0.42]].map(([x, y, z, q]) => new THREE.SphereGeometry(q, 7, 4).scale(1.15, 0.72, 1).translate(x, y, z))), kit.edge(new THREE.MeshLambertMaterial({ color: '#dfe9f7' }), 0.5), 70); snow.frustumCulled = false; snow.count = 0; root.add(snow);

  await kit.rest?.();
  // ---- lights: one mesh for all of them. A bulb with its shine (kind 0), a big round spot of light that is out of focus (kind 1), the wide shine behind the planet (kind 2), golden dust in the air (kind 3)
  const LAMPS = 420, quad = new THREE.InstancedBufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  const lampAt = new THREE.InstancedBufferAttribute(new Float32Array(LAMPS * 4), 4), lampTint = new THREE.InstancedBufferAttribute(new Float32Array(LAMPS * 4), 4), lampLife = new THREE.InstancedBufferAttribute(new Float32Array(LAMPS * 3), 3); quad.setAttribute('aAt', lampAt); quad.setAttribute('aTint', lampTint); quad.setAttribute('aLife', lampLife);
  const lamps = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    uniforms: { uTime: U.time, uShow: U.show, uBeat: U.beat }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec4 aAt, aTint; attribute vec3 aLife; uniform float uTime, uShow, uBeat; varying vec2 p; varying vec3 c; varying float kind;
      void main() { p = position.xy; kind = aTint.w; float on = smoothstep(0.0, 0.07, uShow - 0.5 - aLife.x * 0.42); c = aTint.rgb * on * (0.76 + 0.24 * sin(uTime * aLife.y + aLife.x * 60.0) + aLife.z * uBeat);
        vec3 at = aAt.xyz; if (kind > 2.5) at += vec3(sin(uTime * 0.23 + aLife.x * 40.0), sin(uTime * 0.31 + aLife.x * 70.0) * 1.3, 0.0) * 1.4; vec4 v = modelViewMatrix * vec4(at, 1.0); v.xy += position.xy * aAt.w * (0.6 + 0.4 * on); v.xyz *= kind < 0.5 ? 0.988 : 1.0; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec2 p; varying vec3 c; varying float kind;
      void main() { float d = length(p); vec3 o; if (kind < 0.5) { float h = max(0.0, 1.0 - d), q = length(p * vec2(1.25, 0.95)); o = c * (0.24 * h * h * h + 0.5 * exp(-d * d * 42.0)) + mix(c, vec3(1.0, 0.93, 0.78), 0.75) * smoothstep(0.15, 0.10, q) * min(1.0, c.r * 1.4); }
        else if (kind < 1.5) o = c * smoothstep(1.0, 0.93, d) * (0.62 + 0.38 * smoothstep(0.5, 0.95, d)); else o = c * pow(max(0.0, 1.0 - d), kind < 2.5 ? 1.6 : 2.5); gl_FragColor = linearToOutputTexel(vec4(o, 1.0)); }` })); lamps.frustumCulled = false; lamps.renderOrder = 20; root.add(lamps);

  await kit.rest?.();
  // ---- soft branches close to the eye, painted and then blurred like a lens does it: the same picture added up at many places of a disc
  const blurry = (() => {
    const W = 640, H = 340, r = kit.dice(11), c = kit.canvas(W, H, (g) => { g.lineCap = 'round';
      const twig = (x, y, a, len, big) => { for (let s = 0; s < len; s += 1.5) { const px = x + Math.cos(a) * s, py = y + Math.sin(a) * s + s * s * 0.0006, k = 1 - 0.45 * (s / len); for (const e of [-1, 1]) { const b = a + e * (0.35 + r() * 0.75), l = big * k * (0.6 + r() * 0.6), up = Math.sin(b) < 0 && r() < 0.35; g.strokeStyle = up ? `hsl(${80 + r() * 30} 34% ${34 + r() * 14}%)` : `hsl(${125 + r() * 30} 36% ${12 + r() * 16}%)`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); g.stroke(); } } };
      for (let i = 0; i < 12; i++) { const s = 30 + i * 44, e = i % 2 ? 1 : -1; twig(s, 160 + s * s * 0.00012, e * (0.75 + r() * 0.2), (130 - i * 7) * (0.8 + r() * 0.35), 46); } twig(0, 170, 0.0, 580, 52); });
    return kit.canvas(W, H, (g) => { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 / 24; for (let i = 0; i < 24; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / 24) * 4.4; g.drawImage(c, Math.cos(a) * q, Math.sin(a) * q); } });
  })();
  await kit.rest?.();
  const softMap = kit.texture(blurry); softMap.premultiplyAlpha = true; const front = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.53).translate(0.32, 0, 0), new THREE.MeshBasicMaterial({ map: softMap, transparent: true, premultipliedAlpha: true, depthWrite: false }), 6); front.frustumCulled = false; front.renderOrder = 30; front.setColorAt(0, C.set('#fff')); root.add(front);

  // the lower part gets dark and calm for the words, the corners a little too
  const shade = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new THREE.ShaderMaterial({ uniforms: { uK: U.words, uLow: U.low }, transparent: true, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 p; void main() { p = position.xy * 0.5 + 0.5; vec4 c = projectionMatrix * viewMatrix * vec4(0.0, -9.0, 1.0, 1.0); gl_Position = vec4(position.xy, c.z / c.w, 1.0); }',
    fragmentShader: 'varying vec2 p; uniform float uK, uLow; void main() { vec2 q = p - vec2(0.5, 0.55); float a = 0.86 * smoothstep(uLow + 0.09, uLow * 0.5, p.y); a = max(a, 0.55 * smoothstep(0.22, 0.62, dot(q, q))); gl_FragColor = vec4(0.004, 0.018, 0.012, a * uK); }' })); shade.frustumCulled = false; shade.renderOrder = 25; root.add(shade);

  await kit.rest?.();
  // ---- the golden cap on the planet, the cord up to the branch, the red velvet bow and the tag
  const crown = new THREE.Group(); crown.position.set(0, -0.5, -3); root.add(crown); const line = new THREE.Group(), BIG = 1.9; line.position.set(0, crown.position.y + 1.98 * BIG, crown.position.z); root.add(line);
  const G = (x, y, z, nx, ny) => ['#ffd264', 0.72 + 0.28 * clamp(ny + 0.6) + 0.1 * clamp(y / 1.4)], engrave = (g) => kit.bend(g, (x, y, z) => { const a = Math.atan2(x, z), r = Math.hypot(x, z), k = soft(0.5, 0.75, r); return [x * (1 + 0.035 * k * Math.cos(a * 18) * soft(0.85, 0.2, y)), y - 0.1 * k * soft(0.22, 0.0, y) * Math.abs(Math.sin(a * 9)), z * (1 + 0.035 * k * Math.cos(a * 18) * soft(0.85, 0.2, y))]; });
  await kit.rest?.();
  crown.add(kit.solid([kit.piece(engrave(kit.lathe([[0.96, -0.4], [0.98, 0.0], [1.0, 0.06], [0.97, 0.2], [0.93, 0.5], [0.94, 0.62], [1.0, 0.66], [1.0, 0.76], [0.93, 0.81], [0.88, 0.9], [0.74, 1.08], [0.5, 1.2], [0.24, 1.26], [0, 1.27]], 72)), G), kit.piece(kit.ring(0.2, 0.07, 20, 8), G, [0, 1.27, 0], [Math.PI / 2, 0, 0]), kit.piece(kit.ring(0.42, 0.075, 32, 10), G, [0, 1.66, 0], [0, 0.35, 0]),
    ...Array.from({ length: 18 }, (_, i) => kit.piece(kit.ball(0.055, 8, 6), G, [Math.sin((i / 18) * TAU) * 1.0, 0.71, Math.cos((i / 18) * TAU) * 1.0]))], gold));
  await kit.rest?.();
  const cord = kit.solid(kit.piece(kit.bend(kit.tube([[0, 0, 0], [0, 0.5, 0], [0, 1, 0]], 0.13, 96, 8), (x, y, z) => { const a = y * 60, k = 1 + 0.28 * Math.cos(2 * (Math.atan2(z, x) - a)); return [x * k, y, z * k]; }), '#ffbf4a'), gold, { cast: false }); line.add(cord);

  // ---- the front of the ornament: a compass with one point for each of the four, in their own colours
  const seal = new THREE.Group(); seal.position.set(0, -9, 0); root.add(seal); {
    const W = 4.4, PX = 1024 / (2 * W), dome = (g, lift) => kit.bend(g, (x, y, z) => [x, y, Math.sqrt(Math.max(1, 81 - x * x - y * y)) + z + lift]);
    const c = kit.canvas(1024, 1024, () => {}), g = c.getContext('2d'), map = kit.texture(c), round = (text, angle, under) => {                 // letters along the rim
      const wide = [...text].map((q) => g.measureText(q).width + 3), sum = wide.reduce((a, b) => a + b, 0), r = 3.83 * PX, e = under ? -1 : 1; let a = angle - (e * sum) / 2 / r; [...text].forEach((q, i) => { a += (e * wide[i]) / 2 / r; g.save(); g.translate(512 + Math.sin(a) * r, 512 - Math.cos(a) * r); g.rotate(a + (under ? Math.PI : 0)); g.fillText(q, 0, 3); g.restore(); a += (e * wide[i]) / 2 / r; }); };
    const draw = () => {
      const k = g.createRadialGradient(512, 512, 40, 512, 512, 512); k.addColorStop(0, '#fffaf0'); k.addColorStop(0.72, '#ffeccb'); k.addColorStop(1, '#f2cf97'); g.fillStyle = k; g.fillRect(0, 0, 1024, 1024);
      g.strokeStyle = '#c98a1e'; g.lineWidth = 7; g.beginPath(); g.arc(512, 512, 3.38 * PX, 0, TAU); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(512, 512, 3.24 * PX, 0, TAU); g.stroke();
      for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU, long = i % 9 === 0; g.lineWidth = long ? 6 : 3; g.beginPath(); g.moveTo(512 + Math.sin(a) * 3.24 * PX, 512 - Math.cos(a) * 3.24 * PX); g.lineTo(512 + Math.sin(a) * (long ? 2.8 : 3.06) * PX, 512 - Math.cos(a) * (long ? 2.8 : 3.06) * PX); g.stroke(); }
      g.fillStyle = '#7d1226'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 72px "Titan One", "Arial Rounded MT Bold", sans-serif'; round('Cece', 0); round('Svetlana', TAU / 4); round('James', TAU / 2, true); round('Justin', -TAU / 4);
      g.fillStyle = '#c98a1e'; for (let i = 0; i < 4; i++) { const a = (i + 0.5) * TAU / 4, x = 512 + Math.sin(a) * 3.83 * PX, y = 512 - Math.cos(a) * 3.83 * PX; g.beginPath(); for (let j = 0; j < 10; j++) { const b = (j / 10) * TAU + a, r = j % 2 ? 10 : 25; g.lineTo(x + Math.sin(b) * r, y - Math.cos(b) * r); } g.fill(); } map.needsUpdate = true;
    }; draw(); document.fonts?.load('400 40px "Titan One"').then(draw, () => {});
    const face = new THREE.Mesh(dome(new THREE.RingGeometry(0.01, W, 96, 14), 0.1), kit.edge(new THREE.MeshStandardMaterial({ map, roughness: 0.42, envMapIntensity: 0.8 }), 0.5)); seal.add(face);
    // one half of a point: a long, thin leaf with a ridge
    const half = (long, wide, high, e, turn, color) => { const P = [], I = [], n = 12; for (let i = 0; i <= n; i++) { const t = i / n, w = wide * (t < 0.2 ? t / 0.2 : (1 - t) / 0.8); P.push(0, t * long, high * (1 - 0.75 * t), e * w, t * long, 0.02); if (i < n) { const a = i * 2; e > 0 ? I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); q.setIndex(I); q.rotateZ(-turn); return kit.paint(dome(q, 0.12), color); };
    const point = (long, wide, high, turn, a, b) => [half(long, wide, high, -1, turn, a), half(long, wide, high, 1, turn, b)];
    seal.add(kit.solid([kit.piece(dome(kit.ring(W, 0.27, 96, 12), 0.1), '#ffd264'), ...[0, 1, 2, 3].flatMap((i) => [...point(2.35, 0.5, 0.3, (i + 0.5) * TAU / 4, '#ffd98a', '#e0a437'), ...point(3.2, 0.86, 0.34, i * TAU / 4, '#ffd264', '#ffd264')]), kit.piece(kit.at(kit.ball(0.44, 24, 16), [0, 0, 9.45], [0, 0, 0], [1, 1, 0.6]), '#ffd264')], gold));
    seal.add(kit.solid([['#ff4f8e', '#c42260'], ['#ffc93c', '#e09412'], ['#8b4df0', '#5a22b8'], ['#16b8b8', '#0b7f86']].flatMap(([a, b], i) => point(3.02, 0.76, 0.46, i * TAU / 4, a, b)), 'matte'));
  }
  await kit.rest?.();

  // a ribbon: a soft band along a path. path(t) is its middle, side(t) the direction of its width, wide(t) how wide it is, cut: a swallow's tail at the end
  const band = (path, side, width, n, color, { cut = 0, thick = 0.07, m = 10 } = {}) => {
    const P = [], I = [], a = V(), b = V(), t1 = V(), s = V(), q = V(); for (let i = 0; i <= n; i++) { const t = i / n; a.set(...path(t)); t1.set(...path(Math.min(1, t + 0.01))).sub(b.set(...path(Math.max(0, t - 0.01)))).normalize(); s.set(...side(t)).normalize(); q.crossVectors(t1, s).normalize(); const w = width(t) / 2;
      for (let j = 0; j < m; j++) { const e = (j / m) * TAU, u = Math.sign(Math.cos(e)) * Math.pow(Math.abs(Math.cos(e)), 0.7), v = Math.sin(e), z = cut * soft(0.86, 1, t) * Math.abs(u); P.push(a.x + s.x * w * u + q.x * thick * v + t1.x * z, a.y + s.y * w * u + q.y * thick * v + t1.y * z, a.z + s.z * w * u + q.z * thick * v + t1.z * z); if (i < n) { const k = i * m + j, l = i * m + ((j + 1) % m); I.push(k, l, k + m, l, l + m, k + m); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return kit.paint(g, color);
  };
  const RED = '#c4122b', loop = (e) => { const c = V(1.75 * e, 0.42, 0), p = (t) => { const a = t * TAU, k = (1 - Math.cos(a)) / 2, y = Math.sin(a) * (0.42 + 0.5 * k); return [e * 2.9 * Math.pow(k, 0.8), 0.35 * k + y * 0.78, -y * 0.62 + 0.1 * k]; };
    return band(p, () => [0.12 * e, 0.62, 0.78], (t) => mix(0.62, 1.75, soft(0, 0.42, Math.min(t, 1 - t))), 34, (x, y, z, nx, ny, nz) => { const inside = nx * (c.x - x) + ny * (c.y - y) + nz * (c.z - z) > 0; return [RED, (inside ? 0.42 : 1) * mix(0.5, 1.08, soft(0.2, 1.5, Math.abs(x)))]; }); };
  const tail = (e) => band((t) => [e * (0.15 + 1.25 * t + 0.22 * Math.sin(t * 7)), -0.25 - 3.1 * t, 0.12 + 0.28 * Math.sin(t * 6 + e)], (t) => [1, 0.38 * e, 0.42 * Math.sin(t * 6 + 1)], (t) => mix(0.55, 1.2, soft(0, 0.5, t)), 30, (x, y) => [RED, mix(0.55, 1.02, soft(-0.2, -1.4, y)) * (0.92 + 0.12 * Math.sin(y * 4))], { cut: 0.5 });
  await kit.rest?.();
  const bow = new THREE.Group(); bow.add(kit.solid([loop(1), loop(-1), tail(1), tail(-1), kit.piece(kit.bend(kit.rbox(0.86, 1.0, 0.8, 0.34, 3), (x, y, z) => [x * (1 - 0.1 * Math.cos(y * 4)), y, z + 0.03 * Math.sin(x * 9)]), (x, y, z) => [RED, 0.72 + 0.36 * z + 0.15 * y], [0, 0.02, 0.18])], 'cloth')); line.add(bow);
  const tag = giftTag(kit, 'To Justin and Cece, from Svetlana and James'); bow.add(tag, kit.solid(kit.piece(kit.tube([[0.15, -0.3, 0.45], [1.1, -0.75, 0.6], [2.0, -0.62, 0.62], [2.32, -0.85, 0.6]], 0.035, 16, 5), '#ffd98a'), 'toy', { cast: false })); tag.position.set(2.32, -0.72, 0.6); tag.rotation.z = -0.1;

  await kit.rest?.();
  // ---- frames for the photos: white lacquer or light wood, a little gold loop on top. The place where they hang is the loop
  const rect = (s, w, h, r) => { s.moveTo(r - w / 2, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, r - h / 2); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(r - w / 2, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, r - h / 2); s.quadraticCurveTo(-w / 2, -h / 2, r - w / 2, -h / 2); };
  const load = new THREE.TextureLoader(), blankMap = kit.texture(kit.canvas(4, 4, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); })), waits = [], photos = [], B = 0.055;
  const framed = (name) => {
    const ratio = PICTURES[name], w = Math.sqrt(ratio), h = 1 / w, y0 = -h / 2 - B - 0.05, g = new THREE.Group(), wood = WOOD[name];
    const rim = kit.cut((s) => { rect(s, w + 2 * B, h + 2 * B, 0.13); const q = new THREE.Path(); rect(q, w - 0.02, h - 0.02, 0.06); s.holes.push(q); }, 0.08, 0.018, 6);
    g.add(kit.solid([kit.piece(rim, (x, y, z, nx, ny, nz) => { const inner = Math.abs(x) < w / 2 + 0.01 && Math.abs(y) < h / 2 + 0.01; return wood ? [(x * 7 + y * 3) % 1 > 0.5 ? '#d9a468' : '#cf9658', (inner ? 0.6 : 0.95) + 0.12 * ny] : ['#fbfcff', (inner ? 0.74 : 1.0) + 0.08 * ny]; }, [0, y0, 0]), kit.piece(kit.rbox(w + 0.03, h + 0.03, 0.04, 0.01, 1), wood ? '#a87440' : '#dcd9d4', [0, y0, -0.035])], wood ? 'toy' : 'gloss', { cast: false }));
    const s = new THREE.Shape(); rect(s, w, h, 0.05); const pic = new THREE.ShapeGeometry(s, 4), p = pic.attributes.position, uv = pic.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); kit.paint(pic, (x, y) => ['#ffffff', 0.98 - 0.1 * (x / w - y / h + 0.5)]);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, color: '#33281f', map: blankMap }); waits.push(load.loadAsync(new URL(`./art/${name}.webp`, import.meta.url).href).then(async (t) => { await t.image.decode?.().catch(() => {}); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; mat.map = t; mat.color.set('#ffffff'); stage.renderer.initTexture(t); }).catch(() => {}));
    const picture = new THREE.Mesh(pic, mat); picture.position.set(0, y0, 0.012); g.add(picture); photos.push({ name, root: g, picture, ratio, w, h }); return { g, tall: h + 2 * B };
  };
  // the two trips that are still to come: an empty place, only dots and a plus
  await kit.rest?.();
  const blank = (() => { const w = 0.98, r = 0.16, L = [], y0 = -w / 2 - 0.09, c = new THREE.Shape(); rect(c, w, w, r); const pts = c.getSpacedPoints(26); pts.slice(0, 26).forEach((p, i) => { const q = pts[(i + 1) % 26]; L.push(kit.piece(kit.pill(0.021, 0.055, 6, 2), '#fff1d2', [p.x, p.y + y0, 0], [0, 0, Math.atan2(q.y - p.y, q.x - p.x) - Math.PI / 2])); }); L.push(kit.piece(kit.pill(0.03, 0.2, 8, 3), '#ffffff', [0, y0, 0]), kit.piece(kit.pill(0.03, 0.2, 8, 3), '#ffffff', [0, y0, 0], [0, 0, Math.PI / 2])); return kit.join(L); })();
  await kit.rest?.();
  const pane = (() => { const s = new THREE.Shape(); rect(s, 0.98, 0.98, 0.16); return new THREE.ShapeGeometry(s, 5).translate(0, -0.58, -0.01); })(), paneMat = new THREE.MeshBasicMaterial({ color: '#cfe8d6', transparent: true, opacity: 0.13, depthWrite: false }), blankMat = kit.lights(blank, 0.95).material;
  const empty = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(blank, blankMat), new THREE.Mesh(pane, paneMat)); return { g, tall: 1.05 }; };

  await kit.rest?.();
  // ---- glass balls, wooden stars, loops and golden threads: one mesh for each kind
  const many = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; for (let i = 0; i < n; i++) m.setColorAt(i, C.set('#fff')); root.add(m); return m; };
  await kit.rest?.();
  const balls = many(kit.paint(kit.ball(0.5, 24, 16), '#ffffff').translate(0, -0.56, 0), glass, 8), stars = many(kit.join([kit.piece(kit.star(5, 0.55, 0.28, 0.1, 0.04), (x, y, z, nx, ny, nz) => ['#b9783a', 0.8 + 0.2 * nz + 0.1 * ny]), kit.piece(kit.star(5, 0.36, 0.18, 0.1, 0.03), '#f0c68e', [0, 0, 0.07]), kit.piece(kit.ball(0.085, 10, 8), '#d3122a', [0, 0, 0.16], [0, 0, 0], [1, 1, 0.6])]).translate(0, -0.56, 0), kit.finish('matte'), 6);
  await kit.rest?.();
  const loops = many(kit.join([kit.piece(kit.lathe([[0.1, -0.05], [0.1, 0.03], [0.08, 0.05], [0, 0.055]], 14), '#ffc65a', [0, -0.045, 0]), kit.piece(kit.ring(0.05, 0.016, 14, 5), '#ffc65a', [0, 0.045, 0])]), gold, 24), threads = many(kit.paint(new THREE.CylinderGeometry(0.055, 0.055, 1, 5).translate(0, -0.5, 0), '#ffce74'), kit.lights(blank, 0.8).material, 24);

  await kit.rest?.();
  // ---- put it all together for this screen
  let hung = [], clear = []; const covers = (x, y, more = 0) => clear.some((q) => Math.abs(x - q[0]) < q[2] + more && Math.abs(y - q[1]) < q[3] + more); const kept = {}, stems = [], bulbs = []; for (const id of [...Object.keys(PICTURES), 'plus0', 'plus1']) { const o = (kept[id] = PICTURES[id] ? framed(id) : empty()); o.g.matrixAutoUpdate = false; root.add(o.g); }
  const branch = (b, seed) => {                                                                             // a stem through the points, twigs left and right of it like a feather, tufts of needles along all of them
    const r = kit.dice(seed), curve = new THREE.CatmullRomCurve3(b.pts.map((p) => spot(...p))), len = curve.getLength(), to = b.back ? far : near, step = b.back ? 2.3 : 1.55, list = [], dir = V(), side = V(), face = V(0, -0.5, 0.87);
    const put = (p, d, s, when) => { if (p.z > 1.8) { const [x, y] = seen(p.clone().addScaledVector(d, 1.2)); if (covers(x, y)) return; } list.push({ p: p.clone(), d: d.clone(), s, when }); };
    for (let s = 0; s < len; s += step) { const t = s / len; put(curve.getPointAt(t), curve.getTangentAt(t), mix(1.08, 0.86, t), t); if (!b.back) { const p = curve.getPointAt(t); stems.push({ p, at: seen(p) }); } }
    for (let s = 2.2, e = 1; s < len - 1.5; s += (b.back ? 3.9 : 2.7) * (0.8 + 0.4 * r()), e = -e) { const t = s / len, p = curve.getPointAt(t), tan = curve.getTangentAt(t), L = b.twig * (1 - 0.6 * t) * (0.72 + 0.5 * r()); side.crossVectors(face, tan).normalize(); dir.copy(tan).multiplyScalar(0.62).addScaledVector(side, e * 0.85).normalize();
      for (let q = 0.6; q < L; q += step) { p.addScaledVector(dir, step); dir.y -= 0.05; dir.addScaledVector(tan, 0.05).normalize(); put(p, dir, mix(0.98, 0.76, q / L), t + 0.12 * (q / L)); } }
    const each = b.back ? 4 : 3; list.forEach((o, i) => { if (i % each === 1) { const a = r() * TAU, p = o.p.clone().add(V(Math.cos(a) * 1.1, Math.sin(a) * 1.0, b.back ? 0.6 : 1.3)), [x, y] = seen(p); if (x > -0.05 && x < 1.05 && y > -0.05 && y < 1 && !(covers(x, y, 0.012) && p.z > -8) && !bulbs.some((l) => Math.hypot((l.x - x) * F.A, l.y - y) < (F.tall ? 0.024 : 0.036))) bulbs.push({ x, y, p, back: b.back, k: soft(0.86, 0.62, y) * 0.75 + 0.25, r: r() }); } });
    return { b, list, to, r };
  };
  const plant = ({ b, list, to, r }) => {
    const more = to.geometry.attributes.aMore; for (const o of list) { if (to.count >= to.instanceMatrix.count) return; const i = to.count++; O.position.copy(o.p); O.quaternion.setFromUnitVectors(Y, o.d); O.rotateY(r() * TAU); O.scale.setScalar(b.back ? o.s * 1.2 : o.s); O.updateMatrix(); to.setMatrixAt(i, O.matrix);
      let w = 0; for (const l of bulbs) { const d = l.p.distanceToSquared(o.p); if (d < 20) w = Math.max(w, l.k * (1 - d / 20)); } const g = b.lit * (0.8 + 0.4 * r()); C.set(b.back ? '#1c5a44' : r() < 0.3 ? '#35864c' : '#1f764a').multiplyScalar(g); const lum = C.g * w; C.r += lum * 1.0; C.g += lum * 0.32; C.b *= 1 - 0.3 * w; to.setColorAt(i, C); more.setXYZW(i, 0.4 + 0.34 * clamp(o.when), b.back ? 0.15 : (r() < 0.45 ? 0.95 : 0.12), b.lit, r() * TAU);
      if (!b.back && r() < 0.1 && Math.abs(o.d.y) < 0.5 && snow.count < 70) { O.rotation.set(0, 0, Math.atan2(o.d.y, o.d.x)); O.position.y += 0.62; O.position.z += 0.55; O.scale.setScalar(0.62 + r() * 0.4); O.updateMatrix(); snow.setMatrixAt(snow.count++, O.matrix); } }
  };
  function layout(shot = shots.whole) {
    look(shot); const K = F.tall ? 'tall' : 'land', r = kit.dice(77); near.count = far.count = snow.count = balls.count = stars.count = loops.count = threads.count = 0; stems.length = bulbs.length = 0;
    clear = HANG[K].filter((q) => PICTURES[q[0]] || q[0] === 'plus').map(([what, x, y, part]) => { const w = Math.sqrt(PICTURES[what] || 1) / 2 + 0.03, u = part * unit(); return [x, y, (w * u) / F.A, (0.25 / (w - 0.03) + 0.03) * u]; });
    clear.push([0.525, F.tall ? 0.14 : 0.105, F.tall ? 0.1 : 0.055, 0.07]);                          // the bow and its tag
    const all = BRANCHES[K].map((b, i) => branch(b, 40 + i * 7)); all.forEach(plant); for (const m of [near, far]) { m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.geometry.attributes.aMore.needsUpdate = true; }
    snow.instanceMatrix.needsUpdate = true;
    // lights on the branches, and far behind them the round ones
    let n = 0; const lamp = (p, size, kind, color, k, beat = 0) => { if (n >= LAMPS) return; lampAt.setXYZW(n, p.x, p.y, p.z, size); C.set(color).multiplyScalar(k); lampTint.setXYZW(n, C.r, C.g, C.b, kind); lampLife.setXYZ(n, r(), 0.5 + r() * 1.3, beat); n++; };
    for (let i = 0; i < 64; i++) { const x = ((i * 0.618034) % 1) * 1.1 - 0.05, y = r() * 0.98, z = -34 - r() * 40, c = r(), low = soft(0.6, 0.8, y); lamp(spot(x, y, z), wide(F.tall ? 0.03 + 0.045 * r() : 0.028 + 0.04 * r(), z), 1, c < 0.55 ? '#ff9c3a' : c < 0.76 ? '#ff3526' : '#ffd49a', (0.12 + 0.3 * r()) * (1 - 0.8 * low)); }
    lamp(V(0, -9, -13), 24, 2, '#ff9a4a', 0.075); for (let i = 0; i < 26; i++) { const z = -9 + r() * 11; lamp(spot(r(), r() * 0.72, z), wide(0.006 + 0.007 * r(), z), 3, '#ffd28a', 0.35 + 0.5 * r()); }
    for (const l of bulbs) lamp(l.p, l.back ? 2.6 : 3.3, 0, l.r < 0.8 ? '#ffc168' : '#ffdf9e', (l.back ? 0.55 : 1) * l.k, l.r > 0.7 ? 0.35 : 0); quad.instanceCount = n; lampAt.needsUpdate = lampTint.needsUpdate = lampLife.needsUpdate = true;
    // soft branches in front
    FRONT[K].forEach(([x, y, z, w, a, k], i) => { O.position.copy(spot(x, y, z)); O.rotation.set(0, 0, a); O.scale.setScalar(wide(F.tall ? w : w * 0.9, z)); O.updateMatrix(); front.setMatrixAt(i, O.matrix); front.setColorAt(i, C.setRGB(k, k, k)); }); front.count = FRONT[K].length; front.instanceMatrix.needsUpdate = front.instanceColor.needsUpdate = true;
    // cord and bow
    const up = stems.filter((s) => Math.abs(s.p.x) < 1.6 && s.p.y > 3).sort((a, b) => a.p.y - b.p.y)[0]; cord.scale.y = line.userData.L = (up ? up.p.y : 9) - line.position.y; bow.position.set(0, Math.min(line.userData.L * 0.62, 5), 0.12);
    // everything that hangs: straight under the next branch above it
    for (const k in kept) kept[k].g.visible = false; let e = 0; hung = HANG[K].map(([what, x, y, part, color, deep, from], i) => {
      const o = { what, r: r(), i }; if (PICTURES[what] || what === 'plus') { const id = what === 'plus' ? 'plus' + e++ : what; o.body = kept[id]; o.body.g.visible = true; } else { o.mesh = what === 'ball' ? balls : stars; o.n = o.mesh.count++; o.mesh.setColorAt(o.n, C.set(color || '#ffffff')); }
      const high = (o.body?.tall || 1.1) * part * unit(), top = y - high / 2, s = stems.filter((s) => Math.abs(s.at[0] - x) < 0.035 && s.at[1] < top - 0.012).sort((a, b) => b.at[1] - Math.abs(b.at[0] - x) * 2 - a.at[1] + Math.abs(a.at[0] - x) * 2)[0]; const z = deep ?? (o.body ? 5.6 : null); o.at = from != null ? spot(x, from, z) : !s ? spot(x, -0.1, z ?? 2) : z == null ? s.p.clone().add(V(0, -0.1, 0.5)) : spot(s.at[0], s.at[1] + 0.004, z); o.s = wide(part, o.at.z); const q = seen(o.at), p = spot(q[0], y, o.at.z); o.L = Math.max(0.4, o.at.y - p.y - ((o.body?.tall || 1.1) / 2 + 0.05) * o.s); o.when = 0.55 + 0.25 * o.r; threads.count++; loops.count++; return o; });
    for (const m of [balls, stars]) m.instanceColor.needsUpdate = true;
  }

  const M = new THREE.Matrix4(), T = new THREE.Matrix4(); let k = 0;
  function sway(t) {
    for (const o of hung) { const a = pop((k - o.when) / 0.2), body = PICTURES[o.what] || o.what === 'plus', turn = o.what === 'star' ? 0.5 : body ? 0.13 : 0; O.position.copy(o.at); O.rotation.set(0, turn * Math.sin(t * (0.5 + 0.3 * o.r) + o.r * 20), 0.022 * Math.sin(t * (0.8 + 0.4 * o.r) + o.r * 9) + (1 - clamp((k - o.when) / 0.2)) * 0.3); O.scale.setScalar(1); O.updateMatrix(); M.copy(O.matrix);
      T.copy(M).scale(V(1, o.L * clamp(a), 1)); threads.setMatrixAt(o.i, T); M.multiply(T.makeTranslation(0, -o.L * clamp(a), 0)); const s = Math.max(0.0001, o.s * a); T.copy(M).scale(V(s, s, s)); if (o.body) o.body.g.matrix.copy(T); else o.mesh.setMatrixAt(o.n, T); loops.setMatrixAt(o.i, T); }
    for (const m of [threads, loops, balls, stars]) m.instanceMatrix.needsUpdate = true;
  }
  // one picture in any size, arranged for that size, returned as a canvas: what the last shot looks like on a standing picture
  const photo = (w, h) => { const keep = [stage.width, stage.height], shot = { ...shots.whole, land: null }; stage.size(w, h); layout(shot); sway(U.time.value); stage.size(...keep); const c = stage.photo(w, h, shot); layout(); sway(U.time.value); return c; };
  layout();
  return {
    root, shots, photos, photo, ready: Promise.all(waits),
    // 0: nothing is there. Up to 1 it grows: cap, cord and bow (to 0.35), branches (0.4 to 0.9), lights (0.5 to 1), photos (0.55 to 1)
    show(v) { const was = k; k = clamp(v); root.visible = k > 0; if (k > 0 && was <= 0 && Math.abs(stage.aspect / F.A - 1) > 0.01) layout(); U.show.value = k; const a = pop(k / 0.12), b = pop((k - 0.14) / 0.2); crown.scale.setScalar(Math.max(0.001, a * BIG)); line.visible = k > 0.06; cord.geometry.setDrawRange(0, 48 * Math.round(96 * soft(0.06, 0.4, k))); bow.scale.setScalar(Math.max(0.001, b)); },
    update(dt, t, beat) { if (k <= 0) return; if (Math.abs(stage.aspect / F.A - 1) > 0.08) layout(); U.time.value = t; U.beat.value = beat?.level || 0; U.words.value = soft(0.5, 0.95, stage.camera.position.z / F.p.z) * soft(0.2, 0.6, k); U.low.value = F.tall ? 0.29 : 0.33; tag.rotation.z = -0.1 + 0.05 * Math.sin(t * 1.1); snow.visible = k > 0.8; sway(t); },
    get now() { return { near: near.count, far: far.count, lamps: quad.instanceCount, snow: snow.count, k }; },
  };
}

// a paper tag with a hole at the top (that is where its middle is), written in Titan One
export function giftTag(kit, text) {
  const { THREE } = kit, w = 3.0, h = 3.9, W = 384, H = 500, rows = text.split(/,\s*/).flatMap((part, i, all) => { const m = part.match(/^(to|from)\s+(.*)$/i), end = i < all.length - 1 ? ',' : ''; return m ? [[m[1], 0.62], ...(m[2] + end).split(/\s+(?=and )/).map((s) => [s, 1])] : [[part + end, 1]]; });
  const c = kit.canvas(W, H, () => {}), g = c.getContext('2d'), map = kit.texture(c), draw = () => {
    g.fillStyle = '#fff0d4'; g.fillRect(0, 0, W, H); g.strokeStyle = '#c8152d'; g.lineWidth = 5; g.setLineDash([13, 10]); g.lineCap = 'round'; g.beginPath(); g.moveTo(98, 24); g.lineTo(W - 98, 24); g.lineTo(W - 24, 104); g.lineTo(W - 24, H - 24); g.lineTo(24, H - 24); g.lineTo(24, 104); g.closePath(); g.stroke(); g.setLineDash([]);
    g.textAlign = 'center'; g.textBaseline = 'middle'; const big = 54, sum = rows.reduce((a, r) => a + r[1] * big * 1.08 + 4, 0); let y = 288 - sum / 2; for (const [s, k] of rows) { y += (k * big * 1.08 + 4) / 2; g.font = `400 ${big * k}px "Titan One", "Arial Rounded MT Bold", sans-serif`; const fit = Math.min(1, (W - 70) / g.measureText(s).width); g.font = `400 ${big * k * fit}px "Titan One", "Arial Rounded MT Bold", sans-serif`; g.fillStyle = k < 1 ? '#1d7a4a' : '#b3122a'; g.fillText(s, W / 2, y); y += (k * big * 1.08 + 4) / 2; } map.needsUpdate = true;
  }; draw(); document.fonts?.load('400 40px "Titan One"').then(draw, () => {});
  const shape = kit.cut((s) => { const a = w / 2, b = h, r = 0.14; s.moveTo(-0.72, 0.42); s.lineTo(0.72, 0.42); s.lineTo(a, -0.32); s.lineTo(a, r - b + 0.42); s.quadraticCurveTo(a, 0.42 - b, a - r, 0.42 - b); s.lineTo(r - a, 0.42 - b); s.quadraticCurveTo(-a, 0.42 - b, -a, r - b + 0.42); s.lineTo(-a, -0.32); s.closePath(); const q = new THREE.Path(); q.absarc(0, 0, 0.17, 0, TAU, true); s.holes.push(q); }, 0.05, 0.015, 8);
  const p = shape.attributes.position, uv = shape.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, (p.getY(i) - 0.42) / h + 1);
  const m = new THREE.Mesh(shape, kit.edge(new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), 0.6)); m.receiveShadow = true; return m;
}
