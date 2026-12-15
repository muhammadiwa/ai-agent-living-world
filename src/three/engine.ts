import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 5-120), perilaku dipertahankan. */
export function initEngine(ctx: WorldContext) {
// ---------- renderer / scene / kamera ----------
const canvas = ctx.canvas;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;   // terjadwal di tick (tiap 2 frame)
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf0dcbe, 430, 1080);

const camera = new THREE.PerspectiveCamera(46, 1, 0.5, 1600);
camera.position.set(88, 62, 122);

const controls = new OrbitControls(camera, canvas);
controls.target.set(-4, 12, -6);
controls.enableDamping = true;
controls.dampingFactor = 0.075;   // glide orbit halus, tidak berhenti mendadak
controls.rotateSpeed = 0.72;
controls.zoomSpeed = 0.65;        // zoom gradual
controls.panSpeed = 0.75;
controls.screenSpacePanning = false;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 6;
controls.maxDistance = 340;

// langit sore: gradien shader
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(760, 32, 18),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(0x8fc0e4) },
      mid: { value: new THREE.Color(0xf7d9ae) },
      bot: { value: new THREE.Color(0xfdeed3) },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot;
      void main(){ float h = normalize(vP).y;
        vec3 c = h > 0.04 ? mix(mid, top, smoothstep(0.04, 0.42, h))
                          : mix(bot, mid, smoothstep(-0.08, 0.04, h));
        gl_FragColor = vec4(c, 1.0); }`,
  })
);
scene.add(sky);

// ---------- cahaya sore ----------
const hemi = new THREE.HemisphereLight(0xbfd9ee, 0x8a7a5c, 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd9a8, 2.6);
sun.position.set(-150, 95, 85);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -165; sun.shadow.camera.right = 165;
sun.shadow.camera.top = 165; sun.shadow.camera.bottom = -165;
sun.shadow.camera.far = 520;
sun.shadow.bias = -0.0006;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xaac8e8, 0.35);
fill.position.set(120, 80, -60);
scene.add(fill);

// ---------- helper ----------
// Cache material + geometri: dulu 1.807 material & 4.373 geometri unik untuk
// 4.373 mesh — penyebab utama 6.749 draw call/frame (audit performa 2026-12-15).
const matCache = new Map();
const M = (color, opts = {}) => {
  const key = color + '|' + JSON.stringify(opts);
  let m = matCache.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02, ...opts }); matCache.set(key, m); }
  return m;
};
const geoCache = new Map();
const cachedGeo = (key, make) => {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
};
function box(w, h, d, mat, x = 0, y = 0, z = 0, parent = scene) {
  const m = new THREE.Mesh(cachedGeo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, parent = scene, seg = 14) {
  const m = new THREE.Mesh(cachedGeo(`c${rt},${rb},${h},${seg}`,
    () => new THREE.CylinderGeometry(rt, rb, h, seg)), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function signTexture(text, { w = 2048, h = 256, bg = '#16222e', fg = '#f5efe2', font = 150, spacing = 26 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(245,239,226,.55)'; g.lineWidth = 6;
  g.strokeRect(14, 14, w - 28, h - 28);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = font;
  const setFont = () => { g.font = `600 ${fs}px "Segoe UI", system-ui, sans-serif`;
    try { g.letterSpacing = spacing + 'px'; } catch (e) { /* abaikan */ } };
  setFont();
  while (g.measureText(text).width > w - 130 && fs > 40) { fs -= 6; setFont(); }
  g.fillText(text, w / 2, h / 2 + 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
ctx.seed = 7;
const rnd = () => { ctx.seed = (ctx.seed * 16807) % 2147483647; return ctx.seed / 2147483647; };

  Object.assign(ctx, { canvas, renderer, scene, camera, controls, sky, hemi, sun, fill, matCache, M, geoCache, cachedGeo, box, cyl, signTexture, rnd });
}
