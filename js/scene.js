// 3D background: a glowing "network core" with data packets flowing between nodes,
// a starfield, and floating wireframe shapes. The camera and core move as you scroll.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const canvas = document.getElementById('webgl');
const isMobile = window.matchMedia('(max-width: 820px)').matches || navigator.maxTouchPoints > 1 && window.innerWidth < 1100;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
} catch (e) {
  console.warn('WebGL unavailable, using CSS background.', e);
  window.__sceneReady = true;
  window.dispatchEvent(new Event('scene-ready'));
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05070f);
scene.fog = new THREE.FogExp2(0x05070f, 0.035);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 0, 9);

const TEAL = new THREE.Color(0x2dd4bf);
const VIOLET = new THREE.Color(0x8b5cf6);
const PINK = new THREE.Color(0xf472b6);

// Soft round sprite used for all glowing points
function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,.75)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const glowTex = makeGlowTexture();

// ---------------- Network core ----------------
const core = new THREE.Group();
scene.add(core);

const NODE_COUNT = isMobile ? 90 : 150;
const RADIUS = 2.4;
const nodes = [];
for (let i = 0; i < NODE_COUNT; i++) {
  // Fibonacci sphere with a little jitter so it looks organic
  const y = 1 - (i / (NODE_COUNT - 1)) * 2;
  const r = Math.sqrt(1 - y * y);
  const theta = Math.PI * (3 - Math.sqrt(5)) * i;
  const jitter = 1 + (Math.random() - 0.5) * 0.12;
  nodes.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r).multiplyScalar(RADIUS * jitter));
}

// Node points
const nodePos = new Float32Array(NODE_COUNT * 3);
const nodeCol = new Float32Array(NODE_COUNT * 3);
nodes.forEach((v, i) => {
  v.toArray(nodePos, i * 3);
  const c = TEAL.clone().lerp(VIOLET, (v.y / RADIUS + 1) / 2);
  c.toArray(nodeCol, i * 3);
});
const nodeGeo = new THREE.BufferGeometry();
nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePos, 3));
nodeGeo.setAttribute('color', new THREE.BufferAttribute(nodeCol, 3));
const nodeMat = new THREE.PointsMaterial({
  size: 0.16, map: glowTex, vertexColors: true, transparent: true,
  depthWrite: false, blending: THREE.AdditiveBlending,
});
core.add(new THREE.Points(nodeGeo, nodeMat));

// Edges: connect each node to its nearest neighbours
const edges = [];
const seen = new Set();
nodes.forEach((a, i) => {
  const near = nodes
    .map((b, j) => ({ j, d: a.distanceToSquared(b) }))
    .filter(o => o.j !== i)
    .sort((p, q) => p.d - q.d)
    .slice(0, 3);
  near.forEach(({ j }) => {
    const key = i < j ? `${i}-${j}` : `${j}-${i}`;
    if (!seen.has(key)) { seen.add(key); edges.push([i, j]); }
  });
});
const edgePos = new Float32Array(edges.length * 6);
const edgeCol = new Float32Array(edges.length * 6);
edges.forEach(([i, j], k) => {
  nodes[i].toArray(edgePos, k * 6);
  nodes[j].toArray(edgePos, k * 6 + 3);
  nodeCol.slice(i * 3, i * 3 + 3).forEach((v, n) => (edgeCol[k * 6 + n] = v));
  nodeCol.slice(j * 3, j * 3 + 3).forEach((v, n) => (edgeCol[k * 6 + 3 + n] = v));
});
const edgeGeo = new THREE.BufferGeometry();
edgeGeo.setAttribute('position', new THREE.BufferAttribute(edgePos, 3));
edgeGeo.setAttribute('color', new THREE.BufferAttribute(edgeCol, 3));
const edgeMat = new THREE.LineBasicMaterial({
  vertexColors: true, transparent: true, opacity: 0.32,
  depthWrite: false, blending: THREE.AdditiveBlending,
});
core.add(new THREE.LineSegments(edgeGeo, edgeMat));

// Data packets travelling along edges
const PACKETS = isMobile ? 45 : 90;
const packets = [];
const packetPos = new Float32Array(PACKETS * 3);
const packetCol = new Float32Array(PACKETS * 3);
for (let p = 0; p < PACKETS; p++) {
  packets.push({ e: (Math.random() * edges.length) | 0, t: Math.random(), speed: 0.4 + Math.random() * 0.9, dir: Math.random() > 0.5 ? 1 : -1 });
  (Math.random() > 0.7 ? PINK : new THREE.Color(0xffffff)).toArray(packetCol, p * 3);
}
const packetGeo = new THREE.BufferGeometry();
packetGeo.setAttribute('position', new THREE.BufferAttribute(packetPos, 3));
packetGeo.setAttribute('color', new THREE.BufferAttribute(packetCol, 3));
const packetMat = new THREE.PointsMaterial({
  size: 0.13, map: glowTex, vertexColors: true, transparent: true,
  depthWrite: false, blending: THREE.AdditiveBlending,
});
core.add(new THREE.Points(packetGeo, packetMat));

// Inner glowing crystal + wireframe shell
const crystal = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.95, 0),
  new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false })
);
core.add(crystal);
const crystalWire = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1.0, 1),
  new THREE.MeshBasicMaterial({ color: TEAL, wireframe: true, transparent: true, opacity: 0.55 })
);
core.add(crystalWire);
const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x9f8bff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
heart.scale.setScalar(1.9);
core.add(heart);

// Orbit rings
const rings = [];
[[3.1, 0x2dd4bf, 1.2], [3.5, 0x8b5cf6, -0.8], [3.9, 0xf472b6, 0.5]].forEach(([r, color, spd], i) => {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(r, 0.008, 8, 220),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  ring.rotation.set(Math.PI / 2 + (i - 1) * 0.45, (i - 1) * 0.3, 0);
  // small satellite on each ring
  const sat = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false }));
  sat.scale.setScalar(0.32);
  sat.position.set(r, 0, 0);
  ring.add(sat);
  ring.userData.spd = spd;
  core.add(ring);
  rings.push(ring);
});

// ---------------- Starfield ----------------
const STARS = isMobile ? 1400 : 3000;
const starPos = new Float32Array(STARS * 3);
const starCol = new Float32Array(STARS * 3);
for (let i = 0; i < STARS; i++) {
  const r = 18 + Math.random() * 60;
  const th = Math.random() * Math.PI * 2;
  const ph = Math.acos(2 * Math.random() - 1);
  starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
  starPos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
  starPos[i * 3 + 2] = r * Math.cos(ph) - 20;
  const c = [TEAL, VIOLET, new THREE.Color(0xffffff), new THREE.Color(0xffffff)][(Math.random() * 4) | 0];
  c.toArray(starCol, i * 3);
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
  size: 0.22, map: glowTex, vertexColors: true, transparent: true, opacity: 0.9,
  depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
}));
scene.add(stars);

// ---------------- Floating shapes (give depth while scrolling) ----------------
const floaters = new THREE.Group();
scene.add(floaters);
const shapeGeos = [
  new THREE.OctahedronGeometry(0.45, 0),
  new THREE.TorusGeometry(0.4, 0.12, 8, 24),
  new THREE.TetrahedronGeometry(0.5, 0),
  new THREE.IcosahedronGeometry(0.4, 0),
  new THREE.TorusKnotGeometry(0.3, 0.09, 64, 8),
];
const FLOATERS = isMobile ? 12 : 22;
for (let i = 0; i < FLOATERS; i++) {
  const color = [TEAL, VIOLET, PINK][i % 3];
  const m = new THREE.Mesh(
    shapeGeos[i % shapeGeos.length],
    new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.32 })
  );
  const side = i % 2 ? 1 : -1;
  m.position.set(side * (4 + Math.random() * 6), (Math.random() - 0.5) * 8, -2 - Math.random() * 14);
  m.position.y -= i * 1.6; // spread them along the scroll path
  m.userData = { rs: (Math.random() - 0.5) * 0.8, fy: Math.random() * Math.PI * 2, base: m.position.clone() };
  floaters.add(m);
}

// ---------------- Post-processing (bloom) ----------------
let composer = null;
if (!isMobile) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.65, 0.5, 0.15));
  composer.addPass(new OutputPass());
}

// ---------------- Scroll choreography ----------------
// One keyframe per section: where the core sits, its scale and the camera position.
const keyframes = [
  { x: 3.0, y: 0.0, s: 0.95, cz: 9, cy: 0, tilt: 0 },     // hero
  { x: -4.1, y: 0.1, s: 0.8, cz: 10, cy: 0.4, tilt: 0.4 }, // about
  { x: -4.6, y: -0.6, s: 0.7, cz: 11, cy: -0.3, tilt: -0.3 },// skills
  { x: 0.0, y: 0.0, s: 1.7, cz: 13, cy: 0, tilt: 0.2 },    // work (big, behind cards)
  { x: 3.4, y: 0.0, s: 0.85, cz: 9, cy: 0, tilt: -0.2 },  // contact
];
const sections = [...document.querySelectorAll('[data-scene]')];
const target = { ...keyframes[0] };
const state = { ...keyframes[0] };
let scrollVel = 0;
let lastScroll = window.scrollY;

const smooth = t => t * t * (3 - 2 * t);
function updateTargetFromScroll() {
  const mid = window.scrollY + window.innerHeight * 0.5;
  let idx = 0;
  for (let i = 0; i < sections.length; i++) {
    if (sections[i].offsetTop <= mid) idx = i;
  }
  const cur = sections[idx];
  const next = sections[idx + 1];
  let t = 0;
  if (next) {
    const start = cur.offsetTop + cur.offsetHeight * 0.35;
    const end = next.offsetTop + window.innerHeight * 0.1;
    t = Math.min(1, Math.max(0, (mid - start) / (end - start)));
  }
  const a = keyframes[idx], b = keyframes[Math.min(idx + 1, keyframes.length - 1)];
  const k = smooth(t);
  for (const key in a) target[key] = a[key] + (b[key] - a[key]) * k;
  if (isMobile) { target.x *= 0.15; target.y -= 1.4; target.s *= 0.75; }
}
window.addEventListener('scroll', () => {
  scrollVel += (window.scrollY - lastScroll) * 0.002;
  lastScroll = window.scrollY;
  updateTargetFromScroll();
}, { passive: true });

// Mouse parallax
const mouse = new THREE.Vector2();
const mouseSmooth = new THREE.Vector2();
window.addEventListener('pointermove', e => {
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
}, { passive: true });

// Click anywhere on the empty background: send a burst of packets
window.addEventListener('click', e => {
  if (e.target.closest('a, button, input, textarea, .card, form')) return;
  packets.forEach(p => { p.speed = 2.5 + Math.random() * 2; });
  setTimeout(() => packets.forEach(p => { p.speed = 0.4 + Math.random() * 0.9; }), 900);
});

// Resize
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  if (composer) composer.setSize(w, h);
  updateTargetFromScroll();
}
window.addEventListener('resize', onResize);

// ---------------- Loop ----------------
const clock = new THREE.Clock();
let running = true;
document.addEventListener('visibilitychange', () => {
  running = !document.hidden;
  if (running) { clock.getDelta(); loop(); }
});

const tmp = new THREE.Vector3();
function loop() {
  if (!running) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;
  const motion = reduceMotion ? 0.15 : 1;

  // ease toward scroll targets
  const ease = 1 - Math.pow(0.0025, dt);
  for (const key in target) state[key] += (target[key] - state[key]) * ease;
  scrollVel *= 0.92;
  mouseSmooth.lerp(mouse, 1 - Math.pow(0.02, dt));

  core.position.set(state.x, state.y + Math.sin(time * 0.6) * 0.12 * motion, 0);
  core.scale.setScalar(state.s * (1 + Math.sin(time * 1.4) * 0.008));
  core.rotation.y += dt * (0.12 + scrollVel * 2) * motion;
  core.rotation.x = state.tilt + mouseSmooth.y * 0.25;
  core.rotation.z = mouseSmooth.x * -0.12;

  crystal.rotation.x -= dt * 0.4 * motion;
  crystal.rotation.y -= dt * 0.25 * motion;
  crystalWire.rotation.x += dt * 0.2 * motion;
  crystalWire.rotation.z += dt * 0.3 * motion;
  heart.material.opacity = 0.45 + Math.sin(time * 2.2) * 0.15;
  rings.forEach(r => { r.rotation.z += dt * r.userData.spd * 0.5 * motion; });

  // packets
  for (let p = 0; p < PACKETS; p++) {
    const pk = packets[p];
    pk.t += dt * pk.speed * motion;
    if (pk.t >= 1) {
      // hop to a connected edge from the node we arrived at
      const [i, j] = edges[pk.e];
      const arrived = pk.dir === 1 ? j : i;
      const options = [];
      for (let k = 0; k < edges.length && options.length < 6; k++) {
        if (k !== pk.e && (edges[k][0] === arrived || edges[k][1] === arrived)) options.push(k);
      }
      pk.e = options.length ? options[(Math.random() * options.length) | 0] : (Math.random() * edges.length) | 0;
      pk.dir = edges[pk.e][0] === arrived ? 1 : -1;
      pk.t = 0;
    }
    const [i, j] = edges[pk.e];
    const from = pk.dir === 1 ? nodes[i] : nodes[j];
    const to = pk.dir === 1 ? nodes[j] : nodes[i];
    tmp.copy(from).lerp(to, pk.t).toArray(packetPos, p * 3);
  }
  packetGeo.attributes.position.needsUpdate = true;

  stars.rotation.y = time * 0.01 * motion;
  stars.rotation.x = window.scrollY * 0.00008;

  floaters.position.y = window.scrollY * 0.0045;
  floaters.children.forEach(m => {
    m.rotation.x += dt * m.userData.rs * motion;
    m.rotation.y += dt * m.userData.rs * 0.7 * motion;
    m.position.y = m.userData.base.y + Math.sin(time * 0.5 + m.userData.fy) * 0.3 * motion;
  });

  camera.position.x += (mouseSmooth.x * 0.6 - camera.position.x) * 0.05;
  camera.position.y += (state.cy + mouseSmooth.y * 0.4 - camera.position.y) * 0.05;
  camera.position.z = state.cz;
  camera.lookAt(0, state.cy * 0.5, 0);

  if (composer) composer.render(); else renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

updateTargetFromScroll();
Object.assign(state, target);
loop();
window.__sceneReady = true;
window.dispatchEvent(new Event('scene-ready'));
