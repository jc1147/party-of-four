// The little planet. The trip is one long line around it: s is how far along you are, and it is wound around the ball like a thread.
// Nothing here turns by hand: planet.focus says which s is on top, everything else follows. What is behind the edge is not drawn.
//   planet.add(object, s, z, h)      stands at s, z in front (+) or behind (-) of the line, h above the ground. Its own y axis points away from the planet
import { R } from './stage.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const GROUND = { festival: 0, sea: 1, sand: 2, plaza: 3, gray: 4, plan: 5 };

export function makePlanet(stage) {
  const { THREE } = stage, root = new THREE.Group(), items = [], N = 8;
  const U = { focus: { value: 0 }, time: { value: 0 }, edges: { value: new Float32Array(N).fill(1e6) }, kinds: { value: new Float32Array(N) }, haze: { value: new THREE.Color() }, beat: { value: 0 }, bloom: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8, envMapIntensity: 0.6 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFocus: U.focus, uTime: U.time, uEdge: U.edges, uKind: U.kinds, uHaze: U.haze, uBeat: U.beat, uBloom: U.bloom });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vBall; uniform float uFocus, uTime, uEdge[${N}], uKind[${N}];
      float seaAt(float s) { float k = 0.0; for (int i = 0; i < ${N - 1}; i++) if (uKind[i] > 0.5 && uKind[i] < 1.5) k = max(k, smoothstep(uEdge[i], uEdge[i] + 1.6, s) * smoothstep(uEdge[i + 1], uEdge[i + 1] - 1.6, s)); return k; }`)
      .replace('#include <begin_vertex>', `vec3 transformed = position; vBall = position; { float s = uFocus + atan(position.x, position.y) * ${R.toFixed(1)}, k = seaAt(s); transformed += normal * k * 0.045 * (sin(s * 1.7 + uTime * 1.5) + sin(position.z * 2.1 - uTime * 1.2 + s)); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vBall; uniform float uFocus, uTime, uEdge[${N}], uKind[${N}], uBeat; uniform vec3 uHaze; uniform vec4 uBloom[8]; vec3 gGlow; float gRough;
      float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n1(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
      float cell(vec2 p, float t) { vec2 i = floor(p), f = fract(p); float a = 8.0, b = 8.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(h1(i + g), h1(i + g + 19.7)); o = 0.5 + 0.42 * sin(t + 6.2831 * o); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
      float grid(vec2 p, float w) { vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p); return 1.0 - clamp(min(g.x, g.y) - w, 0.0, 1.0); }
      vec3 ground(int k, vec2 q) {                       // q.x along the trip, q.y toward you
        gGlow = vec3(0.0); gRough = 0.85; vec3 o = vec3(0.020, 0.115, 0.42);
        if (k == 0) { float w = grid(q * 0.8, 0.6), a = n1(q * 0.35 + 3.0); vec3 c = mix(vec3(0.050, 0.020, 0.135), vec3(0.105, 0.030, 0.205), a); vec2 i = floor(q * 0.8), f = fract(q * 0.8); float r = h1(i + 2.0); float on = step(0.80, fract(r + floor(uTime * 2.0) * 0.37)); vec3 n = r < 0.33 ? vec3(1.0, 0.16, 0.55) : r < 0.66 ? vec3(0.14, 0.75, 1.0) : vec3(0.62, 0.28, 1.0);
          gGlow = n * w * (0.34 + 0.5 * uBeat) + n * on * smoothstep(0.5, 0.2, max(abs(f.x - 0.5), abs(f.y - 0.5))) * (0.10 + 0.25 * uBeat); gRough = 0.4; o = c; }
        else if (k == 1) { vec2 w = q + 0.22 * vec2(n1(q * 1.4 + uTime * 0.25), n1(q * 1.4 + 31.0 - uTime * 0.2)); float a = cell(w * 1.25 + vec2(uTime * 0.12, 0.0), uTime * 0.7), b = cell(w * 0.62 - vec2(uTime * 0.05, 0.03 * uTime), uTime * 0.45), d = n1(q * 0.22 + 9.0), m = n1(q * 0.8 + vec2(-uTime * 0.12, uTime * 0.07));
          vec3 c = mix(vec3(0.0, 0.36, 0.60), vec3(0.02, 0.60, 0.68), d); c = mix(c, vec3(0.12, 0.80, 0.78), smoothstep(0.42, 0.0, b) * 0.45); c = mix(c, vec3(0.92, 1.0, 0.98), smoothstep(0.075, 0.015, a) * smoothstep(0.30, 0.72, m) * 0.75); gRough = 0.14; o = c; }
        else if (k == 2) { float a = n1(q * 1.3), b = h1(floor(q * 38.0)); vec3 c = mix(vec3(0.93, 0.74, 0.48), vec3(0.99, 0.86, 0.64), a); o = c * (0.94 + 0.08 * b); }
        else if (k == 3) { vec2 p = q * 1.5; p.x += floor(p.y) * 0.5; vec2 i = floor(p), f = fract(p) - 0.5; float r = h1(i), e = smoothstep(0.5, 0.42, max(abs(f.x), abs(f.y))); vec3 c = mix(vec3(0.83, 0.30, 0.17), vec3(0.95, 0.47, 0.24), r); if (r > 0.88) c = vec3(0.10, 0.45, 0.62); else if (r < 0.10) c = vec3(0.98, 0.74, 0.30); o = mix(vec3(0.62, 0.22, 0.16), c, e); }
        else if (k == 4) { vec2 p = q * 0.8, i = floor(p); float a = mod(i.x + i.y, 2.0), g = grid(p, 0.35), G = grid(q * 0.2, 0.9); vec3 c = mix(vec3(0.40), vec3(0.50), a); c = mix(c, vec3(0.62), g * 0.7); o = mix(c, vec3(1.0, 0.42, 0.06), G * 0.9); }
        else { float g = grid(q * 1.6, 0.0), G = grid(q * 0.4, 0.5); gGlow = vec3(0.55, 0.75, 1.0) * (g * 0.16 + G * 0.42); }
        return o;
      }
      vec3 lively(vec2 q) { float a = n1(q * 1.1), f = cell(q * 1.7, 1.0); vec3 c = mix(vec3(0.16, 0.62, 0.24), vec3(0.46, 0.80, 0.25), a); return mix(c, h1(floor(q * 3.0)) > 0.5 ? vec3(1.0, 0.80, 0.16) : vec3(1.0, 0.28, 0.42), smoothstep(0.93, 1.0, n1(q * 5.0 + 4.0))); }`)
      .replace('#include <color_fragment>', `{ float s = uFocus + atan(vBall.x, vBall.y) * ${R.toFixed(1)}; vec2 q = vec2(s, asin(clamp(vBall.z / ${R.toFixed(1)}, -1.0, 1.0)) * ${R.toFixed(1)}); float wob = (n1(q * 0.9) - 0.5) * 0.9 * 1.2;
          vec3 c = vec3(0.0), e = vec3(0.0); float w = 0.0, ro = 0.0; for (int i = 0; i < ${N - 1}; i++) { bool hard = uKind[i] > 3.5 || uKind[i + 1] > 3.5; float a = smoothstep(uEdge[i] - 0.06, uEdge[i] + 0.06, s + wob), b = 1.0 - smoothstep(uEdge[i + 1] - 0.06, uEdge[i + 1] + 0.06, s + wob); float k = a * b; if (k > 0.001) { vec3 g = ground(int(uKind[i] + 0.5), q); 
              if (int(uKind[i] + 0.5) == 1) { float d = min(s + wob - uEdge[i], uEdge[i + 1] - s - wob), f = smoothstep(0.75 + 0.18 * sin(uTime * 1.3 + q.y * 1.5), 0.0, d); g = mix(g, vec3(0.45, 0.92, 0.85), f * 0.6); g = mix(g, vec3(1.0), smoothstep(0.10, 0.0, abs(d - 0.24 - 0.12 * sin(uTime * 1.3 + q.y * 1.5)))); }
              c += g * k; e += gGlow * k; ro += gRough * k; w += k; } }
          for (int i = 0; i < 8; i++) if (uBloom[i].z > 0.0) { float d = length(q - uBloom[i].xy), rr = uBloom[i].z * (0.86 + 0.28 * n1(q * 2.6 + uBloom[i].xy)), k = smoothstep(rr, rr - 0.12, d); if (k > 0.0) { vec3 v = lively(q); c = mix(c / max(w, 0.001), v, k) * w; e = mix(e, vec3(0.0), k); ro = mix(ro, 0.85 * w, k); } }
          w = max(w, 0.001); diffuseColor.rgb = c / w; gGlow = e / w; gRough = ro / w; }`)
      .replace('float roughnessFactor = roughness;', 'float roughnessFactor = gRough;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float e = 1.0 - saturate(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += gGlow + uHaze * pow(e, 5.0) * 0.75; diffuseColor.rgb *= 1.0 - 0.6 * pow(e, 5.0); }');
  };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 110).rotateX(Math.PI / 2), mat); ball.position.y = -R; ball.receiveShadow = true; root.add(ball);

  const planet = {
    root, ball, items, U, focus: 0, reach: 1.45,                             // reach: how far around the ball things are drawn, in radians from the top
    // zones: [{ from, kind }], sorted. A zone ends where the next one begins; the last entry needs an end
    zones(list, end = 1e5) { for (let i = 0; i < N; i++) { U.edges.value[i] = i < list.length ? list[i].from : i === list.length ? end : 1e6; U.kinds.value[i] = i < list.length ? GROUND[list[i].kind] ?? 0 : 0; } },
    add(object, s, z = 0, h = 0, more = {}) { const it = { object, s, z, h, on: true, turn: 0, ...more }; items.push(it); root.add(object); planet.put(it); return it; },
    remove(it) { const i = items.indexOf(it); if (i >= 0) items.splice(i, 1); root.remove(it.object); },
    // where a point of the trip is right now
    where(s, z = 0, h = 0, out = new THREE.Vector3()) { const a = (s - planet.focus) / R, r = Math.sqrt(R * R - z * z) + h; return out.set(Math.sin(a) * r, Math.cos(a) * r - R, z); },
    put(it) { const a = (it.s - planet.focus) / R; it.object.visible = it.on && Math.abs(a) < planet.reach; if (!it.object.visible) return; planet.where(it.s, it.z, it.h, it.object.position); it.object.rotation.z = -a + it.turn; },
    // colour comes into the drawing: a spot of real, living ground (i 0..7) at s, z with radius r
    bloom(i, s, z, r) { U.bloom.value[i].set(s, z, r, 0); },
    update(dt, t) { U.focus.value = planet.focus; U.time.value = t; U.haze.value.copy(stage.sky.low.value); stage.sky.pan.value = planet.focus * 0.012; for (const it of items) if (!it.hold) planet.put(it); },
  };
  planet.zones([{ from: -1000, kind: 'festival' }]); return planet;
}
