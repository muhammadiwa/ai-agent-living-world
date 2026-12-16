import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { WorldContext } from '../types';

/**
 * Fallback CanvasRenderingContext2D.roundRect untuk browser lama
 * (Safari < 16, Chrome < 99). Dipakai label nama agent + papan pipeline;
 * tanpa fallback keduanya throw dan dunia gagal dibangun. Dipasang di
 * initEngine karena modul ini jalan pertama, sebelum label dibuat.
 */
function installRoundRectFallback() {
  const proto = CanvasRenderingContext2D.prototype as CanvasRenderingContext2D & {
    roundRect?: unknown;
  };
  if (typeof proto.roundRect === 'function') return;
  proto.roundRect = function (
    this: CanvasRenderingContext2D,
    x: number, y: number, w: number, h: number,
    radii: number | { x: number; y: number } | Array<number | { x: number; y: number }> = 0,
  ) {
    const list = Array.isArray(radii) ? radii : [radii];
    const corner = (i: number) => {
      const r = list[Math.min(i, list.length - 1)] ?? 0;
      const rx = typeof r === 'number' ? r : r.x;
      const ry = typeof r === 'number' ? r : r.y;
      return {
        rx: Math.max(0, Math.min(rx, Math.abs(w) / 2)),
        ry: Math.max(0, Math.min(ry, Math.abs(h) / 2)),
      };
    };
    const [tl, tr, br, bl] = [corner(0), corner(1), corner(2), corner(3)];
    const x1 = x + w, y1 = y + h;
    this.moveTo(x + tl.rx, y);
    this.lineTo(x1 - tr.rx, y);
    this.ellipse(x1 - tr.rx, y + tr.ry, tr.rx, tr.ry, 0, -Math.PI / 2, 0);
    this.lineTo(x1, y1 - br.ry);
    this.ellipse(x1 - br.rx, y1 - br.ry, br.rx, br.ry, 0, 0, Math.PI / 2);
    this.lineTo(x + bl.rx, y1);
    this.ellipse(x + bl.rx, y1 - bl.ry, bl.rx, bl.ry, 0, Math.PI / 2, Math.PI);
    this.lineTo(x, y + tl.ry);
    this.ellipse(x + tl.rx, y + tl.ry, tl.rx, tl.ry, 0, Math.PI, Math.PI * 1.5);
    this.closePath();
  };
}

/** Modul hasil migrasi dari main.js (baris 5-120), perilaku dipertahankan. */
export function initEngine(ctx: WorldContext) {
installRoundRectFallback();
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

// ---------- WebGL context lost/restored ----------
// preventDefault() pada 'webglcontextlost' wajib agar browser mau
// me-restore konteks (tanpa itu canvas mati permanen sampai reload).
// Three menginisialisasi ulang state/ekstensi + mengunggah ulang
// geometri/tekstur sendiri saat restore; tugas kita: simpan snapshot
// kamera/mode waktu/status agent (persist sessionStorage, best-effort)
// lalu terapkan lagi + paksa shadow/resize setelah restore.
ctx.contextLost = false;
ctx.contextLostCount = 0;
const CONTEXT_SNAPSHOT_KEY = 'living-world-context-snapshot';
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  ctx.contextLost = true;
  ctx.contextLostCount++;
  try {
    const statuses: Record<string, string> = {};
    if (ctx.agentState) {
      for (const key in ctx.agentState) statuses[key] = ctx.agentState[key].status;
    }
    sessionStorage.setItem(CONTEXT_SNAPSHOT_KEY, JSON.stringify({
      camera: camera.position.toArray(),
      target: controls.target.toArray(),
      timeMode: ctx.timeState ? ctx.timeState.mode : null,
      statuses,
      at: Date.now(),
    }));
  } catch { /* sessionStorage bisa tidak tersedia (file://, private mode) */ }
});
canvas.addEventListener('webglcontextrestored', () => {
  ctx.contextLost = false;
  try {
    const raw = sessionStorage.getItem(CONTEXT_SNAPSHOT_KEY);
    if (raw) {
      const snap = JSON.parse(raw);
      if (Array.isArray(snap.camera)) camera.position.fromArray(snap.camera);
      if (Array.isArray(snap.target)) controls.target.fromArray(snap.target);
      sessionStorage.removeItem(CONTEXT_SNAPSHOT_KEY);
    }
  } catch { /* abaikan: posisi kamera saat ini tetap dipakai */ }
  renderer.shadowMap.needsUpdate = true;
  if (typeof ctx.resize === 'function') ctx.resize();
});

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
const matCache = new Map<string, THREE.MeshStandardMaterial>();
const M = (color: number, opts: THREE.MeshStandardMaterialParameters = {}) => {
  const key = color + '|' + JSON.stringify(opts);
  let m = matCache.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02, ...opts }); matCache.set(key, m); }
  return m;
};
const geoCache = new Map<string, THREE.BufferGeometry>();
const cachedGeo = (key: string, make: () => THREE.BufferGeometry) => {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
};
function box(w: number, h: number, d: number, mat: THREE.Material,
             x = 0, y = 0, z = 0, parent: THREE.Object3D = scene) {
  const m = new THREE.Mesh(cachedGeo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cyl(rt: number, rb: number, h: number, mat: THREE.Material,
             x = 0, y = 0, z = 0, parent: THREE.Object3D = scene, seg = 14) {
  const m = new THREE.Mesh(cachedGeo(`c${rt},${rb},${h},${seg}`,
    () => new THREE.CylinderGeometry(rt, rb, h, seg)), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
interface SignTextureOpts {
  w?: number; h?: number; bg?: string; fg?: string; font?: number; spacing?: number;
}
// Memoize per (teks+opsi): panggilan identik (mis. AMPHITHEATER untuk map +
// emissiveMap) dulu menggambar 2 canvas + 2 tekstur GPU. Resolusi canvas
// dibatasi lebar 1024 (dulu s.d. 2048) dan anisotropy 4 (dulu 8): papan
// tanda dibaca dari jauh, hemat memori tekstur ~4x untuk papan besar.
const signTextureCache = new Map<string, THREE.CanvasTexture>();
function signTexture(text: string,
                     { w = 2048, h = 256, bg = '#16222e', fg = '#f5efe2', font = 150, spacing = 26 }: SignTextureOpts = {}) {
  const key = [text, w, h, bg, fg, font, spacing].join('|');
  const hit = signTextureCache.get(key);
  if (hit) return hit;
  const scale = Math.min(1, 1024 / w);
  const cw = Math.round(w * scale), ch = Math.round(h * scale);
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
  g.strokeStyle = 'rgba(245,239,226,.55)'; g.lineWidth = Math.max(2, 6 * scale);
  const inset = Math.max(6, 14 * scale);
  g.strokeRect(inset, inset, cw - inset * 2, ch - inset * 2);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = font * scale;
  const setFont = () => { g.font = `600 ${fs}px "Segoe UI", system-ui, sans-serif`;
    try { g.letterSpacing = (spacing * scale) + 'px'; } catch (e) { /* abaikan */ } };
  setFont();
  while (g.measureText(text).width > cw - 130 * scale && fs > 40 * scale) { fs -= 6 * scale; setFont(); }
  g.fillText(text, cw / 2, ch / 2 + 6 * scale);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  signTextureCache.set(key, t);
  return t;
}
ctx.seed = 7;
const rnd = () => { ctx.seed = (ctx.seed * 16807) % 2147483647; return ctx.seed / 2147483647; };

  Object.assign(ctx, { canvas, renderer, scene, camera, controls, sky, hemi, sun, fill, matCache, M, geoCache, cachedGeo, box, cyl, signTexture, signTextureCache, rnd });
}
