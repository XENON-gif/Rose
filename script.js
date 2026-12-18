import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const canvas = document.querySelector('#rose-canvas');
const stage = document.querySelector('#stage');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
camera.position.set(0, 0.15, 10.8);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const clock = new THREE.Clock();
const root = new THREE.Group();
scene.add(root);

// Soft, circular points with a bright core and a faint halo.
const pointMaterial = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uPixelRatio: { value: renderer.getPixelRatio() } },
  vertexShader: `
    attribute float aSize;
    attribute float aAlpha;
    varying float vAlpha;
    void main(){
      vAlpha = aAlpha;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(aSize * uPixelRatio * (11.0 / max(1.0, -mv.z)), 1.0, 12.0);
    }
  `,
  fragmentShader: `
    varying float vAlpha;
    void main(){
      vec2 p = gl_PointCoord - 0.5;
      float r = length(p);
      if(r > 0.5) discard;
      float halo = exp(-r * 13.0) * 0.55;
      float core = smoothstep(0.22, 0.02, r) * 0.95;
      gl_FragColor = vec4(1.0, 0.82, 0.84, (halo + core) * vAlpha);
    }
  `
});
const greenMaterial = pointMaterial.clone();
greenMaterial.fragmentShader = pointMaterial.fragmentShader.replace('vec4(1.0, 0.82, 0.84', 'vec4(0.28, 1.0, 0.30');
const redMaterial = pointMaterial.clone();
redMaterial.fragmentShader = pointMaterial.fragmentShader.replace('vec4(1.0, 0.82, 0.84', 'vec4(1.0, 0.10, 0.20');

function makePoints(points, material, parent = root) {
  const positions = new Float32Array(points.length * 3);
  const sizes = new Float32Array(points.length);
  const alphas = new Float32Array(points.length);
  points.forEach((p, i) => {
    positions.set([p.x, p.y, p.z], i * 3);
    sizes[i] = p.size ?? (0.65 + Math.random() * 0.8);
    alphas[i] = p.alpha ?? (0.55 + Math.random() * 0.45);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  g.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  const mesh = new THREE.Points(g, material);
  parent.add(mesh);
  return { mesh, positions, sizes, alphas, geometry: g };
}

const rosePoints = [];
const leafPoints = [];
const stemPoints = [];
const scatterPoints = [];
const spiralPoints = [];
const random = (a, b) => a + Math.random() * (b - a);

// Rose petals: overlapping curved petal layers, sampled as a dense point cloud.
const petalLayers = [
  { count: 11, radius: 0.48, width: 0.78, z: -0.13, lift: 0.08 },
  { count: 10, radius: 0.69, width: 0.92, z: -0.04, lift: 0.12 },
  { count: 8, radius: 0.82, width: 0.83, z: 0.05, lift: 0.16 },
  { count: 7, radius: 0.61, width: 0.72, z: 0.15, lift: 0.21 },
  { count: 5, radius: 0.38, width: 0.65, z: 0.24, lift: 0.27 }
];
const petalSamples = 780;
for (let layer = 0; layer < petalLayers.length; layer++) {
  const L = petalLayers[layer];
  for (let petal = 0; petal < L.count; petal++) {
    const base = petal / L.count * Math.PI * 2 + layer * 0.31;
    for (let i = 0; i < petalSamples; i++) {
      const u = Math.sqrt(Math.random());
      const v = random(-1, 1);
      const spread = L.width * Math.pow(Math.sin(Math.PI * u * 0.88), 0.48);
      const angle = base + v * spread * 0.5;
      const r = 0.07 + u * L.radius;
      const edgeCurl = Math.pow(u, 2.0) * (0.12 + 0.12 * Math.cos(v * Math.PI));
      const bowl = -0.17 * Math.sin(u * Math.PI) + edgeCurl + L.lift * u;
      const ripple = Math.sin(v * 9 + u * 13 + petal) * 0.018;
      rosePoints.push({
        x: Math.cos(angle) * r + Math.cos(base) * ripple,
        y: Math.sin(angle) * r * 0.77 + bowl + Math.sin(base) * ripple,
        z: L.z + Math.sin(v * Math.PI * 0.5) * 0.14 + random(-0.035, 0.035),
        size: random(0.46, 1.22), alpha: random(0.48, 0.98)
      });
    }
  }
}
// Darker inner spiral/heart of the rose.
for (let i = 0; i < 1900; i++) {
  const a = i * 0.105;
  const r = 0.035 + (i / 1900) * 0.28;
  rosePoints.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.76 + 0.12, z: 0.32 + random(-0.06, 0.06), size: random(0.55, 1.3), alpha: random(0.55, 1) });
}

// Stem: a gently organic line of green points.
for (let i = 0; i < 4400; i++) {
  const t = Math.random();
  const y = -0.05 - t * 2.45;
  const x = 0.015 * Math.sin(t * 7) + random(-0.045, 0.045);
  stemPoints.push({ x, y, z: random(-0.07, 0.07), size: random(0.45, 1.05), alpha: random(0.45, 0.95) });
}
// Two leaves, built as tapered curved particle surfaces with a visible midrib.
function addLeaf(side, startY, length, angle) {
  const count = 3000;
  for (let i = 0; i < count; i++) {
    const t = Math.sqrt(Math.random());
    const across = random(-1, 1);
    const width = Math.sin(Math.PI * t) * 0.34;
    const along = t * length;
    const x = side * (0.035 + Math.cos(angle) * along) + across * width * -Math.sin(angle);
    const y = startY + Math.sin(angle) * along + across * width * Math.cos(angle) * 0.72;
    const z = 0.025 + 0.10 * (1 - Math.abs(across)) + random(-0.035, 0.035);
    leafPoints.push({ x, y, z, size: random(0.42, 1.02), alpha: random(0.48, 0.95) });
  }
  for (let i = 0; i < 250; i++) {
    const t = i / 249;
    const x = side * (0.035 + Math.cos(angle) * length * t);
    const y = startY + Math.sin(angle) * length * t;
    leafPoints.push({ x, y, z: 0.15, size: random(0.65, 1.15), alpha: 0.95 });
  }
}
addLeaf(-1, -0.82, 0.95, 0.34);
addLeaf(1, -1.42, 0.82, -0.28);
addLeaf(-1, -1.88, 0.48, 0.55);

const roseCloud = makePoints(rosePoints, redMaterial);
const stemCloud = makePoints(stemPoints, greenMaterial);
const leafCloud = makePoints(leafPoints, greenMaterial);

// Ambient red motes: mostly quiet at first, then drift away from the bloom.
for (let i = 0; i < 1350; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = random(0.8, 2.15);
  const y = random(-0.1, 1.6);
  const origin = new THREE.Vector3(Math.cos(a) * r, y + 0.2, random(-0.15, 0.5));
  const dir = new THREE.Vector3(Math.cos(a) * random(0.3, 1.5), random(-0.25, 0.8), random(-0.2, 0.2));
  scatterPoints.push({ origin, dir, size: random(0.45, 1.05), phase: Math.random() * 6.28, speed: random(0.45, 1.15) });
}
const scatterData = makePoints(scatterPoints.map(p => ({ ...p.origin, size: p.size, alpha: 0 })), redMaterial);

// Spiral trail follows a wide, horizontal orbit that wraps around the lower stem.
const spiralCount = 1500;
for (let i = 0; i < spiralCount; i++) {
  const t = i / (spiralCount - 1);
  spiralPoints.push({ t, phase: Math.random() * 0.035, size: random(0.5, 1.12), alpha: random(0.55, 1) });
}
const spiralData = makePoints(spiralPoints.map(() => ({ x: 0, y: -1, z: 0, size: 0.8, alpha: 0 })), greenMaterial);

// A few tiny green glints near the leaves and stem.
const glints = [];
for (let i = 0; i < 550; i++) {
  glints.push({ x: random(-0.62, 0.62), y: random(-2.3, -0.35), z: random(-0.12, 0.18), size: random(0.35, 0.85), alpha: random(0.2, 0.7), phase: Math.random() * 6.28 });
}
const glintData = makePoints(glints, greenMaterial);

// Composition: flower head above the long stem, centered like the reference.
root.position.set(0, 0.78, 0);
root.scale.setScalar(1);

function updateScatter(elapsed) {
  const pos = scatterData.geometry.attributes.position.array;
  const alpha = scatterData.geometry.attributes.aAlpha.array;
  const start = 2.65;
  const progress = Math.max(0, elapsed - start);
  for (let i = 0; i < scatterPoints.length; i++) {
    const p = scatterPoints[i];
    const k = i * 3;
    const fadeIn = THREE.MathUtils.smoothstep(progress, 0, 0.9);
    const drift = Math.min(progress, 5.5) * p.speed;
    const flutter = Math.sin(elapsed * 1.6 + p.phase) * 0.035;
    pos[k] = p.origin.x + p.dir.x * drift + flutter;
    pos[k + 1] = p.origin.y + p.dir.y * drift + Math.sin(elapsed + p.phase) * 0.045;
    pos[k + 2] = p.origin.z + p.dir.z * drift;
    alpha[i] = fadeIn * (0.28 + 0.58 * (0.5 + 0.5 * Math.sin(elapsed * 1.7 + p.phase)));
  }
  scatterData.geometry.attributes.position.needsUpdate = true;
  scatterData.geometry.attributes.aAlpha.needsUpdate = true;
}
function updateSpiral(elapsed) {
  const pos = spiralData.geometry.attributes.position.array;
  const alpha = spiralData.geometry.attributes.aAlpha.array;
  const start = 3.85;
  const reveal = THREE.MathUtils.smoothstep(elapsed - start, 0, 1.25);
  for (let i = 0; i < spiralCount; i++) {
    const p = spiralPoints[i];
    const t = p.t;
    const angle = t * Math.PI * 2.15 + elapsed * 1.85 + p.phase;
    const radiusX = 0.72 * (0.72 + 0.28 * Math.sin(t * Math.PI));
    const radiusZ = 0.24;
    const y = -0.58 - t * 1.52;
    const k = i * 3;
    pos[k] = Math.cos(angle) * radiusX;
    pos[k + 1] = y + Math.sin(angle) * 0.055;
    pos[k + 2] = Math.sin(angle) * radiusZ + 0.08;
    const tail = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(angle * 1.3 + elapsed * 2));
    alpha[i] = reveal * p.alpha * tail;
  }
  spiralData.geometry.attributes.position.needsUpdate = true;
  spiralData.geometry.attributes.aAlpha.needsUpdate = true;
}
function updateGlints(elapsed) {
  const a = glintData.geometry.attributes.aAlpha.array;
  for (let i = 0; i < glints.length; i++) a[i] = glints[i].alpha * (0.45 + 0.55 * Math.sin(elapsed * 2 + glints[i].phase) ** 2);
  glintData.geometry.attributes.aAlpha.needsUpdate = true;
}

// Local touch/click disturbance: only nearby rose/stem points receive an impulse.
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const interactionPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const hitPoint = new THREE.Vector3();
const impulses = [];
function scatterAt(clientX, clientY) {
  pointer.x = (clientX / innerWidth) * 2 - 1;
  pointer.y = -(clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  if (!raycaster.ray.intersectPlane(interactionPlane, hitPoint)) return;
  const local = root.worldToLocal(hitPoint.clone());
  impulses.push({ x: local.x, y: local.y, z: local.z, born: clock.elapsedTime });
  if (impulses.length > 8) impulses.shift();
}
stage.addEventListener('pointerdown', e => scatterAt(e.clientX, e.clientY), { passive: true });

function applyLocalImpulses(elapsed) {
  const pos = roseCloud.geometry.attributes.position.array;
  const alpha = roseCloud.geometry.attributes.aAlpha.array;
  // Restore a gentle shimmer only; impulse is a temporary local displacement.
  for (let i = 0; i < rosePoints.length; i++) {
    const p = rosePoints[i];
    let dx = 0, dy = 0, dz = 0;
    for (const hit of impulses) {
      const age = elapsed - hit.born;
      if (age < 0 || age > 1.2) continue;
      const ox = p.x - hit.x, oy = p.y - hit.y, oz = p.z - hit.z;
      const d = Math.sqrt(ox * ox + oy * oy + oz * oz);
      if (d < 0.72) {
        const force = Math.exp(-d * 4.5) * Math.sin((1 - age / 1.2) * Math.PI) * 0.28;
        const inv = 1 / Math.max(0.04, d);
        dx += ox * inv * force; dy += oy * inv * force; dz += oz * inv * force;
      }
    }
    const k = i * 3;
    pos[k] = p.x + dx; pos[k + 1] = p.y + dy; pos[k + 2] = p.z + dz;
    if (dx || dy || dz) alpha[i] = Math.min(1, 0.72 + Math.sqrt(dx*dx + dy*dy + dz*dz));
  }
  roseCloud.geometry.attributes.position.needsUpdate = true;
  roseCloud.geometry.attributes.aAlpha.needsUpdate = true;
}

function resize() {
  const width = innerWidth, height = innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  // Keep the same portrait composition while adapting to wide screens.
  const portraitFactor = Math.min(1.22, Math.max(0.78, height / width * 0.58));
  camera.position.z = width > height ? 12.5 : 10.8;
  root.scale.setScalar(portraitFactor);
  camera.updateProjectionMatrix();
  pointMaterial.uniforms.uPixelRatio.value = renderer.getPixelRatio();
  greenMaterial.uniforms.uPixelRatio.value = renderer.getPixelRatio();
  redMaterial.uniforms.uPixelRatio.value = renderer.getPixelRatio();
}
window.addEventListener('resize', resize);
resize();

function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();
  updateScatter(elapsed);
  updateSpiral(elapsed);
  updateGlints(elapsed);
  applyLocalImpulses(elapsed);
  // Subtle organic breathing, matching the nearly-stationary reference flower.
  root.rotation.z = Math.sin(elapsed * 0.38) * 0.008;
  root.position.x = Math.sin(elapsed * 0.24) * 0.012;
  renderer.render(scene, camera);
}
animate();
