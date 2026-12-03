import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createVizRenderer, styleFromPoster, VIZ_STYLE_IDS } from './viz-web.js';
import { createScreens } from './screens-web.js';

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// the copy's entrances (site.css's .anim rules) only apply once this module is running: without it the page reads plain
document.documentElement.classList.add('anim');

// ---------------------------------------------------------------------------
// 1. Renderer & Scene (pure vanilla Three.js, locked 60fps)
// ---------------------------------------------------------------------------
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x15120b, 0.085);

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0.35, 4.5);

// ---------------------------------------------------------------------------
// 1b. The room: a flat disc of the chapter's colour behind the handheld (a poster's sun: it follows the model, which
// breaks out of it) and loose square pixels drifting up past it. The field itself is the page's CSS background.
// ---------------------------------------------------------------------------
const bgGroup = new THREE.Group();
scene.add(bgGroup);

const DISC_Z = -1.6;
const discMat = new THREE.MeshBasicMaterial({ color: 0x3a3110, fog: false, depthWrite: false });
const disc = new THREE.Mesh(new THREE.CircleGeometry(1.72, 96), discMat);
disc.position.set(0, 0, DISC_Z);
disc.renderOrder = -2;
bgGroup.add(disc);

const PARTICLE_COUNT = 110;
const pPositions = new Float32Array(PARTICLE_COUNT * 3);
for (let i = 0; i < PARTICLE_COUNT; i++) {
  pPositions[i * 3 + 0] = (Math.random() - 0.5) * 16;
  pPositions[i * 3 + 1] = (Math.random() - 0.5) * 10;
  pPositions[i * 3 + 2] = -1.8 - Math.random() * 10;
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
const pMat = new THREE.PointsMaterial({
  color: 0xf5c518,
  size: 0.085,
  transparent: true,
  opacity: 0.6,
  depthWrite: false,
});
const bgParticles = new THREE.Points(pGeo, pMat);
bgGroup.add(bgParticles);

// ---------------------------------------------------------------------------
// 2. Dual-Screen Canvas Textures (screens-web.js + viz-web.js)
// ---------------------------------------------------------------------------
function makeScreenCanvas() {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 480;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0D0F12';
  ctx.fillRect(0, 0, 640, 480);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return { canvas: c, ctx, tex };
}

const topScreen = makeScreenCanvas();
const bottomScreen = makeScreenCanvas();

const viz = createVizRenderer(topScreen.ctx);
let vizLive = false;
let vizToken = 0;
let vizLastDraw = 0;

const screens = createScreens();
let screensReady = false;
let chapterT0 = performance.now();
let screensLastDraw = 0;
const SCREENS_STILL_T = 2;

function drawScreens(now) {
  const ch = screens.chapter(currentChapter);
  if (!ch) return;
  const t = prefersReducedMotion ? SCREENS_STILL_T : (now - chapterT0) / 1000;
  ch.drawBottom(bottomScreen.ctx, t);
  bottomScreen.tex.needsUpdate = true;
  if (!(ch.topIsVisualizer && currentChapter === 'music')) {
    ch.drawTop(topScreen.ctx, t);
    topScreen.tex.needsUpdate = true;
  }
}

screens.ready.then(() => {
  screensReady = true;
  screensLastDraw = 0;
  if (currentChapter === 'music') startViz();
  else drawScreens(performance.now());
});

const imageCache = new Map();
function loadImg(src) {
  if (imageCache.has(src)) return imageCache.get(src);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  imageCache.set(src, p);
  return p;
}

let activeScreenSrc = '';
let activeVizOverride = null;

async function setDualScreen(src, vizOverride = null) {
  if (src === activeScreenSrc && vizOverride === activeVizOverride) return;
  activeScreenSrc = src;
  activeVizOverride = vizOverride;

  const img = await loadImg(src);
  if (!img) return;

  topScreen.ctx.drawImage(img, 20, 20, 640, 480, 0, 0, 640, 480);
  bottomScreen.ctx.drawImage(img, 20, 520, 640, 480, 0, 0, 640, 480);

  if (vizOverride) {
    const vizImg = await loadImg(vizOverride);
    if (vizImg) topScreen.ctx.drawImage(vizImg, 0, 0, 640, 480);
  }

  topScreen.tex.needsUpdate = true;
  bottomScreen.tex.needsUpdate = true;
}

const CHAPTER_SCREENS = {
  hero:     'img/screen-home.png',
  movies:   'img/screen-playing.png',
  music:    'img/screen-music.png',
  manga:    'img/screen-manga.png',
  files:    'img/screen-files.png',
  web:      'img/screen-library.png',
  controls: 'img/screen-home.png',
  install:  'img/screen-playing.png',
};
Object.values(CHAPTER_SCREENS).forEach(loadImg);

// ---------------------------------------------------------------------------
// 3. Chapter Keyframes & Stylized Wireframe Materials
// ---------------------------------------------------------------------------
const CHAPTER_ORDER = ['hero', 'movies', 'music', 'manga', 'files', 'web', 'controls', 'install'];

const KEYFRAMES = {
  hero:     { x:  0.48, y:  0.04, z:  0.0,  rx:  0.72, ry: -0.22, rz:  0.0,  lid: -0.18, camZ: 4.5 },
  movies:   { x:  0.62, y: -0.04, z:  0.15, rx:  0.64, ry: -0.14, rz:  0.0,  lid: -0.22, camZ: 3.9 },
  music:    { x: -0.62, y:  0.02, z:  0.15, rx:  0.68, ry:  0.18, rz: -0.04, lid: -0.22, camZ: 4.0 },
  manga:    { x:  0.58, y:  0.02, z:  0.2,  rx:  1.15, ry: -0.06, rz:  1.57, lid: -0.45, camZ: 4.3 },
  files:    { x: -0.62, y: -0.02, z:  0.15, rx:  0.92, ry:  0.12, rz:  0.0,  lid: -0.26, camZ: 4.0 },
  web:      { x:  0.66, y:  0.02, z:  0.0,  rx:  0.74, ry: -0.24, rz:  0.03, lid: -0.20, camZ: 4.4 },
  controls: { x: -0.55, y:  0.10, z:  0.55, rx:  1.05, ry:  0.10, rz:  0.0,  lid: -0.10, camZ: 3.5 },
  install:  { x:  0.60, y:  0.02, z: -0.1,  rx:  0.76, ry:  0.0,  rz:  0.0,  lid: -0.22, camZ: 4.7 },
};

// (site.css's body[data-chapter] rules hold the same accents and fields)
const CHAPTER_COLORS = {
  hero:     new THREE.Color(0xf5c518),
  movies:   new THREE.Color(0xff8a3d),
  music:    new THREE.Color(0xff6fb5),
  manga:    new THREE.Color(0x6cc4ff),
  files:    new THREE.Color(0x5be3a1),
  web:      new THREE.Color(0xa99bff),
  controls: new THREE.Color(0xf5c518),
  install:  new THREE.Color(0xf5c518),
};
const CHAPTER_FIELDS = {
  hero:     new THREE.Color(0x15120b),
  movies:   new THREE.Color(0x1a100a),
  music:    new THREE.Color(0x1b0b16),
  manga:    new THREE.Color(0x0a1420),
  files:    new THREE.Color(0x09170f),
  web:      new THREE.Color(0x110f24),
  controls: new THREE.Color(0x15120b),
  install:  new THREE.Color(0x15120b),
};

// The handheld is line art over a dark body: its edges in the accent, its shell a see-through fill a shade under the
// field (so it reads as an object on the disc), no triangle mesh.
const edgeMat = new THREE.LineBasicMaterial({ color: 0xf5c518, transparent: true, opacity: 0.82 });
const shellGhostMat = new THREE.MeshBasicMaterial({
  color: 0x0c0a06,
  transparent: true,
  opacity: 0.6,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
});

const buttonEdgeMats = new Map();
const buttonGhostMats = new Map();

// ---------------------------------------------------------------------------
// 4. Load RGDS Plus GLB Model
// ---------------------------------------------------------------------------
const rig = new THREE.Group();
rig.rotation.order = 'ZXY'; // pitch toward camera (X) before rolling sideways into book mode (Z)
scene.add(rig);

let lidHinge = null;
let lidBaseRotX = 0;
const highlightedButtons = new Set();

const loaderEl = document.getElementById('loader');
const loaderFill = document.getElementById('loader-fill');

const gltfLoader = new GLTFLoader();
gltfLoader.setMeshoptDecoder(MeshoptDecoder);
gltfLoader.load(
  'assets/rgds_plus.min.glb',
  (gltf) => {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 2.45 / maxDim;
    model.scale.setScalar(scale);
    model.position.sub(center.multiplyScalar(scale));

    const meshes = [];
    model.traverse((node) => {
      if (node.name === 'LidHinge') {
        lidHinge = node;
        lidBaseRotX = node.rotation.x;
      }
      if (node.isMesh) meshes.push(node);
    });

    for (const node of meshes) {
      if (node.name === 'Screen_Top') {
        node.material = new THREE.MeshBasicMaterial({ map: topScreen.tex, toneMapped: false });
        node.add(new THREE.LineSegments(new THREE.EdgesGeometry(node.geometry, 20), edgeMat));
      } else if (node.name === 'Screen_Bottom') {
        node.material = new THREE.MeshBasicMaterial({ map: bottomScreen.tex, toneMapped: false });
        node.add(new THREE.LineSegments(new THREE.EdgesGeometry(node.geometry, 20), edgeMat));
      } else if (node.name.startsWith('Btn_')) {
        const bGhost = new THREE.MeshBasicMaterial({ color: 0x0c0a06, transparent: true, opacity: 0.6, depthWrite: false });
        const bEdge = new THREE.LineBasicMaterial({ color: 0xf5c518, transparent: true, opacity: 0.85 });
        node.material = bGhost;
        node.add(new THREE.LineSegments(new THREE.EdgesGeometry(node.geometry, 18), bEdge));
        buttonGhostMats.set(node.name, bGhost);
        buttonEdgeMats.set(node.name, bEdge);
      } else {
        node.material = shellGhostMat;
        node.add(new THREE.LineSegments(new THREE.EdgesGeometry(node.geometry, 18), edgeMat));
      }
    }

    rig.add(model);
    setDualScreen(CHAPTER_SCREENS.hero);

    loaderFill.style.width = '100%';
    requestAnimationFrame(() => {
      loaderEl.style.opacity = '0';
      loaderEl.style.pointerEvents = 'none';
      setTimeout(() => loaderEl.remove(), 500);
    });
  },
  (xhr) => {
    if (xhr.total) loaderFill.style.width = `${Math.min(95, Math.round((xhr.loaded / xhr.total) * 100))}%`;
  },
  (err) => {
    console.error('Failed to load RG DS Plus model:', err);
    loaderEl.remove();
  }
);

// ---------------------------------------------------------------------------
// 5. Scroll Choreography (cached layout metrics, zero reflows) & Interactions
// ---------------------------------------------------------------------------
const sections = CHAPTER_ORDER.map((id) => document.getElementById(id));
const railDots = new Map(
  Array.from(document.querySelectorAll('.chapter-rail a')).map((a) => [a.dataset.dot, a])
);


let sectionMids = [];
let vh = window.innerHeight;
let mobile = window.innerWidth <= 900;

function measureLayout() {
  vh = window.innerHeight;
  mobile = window.innerWidth <= 900;
  sectionMids = sections.map((sec) => (sec ? sec.offsetTop + sec.offsetHeight * 0.5 : 0));
}
measureLayout();

let currentChapter = 'hero';
let selectedViz = 'img/viz/ribbon.jpg';

function activateChapter(id) {
  if (id === currentChapter) return;
  currentChapter = id;
  document.body.dataset.chapter = id;

  sections.forEach((sec) => sec && sec.classList.toggle('is-active', sec.id === id));
  railDots.forEach((dot, key) => {
    const active = key === id;
    dot.classList.toggle('is-active', active);
    if (active) dot.setAttribute('aria-current', 'true');
    else dot.removeAttribute('aria-current');
  });

  chapterT0 = performance.now();
  screensLastDraw = 0;
  if (id === 'music') {
    startViz();
  } else {
    stopViz();
    if (screensReady) drawScreens(performance.now());
    else setDualScreen(CHAPTER_SCREENS[id] || CHAPTER_SCREENS.hero);
  }

  if (id !== 'controls') {
    highlightedButtons.clear();
  }
}

document.querySelectorAll('.viz-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.viz-chip').forEach((c) => {
      c.classList.toggle('is-active', c === chip);
      c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
    });
    selectedViz = chip.dataset.viz;
    if (currentChapter === 'music') startViz();
  });
});

async function startViz() {
  const token = ++vizToken;
  vizLive = false;
  if (screensReady) drawScreens(performance.now());
  else await setDualScreen(CHAPTER_SCREENS.music, selectedViz);
  if (token !== vizToken || currentChapter !== 'music') return;
  viz.setStyle(styleFromPoster(selectedViz));
  if (prefersReducedMotion) {
    viz.still();
    topScreen.tex.needsUpdate = true;
    return;
  }
  vizLive = true;
  vizLastDraw = 0;
}

function stopViz() {
  vizToken++;
  vizLive = false;
}

if (new URLSearchParams(location.search).has('vizdebug')) {
  window.__viz = {
    ids: VIZ_STYLE_IDS,
    snap(id, seconds = 3) {
      vizLive = false;
      viz.setStyle(id);
      viz.seek(seconds);
      topScreen.tex.needsUpdate = true;
      return topScreen.canvas.toDataURL('image/png');
    },
  };
}

document.querySelectorAll('.ctrl-pill').forEach((pill) => {
  const names = (pill.dataset.btn || '').split(',').filter(Boolean);
  const engage = () => {
    document.querySelectorAll('.ctrl-pill').forEach((p) => p.classList.remove('is-active'));
    pill.classList.add('is-active');
    highlightedButtons.clear();
    names.forEach((n) => highlightedButtons.add(n));
  };
  pill.addEventListener('mouseenter', engage);
  pill.addEventListener('focus', engage);
  pill.addEventListener('click', engage);
});

const pointer = { x: 0, y: 0 };
window.addEventListener(
  'pointermove',
  (e) => {
    if (mobile || prefersReducedMotion) return;
    pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
  },
  { passive: true }
);

function sampleScrollPose() {
  const scrollMid = window.scrollY + vh * 0.5;
  let idx = 0;
  let t = 0;

  for (let i = 0; i < sectionMids.length - 1; i++) {
    const a = sectionMids[i];
    const b = sectionMids[i + 1];
    if (scrollMid >= a && scrollMid <= b) {
      idx = i;
      t = Math.max(0, Math.min(1, (scrollMid - a) / Math.max(1, b - a)));
      break;
    }
    if (scrollMid > b) {
      idx = i + 1;
      t = 0;
    }
  }

  const s = t * t * (3 - 2 * t);
  const kA = KEYFRAMES[CHAPTER_ORDER[idx]];
  const kB = KEYFRAMES[CHAPTER_ORDER[Math.min(idx + 1, CHAPTER_ORDER.length - 1)]];

  const activeId = t > 0.5 ? CHAPTER_ORDER[Math.min(idx + 1, CHAPTER_ORDER.length - 1)] : CHAPTER_ORDER[idx];
  activateChapter(activeId);

  const lerp = (a, b) => a + (b - a) * s;
  const z = lerp(kA.z, kB.z);
  let camZ = lerp(kA.camZ, kB.camZ);
  let y = lerp(kA.y, kB.y);
  if (mobile) {
    // A tall window sees little sideways at a fixed vertical field of view: back the camera off until the
    // handheld (2.45 wide, see the model's scale) fills 88% of the width, then lift it into the top part of the
    // screen, above the copy.
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const halfTan = Math.tan((camera.fov * Math.PI) / 360);
    const fit = (2.45 * 0.5) / 0.88 / (halfTan * aspect);
    camZ = z + Math.max(camZ - z, fit);
    y = (camZ - z) * halfTan * 0.42;
  }
  return {
    x: mobile ? 0 : lerp(kA.x, kB.x),
    y,
    z,
    rx: lerp(kA.rx, kB.rx),
    ry: lerp(kA.ry, kB.ry),
    rz: lerp(kA.rz, kB.rz),
    lid: lerp(kA.lid, kB.lid),
    camZ,
  };
}

// ---------------------------------------------------------------------------
// 6. Locked 60fps Render Loop
// ---------------------------------------------------------------------------
const cur = { ...KEYFRAMES.hero };
const curColor = new THREE.Color(0xf5c518);
const curField = new THREE.Color(0x15120b);
const btnIdleFill = new THREE.Color(0x0c0a06);
const btnActiveFill = new THREE.Color(0xf5c518);

let lastTime = performance.now();
let lastScrollY = window.scrollY;
let scrollVel = 0;
let running = true;

document.addEventListener('visibilitychange', () => {
  running = !document.hidden;
  if (running) lastTime = performance.now();
});

function animate(now) {
  requestAnimationFrame(animate);
  if (!running) return;

  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  const rawVel = (window.scrollY - lastScrollY) / Math.max(dt, 0.008);
  lastScrollY = window.scrollY;
  scrollVel += (Math.max(-2400, Math.min(2400, rawVel)) - scrollVel) * (1 - Math.exp(-10 * dt));

  const target = sampleScrollPose();
  const damp = prefersReducedMotion ? 1 : 1 - Math.exp(-8.5 * dt);

  cur.x += (target.x - cur.x) * damp;
  cur.y += (target.y - cur.y) * damp;
  cur.z += (target.z - cur.z) * damp;
  cur.rx += (target.rx - cur.rx) * damp;
  cur.ry += (target.ry - cur.ry) * damp;
  cur.rz += (target.rz - cur.rz) * damp;
  cur.lid += (target.lid - cur.lid) * damp;
  cur.camZ += (target.camZ - cur.camZ) * damp;

  const floatY = prefersReducedMotion ? 0 : Math.sin(now * 0.0014) * 0.035;
  rig.position.set(cur.x, cur.y + floatY, cur.z);
  rig.rotation.set(cur.rx + pointer.y * 0.06, cur.ry + pointer.x * 0.09, cur.rz);

  if (lidHinge) {
    lidHinge.rotation.x = lidBaseRotX + cur.lid;
  }

  camera.position.z = cur.camZ;
  // (a phone's camera stands farther back: thin the fog by as much, or the handheld fades into the field)
  scene.fog.density = mobile ? 0.085 * Math.min(1, 4.5 / cur.camZ) : 0.085;
  camera.lookAt(0, 0, 0);

  const targetColor = CHAPTER_COLORS[currentChapter] || CHAPTER_COLORS.hero;
  curColor.lerp(targetColor, damp * 0.65);
  curField.lerp(CHAPTER_FIELDS[currentChapter] || CHAPTER_FIELDS.hero, damp * 0.65);
  edgeMat.color.copy(curColor);
  pMat.color.copy(curColor);
  scene.fog.color.copy(curField);
  shellGhostMat.color.copy(curField).multiplyScalar(0.55);
  btnIdleFill.copy(shellGhostMat.color);
  discMat.color.copy(curField).lerp(curColor, 0.2);

  // the disc sits behind the handheld on screen: farther from the camera, so farther from the axis by the same ratio
  const discK = (cur.camZ - DISC_Z) / Math.max(0.5, cur.camZ - cur.z);
  disc.position.x = cur.x * discK;
  // (the camera sits a little above the axis and looks down it, and the open handheld's middle is under its origin)
  disc.position.y = cur.y * discK + (camera.position.y * DISC_Z) / cur.camZ - 0.12;

  if (!prefersReducedMotion) {
    const posAttr = pGeo.attributes.position;
    const arr = posAttr.array;
    const speedY = 0.18 + scrollVel * 0.0022;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      let y = arr[i * 3 + 1] + speedY * dt;
      if (y > 5) y -= 10;
      else if (y < -5) y += 10;
      arr[i * 3 + 1] = y;
    }
    posAttr.needsUpdate = true;
    bgParticles.rotation.y = now * 0.00008 + pointer.x * 0.08;
  }

  const pulse = 0.55 + 0.35 * Math.sin(now * 0.007);
  buttonGhostMats.forEach((mat, name) => {
    const eMat = buttonEdgeMats.get(name);
    if (highlightedButtons.has(name)) {
      mat.color.copy(btnActiveFill);
      mat.opacity = pulse;
      if (eMat) {
        eMat.color.setHex(0xffffff);
        eMat.opacity = 1;
      }
    } else {
      mat.color.copy(btnIdleFill);
      mat.opacity = 0.6;
      if (eMat) {
        eMat.color.copy(curColor);
        eMat.opacity = 0.85;
      }
    }
  });

  if (screensReady && !prefersReducedMotion && now - screensLastDraw >= 33) {
    screensLastDraw = now;
    drawScreens(now);
  }
  if (vizLive && now - vizLastDraw >= 33) {
    // (viz-web.js's renderer steps its style and draws the frame in one call; dt in seconds, a hidden tab capped)
    viz.render(vizLastDraw ? Math.min(0.1, (now - vizLastDraw) / 1000) : 1 / 30);
    vizLastDraw = now;
    topScreen.tex.needsUpdate = true;
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  measureLayout();
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
});
