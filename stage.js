// The stage: one renderer, one scene, one camera, the light and the sky. Everything else hangs in here.
// Units: a toy is about 1.1 tall. The four stand near (0, 0, 0), on top of a little planet of radius 9 whose middle is (0, -9, 0). You look from +z; x goes to the right, which is where the trip goes.
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
export const R = 9, STEP = 2.7;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// what each shot has to hold: the point it looks at, the side it looks from, and the width and height that must fit on any screen.
// up moves the picture up (part of the screen height) to leave room underneath. land: other numbers for a lying screen
export const SHOTS = {
  title: { at: [0, 1.55, 0], from: [0, 0.14, 1], w: 4.5, h: 6.4, up: 0.03, land: { at: [0, 1.75, 0], h: 6.5, up: 0.05 } },
  play: { at: [0.1, 1.25, 0], from: [0, 0.3, 1], w: 4.6, h: 7.0, up: 0.05, land: { at: [0.6, 1.35, 0], h: 5.0, up: 0.03 } },
  meet: { at: [0.12, 0.8, 0], from: [0, 0.16, 1], w: 4.3, h: 4.2, up: 0.05, land: { h: 3.4 } },
  near: { at: [0, 0.8, 0], from: [0, 0.16, 1], w: 3.0, h: 3.6, up: 0.04, land: { h: 3.0 } },
  high: { at: [0, 2.4, 0], from: [0, 0.12, 1], w: 5.6, h: 8.5, up: 0.02, land: { h: 6.6 } },
  ball: { at: [0, -9, 0], from: [0, 0.1, 1], w: 30, h: 40, up: 0.04, land: { h: 32 } },
};

// the light of every place. sky: top, middle, low (behind the planet's edge). key: colour, strength, where it comes from. fill: from above, from below, strength. rim: light edge on everything.
// disc: a sun or a moon [x, y, size, glow] in screen heights from the middle, with its colour. stars 0..1. hall: how much the things around are mirrored
export const MOODS = {
  title: { top: '#0a0430', mid: '#3a1079', low: '#ff4f9a', key: ['#ffe3f4', 2.1, [-3.5, 6, 6]], fill: ['#8a6bff', '#ff4fa0', 1.15], rim: ['#5ce8ff', 0.85], stars: 1, disc: [0, 0, 0, 0], sun: '#ffffff', hall: 0.7 },
  vegas: { top: '#07022a', mid: '#4a1192', low: '#ff3f8e', key: ['#ffd8f0', 1.9, [-3.5, 6, 6]], fill: ['#7f63ff', '#ff3d95', 1.15], rim: ['#4fe3ff', 1.0], stars: 0.9, disc: [0, 0, 0, 0], sun: '#ffffff', hall: 0.7 },
  sea: { top: '#1c8fe6', mid: '#74d3f5', low: '#fff1cf', key: ['#fff2d8', 3.0, [-4, 7, 5]], fill: ['#bfe9ff', '#5fd6d0', 1.25], rim: ['#ffffff', 0.55], stars: 0, disc: [-0.16, 0.34, 0.045, 0.5], sun: '#fffbe6', hall: 1 },
  moon: { top: '#030a26', mid: '#123063', low: '#4f86b8', key: ['#cfe2ff', 1.7, [2.5, 7, 4]], fill: ['#5a86d8', '#21406e', 1.1], rim: ['#bfe0ff', 1.0], stars: 1, disc: [0.02, 0.27, 0.062, 0.75], sun: '#fffdf0', hall: 0.7 },
  mexico: { top: '#2f7fd0', mid: '#ffb36b', low: '#ffe2a6', key: ['#ffe0b0', 3.0, [-5, 5.5, 5]], fill: ['#ffd9b8', '#ff8a5c', 1.2], rim: ['#ffe9c4', 0.6], stars: 0, disc: [0, 0, 0, 0], sun: '#fff4d0', hall: 0.95 },
  dusk: { top: '#120a3a', mid: '#5b3aa8', low: '#e58ad0', key: ['#ffd2b0', 1.8, [-3, 6, 6]], fill: ['#8f7bff', '#b25ad0', 1.1], rim: ['#d9a6ff', 1.0], stars: 0.6, disc: [0, 0, 0, 0], sun: '#ffffff', hall: 0.7 },
  gray: { top: '#a9aeb5', mid: '#c9cdd2', low: '#eceef0', key: ['#ffffff', 2.6, [-3.5, 7, 5]], fill: ['#ffffff', '#b9bdc2', 1.3], rim: ['#ffffff', 0.15], stars: 0, disc: [0, 0, 0, 0], sun: '#ffffff', hall: 0.6 },
  plan: { top: '#0b3a94', mid: '#1553b8', low: '#4f8cec', key: ['#ffffff', 2.3, [-3.5, 7, 5]], fill: ['#cfe0ff', '#3a74dc', 1.35], rim: ['#d8e8ff', 0.7], stars: 0, disc: [0, 0, 0, 0], sun: '#ffffff', hall: 0.7 },
  tree: { top: '#03140f', mid: '#0a2c20', low: '#2b1a10', key: ['#ffe2b8', 2.7, [-5, 6, 8]], fill: ['#ffcf9a', '#3a5a44', 1.0], rim: ['#ffc98a', 0.9], stars: 0, disc: [0, 0, 0, 0], sun: '#ffffff', hall: 0.9 },
};

export const three = import(THREE_URL); three.catch(() => {});
export async function makeStage(canvas, { dpr = 0, still = false } = {}) {
  const THREE = await three, phone = matchMedia('(pointer: coarse)').matches;
  // colours stay as bright as they were chosen; only the brightest spots bend softly into white (Khronos neutral)
  const chunk = 'tonemapping_pars_fragment', was = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  THREE.ShaderChunk[chunk] = THREE.ShaderChunk[chunk].replace(was, 'vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; float x = min( color.r, min( color.g, color.b ) ), o = x < 0.08 ? x - 6.25 * x * x : 0.04; color -= o; float p = max( color.r, max( color.g, color.b ) ); if ( p < 0.76 ) return color; float d = 0.24, n = 1.0 - d * d / ( p + d - 0.76 ); color *= n / p; float g = 1.0 - 1.0 / ( 0.15 * ( p - n ) + 1.0 ); return mix( color, vec3( n ), g ); }');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: still });
  renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.1, 600);

  // ---- the sky: a picture behind everything, painted in screen heights, so it looks the same on every screen
  const C = (c) => new THREE.Color(c), U = { top: { value: C(0) }, mid: { value: C(0) }, low: { value: C(0) }, sun: { value: C(0) }, disc: { value: new THREE.Vector4() }, stars: { value: 0 }, size: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, pan: { value: 0 }, line: { value: 0.36 }, white: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new THREE.ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 p; void main() { p = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `varying vec2 p; uniform vec3 top, mid, low, sun; uniform vec4 disc; uniform float stars, time, pan, line, white; uniform vec2 size;
      float h(vec2 q) { q = fract(q * vec2(123.34, 345.45)); q += dot(q, q + 34.345); return fract(q.x * q.y); }
      void main() { float a = size.x / size.y, y = p.y; vec2 q = vec2((p.x - 0.5) * a, p.y - 0.5);
        float t = clamp((y - line) / (1.0 - line), 0.0, 1.0); vec3 c = mix(low, mid, smoothstep(0.0, 0.42, t)); c = mix(c, top, smoothstep(0.3, 1.0, t));
        c += low * 0.16 * exp(-dot(q - vec2(0.0, line - 0.5), q - vec2(0.0, line - 0.5)) * 9.0);
        if (disc.z > 0.0) { float d = length(q - disc.xy); c += mix(sun, low, 0.45) * disc.w * (0.30 * exp(-max(d - disc.z, 0.0) * 7.0) + 0.36 * exp(-max(d - disc.z, 0.0) * 30.0)); c = mix(c, sun, smoothstep(disc.z, disc.z - 2.5 / size.y, d)); }
        if (stars > 0.0) { vec2 g = vec2(q.x + pan, q.y) * 26.0, i = floor(g), f = fract(g) - 0.5; float n = h(i); vec2 o = vec2(h(i + 7.1), h(i + 3.7)) - 0.5; float s = step(0.62, n) * smoothstep(0.075 * n, 0.0, length(f - o * 0.8)); c += vec3(1.0, 0.96, 0.9) * s * stars * smoothstep(0.05, 0.5, t) * (0.65 + 0.35 * sin(time * (1.0 + n * 2.0) + n * 40.0)); }
        c += (h(gl_FragCoord.xy + fract(time)) - 0.5) / 255.0; gl_FragColor = vec4(mix(c, vec3(1.0), white), 1.0); #include <colorspace_fragment>
      }`.replace('#include <colorspace_fragment>', 'gl_FragColor = linearToOutputTexel(gl_FragColor);') }));
  sky.frustumCulled = false; sky.renderOrder = -1000; scene.add(sky);

  // ---- what shiny things mirror: a bright softbox room
  const hall = () => {
    const s = new THREE.Scene(); s.background = C('#59607a'); const slab = (c, k, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
    slab('#ffffff', 7, 0, 8, 2, 7, 0.3, 4); slab('#fff1dd', 3.4, -8, 4, 5, 0.3, 6, 5); slab('#e3f0ff', 2.2, 8, 3, 5, 0.3, 5, 4); slab('#ffffff', 1.6, 0, 3, -9, 12, 3, 0.3); slab('#3d4152', 1, 0, -5, 0, 20, 0.3, 20);
    const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.03).texture; g.dispose(); return t;
  };
  scene.environment = hall(); const again = []; canvas.addEventListener('webglcontextrestored', () => { scene.environment = hall(); for (const f of again) f(); });

  // ---- the light
  const key = new THREE.DirectionalLight(0xffffff, 2), fill = new THREE.HemisphereLight(0xffffff, 0x888888, 1), back = new THREE.DirectionalLight(0xffffff, 1);
  key.castShadow = true; key.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -5, near: 1, far: 26 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 5;
  back.position.set(1.5, 4.5, -7); scene.add(key, key.target, fill, back, back.target);
  const rim = { value: C(0xffffff) }, now = {}, V3 = (a) => new THREE.Vector3(...a);
  const read = (m) => { const k = V3(m.key[2]).normalize().multiplyScalar(12); return { c: { top: C(m.top), mid: C(m.mid), low: C(m.low), sun: C(m.sun), key: C(m.key[0]), up: C(m.fill[0]), down: C(m.fill[1]), rim: C(m.rim[0]) }, n: { key: m.key[1], kx: k.x, ky: k.y, kz: k.z, fill: m.fill[2], rim: m.rim[1], stars: m.stars, dx: m.disc[0], dy: m.disc[1], ds: m.disc[2], dg: m.disc[3], hall: m.hall } }; };
  let want = read(MOODS.title), from = null, mt = 1, md = 1, moodName = 'title'; now.c = Object.fromEntries(Object.entries(want.c).map(([k, v]) => [k, v.clone()])); now.n = { ...want.n };
  const mood = (m, sec = 1.2) => { from = { c: Object.fromEntries(Object.entries(now.c).map(([k, v]) => [k, v.clone()])), n: { ...now.n } }; want = read(typeof m === 'string' ? MOODS[m] : m); moodName = typeof m === 'string' ? m : 'custom'; mt = sec <= 0 ? 1 : 0; md = Math.max(sec, 0.001); if (sec <= 0) shine(0); };
  function shine(dt) {
    if (mt < 1 || dt === 0) { mt = Math.min(1, mt + dt / md); const k = dt === 0 && mt >= 1 ? 1 : mt * mt * (3 - 2 * mt), f = from || want; for (const q in now.c) now.c[q].lerpColors(f.c[q], want.c[q], k); for (const q in now.n) now.n[q] = mix(f.n[q], want.n[q], k); }
    const c = now.c, n = now.n; U.top.value.copy(c.top); U.mid.value.copy(c.mid); U.low.value.copy(c.low); U.sun.value.copy(c.sun); U.disc.value.set(n.dx, n.dy, n.ds, n.dg); U.stars.value = n.stars; U.time.value = clock;
    key.color.copy(c.key); key.intensity = n.key; key.position.set(n.kx, n.ky, n.kz); fill.color.copy(c.up); fill.groundColor.copy(c.down); fill.intensity = n.fill; back.color.copy(c.rim); back.intensity = n.rim * 1.6; rim.value.copy(c.rim).multiplyScalar(n.rim);
    if (scene.userData.hall !== n.hall) { scene.userData.hall = n.hall; if (!mats) refresh(); for (const m of mats) m.envMapIntensity = m.userData.env * n.hall * 0.55; }
  }
  let mats = null; const refresh = () => { mats = new Set(); scene.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) if ('envMapIntensity' in m) { m.userData.env ??= m.envMapIntensity; mats.add(m); } }); scene.userData.hall = -1; };

  // ---- the camera
  let W = 1, H = 1, A = 1;
  function frame(name) {
    const s0 = typeof name === 'string' ? SHOTS[name] : name; if (s0.p) return { p: V3(s0.p), l: V3(s0.l), fov: s0.fov, up: s0.up || 0 };      // a fixed camera
    const s = A >= 1.05 && s0.land ? { ...s0, ...s0.land } : s0, fov = s.fov ?? (A < 0.8 ? 40 : A < 1.3 ? mix(40, 30, (A - 0.8) / 0.5) : 30), T = Math.tan((fov * Math.PI) / 360);
    const d = Math.max(s.h / 2 / T, s.w / 2 / (T * A)), dir = V3(s.from).normalize(), at = V3(s.at); return { p: at.clone().addScaledVector(dir, d), l: at, fov, up: s.up || 0 };
  }
  const cam = { a: null, b: null, t: 1, d: 1, name: '', p: new THREE.Vector3(), l: new THREE.Vector3(), fov: 40, up: 0, sway: 1, mx: 0, my: 0, sx: 0, sy: 0, shake: 0, kick: 0, lift: 0 };      // kick: a short push in. lift: the picture follows a jump a little
  function go(name, sec = 1.2) { cam.a = { p: cam.p.clone(), l: cam.l.clone(), fov: cam.fov, up: cam.up }; cam.b = name; cam.t = sec <= 0 ? 1 : 0; cam.d = Math.max(sec, 0.001); cam.name = typeof name === 'string' ? name : 'custom'; }
  let clock = 0;
  function moveCamera(dt) {
    if (!cam.b) return; cam.t = Math.min(1, cam.t + dt / cam.d); const to = frame(cam.b), k = ease(cam.t), a = cam.a; cam.p.lerpVectors(a.p, to.p, k); cam.l.lerpVectors(a.l, to.l, k); cam.fov = mix(a.fov, to.fov, k); cam.up = mix(a.up, to.up, k);
    const s = 1 - Math.exp(-dt * 3); cam.sx += (cam.mx - cam.sx) * s; cam.sy += (cam.my - cam.sy) * s; cam.shake *= Math.exp(-dt * 7); cam.kick *= Math.exp(-dt * 5);
    const far = cam.p.distanceTo(cam.l), g = cam.sway * far * 0.012, r = () => (Math.random() - 0.5) * cam.shake; camera.up.set(0, 1, 0);
    camera.position.set(cam.p.x + (Math.sin(clock * 0.43) * 0.5 + cam.sx * 2.4) * g + r(), cam.p.y + cam.lift + (Math.sin(clock * 0.31 + 1) * 0.35 - cam.sy * 1.5) * g + r(), cam.p.z).lerp(cam.l, cam.kick);
    camera.lookAt(cam.l.x, cam.l.y + cam.lift, cam.l.z); camera.fov = cam.fov; camera.setViewOffset(W, H, 0, cam.up * H, W, H); camera.updateProjectionMatrix();
  }

  const jobs = []; let ratio = dpr || Math.min(devicePixelRatio || 1, phone ? 2 : 1.75);
  const stage = {
    THREE, renderer, scene, camera, phone, sky: U, keyLight: key, cam, go, frame, mood, refresh, rim, get moodName() { return moodName; },
    get aspect() { return A; }, get tall() { return A < 1; }, get width() { return W; }, get height() { return H; }, get time() { return clock; },
    add(fn) { jobs.push(fn); return fn; }, back(fn) { again.push(fn); },
    size(w, h) { W = w; H = h; A = w / h; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = A; U.size.value.set(w, h); },
    ratio(v) { ratio = v; stage.size(W, H); }, get dpr() { return ratio; },
    step(dt) { clock += dt; for (const j of jobs) j(dt, clock); shine(dt); moveCamera(dt); },
    draw() { renderer.render(scene, camera); },
    // one picture in any size and with its own camera, returned as a canvas. The stage stays as it was
    photo(w, h, shot) {
      const keep = [W, H, ratio]; ratio = 1; stage.size(w, h); const f = shot.p ? { p: V3(shot.p), l: V3(shot.l), fov: shot.fov, up: 0 } : frame(shot); camera.position.copy(f.p); camera.up.set(0, 1, 0); camera.lookAt(f.l); camera.fov = f.fov; camera.setViewOffset(w, h, 0, f.up * h, w, h); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); renderer.render(scene, camera);
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0, w, h); ratio = keep[2]; stage.size(keep[0], keep[1]); moveCamera(0); return c;
    },
  };
  return stage;
}
