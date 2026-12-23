// 3D background: deep space with a ringed planet, its moon, a nebula and shooting stars.
// Kept light on purpose: the expensive noise (nebula, planet surface) is rendered once into
// textures at start-up, there is no post-processing, and stars/dust are animated on the GPU.
import * as THREE from 'three';

const canvas = document.getElementById('webgl');
const mobileQuery = window.matchMedia('(max-width: 820px)');
const lowPower = mobileQuery.matches || (navigator.maxTouchPoints > 1 && window.innerWidth < 1100);
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function signalReady() {
  window.__sceneReady = true;
  window.dispatchEvent(new Event('scene-ready'));
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 1.5, powerPreference: 'high-performance' });
} catch (e) {
  console.warn('WebGL unavailable, using CSS background.', e);
  signalReady();
  throw e;
}
let pixelRatio = Math.min(window.devicePixelRatio, 1.5);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.setClearColor(0x03040a);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 300);
const SUN = new THREE.Vector3(0.74, 0.56, 0.2).normalize();

// ---------------- One-time texture baking ----------------
const NOISE = /* glsl */`
  float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 6; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
    return v;
  }
  // direction on the sphere for an equirectangular uv (same layout as SphereGeometry)
  vec3 dirFromUv(vec2 uv) {
    float phi = uv.x * 6.2831853, theta = (1.0 - uv.y) * 3.14159265;
    return vec3(-cos(phi) * sin(theta), cos(theta), sin(phi) * sin(theta));
  }
`;

function bake(width, height, body, { type = THREE.UnsignedByteType, mipmaps = false } = {}) {
  const rt = new THREE.WebGLRenderTarget(width, height, {
    type, depthBuffer: false, generateMipmaps: mipmaps,
    minFilter: mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
  });
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 vUv; ${NOISE} void main() { vec3 d = dirFromUv(vUv); ${body} }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  renderer.setRenderTarget(rt);
  renderer.render(quad, camera);
  renderer.setRenderTarget(null);
  quad.geometry.dispose();
  mat.dispose();
  return rt.texture;
}

const BAND_AXIS = new THREE.Vector3(-0.42, 0.86, 0.28).normalize(); // pole of the galactic band
const axisGlsl = `vec3(${BAND_AXIS.toArray().map(n => n.toFixed(5)).join(',')})`;

const canHalfFloat = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
let texW = lowPower ? 1024 : 2048, texH = lowPower ? 512 : 1024;
if (!lowPower) {
  try {
    const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg && /Intel|Mali|Adreno|PowerVR|SwiftShader/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)))
      { texW = 1024; texH = 512; }
  } catch {}
  if (navigator.connection && (navigator.connection.saveData || /^(2g|slow-2g)$/.test(navigator.connection.effectiveType)))
    { texW = 1024; texH = 512; }
}
const skyTex = bake(texW, texH, /* glsl */`
  vec3 q = vec3(fbm(d * 2.1), fbm(d * 2.1 + 5.2), fbm(d * 2.1 + 9.7));
  float clouds = fbm(d * 2.6 + q * 2.4);
  float fine = fbm(d * 7.0 + q * 3.0);
  float lat = dot(d, ${axisGlsl}) + (q.x - 0.5) * 0.35;
  float band = exp(-lat * lat * 9.0);
  float core = exp(-lat * lat * 55.0);
  float dust = smoothstep(0.42, 0.68, fbm(d * 4.2 + q * 1.6 + 3.0));

  vec3 col = vec3(0.010, 0.014, 0.034);
  float gas = smoothstep(0.36, 0.80, clouds) * (0.22 + band);
  col += gas * mix(vec3(0.07, 0.16, 0.36), vec3(0.30, 0.15, 0.50), smoothstep(0.38, 0.62, q.y));
  col += pow(smoothstep(0.45, 0.85, clouds), 2.0) * band * vec3(0.42, 0.18, 0.36) * smoothstep(0.42, 0.62, q.z);
  col += smoothstep(0.46, 0.74, fine) * band * vec3(0.03, 0.15, 0.17);
  col += core * vec3(0.10, 0.09, 0.14) * (0.5 + fine);
  col *= 1.0 - 0.78 * dust * core - 0.35 * dust * band;
  gl_FragColor = vec4(col, 1.0);
`, { type: canHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType });

const planetTex = bake(texW, texH, /* glsl */`
  // gas giant: latitude bands, sheared and folded by turbulence
  vec3 s = d * vec3(1.6, 4.5, 1.6);
  float w1 = fbm(s + 2.0), w2 = fbm(s * 2.2 + w1 * 2.5);
  float y = d.y + (w1 - 0.5) * 0.16 + (w2 - 0.5) * 0.10;
  float bands = noise(vec3(y * 9.0, 1.7, 4.2)) * 0.6 + noise(vec3(y * 24.0, 8.1, 2.0)) * 0.4;
  float streaks = fbm(vec3(d.x * 3.0, y * 34.0, d.z * 3.0) + w2 * 1.5);
  float v = clamp(bands * 0.72 + streaks * 0.42 - 0.06, 0.0, 1.0);
  vec3 col = mix(vec3(0.05, 0.07, 0.20), vec3(0.17, 0.22, 0.50), smoothstep(0.15, 0.45, v));
  col = mix(col, vec3(0.44, 0.40, 0.78), smoothstep(0.42, 0.62, v));
  col = mix(col, vec3(0.80, 0.78, 0.95), smoothstep(0.62, 0.86, v));
  col = mix(col, vec3(0.16, 0.50, 0.58), smoothstep(0.50, 0.78, w2) * 0.55);
  // one large storm
  vec3 c = normalize(vec3(0.55, -0.32, 0.77));
  vec3 o = d - c; o.y *= 2.1;
  float r = length(o) + (w2 - 0.5) * 0.06;
  float swirl = 0.5 + 0.5 * sin(r * 70.0 + w2 * 7.0);
  col = mix(col, mix(vec3(0.62, 0.34, 0.62), vec3(0.93, 0.76, 0.88), swirl), smoothstep(0.25, 0.12, r) * 0.8);
  col *= 1.0 - 0.45 * smoothstep(0.65, 1.0, abs(d.y));
  gl_FragColor = vec4(col, 1.0);
`, { mipmaps: true });

// Ring opacity profile, shared by the ring itself and the shadow it casts on the planet
const RING_IN = 1.32, RING_OUT = 2.25;
const ringTex = (() => {
  const N = 1024, data = new Uint8Array(N * 4);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const layer = n => {
    const k = Array.from({ length: n + 2 }, rnd);
    return t => { const x = t * n, i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return k[i] + (k[i + 1] - k[i]) * u; };
  };
  const a = layer(9), b = layer(38), c = layer(150);
  const step = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    let d = 0.25 + a(t) * 0.45 + (b(t) - 0.5) * 0.45 + (c(t) - 0.5) * 0.35;
    d *= step(0, 0.06, t) * (1 - step(0.93, 1, t));                        // soft edges
    d *= 1 - 0.95 * step(0.60, 0.625, t) * (1 - step(0.665, 0.69, t));     // main gap
    d *= 1 - 0.80 * step(0.855, 0.862, t) * (1 - step(0.872, 0.88, t));    // thin gap
    d *= 0.45 + 0.55 * step(0.05, 0.3, t);
    const v = Math.min(1, Math.max(0, d));
    data.set([v * 255, a(1 - t) * 255, 0, 255], i * 4);
  }
  const tex = new THREE.DataTexture(data, N, 1);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
})();

// ---------------- Sky ----------------
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(150, 48, 32),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { uMap: { value: skyTex } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // the tiny dither hides banding in the dark gradients
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; varying vec2 vUv;
      void main() {
        float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        gl_FragColor = vec4(texture2D(uMap, vUv).rgb + (n - 0.5) / 180.0, 1.0);
      }`,
  })
);
sky.renderOrder = -10;

const heavens = new THREE.Group(); // sky + stars turn together, very slowly
heavens.add(sky);
scene.add(heavens);

// ---------------- Stars ----------------
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const uTime = { value: 0 };
const uDpr = { value: pixelRatio };
{
  const COUNT = lowPower ? 2600 : 6000;
  const pos = new Float32Array(COUNT * 3), col = new Float32Array(COUNT * 3), dat = new Float32Array(COUNT * 2);
  const tints = [[0.72, 0.82, 1], [0.86, 0.91, 1], [1, 1, 1], [1, 0.93, 0.82], [1, 0.82, 0.66]];
  const v = new THREE.Vector3();
  for (let i = 0; i < COUNT; i++) {
    v.set(gauss(), gauss(), gauss()).normalize();
    // just under half of the stars gather along the galactic band
    if (Math.random() < 0.45) v.addScaledVector(BAND_AXIS, -v.dot(BAND_AXIS) * (0.72 + Math.random() * 0.28)).normalize();
    v.multiplyScalar(120).toArray(pos, i * 3);
    const mag = Math.pow(Math.random(), 7); // most are faint, a handful are bright
    const tint = tints[(Math.random() * tints.length) | 0];
    const lum = 0.25 + 0.55 * Math.random() + mag * 0.5;
    for (let k = 0; k < 3; k++) col[i * 3 + k] = tint[k] * lum;
    dat[i * 2] = 1.3 + Math.random() * 0.9 + mag * 11;
    dat[i * 2 + 1] = Math.random() * 6.283;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aData', new THREE.BufferAttribute(dat, 2));
  const stars = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime, uDpr },
    vertexShader: /* glsl */`
      attribute vec3 aColor; attribute vec2 aData;
      uniform float uTime, uDpr; varying vec3 vColor; varying float vBig;
      void main() {
        float tw = 0.78 + 0.22 * sin(uTime * (0.6 + fract(aData.y) * 1.8) + aData.y * 9.0);
        vColor = aColor * tw;
        vBig = smoothstep(4.0, 9.0, aData.x);
        gl_PointSize = aData.x * uDpr;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColor; varying float vBig;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r = length(p);
        float dot_ = smoothstep(1.0, 0.1, r);
        float glow = exp(-r * r * 14.0) + 0.16 * exp(-r * 4.0);
        vec2 a = abs(p);
        float spikes = exp(-a.y * 22.0 - a.x * 3.5) + exp(-a.x * 22.0 - a.y * 3.5);
        float i = mix(dot_, (glow + spikes * 0.4) * smoothstep(1.0, 0.6, r), vBig);
        gl_FragColor = vec4(vColor * i, 1.0);
      }`,
  }));
  stars.frustumCulled = false;
  stars.renderOrder = -9;
  heavens.add(stars);
}

// ---------------- Space dust (parallax while scrolling) ----------------
const uTravel = { value: 0 };
{
  const COUNT = lowPower ? 90 : 220;
  const pos = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) pos.set([(Math.random() - 0.5) * 34, (Math.random() - 0.5) * 22, Math.random() * 40], i * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTravel, uDpr },
    vertexShader: /* glsl */`
      uniform float uTravel, uDpr; varying float vA;
      void main() {
        vec3 p = position;
        p.z = mod(p.z + uTravel, 40.0) - 32.0; // endless loop towards the camera
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = smoothstep(-40.0, -22.0, mv.z) * smoothstep(-1.5, -6.0, mv.z);
        gl_PointSize = clamp(26.0 / -mv.z, 1.0, 5.0) * uDpr;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main() {
        float r = length(gl_PointCoord * 2.0 - 1.0);
        gl_FragColor = vec4(vec3(0.62, 0.78, 1.0) * smoothstep(1.0, 0.0, r) * vA * 0.38, 1.0);
      }`,
  }));
  dust.frustumCulled = false;
  scene.add(dust);
}

// ---------------- Planet ----------------
const planet = new THREE.Group(); // moves and scales with the scroll
scene.add(planet);
const tilted = new THREE.Group(); // axial tilt, shared by the globe and its rings
planet.add(tilted);

const shared = {
  uSun: { value: SUN },
  uCenter: { value: new THREE.Vector3() },
  uRadius: { value: 1 },
  uRingNormal: { value: new THREE.Vector3(0, 1, 0) },
  uRing: { value: ringTex },
  uRingAlpha: { value: 1 },
};
const WORLD_VERT = /* glsl */`
  varying vec2 vUv; varying vec3 vN, vW;
  void main() {
    vUv = uv;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const globe = new THREE.Mesh(
  new THREE.SphereGeometry(1, 128, 80),
  new THREE.ShaderMaterial({
    uniforms: { ...shared, uMap: { value: planetTex } },
    vertexShader: WORLD_VERT,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap, uRing;
      uniform vec3 uSun, uCenter, uRingNormal; uniform float uRadius, uRingAlpha;
      varying vec2 vUv; varying vec3 vN, vW;
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        float mu = dot(n, uSun);
        float day = smoothstep(-0.12, 0.75, mu);
        // shadow of the rings: follow the sun ray to the ring plane
        vec3 p = (vW - uCenter) / uRadius;
        float sn = dot(uSun, uRingNormal);
        float t = -dot(p, uRingNormal) / sn;
        float q = (length(p + uSun * t) - ${RING_IN}) / ${(RING_OUT - RING_IN).toFixed(3)};
        float sh = texture2D(uRing, vec2(clamp(q, 0.0, 1.0), 0.5)).r * step(0.0, t) * step(0.0, q) * step(q, 1.0);
        vec3 col = texture2D(uMap, vUv).rgb * day * 1.18 * (1.0 - sh * 0.8 * uRingAlpha);
        // warm-violet terminator, then a thin blue-teal haze on the limb
        col += vec3(0.20, 0.06, 0.24) * smoothstep(0.32, 0.0, abs(mu - 0.06)) * 0.45;
        float rim = pow(1.0 - max(dot(n, v), 0.0), 3.2);
        col += mix(vec3(0.30, 0.22, 0.85), vec3(0.32, 0.86, 1.0), smoothstep(0.0, 0.7, mu)) * rim * smoothstep(-0.35, 0.55, mu) * 1.15;
        col += vec3(0.020, 0.026, 0.062) * (1.0 + rim * 2.0); // faint night side
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
tilted.add(globe);

// Soft halo outside the limb
const HALO = 1.2;
const halo = new THREE.Mesh(
  new THREE.SphereGeometry(HALO, 96, 64),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: shared,
    vertexShader: WORLD_VERT,
    fragmentShader: /* glsl */`
      uniform vec3 uSun, uCenter; uniform float uRadius;
      varying vec2 vUv; varying vec3 vN, vW;
      void main() {
        // closest approach of the view ray to the planet centre, in planet radii
        vec3 rd = normalize(vW - cameraPosition), oc = cameraPosition - uCenter;
        vec3 near = oc - rd * dot(oc, rd);
        float h = clamp((length(near) / uRadius - 1.0) / ${(HALO - 1).toFixed(2)}, 0.0, 1.0);
        float lit = smoothstep(-0.45, 0.8, dot(normalize(near), uSun));
        float a = (exp(-h * 22.0) * 0.85 + exp(-h * 6.0) * 0.26) * (1.0 - h) * lit;
        gl_FragColor = vec4(mix(vec3(0.36, 0.28, 1.0), vec3(0.30, 0.82, 1.0), lit) * a, 1.0);
      }`,
  })
);
halo.renderOrder = 1;
planet.add(halo);

const ringMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, transparent: true, depthWrite: false,
  uniforms: shared,
  vertexShader: WORLD_VERT,
  fragmentShader: /* glsl */`
    uniform sampler2D uRing;
    uniform vec3 uSun, uCenter; uniform float uRadius, uRingAlpha;
    varying vec2 vUv; varying vec3 vN, vW;
    void main() {
      vec3 p = (vW - uCenter) / uRadius;
      float t = (length(p) - ${RING_IN}) / ${(RING_OUT - RING_IN).toFixed(3)};
      vec4 s = texture2D(uRing, vec2(clamp(t, 0.0, 1.0), 0.5));
      // shadow of the planet across the rings
      float along = dot(p, uSun);
      float off = length(p - uSun * along);
      float shade = along < 0.0 ? smoothstep(0.93, 1.06, off) : 1.0;
      // ice scatters light forward, so it brightens towards the sun
      float fwd = pow(max(dot(normalize(vW - cameraPosition), uSun), 0.0), 3.0);
      vec3 col = mix(vec3(0.50, 0.56, 0.86), vec3(0.94, 0.84, 0.90), s.g) * (0.82 + fwd * 1.1);
      gl_FragColor = vec4(col * mix(0.05, 1.0, shade), s.r * 0.82 * uRingAlpha);
    }`,
});
const ringMesh = new THREE.Mesh(new THREE.RingGeometry(RING_IN, RING_OUT, lowPower ? 128 : 220, 1), ringMat);
ringMesh.rotation.x = -Math.PI / 2;
ringMesh.renderOrder = 2;
tilted.add(ringMesh);

// Moon
const moon = new THREE.Mesh(
  new THREE.SphereGeometry(0.085, 32, 24),
  new THREE.ShaderMaterial({
    uniforms: { ...shared, uMap: { value: planetTex } },
    vertexShader: WORLD_VERT,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform vec3 uSun; varying vec2 vUv; varying vec3 vN, vW;
      void main() {
        float tone = dot(texture2D(uMap, vUv.yx * vec2(0.7, 0.8) + 0.1).rgb, vec3(0.33));
        float mu = dot(normalize(vN), uSun);
        gl_FragColor = vec4(vec3(0.80, 0.84, 0.95) * (0.45 + tone) * smoothstep(-0.05, 0.8, mu) + vec3(0.012, 0.015, 0.035), 1.0);
      }`,
  })
);
planet.add(moon);

// ---------------- Shooting stars ----------------
const meteor = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1).translate(-0.5, 0, 0), // head sits at the origin
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uA: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uA; varying vec2 vUv;
      void main() {
        float y = abs(vUv.y * 2.0 - 1.0);
        float tail = pow(vUv.x, 3.0) * smoothstep(1.0, 0.0, y / max(vUv.x, 0.05));
        gl_FragColor = vec4(mix(vec3(0.35, 0.55, 1.0), vec3(1.0), pow(vUv.x, 8.0)) * tail * uA, 1.0);
      }`,
  })
);
meteor.visible = false;
meteor.scale.set(5, 0.07, 1);
scene.add(meteor);
const flight = { t: 1, dur: 1, next: 5, dir: new THREE.Vector3(), from: new THREE.Vector3() };
function launchMeteor(x, y) {
  const halfH = 30 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), halfW = halfH * camera.aspect;
  const left = Math.random() < 0.7;
  const angle = left ? Math.PI + 0.35 + Math.random() * 0.35 : -0.35 - Math.random() * 0.35;
  flight.dir.set(Math.cos(angle), Math.sin(angle), 0);
  flight.from.set(x ?? (left ? 0.1 + Math.random() * 0.8 : -0.9 + Math.random() * 0.6), y ?? 0.35 + Math.random() * 0.6, 0);
  flight.from.set(flight.from.x * halfW, flight.from.y * halfH, -20);
  flight.t = 0;
  flight.dur = 0.9 + Math.random() * 0.5;
  meteor.rotation.z = angle;
  meteor.visible = true;
}

// ---------------- Scroll choreography ----------------
// One keyframe per section: planet position, size, tilt and ring visibility.
const wide = [
  { x: 4.3, y: 0.1, s: 1.85, tx: 0.36, tz: -0.42, ring: 1 },    // hero
  { x: -6.6, y: 2.7, s: 1.5, tx: 0.30, tz: 0.34, ring: 1 },     // about
  { x: 7.7, y: 3.1, s: 1.15, tx: 0.46, tz: -0.30, ring: 1 },    // skills
  { x: 0.6, y: -9.3, s: 7.6, tx: 0.24, tz: -0.16, ring: 0 },   // work: the horizon rises behind the cards
  { x: -0.9, y: -4.9, s: 2.2, tx: 0.30, tz: -0.26, ring: 1 },   // contact
];
const narrow = [
  { x: 1.35, y: 2.75, s: 0.82, tx: 0.36, tz: -0.42, ring: 1 },
  { x: -1.6, y: 3.1, s: 0.8, tx: 0.30, tz: 0.34, ring: 1 },
  { x: 1.8, y: 3.0, s: 0.7, tx: 0.46, tz: -0.30, ring: 1 },
  { x: 0.2, y: -8.6, s: 5.6, tx: 0.24, tz: -0.16, ring: 0 },
  { x: -1.5, y: -3.2, s: 0.9, tx: 0.34, tz: 0.40, ring: 1 },
];
const sections = [...document.querySelectorAll('[data-scene]')];
const target = { ...wide[0] };
const state = { ...wide[0] };
let marks = [], scrollY = window.scrollY, viewH = window.innerHeight;

// Section positions are cached so scrolling never forces a layout
function measure() {
  marks = sections.map(el => ({ top: el.offsetTop, h: el.offsetHeight }));
  updateTarget();
}
function updateTarget() {
  const keys = camera.aspect < 0.95 ? narrow : wide;
  const mid = scrollY + viewH * 0.5;
  let idx = 0;
  for (let i = 0; i < marks.length; i++) if (marks[i].top <= mid) idx = i;
  const cur = marks[idx], next = marks[idx + 1];
  let k = 0;
  if (next) {
    const start = Math.max(cur.top + cur.h * 0.35, next.top - viewH * 0.9); // long sections hold their pose
    k = THREE.MathUtils.smoothstep(mid, start, next.top + viewH * 0.1);
  }
  const a = keys[idx], b = keys[Math.min(idx + 1, keys.length - 1)];
  // between wide and medium screens, pull the planet in so it stays in frame
  const fit = keys === wide ? Math.min(1, camera.aspect / 1.6) : 1;
  for (const key in a) target[key] = a[key] + (b[key] - a[key]) * k;
  target.x *= fit;
  dirty = true;
}
let dirty = true;
window.addEventListener('scroll', () => { scrollY = window.scrollY; updateTarget(); }, { passive: true });

const mouse = new THREE.Vector2(), mouseSmooth = new THREE.Vector2();
if (!reduceMotion) {
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    mouse.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / viewH) * 2);
  }, { passive: true });
  // Click on empty space: send a shooting star from there
  window.addEventListener('click', e => {
    if (e.target.closest('a, button, input, textarea, label, .card, .glass, .spotlight, form')) return;
    launchMeteor((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / viewH) * 2);
  });
}

let lastW = 0, lastH = 0;
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  // phones resize when the address bar hides; ignore that so the picture doesn't jump
  if (!(lowPower && w === lastW && Math.abs(h - lastH) < 130)) {
    lastW = w; lastH = h; viewH = h;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  measure();
}
window.addEventListener('resize', onResize);
new ResizeObserver(measure).observe(document.body);

// ---------------- Adaptive resolution ----------------
// If frames run slow, lower the render resolution a step. Text stays sharp, only the sky softens.
const MIN_RATIO = 0.7;
let frames = 0, spent = 0, slowRuns = 0;
function watchSpeed(ms) {
  if (ms > 250) return; // tab switch or page hiccup
  spent += ms;
  if (++frames < 50) return;
  const avg = spent / frames;
  frames = spent = 0;
  slowRuns = avg > 21 ? slowRuns + 1 : 0;
  if (slowRuns >= 2 && pixelRatio > MIN_RATIO) { // twice in a row, so one hiccup doesn't count
    slowRuns = 0;
    pixelRatio = Math.max(MIN_RATIO, pixelRatio * 0.82);
    renderer.setPixelRatio(pixelRatio);
    uDpr.value = Math.max(pixelRatio, 0.85);
  }
}

// ---------------- Loop ----------------
const motion = reduceMotion ? 0 : 1;
let raf = 0, last = 0, time = 0;
let intro = reduceMotion ? 0 : 1; // 1 -> 0: the camera glides in once the loader is gone

function frame(now) {
  raf = requestAnimationFrame(frame);
  const ms = now - last;
  last = now;
  if (reduceMotion && !dirty) return; // nothing moves, so nothing to draw
  const dt = Math.min(ms / 1000, 0.05);
  const loading = document.body.classList.contains('loading');
  if (!loading) watchSpeed(ms);
  time += dt * motion;
  uTime.value = time;

  const ease = reduceMotion ? 1 : 1 - Math.pow(0.03, dt);
  for (const key in target) state[key] += (target[key] - state[key]) * ease;
  mouseSmooth.lerp(mouse, 1 - Math.pow(0.05, dt));
  if (!loading) intro *= Math.pow(0.16, dt);
  dirty = false;

  planet.position.set(state.x, state.y + Math.sin(time * 0.35) * 0.06, 0);
  planet.scale.setScalar(state.s);
  tilted.rotation.set(state.tx, 0, state.tz);
  globe.rotation.y = 0.6 + time * 0.022;
  moon.position.set(-0.95 + Math.sin(time * 0.05) * 0.3, 1.42 + Math.cos(time * 0.05) * 0.08, 0.3);
  const ringAlpha = THREE.MathUtils.smoothstep(state.ring, 0.45, 1);
  ringMesh.visible = moon.visible = ringAlpha > 0.005;
  moon.scale.setScalar(Math.max(ringAlpha, 0.001));

  shared.uCenter.value.copy(planet.position);
  shared.uRadius.value = state.s;
  shared.uRingAlpha.value = ringAlpha;
  shared.uRingNormal.value.set(0, 1, 0).applyEuler(tilted.rotation);

  heavens.rotation.set(scrollY * 0.00004, time * 0.0035 + scrollY * 0.00005, 0);
  uTravel.value = time * 0.25 + scrollY * 0.006;

  flight.next -= dt * motion;
  if (flight.next <= 0) {
    if (!loading && !meteor.visible) launchMeteor();
    flight.next = 6 + Math.random() * 8;
  }
  if (meteor.visible) {
    flight.t += dt / flight.dur;
    meteor.position.copy(flight.from).addScaledVector(flight.dir, flight.t * 13);
    meteor.material.uniforms.uA.value = Math.sin(Math.min(flight.t, 1) * Math.PI);
    if (flight.t >= 1) meteor.visible = false;
  }

  camera.position.set(mouseSmooth.x * 0.35, mouseSmooth.y * 0.22, 10 + intro * 9);
  camera.lookAt(mouseSmooth.x * 0.1, mouseSmooth.y * 0.06, 0);
  heavens.position.copy(camera.position);
  renderer.render(scene, camera);
}
function start() {
  if (raf) return;
  last = performance.now();
  dirty = true;
  raf = requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else start();
});

onResize();
Object.assign(state, target);
start();
requestAnimationFrame(signalReady);
