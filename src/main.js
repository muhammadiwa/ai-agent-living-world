import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------- renderer / scene / kamera ----------
const canvas = document.getElementById('scene');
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
  const g = c.getContext('2d');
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
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// ---------- laut, pulau persegi, gunung ----------
const sea = new THREE.Mesh(
  new THREE.CircleGeometry(740, 64),
  M(0x2e7fa8, { roughness: 0.32, metalness: 0.1 })
);
sea.rotation.x = -Math.PI / 2; sea.position.y = -2.4; sea.receiveShadow = true;
scene.add(sea);

box(228, 3, 228, M(0xe8d3a2, { roughness: 1 }), 0, -1.7, 0);            // pasir
const grass = box(210, 2.4, 210, M(0x74a95e, { roughness: 1 }), 0, -1.2, 0); // rumput, permukaan y=0
grass.castShadow = false;

// gunung alami: cincin lereng ber-noise (bukan kerucut), puncak bergeser,
// garis salju tidak rata, warna batu menyatu ke langit sore lewat fog
function hashNoise(a, b) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function mountain(x, z, r, h, seedOff) {
  const LEVELS = 11, SEGS = 38;
  const pos = [], col = [], idx = [];
  const rockA = new THREE.Color(0x546c84), rockB = new THREE.Color(0x7d97ad);
  const snowC = new THREE.Color(0xf6f9fc), tmp = new THREE.Color();
  const peakShift = (hashNoise(seedOff, 3) - 0.5) * r * 0.55;
  for (let li = 0; li <= LEVELS; li++) {
    const t = li / LEVELS;                                  // 0 kaki → 1 puncak
    const y = -4 + t * (h + 4);
    const profile = Math.pow(1 - t, 0.82);                  // lereng melandai di kaki
    for (let si = 0; si <= SEGS; si++) {
      const a = (si / SEGS) * Math.PI * 2;
      // ridge: tonjolan besar + detail kecil, konsisten antar-level
      const ridge = 1
        + 0.38 * Math.sin(a * 3 + seedOff * 2.1)
        + 0.22 * Math.sin(a * 5 - seedOff * 1.3 + t * 2.2)
        + 0.10 * Math.sin(a * 9 + seedOff * 4.7 - t * 3.5)
        + (hashNoise(si % SEGS, seedOff) - 0.5) * 0.16 * (1 - t);
      const rad = Math.max(r * profile * ridge, 0.6);
      const cx = peakShift * t * t;
      pos.push(cx + Math.cos(a) * rad, y, Math.sin(a) * rad * 0.62);
      // warna: batu bervariasi, salju hanya di atas garis tak rata dekat puncak
      const snowLine = 0.865 + 0.045 * Math.sin(a * 4 + seedOff) + (hashNoise(si % SEGS, seedOff + 9) - 0.5) * 0.05;
      tmp.copy(rockA).lerp(rockB, hashNoise(si % SEGS, li + seedOff) * 0.8 + t * 0.2);
      if (t > snowLine) tmp.lerp(snowC, Math.min(1, (t - snowLine) / 0.06));
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let li = 0; li < LEVELS; li++) for (let si = 0; si < SEGS; si++) {
    const a = li * (SEGS + 1) + si, b = a + SEGS + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 1, metalness: 0,
  }));
  m.position.set(x, 0, z);
  m.rotation.y = hashNoise(seedOff, 7) * Math.PI;
  scene.add(m);
}
// lebih jauh & lebih rendah dari sebelumnya: latar, bukan pemeran utama
mountain(-310, -465, 200, 64, 11); mountain(-95, -515, 250, 80, 23);
mountain(140, -495, 215, 72, 37); mountain(360, -440, 175, 58, 41);
mountain(-510, -385, 160, 52, 53); mountain(545, -365, 150, 48, 67);

// awan sore
const cloudMat = M(0xfff6e8, { roughness: 1, transparent: true, opacity: 0.92 });
function cloud(x, y, z, s) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(6 + rnd() * 6, 18, 14), cloudMat);
    b.position.set(i * 8 - 16 + rnd() * 4, rnd() * 2.5, rnd() * 5 - 2.5);
    b.scale.y = 0.42; g.add(b);
  }
  g.position.set(x, y, z); g.scale.setScalar(s); scene.add(g);
}
cloud(-150, 118, -190, 1.7); cloud(60, 132, -230, 2.1);
cloud(190, 108, -120, 1.4); cloud(-230, 126, -60, 1.5);

// ---------- gedung kantor utama ----------
const office = new THREE.Group();
office.position.set(-8, 0, -20);
scene.add(office);
// FH 7.0: furnitur/avatar berskala besar, lantai 5.4 terasa pendek (kepala hampir jedot)
const BW = 48, BD = 28, FH = 7.0, FLOORS = 4, BH = FH * FLOORS;

// badan: keempat lantai berongga (interior nyata L1-L4, gedung tetap utuh)
// dinding timur tiap lantai punya bukaan pintu lift (z 5.4..8.4, tinggi 4.6)
// menuju lift kaca di sisi timur; furnitur tidak boleh menghalanginya
const wallMat = M(0xe9e0cd, { roughness: 0.92 });
const STAIR_DOOR_Z = 6.9;
for (let f = 0; f < FLOORS; f++) {
  const y0 = f * FH;
  box(BW, FH, 0.6, wallMat, 0, y0 + FH / 2, -BD / 2 + 0.3, office);                 // dinding belakang
  box(0.6, FH, BD, wallMat, -(BW / 2 - 0.3), y0 + FH / 2, 0, office);               // dinding barat
  box(0.6, FH, 19.4, wallMat, BW / 2 - 0.3, y0 + FH / 2, -4.3, office);             // timur: segmen belakang pintu
  box(0.6, FH, 5.6, wallMat, BW / 2 - 0.3, y0 + FH / 2, 11.2, office);              // timur: segmen depan pintu
  box(0.6, FH - 4.6, 3.0, wallMat, BW / 2 - 0.3, y0 + 4.6 + (FH - 4.6) / 2, STAIR_DOOR_Z, office); // lintel pintu lift
  box(BW, 0.55, 0.6, wallMat, 0, y0 + FH - 0.27, BD / 2 - 0.3, office);             // balok atas fasad
  box(BW, 0.5, 0.6, wallMat, 0, y0 + 0.25, BD / 2 - 0.3, office);                   // ambang bawah fasad
  if (f > 0) box(BW - 1.2, 0.36, BD - 1.2, M(0xcbb691, { roughness: 0.9 }), 0, y0 - 0.18, 0, office); // slab lantai
}
// plint keliling (bukan blok solid, agar interior L1 tidak terisi)
for (const sz of [-1, 1]) box(BW + 1.6, 1.1, 1.2, M(0x9a8b72), 0, 0.55, sz * (BD / 2 + 0.2), office);
box(1.2, 1.1, BD + 1.6, M(0x9a8b72), -(BW / 2 + 0.2), 0.55, 0, office);
// plint timur terputus di pintu lift (plint utuh menutup bawah pintu 1,1)
box(1.2, 1.1, 20.0, M(0x9a8b72), BW / 2 + 0.2, 0.55, -4.8, office);
box(1.2, 1.1, 6.1, M(0x9a8b72), BW / 2 + 0.2, 0.55, 11.75, office);
// grup fasad depan per lantai: fasad lantai yang sedang dimasuki dibuka
// (disembunyikan) agar interior terlihat; lantai lain tetap utuh
const frontGroups = [];
for (let f = 0; f < FLOORS; f++) { const g = new THREE.Group(); office.add(g); frontGroups.push(g); }
const frontL1 = frontGroups[0];
// pintu geser otomatis utama (lift diatur mesin journey): dianimasikan di tick()
const animatedDoors = [];
// pita lantai: hanya strip keliling tepi (bukan slab solid, agar plafon L1 terlihat dari dalam)
for (let f = 1; f < FLOORS; f++) {
  const bandMat = M(0xcbbd9e);
  for (const sz of [-1, 1]) box(BW + 0.5, 0.55, 0.7, bandMat, 0, f * FH, sz * (BD / 2 - 0.1), office);
  for (const sx of [-1, 1]) box(0.7, 0.55, BD + 0.5, bandMat, sx * (BW / 2 - 0.1), f * FH, 0, office);
}

// fasad kaca depan (+z)
const glassMat = M(0x4a6b80, { roughness: 0.22, metalness: 0.45 });
const litMat = M(0xffc978, { emissive: 0xffa63d, emissiveIntensity: 0.95, roughness: 0.4 });
const mullMat = M(0x2b3540, { roughness: 0.5, metalness: 0.4 });
const glassL1Mat = M(0x9fc4d8, { roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.16, depthWrite: false });
for (let f = 0; f < FLOORS; f++) {
  const y = f * FH + FH / 2 + 0.15;
  const parent = frontGroups[f];   // fasad per lantai bisa dibuka saat lantai itu dimasuki
  if (f === 0) {
    for (const sx of [-1, 1]) {
      const seg = box(17.6, FH - 1.5, 0.35, glassL1Mat, sx * 13.7, y, BD / 2 + 0.12, parent);
      seg.castShadow = false;
    }
  } else {
    const pane = box(BW - 3, FH - 1.5, 0.35, glassMat, 0, y, BD / 2 + 0.12, parent);
    pane.castShadow = false;
  }
  for (let i = 0; i < 12; i++) {
    const x = -BW / 2 + 3.4 + i * ((BW - 6.8) / 11);
    if (f === 0 && Math.abs(x) < 4.8) continue;   // bukaan pintu utama bebas mullion
    box(0.32, FH - 1.4, 0.5, mullMat, x, y, BD / 2 + 0.16, parent).castShadow = false;
    if (f > 0 && rnd() < 0.26) {
      const lit = new THREE.Mesh(new THREE.PlaneGeometry(2.9, FH - 2.1), litMat);
      lit.position.set(x + 1.75, y, BD / 2 + 0.34); parent.add(lit);
    }
  }
  box(BW - 2.6, 0.34, 0.5, mullMat, 0, y + (FH - 1.5) / 2, BD / 2 + 0.16, parent).castShadow = false;
  box(BW - 2.6, 0.34, 0.5, mullMat, 0, y - (FH - 1.5) / 2, BD / 2 + 0.16, parent).castShadow = false;
}
// jendela samping
for (const sx of [-1]) for (let f = 0; f < FLOORS; f++) for (let i = 0; i < 4; i++) {
  const w = box(0.3, FH - 2.6, 3.4, rnd() < 0.3 ? litMat : glassMat, sx * (BW / 2 + 0.1), f * FH + FH / 2 + 0.15, -9 + i * 6, office);
  w.castShadow = false;
}
// pintu masuk geser otomatis + kanopi (tetap terlihat saat fasad L1 dibuka)
{
  const leaves = [];
  for (const sx of [-1, 1]) {
    const leaf = new THREE.Group();
    leaf.position.set(sx * 2.2, 0, BD / 2 + 0.42); office.add(leaf);
    box(4.3, 5.35, 0.2, glassL1Mat, 0, 2.68, 0, leaf).castShadow = false;
    box(4.3, 0.3, 0.3, mullMat, 0, 5.28, 0, leaf);
    box(4.3, 0.42, 0.3, mullMat, 0, 0.24, 0, leaf);
    box(0.3, 5.35, 0.3, mullMat, -sx * 2.0, 2.68, 0, leaf);
    cyl(0.07, 0.07, 2.3, M(0xd8c690, { metalness: 0.7, roughness: 0.3 }), -sx * 1.62, 2.6, 0.36, leaf);
    leaves.push({ m: leaf, axis: 'x', closed: sx * 2.2, open: sx * 5.6 });
  }
  animatedDoors.push({ center: new THREE.Vector3(-8, 2.8, -5.5), leaves, amount: 0 });
}
box(13, 0.45, 4.6, M(0x33424f, { roughness: 0.45, metalness: 0.35 }), 0, 6.35, BD / 2 + 2.2, office);
for (const dx of [-5.8, 5.8]) cyl(0.16, 0.16, 6.35, mullMat, dx, 3.18, BD / 2 + 4.2, office);

// atap pelana
const roofMat = M(0x3d4c5c, { roughness: 0.65, metalness: 0.15 });
const roofH = 6.4, slopeLen = Math.hypot(BD / 2 + 1.6, roofH), slopeAng = Math.atan2(roofH, BD / 2 + 1.6);
for (const s of [1, -1]) {
  const slab = box(BW + 3.4, 0.5, slopeLen, roofMat, 0, BH + roofH / 2 + 0.1, s * (BD / 4 + 0.4), office);
  slab.rotation.x = s * slopeAng;
}
box(BW + 3.6, 0.7, 1.1, M(0x2e3c4a), 0, BH + roofH + 0.25, 0, office); // bubungan
for (const sx of [-1, 1]) { // segitiga gable
  const shape = new THREE.Shape();
  shape.moveTo(-BD / 2, 0); shape.lineTo(BD / 2, 0); shape.lineTo(0, roofH); shape.closePath();
  const gable = new THREE.Mesh(new THREE.ShapeGeometry(shape), M(0xe2d6bd, { side: THREE.DoubleSide }));
  gable.rotation.y = Math.PI / 2;
  gable.position.set(sx * BW / 2, BH, 0);
  gable.castShadow = true; office.add(gable);
}
// sign gedung: hanya AI AGENT LIVING WORLD, utuh di atas tepi atap depan
const signBoard = new THREE.Mesh(
  new THREE.BoxGeometry(36, 4.0, 0.5),
  [mullMat, mullMat, mullMat, mullMat,
   new THREE.MeshStandardMaterial({ map: signTexture('AI AGENT LIVING WORLD', { font: 138 }), roughness: 0.5 }),
   mullMat]
);
signBoard.position.set(0, BH + 3.1, BD / 2 + 1.15);
signBoard.castShadow = true; office.add(signBoard);
for (const dx of [-15, 15]) cyl(0.14, 0.14, 3.4, mullMat, dx, BH + 0.6, BD / 2 + 1.0, office);

// ---- detail fasad: pilaster sudut, sirip vertikal, rel tengah jendela ----
const trimMat = M(0xbfae8d, { roughness: 0.8 });
for (const sx of [-1, 1]) {
  box(1.3, BH, 1.3, trimMat, sx * (BW / 2 - 0.2), BH / 2, BD / 2 - 0.2, office);       // pilaster sudut depan
  box(0.55, BH - 1.2, 0.9, mullMat, sx * (BW / 2 - 2.1), BH / 2, BD / 2 + 0.35, office); // sirip vertikal
  box(1.3, BH, 1.3, trimMat, sx * (BW / 2 - 0.2), BH / 2, -BD / 2 + 0.2, office);      // pilaster belakang
}
for (let f = 0; f < FLOORS; f++) {
  const y = f * FH + FH / 2 + 0.15;
  if (f === 0) for (const sx of [-1, 1])
    box(17.8, 0.22, 0.46, mullMat, sx * 13.6, y, BD / 2 + 0.18, frontGroups[f]).castShadow = false;
  else box(BW - 2.6, 0.22, 0.46, mullMat, 0, y, BD / 2 + 0.18, frontGroups[f]).castShadow = false; // rel tengah
  if (f > 0) { // garis bayang lis lantai: strip tepi saja, bukan slab solid penutup plafon
    for (const sz of [-1, 1]) box(BW + 0.56, 0.18, 0.6, M(0xa8946f), 0, f * FH - 0.42, sz * (BD / 2 - 0.02), office);
    for (const sx of [-1, 1]) box(0.6, 0.18, BD + 0.56, M(0xa8946f), sx * (BW / 2 - 0.02), f * FH - 0.42, 0, office);
  }
}
// rangka jendela samping (atas-bawah)
for (const sx of [-1]) for (let f = 0; f < FLOORS; f++) for (let i = 0; i < 4; i++) {
  const wy = f * FH + FH / 2 + 0.15, wz = -9 + i * 6;
  box(0.36, 0.26, 3.7, mullMat, sx * (BW / 2 + 0.12), wy + (FH - 2.6) / 2 + 0.12, wz, office).castShadow = false;
  box(0.36, 0.26, 3.7, mullMat, sx * (BW / 2 + 0.12), wy - (FH - 2.6) / 2 - 0.12, wz, office).castShadow = false;
  box(0.36, FH - 2.5, 0.24, mullMat, sx * (BW / 2 + 0.12), wy, wz, office).castShadow = false;
}
// ---- pintu masuk: anak tangga, rangka + gagang pintu geser, lampu kanopi ----
for (let i = 0; i < 3; i++)
  box(12 - i * 0.8, 0.24, 1.1, M(0xc9bb9c, { roughness: 1 }), 0, 0.12 + i * 0.22, BD / 2 + 2.6 - i * 0.85, office);
box(9.6, 0.5, 0.6, trimMat, 0, 5.92, BD / 2 + 0.25, office);                             // ambang atas pintu
for (const dx of [-4.55, 4.55]) box(0.34, 5.7, 0.55, mullMat, dx, 2.85, BD / 2 + 0.3, office);
const transom = box(8.6, 0.85, 0.2, litMat, 0, 5.3, BD / 2 + 0.48, office); transom.castShadow = false;
box(12.6, 0.18, 4.2, glassMat, 0, 6.67, BD / 2 + 2.2, office).castShadow = false;         // atap kaca kanopi
const canopyStrip = box(12.8, 0.16, 0.3,
  M(0xffd9a0, { emissive: 0xffb45e, emissiveIntensity: 1.7 }), 0, 6.17, BD / 2 + 4.45, office);
canopyStrip.castShadow = false;
// ---- relief atap: rusuk genteng mengikuti lereng + fascia + jendela gable ----
const ribMat = M(0x2f3e4e, { roughness: 0.6, metalness: 0.18 });
for (const s of [1, -1]) {
  for (let x = -BW / 2 - 0.6; x <= BW / 2 + 0.6; x += 3.4) {
    const rib = box(0.24, 0.24, slopeLen - 0.5, ribMat, x,
      BH + roofH / 2 + 0.48, s * (BD / 4 + 0.55), office);
    rib.rotation.x = s * slopeAng; rib.castShadow = false;
  }
  const fascia = box(BW + 3.6, 0.85, 0.4, ribMat, 0, BH + 0.15, s * (BD / 2 + 1.75), office);
  fascia.castShadow = false;
}
for (let x = -BW / 2; x <= BW / 2; x += 4.8)                                            // segmen bubungan
  box(4.2, 0.34, 1.35, ribMat, x, BH + roofH + 0.72, 0, office).castShadow = false;
for (const sx of [-1, 1]) {                                                              // jendela bundar gable
  const win = new THREE.Mesh(new THREE.CircleGeometry(1.55, 28), litMat);
  win.rotation.y = sx * Math.PI / 2;
  win.position.set(sx * (BW / 2 + 0.08), BH + 2.7, 0); office.add(win);
  const ringFrame = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.16, 10, 32), mullMat);
  ringFrame.rotation.y = Math.PI / 2;
  ringFrame.position.copy(win.position); office.add(ringFrame);
}

// ---------- plaza, gerbang, jalur pejalan kaki ----------
const paveMat = M(0xd8cfbc, { roughness: 1 });
const plaza = box(58, 0.22, 30, paveMat, -8, 0.11, 9); plaza.castShadow = false;
const path = box(7, 0.2, 38, paveMat, -8, 0.1, 42); path.castShadow = false;
// petak bunga + bangku plaza
const flowerCols = [0xd96a7b, 0xe8a13c, 0xc95d8f, 0xe4e0f0];
for (const [fx, fz] of [[-30, 2], [14, 2], [-30, 16], [14, 16]]) {
  box(9, 0.7, 3.4, M(0x8a7a5f), fx, 0.35, fz);
  for (let i = 0; i < 14; i++) {
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8),
      M(flowerCols[i % 4], { roughness: 0.9 }));
    fl.position.set(fx - 3.8 + rnd() * 7.6, 0.95, fz - 1.1 + rnd() * 2.2);
    fl.castShadow = true; scene.add(fl);
  }
}
for (const [bx, bz] of [[-22, 9], [6, 9], [-22, 20], [6, 20]]) {
  box(4.2, 0.28, 1.2, M(0x9a6b44), bx, 0.85, bz);
  box(4.2, 1.0, 0.24, M(0x9a6b44), bx, 1.35, bz + 0.55);
  for (const dx of [-1.7, 1.7]) box(0.3, 0.75, 1.0, mullMat, bx + dx, 0.38, bz);
}
// gerbang utama sejajar pintu masuk (x=-8) di tepi plaza
const gateMat = M(0x33424f, { roughness: 0.45, metalness: 0.35 });
for (const dx of [-5.2, 5.2]) {
  box(1.5, 6.4, 1.5, M(0xe9e0cd), -8 + dx, 3.2, 25);
  box(1.9, 0.5, 1.9, gateMat, -8 + dx, 6.6, 25);
}
box(13.4, 1.5, 0.7, gateMat, -8, 6.1, 25);
const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 1.35),
  new THREE.MeshStandardMaterial({ map: signTexture('AI AGENT LIVING WORLD', { font: 120, h: 200 }), roughness: 0.5 }));
gateSign.position.set(-8, 6.1, 25.42); scene.add(gateSign);
// pos keamanan di samping gerbang
box(4.4, 3.4, 4.4, M(0xe9e0cd), 1.5, 1.7, 25);
box(5.4, 0.4, 5.4, roofMat, 1.5, 3.65, 25);
box(3.6, 1.5, 0.2, glassMat, 1.5, 2.1, 27.25).castShadow = false;

// ---------- lanskap: jalur penghubung, taman, semak ----------
const pathMat = M(0xe0d5bd, { roughness: 1 });
function pathSeg(x1, z1, x2, z2, w = 3.6) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const p = box(len, 0.18, w, pathMat, (x1 + x2) / 2, 0.09, (z1 + z2) / 2);
  p.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  p.castShadow = false;
  // tepi jalur lebih gelap tipis
  for (const s of [-1, 1]) {
    const e = box(len, 0.2, 0.28, M(0xb3a37f, { roughness: 1 }),
      (x1 + x2) / 2 - Math.sin(Math.atan2(z2 - z1, x2 - x1)) * s * (w / 2),
      0.1, (z1 + z2) / 2 + Math.cos(Math.atan2(z2 - z1, x2 - x1)) * s * (w / 2));
    e.rotation.y = p.rotation.y; e.castShadow = false;
  }
}
// gerbang/plaza → CAFE (barat), plaza → futsal (timur), jalur depan → parkir
pathSeg(-36, 14, -46, 17); pathSeg(-46, 17, -52, 19, 3.2);
pathSeg(20, 10, 27, 4); pathSeg(27, 4, 30, -1, 3.2);
pathSeg(-4, 44, 18, 38, 3.2); pathSeg(18, 38, 34, 30, 3.2);
pathSeg(-12, 44, -34, 34, 3.2); pathSeg(-34, 34, -48, 24, 3.2);

// petak rumput bervariasi agar bidang hijau tidak flat
for (let i = 0; i < 26; i++) {
  const gx = -78 + rnd() * 156, gz = -84 + rnd() * 136;
  if (Math.abs(gx + 8) < 34 && gz > -8 && gz < 28) continue;      // plaza
  if (gx > 26 && gx < 74 && gz > -26 && gz < 34) continue;        // futsal + parkir
  const patch = new THREE.Mesh(new THREE.CircleGeometry(4 + rnd() * 7, 20),
    M(rnd() < 0.5 ? 0x6b9c55 : 0x82b56b, { roughness: 1 }));
  patch.rotation.x = -Math.PI / 2; patch.position.set(gx, 0.03, gz);
  patch.scale.y = 0.62; patch.receiveShadow = true; scene.add(patch);
}
// semak & rumpun bunga di sepanjang jalur dan tepi plaza
const shrubCols = [0x4e8f4a, 0x5da355, 0x3f7d44, 0x6aa860];
function shrub(x, z, s = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.95 - i * 0.16, 12, 10),
      M(shrubCols[Math.floor(rnd() * 4)], { roughness: 1, flatShading: true }));
    b.position.set((rnd() - 0.5) * 1.1, 0.62 + i * 0.34, (rnd() - 0.5) * 1.1);
    b.scale.y = 0.78; b.castShadow = true; g.add(b);
  }
  if (rnd() < 0.55) for (let i = 0; i < 6; i++) {
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6),
      M(flowerCols[Math.floor(rnd() * 4)], { roughness: 0.9 }));
    fl.position.set((rnd() - 0.5) * 1.7, 0.95 + rnd() * 0.55, (rnd() - 0.5) * 1.7);
    g.add(fl);
  }
  g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
}
[[-40, 10.5], [-47, 13.5], [-40, 20.5], [24, 11], [29, 7.5], [23, 2],
 [-16, 32], [0, 32], [-16, 50], [0, 50], [12, 42], [-26, 40],
 [-38, -2], [22, -2], [-38, 24], [14, 30], [36, 36], [-52, 30]
].forEach(([x, z]) => shrub(x, z, 0.9 + rnd() * 0.5));
// pagar tanaman rendah mengapit jalur depan
for (const hx of [-13.5, -2.5]) {
  const hedge = box(1.1, 1.0, 30, M(0x477f43, { roughness: 1, flatShading: true }), hx, 0.5, 40);
  hedge.castShadow = true;
}
// bangku tambahan menghadap taman depan + tempat sampah kecil
for (const [bx, bz, ry] of [[-20, 36, 0.5], [8, 40, -0.4], [30, 20, -1.2]]) {
  const bench = new THREE.Group(); bench.position.set(bx, 0, bz); bench.rotation.y = ry;
  box(4.2, 0.28, 1.2, M(0x9a6b44), 0, 0.85, 0, bench);
  box(4.2, 1.0, 0.24, M(0x9a6b44), 0, 1.35, 0.55, bench);
  for (const dx of [-1.7, 1.7]) box(0.3, 0.75, 1.0, mullMat, dx, 0.38, 0, bench);
  scene.add(bench);
  cyl(0.42, 0.36, 1.05, M(0x5a6a72, { roughness: 0.6, metalness: 0.4 }), bx + 2.9, 0.53, bz + 0.4);
}

// ---------- CAFE ----------
const cafe = new THREE.Group(); cafe.position.set(-60, 0, 6); cafe.rotation.y = 0.5; scene.add(cafe);
box(17, 5.6, 12, M(0xf0e3cb), 0, 2.8, 0, cafe);
box(17.8, 0.7, 12.8, M(0x9a8b72), 0, 0.35, 0, cafe);
for (let i = 0; i < 4; i++) box(3.1, 3.2, 0.25, i % 2 ? litMat : glassMat, -6 + i * 4, 2.9, 6.1, cafe).castShadow = false;
const cafeRoofH = 3.4, cafeSlope = Math.hypot(7.2, cafeRoofH), cafeAng = Math.atan2(cafeRoofH, 7.2);
for (const s of [1, -1]) {
  const slab = box(19.4, 0.42, cafeSlope, M(0x8a4f3a, { roughness: 0.8 }), 0, 5.6 + cafeRoofH / 2, s * 3.4, cafe);
  slab.rotation.x = s * cafeAng;
}
box(19.6, 0.55, 0.9, M(0x6e3e2d), 0, 5.6 + cafeRoofH + 0.15, 0, cafe);
// sign atap CAFE berdiri utuh di atas bubungan
const cafeSign = new THREE.Mesh(
  new THREE.BoxGeometry(13.5, 3.1, 0.45),
  [mullMat, mullMat, mullMat, mullMat,
   new THREE.MeshStandardMaterial({ map: signTexture('☕ C A F E', { w: 1600, h: 360, font: 205, bg: '#3a2a20', spacing: 34 }), roughness: 0.5 }),
   mullMat]
);
cafeSign.position.set(0, 5.6 + cafeRoofH + 2.15, 0);
cafeSign.castShadow = true; cafe.add(cafeSign);
for (const dx of [-5, 5]) cyl(0.13, 0.13, 2.6, mullMat, dx, 5.6 + cafeRoofH + 0.4, 0, cafe);
// teras: meja, kursi, payung
const terrace = box(19, 0.2, 8, M(0xcbb593, { roughness: 1 }), 0, 0.1, 10.2, cafe); terrace.castShadow = false;
for (const [tx, tz] of [[-6, 9.5], [0, 11], [6, 9.5]]) {
  cyl(1.35, 1.35, 0.16, M(0xf5efe2), tx, 1.45, tz, cafe);
  cyl(0.12, 0.12, 1.4, mullMat, tx, 0.72, tz, cafe);
  const umb = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.15, 10), M(0xc9553e, { roughness: 0.85 }));
  umb.position.set(tx, 3.9, tz); umb.castShadow = true; cafe.add(umb);
  cyl(0.09, 0.09, 3.6, mullMat, tx, 1.9, tz, cafe);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const cx = tx + Math.cos(a) * 2.15, cz = tz + Math.sin(a) * 2.15;
    box(0.95, 0.16, 0.95, M(0x7a5a3c), cx, 0.8, cz, cafe);
    box(0.95, 1.05, 0.16, M(0x7a5a3c), cx + Math.cos(a) * 0.45, 1.3, cz + Math.sin(a) * 0.45, cafe)
      .rotation.y = -a + Math.PI / 2;
  }
}

// ---------- lapangan futsal (timur) ----------
const futsal = new THREE.Group(); futsal.position.set(50, 0, -8); scene.add(futsal);
function courtTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640;
  const g = c.getContext('2d');
  g.fillStyle = '#3f8f57'; g.fillRect(0, 0, 1024, 640);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; g.fillRect(i * 128, 0, 128, 640); }
  g.strokeStyle = '#f5f7f2'; g.lineWidth = 7;
  g.strokeRect(36, 36, 952, 568);
  g.beginPath(); g.moveTo(512, 36); g.lineTo(512, 604); g.stroke();
  g.beginPath(); g.arc(512, 320, 92, 0, Math.PI * 2); g.stroke();
  g.strokeRect(36, 190, 150, 260); g.strokeRect(838, 190, 150, 260);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const court = new THREE.Mesh(new THREE.BoxGeometry(38, 0.24, 24),
  [M(0x35784a), M(0x35784a), new THREE.MeshStandardMaterial({ map: courtTexture(), roughness: 0.95 }),
   M(0x35784a), M(0x35784a), M(0x35784a)]);
court.position.y = 0.12; court.receiveShadow = true; futsal.add(court);
for (const sx of [-1, 1]) { // gawang
  const goal = new THREE.Group(); goal.position.set(sx * 17.4, 0, 0); goal.rotation.y = sx > 0 ? Math.PI : 0;
  const postMat = M(0xf5f7f2, { roughness: 0.4 });
  for (const dz of [-2.6, 2.6]) cyl(0.11, 0.11, 2.6, postMat, 0, 1.3, dz, goal);
  const bar = cyl(0.11, 0.11, 5.4, postMat, 0, 2.6, 0, goal); bar.rotation.x = Math.PI / 2;
  const net = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.5, 5.2),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 1 }));
  net.position.set(-0.9, 1.25, 0); goal.add(net);
  futsal.add(goal);
}
// pagar + lampu sorot
const fenceMat = M(0x5a6a72, { roughness: 0.5, metalness: 0.5 });
for (let x = -20; x <= 20; x += 4) for (const z of [-13.5, 13.5]) cyl(0.09, 0.09, 3.4, fenceMat, x, 1.7, z, futsal);
for (const z of [-13.5, 13.5]) box(40.5, 0.14, 0.14, fenceMat, 0, 3.35, z, futsal);
const floodMat = M(0x2b3540, { emissive: 0xfff2cf, emissiveIntensity: 0.55 });
for (const [lx, lz] of [[-21, -14.5], [21, -14.5], [-21, 14.5], [21, 14.5]]) {
  cyl(0.16, 0.2, 9.5, fenceMat, lx, 4.75, lz, futsal);
  box(2.2, 1.0, 0.4, floodMat, lx, 9.8, lz, futsal);
}

// ---------- jalan melingkar dua lajur ----------
// asimetris: sisi depan tetap z=64, sisi belakang digeser ke pinggir pulau
// z=-92 (tepi rumput -105) agar area/taman belakang jauh lebih lebar
const ROAD = { hx: 84, hz: 78, cz: -14, r: 30, w: 11.5 };
const ROAD_FRONT = ROAD.cz + ROAD.hz;   // 64
const ROAD_BACK = ROAD.cz - ROAD.hz;    // -92
function roundedRectShape(hx, hz, r) {
  const s = new THREE.Shape();
  s.moveTo(-hx + r, -hz);
  s.lineTo(hx - r, -hz); s.absarc(hx - r, -hz + r, r, -Math.PI / 2, 0);
  s.lineTo(hx, hz - r); s.absarc(hx - r, hz - r, r, 0, Math.PI / 2);
  s.lineTo(-hx + r, hz); s.absarc(-hx + r, hz - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-hx, -hz + r); s.absarc(-hx + r, -hz + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
function ring(hx, hz, r, inset, mat, y) {
  const shape = roundedRectShape(hx, hz, r);
  shape.holes.push(roundedRectShape(hx - inset, hz - inset, Math.max(r - inset, 2)));
  const m = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), mat);
  m.rotation.x = -Math.PI / 2; m.position.set(0, y, ROAD.cz); m.receiveShadow = true;
  scene.add(m); return m;
}
ring(ROAD.hx + ROAD.w / 2 + 1.8, ROAD.hz + ROAD.w / 2 + 1.8, ROAD.r + ROAD.w / 2 + 1.8, ROAD.w + 3.6, M(0xcfc4ab, { roughness: 1 }), 0.04); // trotoar
ring(ROAD.hx + ROAD.w / 2, ROAD.hz + ROAD.w / 2, ROAD.r + ROAD.w / 2, ROAD.w, M(0x3c4148, { roughness: 0.96 }), 0.09);                    // aspal
ring(ROAD.hx + ROAD.w / 2 - 0.45, ROAD.hz + ROAD.w / 2 - 0.45, ROAD.r + ROAD.w / 2 - 0.45, 0.4, M(0xe8e4d8), 0.12);                        // garis tepi luar
ring(ROAD.hx - ROAD.w / 2 + 0.85, ROAD.hz - ROAD.w / 2 + 0.85, ROAD.r - ROAD.w / 2 + 0.85, 0.4, M(0xe8e4d8), 0.12);                        // garis tepi dalam

// parametrisasi garis tengah jalan (rounded-rect) untuk marka + kendaraan
const SEG = [];
{
  const { hx, hz, r } = ROAD;
  const sx = 2 * (hx - r), sz = 2 * (hz - r), arc = Math.PI * r / 2;
  const cz = ROAD.cz;
  SEG.push(
    { t: 'line', len: sx, from: [-(hx - r), cz + hz], dir: [1, 0] },                 // depan →
    { t: 'arc', len: arc, c: [hx - r, cz + hz - r], a0: Math.PI / 2, dir: -1 },       // pojok tenggara
    { t: 'line', len: sz, from: [hx, cz + hz - r], dir: [0, -1] },                   // timur ↑
    { t: 'arc', len: arc, c: [hx - r, cz - (hz - r)], a0: 0, dir: -1 },
    { t: 'line', len: sx, from: [hx - r, cz - hz], dir: [-1, 0] },                   // belakang ← (pinggir)
    { t: 'arc', len: arc, c: [-(hx - r), cz - (hz - r)], a0: -Math.PI / 2, dir: -1 },
    { t: 'line', len: sz, from: [-hx, cz - (hz - r)], dir: [0, 1] },                 // barat ↓
    { t: 'arc', len: arc, c: [-(hx - r), cz + hz - r], a0: Math.PI, dir: -1 },
  );
}
const ROAD_LEN = SEG.reduce((a, s) => a + s.len, 0);
function roadPoint(s) {
  s = ((s % ROAD_LEN) + ROAD_LEN) % ROAD_LEN;
  for (const seg of SEG) {
    if (s <= seg.len) {
      if (seg.t === 'line') {
        return { x: seg.from[0] + seg.dir[0] * s, z: seg.from[1] + seg.dir[1] * s, tx: seg.dir[0], tz: seg.dir[1] };
      }
      const a = seg.a0 + seg.dir * (s / ROAD.r);
      return {
        x: seg.c[0] + Math.cos(a) * ROAD.r, z: seg.c[1] + Math.sin(a) * ROAD.r,
        tx: -Math.sin(a) * seg.dir, tz: Math.cos(a) * seg.dir,
      };
    }
    s -= seg.len;
  }
  return roadPoint(0);
}
// marka putus-putus garis tengah
const dashMat = M(0xf2e9c8, { roughness: 0.9 });
for (let s = 0; s < ROAD_LEN; s += 7) {
  const p = roadPoint(s);
  const d = box(3.2, 0.05, 0.42, dashMat, p.x, 0.13, p.z);
  d.rotation.y = -Math.atan2(p.tz, p.tx); d.castShadow = false;
}
// zebra cross depan gerbang
for (let i = 0; i < 6; i++) {
  const z = ROAD_FRONT - 4.6 + i * 1.85;
  box(5.6, 0.05, 1.05, M(0xf5f2e8), -8, 0.13, z).castShadow = false;
}

// ---------- kendaraan: 4 mobil + 4 bus, hanya di jalan ----------
const headlampMat = M(0xffe9b0, { emissive: 0xffd97a, emissiveIntensity: 1.6 });
function vehicle({ len, wid, hgt, color, bus = false }) {
  const g = new THREE.Group();
  const paint = M(color, { roughness: 0.32, metalness: 0.35 });
  const bodyY = bus ? hgt / 2 + 0.55 : hgt * 0.42 + 0.5;
  box(len, bus ? hgt : hgt * 0.85, wid, paint, 0, bodyY, 0, g);
  if (bus) {
    box(len - 0.7, 1.15, wid + 0.06, glassMat, 0, hgt + 0.15, 0, g).castShadow = false;
    box(len - 1.6, 0.5, wid - 0.5, M(0xe8e2d2), 0, hgt + 1.05, 0, g);
    box(0.3, 1.9, wid - 0.7, glassMat, len / 2 + 0.05, hgt - 0.15, 0, g).castShadow = false;
    // pintu geser depan (+4.2, untuk naik) & belakang (-4.2, untuk turun)
    // di sisi trotoar (lokal +z); daun pintu meluncur membuka ke samping
    g.userData.busDoors = [];
    for (const dx of [4.2, -4.2]) {
      box(1.78, 2.85, 0.14, M(0x141c24, { roughness: 0.9 }), dx, 1.78, wid / 2 + 0.03, g)
        .castShadow = false;                                     // bukaan pintu gelap
      box(1.6, 0.2, 0.62, M(0x8a97a5, { roughness: 0.7 }), dx, 0.3, wid / 2 + 0.28, g); // pijakan
      const leaves = [];
      for (const sx of [-1, 1]) {
        const leaf = new THREE.Group();
        leaf.position.set(dx + sx * 0.42, 1.78, wid / 2 + 0.13);
        box(0.8, 2.68, 0.1, paint, 0, 0, 0, leaf);
        box(0.62, 1.15, 0.06, glassMat, 0, 0.55, 0.05, leaf).castShadow = false;
        box(0.62, 0.16, 0.06, M(0xf0c98a), 0, -1.05, 0.05, leaf).castShadow = false;
        g.add(leaf);
        leaves.push({ m: leaf, closed: dx + sx * 0.42, open: dx + sx * 1.28 });
      }
      g.userData.busDoors.push(leaves);
    }
    // papan tujuan kecil di sisi pintu
    box(2.6, 0.55, 0.1, M(0x16222e), 0.4, 3.32, wid / 2 + 0.06, g).castShadow = false;
  } else {
    const cabin = box(len * 0.52, hgt * 0.72, wid - 0.55, glassMat, -len * 0.04, hgt + 0.42, 0, g);
    cabin.castShadow = false;
    box(len * 0.56, 0.22, wid - 0.4, paint, -len * 0.04, hgt * 1.38 + 0.5, 0, g);
  }
  const wheelMat = M(0x1d2126, { roughness: 0.9 });
  const wr = bus ? 0.72 : 0.55;
  const wheels = [];
  for (const wx of [len / 2 - 1.35, -len / 2 + 1.35]) for (const wz of [wid / 2 - 0.12, -wid / 2 + 0.12]) {
    const w = cyl(wr, wr, 0.42, wheelMat, wx, wr, wz, g, 18);
    w.rotation.x = Math.PI / 2; wheels.push(w);
    const hub = cyl(wr * 0.45, wr * 0.45, 0.46, M(0xb9c0c7, { metalness: 0.6, roughness: 0.35 }), wx, wr, wz, g, 12);
    hub.rotation.x = Math.PI / 2;
  }
  // lampu depan menyala sore hari
  for (const wz of [wid / 2 - 0.55, -wid / 2 + 0.55]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), headlampMat);
    lamp.position.set(len / 2 + 0.12, bus ? 1.35 : 1.15, wz); g.add(lamp);
  }
  // bayangan kontak menempel
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(len + 1.2, wid + 1.0),
    new THREE.MeshBasicMaterial({ color: 0x10151c, transparent: true, opacity: 0.34, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2; contact.position.y = 0.16; g.add(contact);
  g.userData.wheels = wheels;
  scene.add(g);
  return g;
}
// Lalu lintas 2 arah: lajur luar (lane +2.85) arah dir=+1, lajur dalam
// (lane -2.85) arah dir=-1; tiap arah 2 bus + 2 mobil berselang-seling,
// mobil di belakang bus agar terlihat mengantri saat bus berhenti di halte.
// p = koordinat perjalanan searah gerak kendaraan (selalu bertambah).
const traffic = [];
const carCols = [0xb8452f, 0x2f6db8, 0xe8e4da, 0x6a4fa3];
const busCols = [0xe8a13c, 0x2e8f86, 0xd96a3c, 0x4a7fb5];
let busSeq = 0, carSeq = 0;
function addVehicle(dir, p, isBus) {
  const len = isBus ? 11.5 : 5.6;
  const obj = isBus
    ? vehicle({ len, wid: 3.1, hgt: 3.0, color: busCols[busSeq++ % 4], bus: true })
    : vehicle({ len, wid: 2.5, hgt: 1.35, color: carCols[carSeq++ % 4] });
  traffic.push({
    obj, dir, lane: dir > 0 ? 2.85 : -2.85, p, len, isBus,
    cruise: isBus ? 11 : 13.5, speed: isBus ? 11 : 13.5,
    state: 'cruise', dwell: 0, door: 0, halte: null, id: traffic.length,
  });
}
addVehicle(1, 0, true);   addVehicle(1, 215, false);
addVehicle(1, 270, true); addVehicle(1, 485, false);
addVehicle(-1, 150, true); addVehicle(-1, 95, false);
addVehicle(-1, 420, true); addVehicle(-1, 365, false);
const distAhead = (from, to) => ((to - from) % ROAD_LEN + ROAD_LEN) % ROAD_LEN;
let simTime = 0;
const simEvents = [];   // bukti timing untuk audit: arrive/depart/boarding/dll
const logEvent = (type, data = {}) => simEvents.push({ t: Math.round(simTime * 100) / 100, type, ...data });
let onBusArrive = null; // diisi sistem penumpang (tahap 3)
const DWELL = 6.0;      // total bus berhenti di halte (detik)
function doorAmountAt(dwell) {
  // pintu membuka 0-0.7 dtk, terbuka penuh, menutup 5.0-5.7 dtk
  const ss = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  if (dwell < 0.7) return ss(dwell / 0.7);
  if (dwell < 5.0) return 1;
  if (dwell < 5.7) return 1 - ss((dwell - 5.0) / 0.7);
  return 0;
}
function updateTraffic(dt, place = true) {
  simTime += dt;
  for (const v of traffic) {
    if (v.parkPhase) continue;              // sedang di driveway/petak parkir
    if (v.state === 'dwell') {
      v.speed = 0;
      v.dwell += dt;
      v.door = doorAmountAt(v.dwell);
      if (v.dwell >= DWELL) {
        v.state = 'cruise'; v.door = 0;
        logEvent('bus-depart', { bus: v.id, halte: v.halte.name });
        v.halte = null;
      }
      continue;
    }
    let desired = v.cruise;
    // bus melambat halus menuju halte arahnya, berhenti tepat di titik halte
    if (v.isBus) {
      const halte = HALTES.find(h => h.dir === v.dir);
      const d = distAhead(v.p, halte.stopP);
      if (d < 62) {
        // speed>0.8: bus yang baru berangkat dari halte ini tidak langsung
        // terdeteksi tiba lagi di titik yang sama
        if (d < 0.35 && v.speed > 0.8) {
          v.p = halte.stopP; v.speed = 0; v.state = 'dwell'; v.dwell = 0;
          v.halte = halte; v.door = 0;
          logEvent('bus-arrive', { bus: v.id, halte: halte.name });
          if (onBusArrive) onBusArrive(v, halte);
          continue;
        }
        desired = Math.min(desired, Math.sqrt(2 * 2.3 * d) + 0.25);
      }
    }
    // mengalah di zebra cross gerbang saat ada penumpang menyeberang
    if (zebraYield) {
      const lineP = v.dir > 0 ? 42.5 : ROAD_LEN - 48.8;
      const d = distAhead(v.p + v.len / 2, lineP);
      if (d < 55) desired = Math.min(desired,
        d < 0.25 ? 0 : Math.sqrt(2 * 2.6 * d) + 0.2);
    }
    // mobil tujuan parkir: melambat menuju titik belok, berhenti bila
    // lajur dalam belum aman diseberangi (kendaraan belakang ikut antri)
    if (v.parkIntent) {
      const dTurn = distAhead(v.p, PARK_S - 16);
      if (dTurn < 75) {
        const cap = parkClearToCross()
          ? Math.sqrt(2 * 2.2 * Math.max(0, dTurn - 6)) + 3.2
          : (dTurn < 0.4 ? 0 : Math.sqrt(2 * 2.6 * dTurn) + 0.2);
        desired = Math.min(desired, cap);
      }
    }
    // kendaraan di belakang mengantri: jaga jarak ke kendaraan terdepan searah
    let leader = null, leaderGap = Infinity;
    for (const o of traffic) {
      if (o === v || o.dir !== v.dir || o.parkPhase) continue;
      const gap = distAhead(v.p, o.p) - (v.len + o.len) / 2;
      if (gap > -1 && gap < leaderGap) { leaderGap = gap; leader = o; }
    }
    if (leader && leaderGap < 32)
      desired = Math.min(desired,
        leader.speed + Math.sqrt(2 * 2.6 * Math.max(0, leaderGap - 7)));
    // akselerasi/rem terbatas agar gerak halus
    v.speed += THREE.MathUtils.clamp(desired - v.speed, -4.8 * dt, 2.1 * dt);
    if (v.speed < 0) v.speed = 0;
    v.p = (v.p + v.speed * dt) % ROAD_LEN;
    v.lastGap = leader ? leaderGap : null;
  }
  updatePassengers(dt);
  updateParking(dt);
  if (place) placeTraffic(dt);
}
function placeTraffic(dt = 0) {
  for (const v of traffic) {
    if (v.parkPhase) continue;              // posisi diatur mesin parkir
    const p = roadPoint(v.dir * v.p);
    const nx = -p.tz, nz = p.tx; // normal kiri arah garis tengah
    v.obj.position.set(p.x + nx * v.lane, 0.1, p.z + nz * v.lane);
    const heading = Math.atan2(p.tz * v.dir, p.tx * v.dir);
    v.obj.rotation.y = -heading;
    for (const w of v.obj.userData.wheels) w.rotation.y += (v.speed * dt) / 0.6;
    if (v.isBus && v.obj.userData.busDoors)
      for (const leaves of v.obj.userData.busDoors)
        for (const leaf of leaves)
          leaf.m.position.x = leaf.closed + (leaf.open - leaf.closed) * v.door;
  }
}
placeTraffic(0);
// audit programatis: majukan simulasi deterministik + baca keadaan/traffic
window.__stepSim = seconds => {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) updateTraffic(1 / 60, false);
  placeTraffic(0);
  return window.__trafficAudit();
};
window.__trafficAudit = () => ({
  simTime: Math.round(simTime * 100) / 100,
  vehicles: traffic.map(v => ({
    id: v.id, bus: v.isBus, dir: v.dir, p: Math.round(v.p * 10) / 10,
    speed: Math.round(v.speed * 100) / 100, state: v.state,
    door: Math.round(v.door * 100) / 100,
    halte: v.halte ? v.halte.name : null,
    gap: v.lastGap == null ? null : Math.round(v.lastGap * 10) / 10,
  })),
  haltes: HALTES.map(h => ({
    name: h.name, queue: h.queue.length,
    passengers: h.passengers.map(p => p.state),
  })),
  events: simEvents.slice(),
});

// ---------- halte bus + antrian penumpang ----------
// Koordinat lokal halte: u = searah perjalanan bus yang berhenti di halte ini
// (pintu depan bus di u=+4.2, pintu belakang u=-4.2), v = dari garis tengah
// jalan ke arah trotoar/halte (sisi pintu bus v=4.4, trotoar v~6, shelter v~9).
// Halte 1 di sisi luar depan gerbang: penumpang turun menyeberang zebra cross
// (x=-8) -> gerbang -> plaza -> pintu gedung. Halte 2 di sisi belakang.
// Bus 2 arah: arah dir=+1 (lajur luar) berhenti di halte 1, dir=-1 (lajur
// dalam) berhenti di halte 2; pintu bus selalu di sisi trotoar halte-nya.
const HALTES = [
  { name: 'HALTE GERBANG UTAMA', cx: -16, cz: ROAD_FRONT, dir: 1, stopS: 38 },
  // stopS: depan 108 + arc + timur 96 + arc + (54-(-4)) di segmen belakang
  { name: 'HALTE TAMAN BELAKANG', cx: -4, cz: ROAD_BACK, dir: -1, stopS: 356.25 },
];
for (const h of HALTES) {
  h.stopP = ((h.dir * h.stopS) % ROAD_LEN + ROAD_LEN) % ROAD_LEN; // koordinat perjalanan bus
  h.queue = [];        // penumpang yang sedang antri (maks 2)
  h.passengers = [];   // semua figur aktif di halte ini
}
const haltePoint = (h, u, v) => new THREE.Vector3(h.cx + u, 0, h.cz + v);
// figur penumpang sederhana tapi rapi: kaki/lengan berayun saat jalan
const personCols = [0xd96a7b, 0x4a9fd8, 0xe8a13c, 0x3cb8a6, 0x9a7fd4, 0xe87a3c, 0x6ab86a, 0xd8c95a];
const skinCols = [0xe8b48c, 0xc98a5e, 0xf0c8a0, 0xd9a06b, 0xb87a4e];
const hairCols = [0x2e2620, 0x1d1a17, 0x5a3a22, 0x4a4a4a];
let personSeq = 0;
function person() {
  const i = personSeq++;
  const g = new THREE.Group();
  const shirt = M(personCols[i % personCols.length], { roughness: 0.9 });
  const pants = M([0x33424f, 0x5a4a3a, 0x3c4a5a, 0x6e5a44][i % 4], { roughness: 0.95 });
  const skin = M(skinCols[i % skinCols.length], { roughness: 0.8 });
  const limbs = {};
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(sx * 0.21, 1.38, 0); g.add(leg);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.95, 4, 10), pants);
    shin.position.y = -0.62; shin.castShadow = true; leg.add(shin);
    const shoe = box(0.3, 0.16, 0.52, M(0xf0ead8, { roughness: 0.8 }), 0, -1.3, 0.1, leg);
    shoe.castShadow = true;
    limbs[sx < 0 ? 'legL' : 'legR'] = leg;
    const arm = new THREE.Group(); arm.position.set(sx * 0.52, 2.18, 0); g.add(arm);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.72, 4, 10), shirt);
    sleeve.position.y = -0.42; sleeve.castShadow = true; arm.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), skin);
    hand.position.y = -0.92; arm.add(hand);
    limbs[sx < 0 ? 'armL' : 'armR'] = arm;
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.62, 6, 14), shirt);
  torso.position.y = 1.86; torso.scale.set(1, 1, 0.78); torso.castShadow = true; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 14), skin);
  head.position.y = 2.66; head.castShadow = true; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.37, 18, 12),
    M(hairCols[i % hairCols.length], { roughness: 0.95 }));
  hair.position.set(0, 2.78, -0.07); hair.scale.set(1, 0.78, 1); hair.castShadow = true; g.add(hair);
  if (i % 3 === 0) box(0.55, 0.72, 0.3, M(personCols[(i + 3) % personCols.length], { roughness: 0.9 }),
    0.62, 1.55, -0.1, g);   // tas selempang sebagian penumpang
  g.userData.limbs = limbs;
  g.userData.phase = rnd() * Math.PI * 2;
  scene.add(g);
  return g;
}
const QUEUE_SLOTS = [[2.7, 7.7], [1.0, 7.7]];   // [u, v] antrian dekat pintu depan bus
function buildHalte(h) {
  const g = new THREE.Group();
  g.position.set(h.cx, 0, h.cz); scene.add(g);   // lokal: x=u, z=v
  // alas trotoar halte
  const pad = box(17, 0.22, 4.6, M(0xd8cfbc, { roughness: 1 }), 0, 0.11, 8.6, g);
  pad.castShadow = false;
  box(17, 0.26, 0.5, M(0xe8a13c, { roughness: 0.9 }), 0, 0.13, 6.45, g).castShadow = false; // garis kuning tepi
  // shelter: tiang, atap melengkung sederhana, kaca belakang, bangku
  const frameMat = M(0x33424f, { roughness: 0.45, metalness: 0.4 });
  for (const px of [-6.4, 6.4]) for (const pz of [7.6, 10.2])
    cyl(0.14, 0.14, 4.4, frameMat, px, 2.2, pz, g);
  const roof = box(14.6, 0.28, 4.4, M(0x2e8f86, { roughness: 0.55, metalness: 0.2 }), 0, 4.62, 8.9, g);
  roof.rotation.x = -0.07;
  box(14.6, 0.5, 0.24, frameMat, 0, 4.28, 6.82, g);
  const backGlass = box(13.4, 2.9, 0.14,
    M(0xa9cddd, { roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.32, depthWrite: false }),
    0, 2.15, 10.25, g);
  backGlass.castShadow = false;
  for (const px of [-6.4, -2.15, 2.15, 6.4]) box(0.2, 3.1, 0.2, frameMat, px, 2.05, 10.25, g);
  // bangku panjang di dalam shelter
  box(9.5, 0.24, 1.05, M(0x9a6b44, { roughness: 0.85 }), -1, 1.02, 9.55, g);
  box(9.5, 0.85, 0.2, M(0x9a6b44, { roughness: 0.85 }), -1, 1.62, 10.05, g);
  for (const px of [-5.2, -1, 3.2]) box(0.28, 0.95, 0.9, frameMat, px, 0.5, 9.55, g);
  // sign halte di atap menghadap jalan + tiang sign bundar di ujung depan
  const signMat = new THREE.MeshStandardMaterial({
    map: signTexture(h.name, { w: 1600, h: 210, font: 118, bg: '#1d4a44', spacing: 12 }),
    roughness: 0.5 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.35, 0.3),
    [frameMat, frameMat, frameMat, frameMat, signMat, signMat]);
  sign.position.set(0, 5.55, 8.9); sign.castShadow = true; g.add(sign);
  for (const px of [-4, 4]) cyl(0.1, 0.1, 1.1, frameMat, px, 4.95, 8.9, g);
  cyl(0.11, 0.11, 5.2, frameMat, 7.6, 2.6, 7.0, g);
  const disc = cyl(0.95, 0.95, 0.18, M(0x2e8f86, { roughness: 0.5 }), 7.6, 5.5, 7.0, g, 28);
  disc.rotation.x = Math.PI / 2;
  const discFace = new THREE.Mesh(new THREE.CircleGeometry(0.88, 28),
    new THREE.MeshStandardMaterial({
      map: signTexture('BUS', { w: 512, h: 512, font: 190, bg: '#2e8f86', spacing: 6 }), roughness: 0.5 }));
  discFace.position.set(7.6, 5.5, 6.88); discFace.rotation.y = Math.PI; g.add(discFace);
  // tempat sampah + semak kecil di ujung shelter
  cyl(0.42, 0.36, 1.05, M(0x5a6a72, { roughness: 0.6, metalness: 0.4 }), -7.6, 0.53, 7.4, g);
  return g;
}
for (const h of HALTES) {
  buildHalte(h);
  // antrian awal: 2 penumpang menunggu menghadap jalan
  for (const [u, v] of QUEUE_SLOTS) {
    const obj = person();
    const p = haltePoint(h, u, v);
    obj.position.copy(p);
    obj.rotation.y = Math.PI;   // menghadap jalan (-v)
    h.queue.push({ obj, state: 'queue', halte: h, slot: [u, v] });
    h.passengers.push(h.queue[h.queue.length - 1]);
  }
}
// jalur pejalan kaki halte belakang -> taman/area kantor (sisi utara gedung)
pathSeg(-4, -74, -4, -82, 3.2);

// ---------- penumpang naik/turun + antrian terisi lagi ----------
// Saat bus berhenti: 2 penumpang turun lewat pintu belakang, 2 antrian naik
// lewat pintu depan. Setelah naik selesai, 2 penumpang baru datang jalan kaki
// mengisi antrian sebelum bus berikutnya. Halte gerbang: yang turun jalan
// menerus zebra cross -> gerbang -> plaza -> masuk pintu gedung (despawn di
// dalam lobi, lokal [8,-72] = dunia (-8,-8)); yang datang muncul dari dalam
// gedung dan jalan keluar lewat gerbang ke halte. Tidak ada spawn/despawn
// di sekitar gerbang (dunia (-8,25)).
let zebraYield = false;   // kendaraan mengalah saat penumpang menyeberang
const WALK_SPEED = 5.2;
function walkPath(h, pts) { return pts.map(([u, v]) => haltePoint(h, u, v)); }
function startWalk(pax, pts, state, onDone) {
  pax.path = walkPath(pax.halte, pts);
  pax.seg = 0; pax.state = state; pax.onDone = onDone || null;
}
const peopleEvents = [];   // audit: posisi spawn/despawn tiap orang
function spawnPassenger(h, u, v, state) {
  const obj = person();
  obj.position.copy(haltePoint(h, u, v));
  const pax = { obj, halte: h, state, path: null, seg: 0, delay: 0, onDone: null, uv: [u, v] };
  h.passengers.push(pax);
  peopleEvents.push({ type: 'spawn', state, halte: h.name,
    x: Math.round(obj.position.x * 10) / 10, z: Math.round(obj.position.z * 10) / 10 });
  return pax;
}
function removePassenger(pax) {
  peopleEvents.push({ type: 'despawn', state: pax.state, halte: pax.halte.name,
    x: Math.round(pax.obj.position.x * 10) / 10, z: Math.round(pax.obj.position.z * 10) / 10 });
  scene.remove(pax.obj);
  const arr = pax.halte.passengers;
  arr.splice(arr.indexOf(pax), 1);
}
window.__peopleAudit = () => ({
  events: peopleEvents.slice(),
  // spawn/despawn dalam radius 12 dari gerbang (-8,25): harus kosong
  nearGate: peopleEvents.filter(e => Math.hypot(e.x + 8, e.z - 25) < 12),
  positions: HALTES.flatMap(h => h.passengers.map(p => ({
    id: p.obj.id, halte: h.name, state: p.state,
    x: Math.round(p.obj.position.x * 10) / 10,
    z: Math.round(p.obj.position.z * 10) / 10 }))),
});
function spawnArrivals(h) {
  // 2 penumpang baru datang jalan kaki mengisi slot antrian yang kosong
  const taken = new Set(h.passengers.filter(p => p.slot &&
    (p.state === 'queue' || p.state === 'arriving')).map(p => p.slot[0]));
  const free = QUEUE_SLOTS.filter(slot => !taken.has(slot[0]));
  free.forEach((slot, fi) => {
    const fromGate = h === HALTES[0];
    const off = fi === 0 ? 0.95 : -0.95;   // lajur jalan terpisah, tidak bertumpuk
    // halte gerbang: muncul di dalam lobi gedung, jalan keluar pintu ->
    // plaza -> gerbang -> zebra -> halte (kontinu, tidak muncul di gerbang)
    const pax = spawnPassenger(h, ...(fromGate ? [8 + off, -72] : [off, 18]), 'arriving');
    pax.slot = slot;
    pax.delay = fi * 0.9;
    if (fromGate) pax.speed = 5.9;
    startWalk(pax, fromGate
      ? [[8 + off, -69.5], [8 + off, -64], [8 + off, -52], [8 + off, -39],
         [8 + off, -8], [8 + off, 6.6], [slot[0], 6.6], slot]
      : [[7.2 + off * 0.4, 12.5], [7.2 + off * 0.4, 6.6], [slot[0], 6.6], slot],
    'arriving', () => {
      pax.state = 'queue';
      pax.obj.rotation.y = Math.PI;
      h.queue.push(pax);
      if (h.queue.length >= 2) logEvent('queue-refilled', { halte: h.name });
    });
  });
}
onBusArrive = (bus, h) => {
  const exchange = { boardingDone: 0, alightingClear: 0 };
  h.exchange = exchange;
  // 2 turun lewat pintu belakang (u=-4.2)
  for (let i = 0; i < 2; i++) {
    const pax = spawnPassenger(h, -4.2, 3.6, 'alighting');
    pax.delay = 0.65 + i * 0.4;
    pax.speed = 6.1;   // turun + menyeberang zebra sebelum bus berangkat
    const toGate = h === HALTES[0];
    const off = i === 0 ? 0.95 : -0.95;
    startWalk(pax, toGate
      ? [[-4.2, 6.2], [8 + off, 6.6], [8 + off, -8], [8 + off, -39],
         [8 + off, -52], [8 + off, -64], [8 + off, -69.5], [8 + off, -72]]
      : [[-4.2, 6.2], [7.2, 6.6], [7.2, 12.5], [off, 18]],
    'alighting', () => {
      logEvent('alighting-done', { halte: h.name });
      removePassenger(pax);
    });
    pax.clearCheck = toGate
      ? uv => uv[1] < -8        // sudah menyeberang zebra, keluar jalan
      : uv => uv[1] > 7;        // sudah di trotoar, keluar jalan
    pax.onClear = () => {
      if (++exchange.alightingClear === 2)
        logEvent('alighting-clear-road', { halte: h.name });
    };
  }
  // 2 antrian naik lewat pintu depan (u=+4.2)
  const boarding = h.queue.splice(0, 2);
  boarding.forEach((pax, i) => {
    pax.delay = 0.8 + i * 0.55;
    startWalk(pax, [[4.2, 6.1], [4.2, 4.5], [4.2, 3.2]], 'boarding', () => {
      removePassenger(pax);   // masuk bus
      if (++exchange.boardingDone === boarding.length) {
        logEvent('boarding-complete', { halte: h.name, count: boarding.length });
        spawnArrivals(h);
      }
    });
  });
  if (!boarding.length) spawnArrivals(h);
};
function updatePassengers(dt) {
  // selama bus berhenti di halte gerbang, penumpang akan menyeberang zebra:
  // kendaraan mengalah sejak awal agar tidak ada yang terjebak di tengah zebra
  zebraYield = traffic.some(v => v.state === 'dwell' && v.halte === HALTES[0]);
  for (const h of HALTES) {
    for (const pax of [...h.passengers]) {
      const limbs = pax.obj.userData.limbs;
      if (pax.delay > 0) { pax.delay -= dt; continue; }
      if (!pax.path || pax.seg >= pax.path.length) {
        // diam di antrian: goyangan halus saja
        pax.obj.position.y = Math.abs(Math.sin(simTime * 1.6 + pax.obj.userData.phase)) * 0.03;
        continue;
      }
      const target = pax.path[pax.seg];
      const pos = pax.obj.position;
      const dx = target.x - pos.x, dz = target.z - pos.z;
      const dist = Math.hypot(dx, dz);
      const step = (pax.speed || WALK_SPEED) * dt;
      if (dist <= step) {
        pos.x = target.x; pos.z = target.z; pax.seg++;
        if (pax.seg >= pax.path.length) {
          const done = pax.onDone; pax.onDone = null; pax.path = null;
          if (done) done();
          continue;
        }
      } else {
        pos.x += dx / dist * step; pos.z += dz / dist * step;
        pax.obj.rotation.y = Math.atan2(dx, dz);
      }
      // animasi jalan: kaki/lengan berayun berlawanan + bobbing
      const ph = pax.obj.userData.phase += dt * (pax.speed || WALK_SPEED) * 2.3;
      limbs.legL.rotation.x = Math.sin(ph) * 0.55;
      limbs.legR.rotation.x = -Math.sin(ph) * 0.55;
      limbs.armL.rotation.x = -Math.sin(ph) * 0.45;
      limbs.armR.rotation.x = Math.sin(ph) * 0.45;
      pos.y = Math.abs(Math.sin(ph)) * 0.07;
      pax.uv = [pos.x - h.cx, pos.z - h.cz];
      if (pax.clearCheck && !pax.cleared && pax.clearCheck(pax.uv)) {
        pax.cleared = true;
        if (pax.onClear) pax.onClear();
      }
      // penumpang halte gerbang sedang menuju/melintasi zebra cross:
      // kendaraan di kedua lajur mengalah sebelum garis zebra
      if (h === HALTES[0] && (pax.state === 'alighting' || pax.state === 'arriving')) {
        const [u, v] = pax.uv;
        if (u > 1 && v > -16 && v < 7.6) zebraYield = true;
      }
    }
  }
}

// ---------- parkir kecil timur (mobil diam, barrier tertutup) ----------
{
  const slab = box(36, 0.2, 15, M(0x4a5058, { roughness: 0.96 }), 52, 0.1, 25);
  slab.castShadow = false;
  box(36.8, 0.24, 0.6, M(0xcfc4ab, { roughness: 1 }), 52, 0.12, 32.8).castShadow = false;
  box(36.8, 0.24, 0.6, M(0xcfc4ab, { roughness: 1 }), 52, 0.12, 17.2).castShadow = false;
  // garis petak parkir
  for (let i = 0; i <= 6; i++) {
    box(0.32, 0.05, 6.4, M(0xe8e4d8), 37 + i * 5.4, 0.22, 21.4).castShadow = false;
    box(0.32, 0.05, 6.4, M(0xe8e4d8), 37 + i * 5.4, 0.22, 28.6).castShadow = false;
  }
  // 4 mobil parkir diam (tidak masuk traffic)
  const parkedCols = [0xd8d3c4, 0x3c5a78, 0x8a4f3a, 0x5d7a52];
  [[39.7, 21.4, Math.PI / 2], [50.5, 21.4, Math.PI / 2], [45.1, 28.6, -Math.PI / 2], [61.3, 28.6, -Math.PI / 2]]
    .forEach(([px, pz, ry], i) => {
      const car = vehicle({ len: 5.4, wid: 2.45, hgt: 1.3, color: parkedCols[i] });
      car.position.set(px, 0.2, pz); car.rotation.y = ry;
    });
  // sisi barat ditutup tanaman: satu-satunya akses kendaraan dari jalan timur
  box(1.4, 0.8, 8, M(0x477f43, { roughness: 1, flatShading: true }), 33.4, 0.4, 25);
  // rak sepeda di dekat parkir
  for (let i = 0; i < 4; i++) {
    const rack = cyl(0.07, 0.07, 1.5, fenceMat, 36 + i * 1.6, 0.75, 35.5);
    rack.rotation.z = 0.0;
  }
  box(6.4, 0.14, 0.14, fenceMat, 38.4, 1.5, 35.5);
}

// ---------- akses parkiran: entrance 2 lajur + pulau palang ----------
// Entrance tegak lurus dari tepi dalam jalan lingkar timur (aspal x>=78.25)
// ke parkir (x<=70): lajur masuk selatan (z=27.05, arah barat), lajur keluar
// utara (z=22.95, arah timur), pulau median + booth + palang di tengah yang
// hanya menutup lajur masuk. Mulut entrance beradius (apron) menyambung ke
// garis tepi jalan lingkar; trotoar dalam menerus menyeberangi entrance
// sebagai zebra + dropped curb. Satu mobil ring sesekali masuk, parkir,
// lalu keluar lagi (tetap 4 mobil + 4 bus). Plaza tetap pejalan kaki.
const PARK_S = 108 + Math.PI * 30 / 2 + 9;   // titik belok di segmen timur (z=25)
const PARK_SLOT = { x: 55.9, z: 28.6 };
const PARK_BARRIER_X = 74.6;
let parkBarrier, parkBarrierAmount = 0;
{
  const asphalt = M(0x3c4148, { roughness: 0.96 });        // sama dgn jalan lingkar
  const curbMat = M(0xcfc4ab, { roughness: 1 });
  const paintMat = M(0xf5f2e8, { roughness: 0.9 });
  // poligon datar di bidang XZ (shape y = -z agar rotasi -90° benar)
  const flatPoly = (pts, y, mat) => {
    const s = new THREE.Shape();
    pts.forEach(([x, z], i) => i ? s.lineTo(x, -z) : s.moveTo(x, -z));
    s.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 20), mat);
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true;
    scene.add(m); return m;
  };
  // pita datar selebar w mengikuti jalur titik (marka tepi / curb rendah)
  const ribbon = (pts, w, y, mat) => {
    const pos = [], idx = [];
    pts.forEach(([x, z], i) => {
      const [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(pts.length - 1, i + 1)];
      let dx = nx - px, dz = nz - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      pos.push(x - dz * w / 2, y, z + dx * w / 2, x + dz * w / 2, y, z - dx * w / 2);
      if (i) { const a = i * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
  };
  const quad = (p0, pc, p1, n = 10) => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * pc[0] + t * t * p1[0],
            u * u * p0[1] + 2 * u * t * pc[1] + t * t * p1[1]];
  });
  // apron entrance: leher 8.4 (z 20.8..29.2) melebar beradius ke mulut jalan
  const northEdge = [[69.4, 20.8], [74.5, 20.8], ...quad([74.5, 20.8], [78.1, 20.8], [79.3, 18.2]).slice(1)];
  const southEdge = [[69.4, 29.2], [74.5, 29.2], ...quad([74.5, 29.2], [78.1, 29.2], [79.3, 31.8]).slice(1)];
  flatPoly([...northEdge, [79.3, 31.8], ...[...southEdge].reverse()], 0.125, asphalt);
  // curb mengikuti kedua tepi (kotak-kotak kecil sepanjang kurva, tinggi 0.3)
  for (const edge of [northEdge, southEdge]) {
    const out = edge === northEdge ? -0.28 : 0.28;
    for (let i = 0; i < edge.length - 1; i++) {
      const [ax, az] = edge[i], [bx, bz] = edge[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const c = box(len + 0.12, 0.3, 0.5, curbMat, (ax + bx) / 2, 0.15, (az + bz) / 2 + out);
      c.rotation.y = -Math.atan2(bz - az, bx - ax); c.castShadow = false;
    }
    // garis tepi putih di dalam curb, menyambung ke garis tepi jalan lingkar
    ribbon(edge.map(([x, z]) => [x, z - out * 1.9]), 0.34, 0.155, paintMat);
  }
  // trotoar dalam menerus: zebra pejalan kaki menyeberangi entrance di jalur
  // trotoar (x≈77.1) + dropped curb (rampa) di kedua ujungnya
  for (let z = 21.6; z <= 28.6; z += 1.18)
    box(1.7, 0.05, 0.62, paintMat, 77.1, 0.16, z).castShadow = false;
  for (const sz of [-1, 1]) {
    const ramp = box(1.9, 0.16, 1.5, curbMat, 77.1, 0.1, 25 + sz * 4.85);
    ramp.rotation.x = sz * 0.16; ramp.castShadow = false;
    // strip taktil kuning di ujung zebra
    box(1.7, 0.06, 0.42, M(0xe8b13c, { roughness: 0.9 }), 77.1, 0.17, 25 + sz * 3.95).castShadow = false;
    // curb trotoar dalam berlanjut di luar mulut entrance
    box(0.5, 0.3, 7.5, curbMat, 76.35, 0.15, 25 + sz * 9.6).castShadow = false;
  }
  // pulau median: curb membulat + permukaan rumput
  box(4.4, 0.36, 1.45, curbMat, 73.1, 0.18, 25).castShadow = false;
  for (const ex of [70.9, 75.3]) cyl(0.72, 0.72, 0.36, curbMat, ex, 0.18, 25).castShadow = false;
  box(4.3, 0.12, 1.05, M(0x6da35c, { roughness: 1 }), 73.1, 0.4, 25).castShadow = false;
  for (const ex of [70.95, 75.25]) cyl(0.52, 0.52, 0.12, M(0x6da35c, { roughness: 1 }), ex, 0.4, 25).castShadow = false;
  // garis kuning tepi pulau menghadap kedua lajur
  for (const sz of [-1, 1])
    box(5.6, 0.05, 0.3, M(0xe8b13c, { roughness: 0.9 }), 73.1, 0.16, 25 + sz * 0.95).castShadow = false;
  // booth kecil di ujung barat pulau: dinding krem, jendela kaca, atap teal
  const booth = new THREE.Group(); booth.position.set(71.55, 0.36, 25); scene.add(booth);
  box(1.75, 2.25, 1.18, M(0xe9e0cd), 0, 1.12, 0, booth);
  box(1.82, 0.85, 1.25, glassMat, 0, 1.62, 0, booth).castShadow = false;
  box(2.15, 0.18, 1.55, M(0x1d4a44, { roughness: 0.6 }), 0, 2.36, 0, booth);
  box(1.85, 0.34, 1.28, M(0xc0452f, { roughness: 0.6 }), 0, 0.17, 0, booth);
  const boothSign = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 1.7),
    [new THREE.MeshStandardMaterial({
       map: signTexture('PARKIR', { w: 900, h: 300, font: 170, bg: '#1d4a44', spacing: 6 }),
       roughness: 0.5 }),
     mullMat, mullMat, mullMat, mullMat, mullMat]);
  boothSign.position.set(0.95, 2.0, 0); boothSign.castShadow = true; booth.add(boothSign);
  // kabinet palang di pulau + lengan merah-putih menutup lajur masuk saja
  box(0.85, 1.25, 0.85, M(0xe9e0cd), PARK_BARRIER_X, 0.98, 25);
  box(0.95, 0.22, 0.95, M(0xc0452f, { roughness: 0.55 }), PARK_BARRIER_X, 1.7, 25);
  const lampB = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10),
    M(0xff8a5e, { emissive: 0xff6a2e, emissiveIntensity: 1.4 }));
  lampB.position.set(PARK_BARRIER_X, 2.05, 25); scene.add(lampB);
  parkBarrier = new THREE.Group();
  parkBarrier.position.set(PARK_BARRIER_X, 1.52, 25.5); scene.add(parkBarrier);
  box(0.26, 0.26, 3.55, M(0xf2ede0, { roughness: 0.55 }), 0, 0, 1.78, parkBarrier);
  for (let i = 0; i < 3; i++)
    box(0.32, 0.32, 0.62, M(0xc0452f, { roughness: 0.55 }), 0, 0, 0.75 + i * 1.18, parkBarrier);
  box(0.42, 0.6, 0.7, mullMat, 0, -0.08, -0.55, parkBarrier);   // pemberat
  // tiang penopang ujung lengan di tepi selatan lajur masuk
  cyl(0.13, 0.16, 1.45, mullMat, PARK_BARRIER_X, 0.72, 28.95);
  box(0.4, 0.16, 0.4, mullMat, PARK_BARRIER_X, 1.5, 28.95);
  // rambu STOP di ujung timur pulau, menghadap mobil masuk
  cyl(0.09, 0.09, 2.5, mullMat, 75.85, 1.6, 25);
  const stopSign = cyl(0.62, 0.62, 0.1, M(0xc0452f, { roughness: 0.5 }), 75.85, 3.05, 25, scene, 8);
  stopSign.rotation.z = Math.PI / 2;
  const stopTxt = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.42),
    new THREE.MeshBasicMaterial({ map: signTexture('STOP', { w: 512, h: 224, font: 150, bg: '#c0452f', spacing: 4 }) }));
  stopTxt.position.set(75.92, 3.05, 25); stopTxt.rotation.y = Math.PI / 2; scene.add(stopTxt);
  // marka: stop line sebelum palang, panah masuk/keluar, pemisah lajur
  box(0.5, 0.06, 2.9, paintMat, 75.55, 0.16, 27.05).castShadow = false;
  const arrow = (cx, cz, dirX) => {
    const pts = [[-1.5, -0.32], [0.35, -0.32], [0.35, -0.85], [1.6, 0],
                 [0.35, 0.85], [0.35, 0.32], [-1.5, 0.32]]
      .map(([dx, dz]) => [cx + dx * dirX, cz + dz]);
    flatPoly(pts, 0.16, paintMat);
  };
  arrow(72.3, 27.05, -1);          // masuk: ke barat, di samping pulau
  arrow(72.3, 22.95, 1);           // keluar: ke timur
  arrow(66.5, 27.05, -1);          // pengarah di lorong parkir
  arrow(66.5, 22.95, 1);
  for (const dx of [69.9, 76.05])
    box(0.9, 0.05, 0.36, dashMat, dx, 0.16, 25).castShadow = false;
  for (let x = 42; x <= 63; x += 4.2)   // garis tengah lorong parkir
    box(2.2, 0.05, 0.34, dashMat, x, 0.24, 25).castShadow = false;
  // curb ujung timur slab parkir di luar mulut entrance + bollard sudut
  for (const sz of [-1, 1]) {
    box(0.55, 0.34, 3.1, curbMat, 70.15, 0.17, 25 + sz * 6.05).castShadow = false;
    cyl(0.17, 0.19, 0.95, M(0xe8b13c, { roughness: 0.6 }), 69.9, 0.48, 25 + sz * 4.55);
  }
  // landscaping tepi entrance: hedge rendah + semak bunga, tidak menutup pandangan
  const hedgeMat = M(0x477f43, { roughness: 1, flatShading: true });
  for (const sz of [-1, 1]) {
    box(5.2, 0.62, 0.85, hedgeMat, 72.2, 0.31, 25 + sz * 5.15);
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
        M([0xe87a9e, 0xf2b134, 0xe85d5d][i % 3], { roughness: 0.9, flatShading: true }));
      f.position.set(70.2 + i * 1.05, 0.72, 25 + sz * 5.15); f.castShadow = true; scene.add(f);
    }
    const bush = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 10), hedgeMat);
    bush.position.set(77.6, 0.62, 25 + sz * 7.6); bush.scale.y = 0.72;
    bush.castShadow = true; scene.add(bush);
    cyl(0.1, 0.13, 3.6, mullMat, 75.6, 1.8, 25 + sz * 5.6);   // lampu entrance
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
      M(0xffe2a8, { emissive: 0xffc46b, emissiveIntensity: 1.8 }));
    bulb.position.set(75.6, 3.8, 25 + sz * 5.6); scene.add(bulb);
  }
  // totem sign PARKIR di sudut tenggara mulut, menghadap mobil yang datang
  // dari selatan (belok kiri masuk); panah menunjuk ke barat
  const totem = new THREE.Group(); totem.position.set(76.4, 0, 33.6); scene.add(totem);
  for (const dx of [-1.7, 1.7]) cyl(0.13, 0.15, 3.4, mullMat, dx, 1.7, 0, totem);
  const tSign = new THREE.Mesh(new THREE.BoxGeometry(4.7, 1.55, 0.3),
    [mullMat, mullMat, mullMat, mullMat,
     new THREE.MeshStandardMaterial({
       map: signTexture('← PARKIR', { w: 1400, h: 420, font: 230, bg: '#1d4a44', spacing: 10 }),
       roughness: 0.5 }),
     mullMat]);
  tSign.position.y = 4.15; tSign.castShadow = true; totem.add(tSign);
}
// mesin keadaan mobil parkir: ring -> belok masuk -> parkir -> keluar -> ring
const parkState = { nextAt: 30, car: null, phase: 'idle', t: 0, curve: null, dur: 0, dwell: 0 };
function parkCurve(pts) {
  const c = new THREE.CatmullRomCurve3(
    pts.map(([x, z]) => new THREE.Vector3(x, 0.2, z)), false, 'centripetal');
  c.arcLengthDivisions = 400;
  return c;
}
// lajur masuk selatan (z=27.05) dan keluar utara (z=22.95), mengitari pulau
const PARK_IN_PTS = [[86.85, 42], [86.8, 35], [85.2, 30.5], [81.5, 27.8],
                     [76, 27.05], [70, 27.05], [63, 26.4], [57.8, 26.0],
                     [PARK_SLOT.x, PARK_SLOT.z]];
const PARK_OUT_PTS = [[PARK_SLOT.x, PARK_SLOT.z], [56.6, 24.8], [62, 23.2],
                      [70, 22.95], [76, 22.95], [80.5, 22.6], [84.6, 19.5],
                      [86.5, 13], [86.85, 8]];
function parkClearToCross() {
  // tidak ada kendaraan lajur dalam (dir -1) yang akan melintasi titik belok
  const revP = ROAD_LEN - PARK_S;
  return !traffic.some(o => o.dir < 0 && !o.parkPhase &&
    (distAhead(o.p, revP) < 48 || distAhead(revP, o.p) < 22));
}
function parkClearToMerge() {
  return parkClearToCross() && !traffic.some(o => o.dir > 0 && o !== parkState.car &&
    !o.parkPhase && (distAhead(o.p, PARK_S + 16) < 42 || distAhead(PARK_S + 16, o.p) < 36));
}
function updateParking(dt) {
  const ps = parkState;
  // palang hanya menutup lajur masuk: membuka saat mobil masuk mendekat,
  // mobil keluar lewat lajur utara yang bebas tanpa mengangkat palang
  let wantOpen = 0;
  if (ps.car && ps.phase === 'in') {
    const d = Math.abs(ps.car.obj.position.x - PARK_BARRIER_X);
    if (d < 13) wantOpen = 1;
  }
  const prev = parkBarrierAmount;
  parkBarrierAmount += THREE.MathUtils.clamp(wantOpen - parkBarrierAmount, -dt * 0.55, dt * 0.55);
  if (prev < 0.95 && parkBarrierAmount >= 0.95) logEvent('barrier-open', {});
  if (prev > 0.05 && parkBarrierAmount <= 0.05 && ps.phase !== 'idle')
    logEvent('barrier-closed', {});
  const lift = parkBarrierAmount * parkBarrierAmount * (3 - 2 * parkBarrierAmount);
  parkBarrier.rotation.x = -lift * 1.42;      // lengan terangkat ~81°
  if (ps.phase === 'idle') {
    if (simTime < ps.nextAt) return;
    // pilih mobil dir+1 terdekat di belakang titik belok (bukan bus)
    let best = null, bestD = Infinity;
    for (const v of traffic) {
      if (v.isBus || v.dir < 0 || v.parkPhase) continue;
      const d = distAhead(v.p, PARK_S - 16);
      if (d > 55 && d < bestD) { bestD = d; best = v; }
    }
    if (best) { ps.car = best; best.parkIntent = true; ps.phase = 'approach'; }
    return;
  }
  const v = ps.car;
  if (ps.phase === 'approach') {
    // updateTraffic mengerem mobil ini sebelum titik belok bila belum aman;
    // di sini mulai belok begitu sampai titik awal kurva dan jalur aman
    if (distAhead(v.p, PARK_S - 16) > ROAD_LEN - 1.2 || distAhead(v.p, PARK_S - 16) < 0.6) {
      if (!parkClearToCross()) return;        // tunggu di ring, kendaraan lain antri
      v.parkPhase = 'in'; ps.phase = 'in'; ps.t = 0;
      ps.curve = parkCurve(PARK_IN_PTS);
      ps.dur = ps.curve.getLength() / 5.6;
      logEvent('park-enter-start', { car: v.id });
    }
    return;
  }
  if (ps.phase === 'in' || ps.phase === 'out') {
    ps.t += dt;
    const u = Math.min(1, ps.t / ps.dur);
    const e = u * u * u * (u * (u * 6 - 15) + 10);       // smootherstep
    const pos = ps.curve.getPointAt(e);
    const tan = ps.curve.getTangentAt(Math.min(0.999, e));
    v.obj.position.copy(pos);
    v.obj.rotation.y = -Math.atan2(tan.z, tan.x);
    v.speed = ps.curve.getLength() / ps.dur * 1.6 * Math.sin(Math.PI * Math.min(1, u)) + 0.4;
    for (const w of v.obj.userData.wheels) w.rotation.y += v.speed * dt / 0.55;
    if (u >= 1) {
      if (ps.phase === 'in') {
        ps.phase = 'parked'; ps.dwell = 0; v.speed = 0;
        v.obj.rotation.y = -Math.PI / 2;
        logEvent('park-parked', { car: v.id, slot: [PARK_SLOT.x, PARK_SLOT.z] });
      } else {
        // bergabung lagi ke ring di segmen timur, lajur luar
        v.parkPhase = null; v.parkIntent = false;
        v.p = PARK_S + 16; v.speed = 6.5; v.state = 'cruise';
        ps.car = null; ps.phase = 'idle'; ps.nextAt = simTime + 95;
        logEvent('park-exit-done', { car: v.id });
      }
    }
    return;
  }
  if (ps.phase === 'parked') {
    ps.dwell += dt;
    if (ps.dwell > 42 && parkClearToMerge()) {
      ps.phase = 'out'; ps.t = 0;
      ps.curve = parkCurve(PARK_OUT_PTS);
      ps.dur = ps.curve.getLength() / 5.6;
      logEvent('park-exit-start', { car: v.id });
    }
  }
}
window.__parkingAudit = () => ({
  phase: parkState.phase, car: parkState.car ? parkState.car.id : null,
  barrier: Math.round(parkBarrierAmount * 100) / 100,
  carPos: parkState.car ? parkState.car.obj.position.toArray().map(n => Math.round(n * 10) / 10) : null,
  events: simEvents.filter(e => e.type.startsWith('park') || e.type.startsWith('barrier')),
});

// ---------- pohon & lampu taman ----------
const trunkMat = M(0x6e4f33, { roughness: 1 });
const leafCols = [0x4e8f4a, 0x5da355, 0x3f7d44, 0x74b364];
function tree(x, z, s = 1) {
  const g = new THREE.Group();
  cyl(0.28, 0.4, 3.4, trunkMat, 0, 1.7, 0, g);
  if (rnd() < 0.32) { // varian pinus bertingkat
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.5 - i * 0.62, 3.4, 10),
        M(leafCols[Math.floor(rnd() * 4)], { roughness: 1, flatShading: true }));
      cone.position.y = 4.3 + i * 1.9; cone.castShadow = true; g.add(cone);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(2.3 - i * 0.45, 16, 12),
        M(leafCols[Math.floor(rnd() * 4)], { roughness: 1, flatShading: true }));
      b.position.set((rnd() - 0.5) * 1.6, 4.4 + i * 1.35, (rnd() - 0.5) * 1.6);
      b.castShadow = true; g.add(b);
    }
  }
  g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
}
[[-42, -38, 1.2], [26, -42, 1.1], [38, 22, 1.0], [-44, 30, 1.15], [-72, -22, 1.25],
 [75, 41, 1.05], [-70, 38, 1.0], [24, 38, 0.95], [-38, -8, 0.9], [30, -20, 0.9],
 [-58, -42, 1.15], [64, -38, 1.1], [-16, 46, 0.9], [2, 46, 0.9], [-84, 8, 1.1], [86, 4, 1.0],
 [-30, 44, 1.0], [16, 48, 0.95], [-62, 44, 1.1], [74, 44, 1.0], [-76, -34, 1.15], [80, -30, 1.05]
].forEach(([x, z, s]) => tree(x, z, s));

const lampGlow = M(0xffe2a8, { emissive: 0xffc46b, emissiveIntensity: 1.8 });
function lamp(x, z) {
  cyl(0.11, 0.14, 4.6, mullMat, x, 2.3, z);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), lampGlow);
  bulb.position.set(x, 4.85, z); scene.add(bulb);
}
[[-34, 22], [18, 22], [-34, -3], [18, -3], [-14, 34], [-2, 34], [-14, 52], [-2, 52],
 [-46, 18], [34, 8], [66, 12], [-72, -6],
 [-44, 21], [25, 8], [24, 34], [-24, 38], [44, 36], [68, 36]].forEach(([x, z]) => lamp(x, z));

// ---------- taman belakang: kolam refleksi, air mancur, gazebo ----------
// Area belakang lebar di dalam jalan lingkar (dinding belakang gedung
// z=-34, trotoar jalan belakang z≈-84). Koridor penumpang halte belakang
// x -6..5 / z -74..-84 dibiarkan bebas; kendaraan tetap hanya di jalan.
const gardenAnim = { droplets: [], ripples: [], t: 0 };
const stoneMat = M(0xcfc4ab, { roughness: 0.95 });
const stoneDarkMat = M(0xa89a7c, { roughness: 0.95 });
const woodMat = M(0x9a6b44, { roughness: 0.85 });
const terraMat = M(0x8a4f3a, { roughness: 0.8 });
// material lampu taman/kolam/string: intensitasnya diatur mode waktu (slice 6)
const poolGlowMat = M(0x9fd8e8, { emissive: 0x3fa8c8, emissiveIntensity: 0.25, roughness: 0.3 });
const stringBulbMat = M(0xffe2a8, { emissive: 0xffc46b, emissiveIntensity: 0.12, roughness: 0.4 });
const stringWireMat = M(0x2b3540, { roughness: 0.7 });
// string lights: kabel melengkung (catenary sederhana) + bohlam kecil
function stringLights(parent, a, b, sag = 1.1, bulbs = 9) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    pts.push(new THREE.Vector3(
      a.x + (b.x - a.x) * t,
      a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag,
      a.z + (b.z - a.z) * t));
  }
  const wire = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.035, 5), stringWireMat);
  parent.add(wire);
  for (let i = 1; i < bulbs; i++) {
    const p = pts[Math.round(i / bulbs * 16)];
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), stringBulbMat);
    bulb.position.set(p.x, p.y - 0.24, p.z);
    parent.add(bulb);
    const drop = cyl(0.025, 0.025, 0.22, stringWireMat, p.x, p.y - 0.1, p.z, parent, 5);
    drop.castShadow = false;
  }
}

// kolam refleksi persegi panjang di barat-tengah taman
const POOL = { x: -36, z: -60, w: 46, d: 24 };   // kolam diperbesar proporsional
{
  const rim = box(POOL.w + 2.4, 0.62, POOL.d + 2.4, stoneMat, POOL.x, 0.31, POOL.z);
  rim.castShadow = false;
  const basin = box(POOL.w + 0.6, 0.5, POOL.d + 0.6, M(0x2e6b7a, { roughness: 0.6 }),
    POOL.x, 0.36, POOL.z);
  basin.castShadow = false;
  const water = new THREE.Mesh(new THREE.BoxGeometry(POOL.w, 0.16, POOL.d),
    M(0x4fb3cf, { roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.88 }));
  water.position.set(POOL.x, 0.62, POOL.z); water.receiveShadow = true; scene.add(water);
  // garis cahaya lampu kolam di tepi dalam (menyala malam)
  for (const sz of [-1, 1]) {
    const strip = box(POOL.w - 1, 0.1, 0.22, poolGlowMat, POOL.x, 0.66, POOL.z + sz * (POOL.d / 2 - 0.35));
    strip.castShadow = false;
  }
  for (const sx of [-1, 1]) {
    const strip = box(0.22, 0.1, POOL.d - 1, poolGlowMat, POOL.x + sx * (POOL.w / 2 - 0.35), 0.66, POOL.z);
    strip.castShadow = false;
  }
  // kilau refleksi langit di permukaan air
  for (let i = 0; i < 7; i++) {
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(3.5 + rnd() * 5, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xeaf7fb, transparent: true, opacity: 0.35, depthWrite: false }));
    streak.rotation.x = -Math.PI / 2;
    streak.position.set(POOL.x - 19 + rnd() * 38, 0.72, POOL.z - 9 + rnd() * 18);
    scene.add(streak);
  }
  // air mancur tengah: pedestal + mangkuk + pancaran tetesan animasi
  cyl(1.15, 1.45, 1.5, stoneDarkMat, POOL.x, 1.15, POOL.z, scene, 18);
  cyl(2.15, 1.15, 0.55, stoneMat, POOL.x, 2.05, POOL.z, scene, 22);
  cyl(0.32, 0.42, 1.1, stoneDarkMat, POOL.x, 2.75, POOL.z, scene, 12);
  cyl(0.95, 0.5, 0.4, stoneMat, POOL.x, 3.42, POOL.z, scene, 18);
  const jetMat = M(0xcfeef8, { roughness: 0.15, transparent: true, opacity: 0.75 });
  const jet = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.6, 12, 1, true), jetMat);
  jet.position.set(POOL.x, 4.85, POOL.z); scene.add(jet);
  for (let i = 0; i < 42; i++) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), jetMat);
    drop.userData = { ang: (i / 42) * Math.PI * 2 + rnd() * 0.3, phase: rnd(), speed: 0.55 + rnd() * 0.3 };
    scene.add(drop); gardenAnim.droplets.push(drop);
  }
  for (let i = 0; i < 3; i++) {
    const ripple = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 6, 40),
      new THREE.MeshBasicMaterial({ color: 0xeaf7fb, transparent: true, opacity: 0.5, depthWrite: false }));
    ripple.rotation.x = Math.PI / 2;
    ripple.position.set(POOL.x, 0.74, POOL.z);
    ripple.userData.phase = i / 3;
    scene.add(ripple); gardenAnim.ripples.push(ripple);
  }
}
function updateGarden(dt) {
  gardenAnim.t += dt;
  const t = gardenAnim.t;
  for (const drop of gardenAnim.droplets) {
    const u = drop.userData;
    const k = (t * u.speed + u.phase) % 1;               // 0 puncak -> 1 jatuh ke kolam
    const r = 0.25 + k * 2.5;
    drop.position.set(
      POOL.x + Math.cos(u.ang) * r,
      6.05 - k * k * 5.25,
      POOL.z + Math.sin(u.ang) * r);
    const s = 0.7 + k * 0.7; drop.scale.setScalar(s);
  }
  for (const ripple of gardenAnim.ripples) {
    const k = (t * 0.22 + ripple.userData.phase) % 1;
    const r = 2.6 + k * 7.5;
    ripple.scale.set(r, r, 1);
    ripple.material.opacity = 0.5 * (1 - k);
  }
}
updateGarden(0);

// gazebo segi delapan di timur kolam, dekat koridor halte tapi tidak menghalangi
const GAZEBO = { x: 14, z: -62 };
{
  const g = new THREE.Group(); g.position.set(GAZEBO.x, 0, GAZEBO.z); scene.add(g);
  cyl(6.3, 6.6, 0.5, stoneMat, 0, 0.25, 0, g, 8).castShadow = false;
  cyl(5.6, 5.6, 0.22, woodMat, 0, 0.58, 0, g, 8).castShadow = false;
  const postTops = [];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * 5.1, pz = Math.sin(a) * 5.1;
    cyl(0.17, 0.2, 4.6, woodMat, px, 2.85, pz, g, 10);
    postTops.push(new THREE.Vector3(px, 5.05, pz));
    // bangku melengkung antar-tiang (sisi barat dibiarkan terbuka untuk masuk)
    if (i !== 3 && i !== 4) {
      const a2 = a + Math.PI / 8;
      const bench = box(3.6, 0.22, 0.95, woodMat,
        Math.cos(a2) * 4.35, 1.35, Math.sin(a2) * 4.35, g);
      bench.rotation.y = -a2 + Math.PI / 2;
      const back = box(3.6, 0.8, 0.18, woodMat,
        Math.cos(a2) * 4.82, 1.95, Math.sin(a2) * 4.82, g);
      back.rotation.y = bench.rotation.y;
    }
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.3, 3.1, 8), terraMat);
  roof.position.y = 6.7; roof.rotation.y = Math.PI / 8;
  roof.castShadow = true; g.add(roof);
  cyl(0.09, 0.09, 1.1, mullMat, 0, 8.6, 0, g, 8);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
    M(0xd8c690, { metalness: 0.6, roughness: 0.35 }));
  finial.position.y = 9.25; g.add(finial);
  // string lights keliling atap gazebo + menyilang di tengah
  for (let i = 0; i < 8; i++)
    stringLights(g, postTops[i], postTops[(i + 1) % 8], 0.55, 6);
  stringLights(g, postTops[0], postTops[4], 0.8, 9);
  stringLights(g, postTops[2], postTops[6], 0.8, 9);
}

// bangku menghadap kolam + pohon rindang + lampu taman + semak bunga
function gardenBench(x, z, ry) {
  const bench = new THREE.Group(); bench.position.set(x, 0, z); bench.rotation.y = ry;
  box(4.2, 0.26, 1.15, woodMat, 0, 0.82, 0, bench);
  box(4.2, 0.95, 0.2, woodMat, 0, 1.32, 0.52, bench);
  for (const dx of [-1.7, 1.7]) box(0.28, 0.72, 0.95, mullMat, dx, 0.36, 0, bench);
  scene.add(bench);
}
gardenBench(-48, -45.8, Math.PI); gardenBench(-36, -45.8, Math.PI); gardenBench(-24, -45.8, Math.PI);
gardenBench(-48, -74.2, 0); gardenBench(-36, -74.2, 0); gardenBench(-24, -74.2, 0);
gardenBench(-11.2, -60, Math.PI / 2); gardenBench(24.5, -50, -Math.PI / 2);
gardenBench(38, -70, Math.PI); gardenBench(-64, -60, Math.PI / 2);
[[-64, -44, 1.5], [-64, -72, 1.4], [24, -72, 1.45], [4, -44, 1.15],
 [-8, -76, 1.3], [70, -74, 1.45], [-72, -58, 1.35], [36, -42, 1.2],
 [-58, -80, 1.25], [30, -80, 1.2]].forEach(([x, z, s]) => tree(x, z, s));
[[-52, -37.5], [-16, -37.5], [4, -37.5], [22, -37.5], [-52, -81.5], [-16, -81.5],
 [22, -81.5], [6.5, -62], [21.5, -62], [-36, -44], [44, -60]].forEach(([x, z]) => lamp(x, z));
[[-49, -43.5], [-19, -43.5], [-49, -76.5], [2, -48], [24, -70], [-66, -60],
 [-24, -76.5], [40, -48]].forEach(([x, z]) => shrub(x, z, 1.1));

// ---------- amphitheater outdoor kecil (sisi timur taman) ----------
// Panggung di timur menghadap barat ke kursi melengkung; tidak menghalangi
// jalan/halte/pintu lift (shaft lift di sisi timur gedung).
const AMPHI = { x: 58, z: -60 };
{
  const g = new THREE.Group(); g.position.set(AMPHI.x, 0, AMPHI.z); scene.add(g);
  // panggung + layar backdrop + speaker
  box(8.5, 1.1, 17, woodMat, 0, 0.55, 0, g);
  box(9.3, 0.35, 17.8, stoneDarkMat, 0, 0.18, 0, g).castShadow = false;
  for (const pz of [-7.6, 7.6]) cyl(0.22, 0.26, 9.6, mullMat, 4.4, 4.8, pz, g, 10);
  box(0.5, 0.5, 16.4, mullMat, 4.4, 9.7, 0, g);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7.6, 14.6),
    [mullMat, new THREE.MeshStandardMaterial({
      map: signTexture('AMPHITHEATER', { w: 1600, h: 700, font: 170, bg: '#1d3550', spacing: 14 }),
      emissive: 0xffffff, emissiveMap: signTexture('AMPHITHEATER', { w: 1600, h: 700, font: 170, bg: '#1d3550', spacing: 14 }),
      emissiveIntensity: 0.32, roughness: 0.6 }),
     mullMat, mullMat, mullMat, mullMat]);
  screen.position.set(4.4, 5.3, 0); screen.castShadow = true; g.add(screen);
  for (const pz of [-8.6, 8.6]) {
    box(1.5, 3.4, 1.5, M(0x22282f, { roughness: 0.7 }), -3.4, 2.8, pz, g);
    cyl(0.5, 0.5, 0.2, M(0x3c4652), -4.2, 3.6, pz, g, 16).rotation.z = Math.PI / 2;
    cyl(0.34, 0.34, 0.2, M(0x3c4652), -4.2, 2.3, pz, g, 16).rotation.z = Math.PI / 2;
  }
  // kursi melengkung 4 tingkat menghadap panggung, lorong tengah terbuka
  const seatCols = [0xd96a7b, 0xe8a13c, 0x3cb8a6, 0x4a9fd8];
  for (let row = 0; row < 4; row++) {
    const r = 10.5 + row * 3.1, h = 0.55 + row * 0.62;
    const tier = new THREE.Mesh(
      new THREE.CylinderGeometry(r + 1.5, r + 1.5, h, 40, 1, false, Math.PI * 1.22, Math.PI * 0.56),
      stoneMat);
    tier.position.y = h / 2; tier.receiveShadow = true; g.add(tier);
    for (let i = 0; i < 15; i++) {
      const a = Math.PI * (0.78 + i * 0.0315);       // busur barat, celah di tengah (a=π)
      if (i === 7) continue;                          // lorong tengah
      const seat = box(1.55, 0.5, 1.5, M(seatCols[(i + row) % 4], { roughness: 0.85 }),
        Math.cos(a) * r, h + 0.42, Math.sin(a) * r, g);
      seat.rotation.y = -a;
      const back = box(0.24, 1.05, 1.5, M(seatCols[(i + row) % 4], { roughness: 0.85 }),
        Math.cos(a) * (r + 0.78), h + 0.85, Math.sin(a) * (r + 0.78), g);
      back.rotation.y = -a;
    }
  }
  // tiang + string lights di atas area penonton
  const poleTops = [];
  for (const [px, pz] of [[-20.5, -8.5], [-20.5, 8.5], [-6, -11.5], [-6, 11.5]]) {
    cyl(0.14, 0.18, 7.6, mullMat, px, 3.8, pz, g, 10);
    poleTops.push(new THREE.Vector3(px, 7.55, pz));
  }
  stringLights(g, poleTops[0], poleTops[2], 1.3, 11);
  stringLights(g, poleTops[1], poleTops[3], 1.3, 11);
  stringLights(g, poleTops[0], poleTops[1], 1.6, 13);
  stringLights(g, poleTops[2], new THREE.Vector3(4.4, 9.6, -7.6), 1.2, 11);
  stringLights(g, poleTops[3], new THREE.Vector3(4.4, 9.6, 7.6), 1.2, 11);
}

// ---------- jalur taman: plaza/gedung -> taman -> halte belakang ----------
pathSeg(-64, -37.5, 40, -37.5, 3.6);        // promenade selatan taman (belakang gedung)
pathSeg(-64, -81.5, 40, -81.5, 3.2);        // jalur utara di depan halte belakang
pathSeg(-64, -60, -61.5, -60, 3.0);         // promenade barat kolam
pathSeg(-37, 10, -37, -37.5, 3.4);          // plaza barat -> taman (mengelilingi gedung)
pathSeg(26.5, 4, 26.5, -37.5, 3.4);         // sisi timur gedung/futsal -> taman
pathSeg(3.2, -37.5, 3.2, -79.5, 3.2);       // taman -> koridor halte belakang
pathSeg(-4, -60, -4, -81.5, 3.0);           // kolam timur -> halte belakang
pathSeg(37, -37.5, 37, -60, 3.2);           // promenade -> pintu amphitheater
pathSeg(14, -37.5, 14, -55.5, 3.0);         // promenade -> gazebo
pathSeg(-36, -37.5, -36, -47.4, 3.0);       // promenade -> tepi kolam
pathSeg(-36, -72.6, -36, -81.5, 3.0);       // kolam -> jalur utara
// papan petunjuk arah di persimpangan taman
function directionSign(x, z, ry, lines) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  cyl(0.11, 0.14, 4.4, woodMat, 0, 2.2, 0, g, 10);
  lines.forEach(([text, dir], i) => {
    const board = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.85, 0.16),
      [woodMat, woodMat, woodMat, woodMat,
       new THREE.MeshStandardMaterial({
         map: signTexture(text, { w: 1200, h: 190, font: 104, bg: '#5a4632', spacing: 4 }),
         roughness: 0.8 }),
       woodMat]);
    board.position.set(dir * 0.7, 3.95 - i * 0.98, 0);
    board.castShadow = true; g.add(board);
    const tip = box(0.7, 0.6, 0.16, woodMat, dir * 3.75, 3.95 - i * 0.98, 0, g);
    tip.rotation.z = dir * Math.PI / 4;
  });
}
directionSign(-35.2, -35.6, 0.5, [['TAMAN BELAKANG', 1], ['KOLAM · GAZEBO', 1], ['PLAZA', -1]]);
directionSign(-1.8, -35.6, -0.4, [['HALTE BUS', -1], ['AMPHITHEATER', 1], ['GEDUNG', 1]]);
directionSign(28.3, -35.6, 0.4, [['AMPHITHEATER', 1], ['TAMAN · KOLAM', -1], ['FUTSAL', 1]]);

// string lights teras CAFE (menyala malam, seperti space)
{
  const tops = [];
  for (const px of [-9.2, 9.2]) {
    cyl(0.1, 0.13, 5.2, mullMat, px, 2.6, 13.9, cafe, 8);
    tops.push(new THREE.Vector3(px, 5.15, 13.9));
  }
  stringLights(cafe, tops[0], tops[1], 1.2, 13);
  stringLights(cafe, tops[0], new THREE.Vector3(-8.2, 5.7, 6.2), 0.9, 9);
  stringLights(cafe, tops[1], new THREE.Vector3(8.2, 5.7, 6.2), 0.9, 9);
  stringLights(cafe, new THREE.Vector3(-8.2, 5.7, 6.2), new THREE.Vector3(8.2, 5.7, 6.2), 0.8, 13);
}

// ---------- mode waktu: Siang / Senja / Malam (+ otomatis jam nyata) ----------
// Palet di-lerp halus di tick(); malam menyalakan string lights CAFE/gazebo/
// amphitheater, lampu kolam/taman/jalan, jendela kantor hangat, lampu kendaraan.
const TIME_PALETTES = {
  siang: {
    skyTop: 0x5fb2e8, skyMid: 0xa8d8f0, skyBot: 0xe6f3f7, fog: 0xcfe4ee,
    sun: 0xfff3e0, sunI: 2.9, sunPos: [-110, 165, 95],
    hemiSky: 0xcfe8f7, hemiGround: 0x8fa37a, hemiI: 0.95,
    fillI: 0.4, exposure: 1.08,
    lit: 0.18, lamp: 0.12, string: 0.05, pool: 0.15, head: 0.25, flood: 0.08,
  },
  senja: {
    skyTop: 0x8fc0e4, skyMid: 0xf7d9ae, skyBot: 0xfdeed3, fog: 0xf0dcbe,
    sun: 0xffd9a8, sunI: 2.6, sunPos: [-150, 95, 85],
    hemiSky: 0xbfd9ee, hemiGround: 0x8a7a5c, hemiI: 0.85,
    fillI: 0.35, exposure: 1.12,
    lit: 0.95, lamp: 1.8, string: 1.1, pool: 0.7, head: 1.6, flood: 0.55,
  },
  malam: {
    skyTop: 0x081630, skyMid: 0x16304f, skyBot: 0x27435f, fog: 0x16283d,
    sun: 0xaac4e8, sunI: 0.38, sunPos: [120, 150, -70],
    hemiSky: 0x35507a, hemiGround: 0x1e2a33, hemiI: 0.42,
    fillI: 0.1, exposure: 1.0,
    lit: 1.75, lamp: 2.3, string: 2.5, pool: 1.9, head: 2.4, flood: 1.6,
  },
};
const timeState = { mode: 'auto', current: 'senja', blend: null };
function paletteState(name) {
  const p = TIME_PALETTES[name];
  return {
    skyTop: new THREE.Color(p.skyTop), skyMid: new THREE.Color(p.skyMid),
    skyBot: new THREE.Color(p.skyBot), fog: new THREE.Color(p.fog),
    sun: new THREE.Color(p.sun), sunI: p.sunI, sunPos: new THREE.Vector3(...p.sunPos),
    hemiSky: new THREE.Color(p.hemiSky), hemiGround: new THREE.Color(p.hemiGround),
    hemiI: p.hemiI, fillI: p.fillI, exposure: p.exposure,
    lit: p.lit, lamp: p.lamp, string: p.string, pool: p.pool, head: p.head, flood: p.flood,
  };
}
let timeCur = paletteState('senja');
function applyTimePalette(s) {
  sky.material.uniforms.top.value.copy(s.skyTop);
  sky.material.uniforms.mid.value.copy(s.skyMid);
  sky.material.uniforms.bot.value.copy(s.skyBot);
  scene.fog.color.copy(s.fog);
  sun.color.copy(s.sun); sun.intensity = s.sunI; sun.position.copy(s.sunPos);
  hemi.color.copy(s.hemiSky); hemi.groundColor.copy(s.hemiGround); hemi.intensity = s.hemiI;
  fill.intensity = s.fillI;
  renderer.toneMappingExposure = s.exposure;
  litMat.emissiveIntensity = s.lit;          // sebagian jendela kantor menyala hangat
  lampGlow.emissiveIntensity = s.lamp;       // lampu taman/jalan
  stringBulbMat.emissiveIntensity = s.string;
  poolGlowMat.emissiveIntensity = s.pool;
  headlampMat.emissiveIntensity = s.head;    // lampu kendaraan
  floodMat.emissiveIntensity = s.flood;
}
function autoTimeName(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 6 && h < 16.5) return 'siang';
  if (h >= 16.5 && h < 19) return 'senja';
  return 'malam';
}
function setTimeMode(mode, instant = false) {
  timeState.mode = mode;
  const target = mode === 'auto' ? autoTimeName() : mode;
  timeState.current = target;
  const sel = document.getElementById('time-select');
  if (sel && sel.value !== mode) sel.value = mode;
  if (instant) {
    timeCur = paletteState(target);
    timeState.blend = null;
    applyTimePalette(timeCur);
  } else {
    timeState.blend = { from: timeCur, to: paletteState(target), t: 0 };
  }
  return target;
}
function updateTimeMode(dt) {
  if (timeState.mode === 'auto') {
    const name = autoTimeName();
    if (name !== timeState.current) setTimeMode('auto');
  }
  const b = timeState.blend;
  if (!b) return;
  b.t = Math.min(1, b.t + dt / 2.6);                    // transisi halus ±2,6 detik
  const k = b.t * b.t * (3 - 2 * b.t);
  const s = paletteState(timeState.current);
  for (const key of ['skyTop', 'skyMid', 'skyBot', 'fog', 'sun', 'hemiSky', 'hemiGround'])
    s[key].copy(b.from[key]).lerp(b.to[key], k);
  s.sunPos.copy(b.from.sunPos).lerp(b.to.sunPos, k);
  for (const key of ['sunI', 'hemiI', 'fillI', 'exposure', 'lit', 'lamp', 'string', 'pool', 'head', 'flood'])
    s[key] = b.from[key] + (b.to[key] - b.from[key]) * k;
  timeCur = s;
  applyTimePalette(s);
  if (b.t >= 1) timeState.blend = null;
}
setTimeMode('auto', true);                              // default: mengikuti jam nyata
window.__setTimeMode = setTimeMode;
window.__timeMode = () => ({ mode: timeState.mode, current: timeState.current });


// ---------- interior L1: kantor creative agency ----------
// koordinat lokal office: x -24..24, z -14 (belakang) .. +14 (fasad/pintu masuk)
const interior = new THREE.Group(); office.add(interior);
function woodTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const tones = ['#a9825f', '#b18a64', '#9f7a56', '#aa8560'];
  for (let r = 0; r < 8; r++) {
    g.fillStyle = tones[r % 4]; g.fillRect(0, r * 64, 512, 64);
    g.fillStyle = 'rgba(90,58,32,.55)'; g.fillRect(0, r * 64, 512, 3);
    g.fillRect(((r * 197) % 512), r * 64, 3, 64);
    g.strokeStyle = 'rgba(120,80,45,.25)'; g.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      const y = r * 64 + 10 + i * 12;
      g.moveTo(0, y); g.bezierCurveTo(150, y + 4, 340, y - 4, 512, y + 2); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 6);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const floorIn = new THREE.Mesh(new THREE.BoxGeometry(BW - 1.2, 0.24, BD - 1.2),
  new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.72 }));
floorIn.position.y = 0.12; floorIn.receiveShadow = true; interior.add(floorIn);
// karpet area kerja
const rug = box(40, 0.07, 14.5, M(0x5d6d78, { roughness: 1 }), 0, 0.27, -2.4, interior);
rug.castShadow = false;
box(40.6, 0.05, 15.1, M(0xc9a86a, { roughness: 1 }), 0, 0.245, -2.4, interior).castShadow = false;
// plafon terang off-white + panel akustik + strip lampu linear + balok kayu muda
box(BW - 1.2, 0.18, BD - 1.2, new THREE.MeshBasicMaterial({ color: 0xf6ecd8 }), 0, FH - 0.09, 0, interior).castShadow = false;
const acousticMats = [0xe7dbc2, 0xd9e2d0, 0xefe3cb].map(c => new THREE.MeshBasicMaterial({ color: c }));
for (let ix = 0; ix < 8; ix++) for (let iz = 0; iz < 4; iz++) {
  if ((ix + iz) % 3 === 2) continue; // celah ritmis, tidak penuh sesak
  box(4.7, 0.09, 4.6, acousticMats[(ix + iz) % 3], -20.4 + ix * 5.85, FH - 0.23, -9.8 + iz * 6.4, interior).castShadow = false;
}
const stripLightMat = new THREE.MeshBasicMaterial({ color: 0xfff6de });
for (const bz of [-7.6, 2.2, 10.6]) {
  box(41, 0.1, 0.5, stripLightMat, 0, FH - 0.44, bz, interior).castShadow = false;
  box(41, 0.16, 0.55, new THREE.MeshBasicMaterial({ color: 0xcbb691 }), 0, FH - 0.24, bz, interior).castShadow = false;
}
for (const bz of [-10.5, -4.5, 1.5, 7.5, 12])
  box(BW - 1.4, 0.26, 0.38, new THREE.MeshBasicMaterial({ color: 0xb99068 }), 0, FH - 0.3, bz, interior).castShadow = false;
// panel dinding belakang terang (di belakang papan pipeline) + slat kayu muda sisi
box(BW - 1.4, FH - 0.4, 0.18, M(0xf1e7d0, { roughness: 0.95, emissive: 0xdcc9a4, emissiveIntensity: 0.14 }), 0, FH / 2, -BD / 2 + 0.72, interior).castShadow = false;
for (const sx of [-1, 1]) {
  const panelMat = M(0xefe3cb, { roughness: 0.95, emissive: 0xd8c49c, emissiveIntensity: 0.12 });
  if (sx < 0) {
    box(0.14, FH - 0.5, BD - 1.6, panelMat, sx * (BW / 2 - 0.66), FH / 2, 0, interior).castShadow = false;
  } else {
    // panel timur BERBUKAAN pintu lift (z 5.15..8.65, di bawah y 4.95):
    // panel solid lama menutup bukaan dinding sehingga POV menembus tembok
    box(0.14, FH - 0.5, 18.35, panelMat, BW / 2 - 0.66, FH / 2, -4.03, interior).castShadow = false;
    box(0.14, FH - 0.5, 4.55, panelMat, BW / 2 - 0.66, FH / 2, 10.93, interior).castShadow = false;
    box(0.14, 1.8, 3.5, panelMat, BW / 2 - 0.66, 5.85, STAIR_DOOR_Z, interior).castShadow = false;
  }
  for (let i = 0; i < 9; i++) {
    const sz = -11 + i * 2.75;
    if (sx > 0 && Math.abs(sz - STAIR_DOOR_Z) < 2.3) continue;   // slat tidak menutup pintu lift
    box(0.16, FH - 0.7, 0.42, M(0xbf9a6c, { roughness: 0.9 }),
      sx * (BW / 2 - 0.8), FH / 2, sz, interior).castShadow = false;
  }
}
// lampu gantung + cahaya hangat interior
const pendantShade = M(0x2e3c4a, { roughness: 0.45, metalness: 0.4 });
for (const px of [-15, 0, 15]) for (const pz of [-7.5, 2.5]) {
  cyl(0.03, 0.03, 1.35, mullMat, px, FH - 0.85, pz, interior).castShadow = false;
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.68, 22, 1, true), pendantShade);
  shade.position.set(px, FH - 1.82, pz); interior.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10),
    M(0xffe9bd, { emissive: 0xffd28a, emissiveIntensity: 2.4 }));
  bulb.position.set(px, FH - 2.05, pz); interior.add(bulb);
}
// cahaya interior: 2 titik hangat saja (dulu 7; total 14 point light membuat
// semua material standard mengevaluasi 14 lampu per piksel — audit performa)
for (const [lx, lz, li] of [[-11, -2, 150], [11, -2, 150]]) {
  const pl = new THREE.PointLight(0xffe9c9, li, 60, 1.6);
  pl.position.set(lx, FH - 1.55, lz); interior.add(pl);
}
// tanaman interior
function plantIn(x, z, s = 1, parent = interior) {
  const g = new THREE.Group(); g.position.set(x, 0.24, z); g.scale.setScalar(s);
  cyl(0.55, 0.42, 0.95, M(0xb4653f, { roughness: 0.9 }), 0, 0.48, 0, g);
  cyl(0.09, 0.13, 1.5, trunkMat, 0, 1.6, 0, g);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.95 - i * 0.13, 14, 10),
      M(leafCols[i % 4], { roughness: 1, flatShading: true }));
    b.position.set((rnd() - 0.5) * 0.9, 2.5 + i * 0.55, (rnd() - 0.5) * 0.9);
    b.castShadow = true; g.add(b);
  }
  parent.add(g); return g;
}
plantIn(-21.5, 12, 1.45); plantIn(21.5, 12, 1.45);
plantIn(-21.8, -11.5, 1.2); plantIn(21.8, -11.5, 1.2);
plantIn(-14.5, 12.3, 0.85);   // di antara resepsionis & meeting, tidak menghalangi pintu/kamera
// resepsionis dekat pintu (kiri jalur masuk, tidak menghalangi pintu)
{
  const rec = new THREE.Group(); rec.position.set(-9.5, 0.24, 10.6); interior.add(rec);
  box(7.2, 1.55, 1.7, M(0x33424f, { roughness: 0.55 }), 0, 0.78, 0, rec);
  box(7.6, 0.22, 2.0, M(0xc9a86a, { roughness: 0.6 }), 0, 1.66, 0, rec);
  for (let i = 0; i < 7; i++) box(0.28, 1.3, 0.12, M(0xc9a86a), -3 + i, 0.78, 0.9, rec).castShadow = false;
  const recSign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.72),
    new THREE.MeshStandardMaterial({ map: signTexture('RESEPSIONIS', { w: 1024, h: 160, font: 92, bg: '#26313d', spacing: 14 }), roughness: 0.5 }));
  recSign.position.set(0, 0.82, 0.98); rec.add(recSign);
  box(1.5, 0.95, 0.12, mullMat, -2.2, 2.35, -0.35, rec);
  box(1.34, 0.8, 0.06, M(0xbfe3f2, { emissive: 0x7fc4de, emissiveIntensity: 0.55 }), -2.2, 2.35, -0.27, rec).castShadow = false;
  cyl(0.3, 0.24, 0.5, M(0xb4653f), 2.6, 2.0, 0, rec);
  const sprig = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 9), M(0x5da355, { flatShading: true, roughness: 1 }));
  sprig.position.set(2.6, 2.62, 0); sprig.castShadow = true; rec.add(sprig);
}
// ruang meeting kaca (depan-kiri), pintu celah menghadap jalur
{
  const meet = new THREE.Group(); meet.position.set(-18.2, 0.24, 9.6); interior.add(meet);
  const glassIn = M(0xa9cddd, { roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.28, depthWrite: false });
  box(9.6, 0.09, 7.4, M(0x7a8b96, { roughness: 1 }), 0, 0.05, 0, meet).castShadow = false; // karpet meeting
  const wallE = box(0.14, 5.7, 7.4, glassIn, 4.8, 2.85, 0, meet); wallE.castShadow = false;
  const wallN = box(6.4, 5.7, 0.14, glassIn, -1.6, 2.85, -3.7, meet); wallN.castShadow = false; // celah pintu di kanan
  for (const [fx, fz] of [[4.8, -3.7], [4.8, 3.7], [1.6, -3.7], [-4.8, -3.7]])
    box(0.24, 5.8, 0.24, mullMat, fx, 2.9, fz, meet);
  box(0.2, 0.24, 7.6, mullMat, 4.8, 5.78, 0, meet);
  box(9.8, 0.24, 0.2, mullMat, 0, 5.78, -3.7, meet);
  box(5.6, 0.22, 2.5, M(0x8a6a48, { roughness: 0.7 }), -0.6, 1.28, 0, meet);   // meja meeting
  for (const dx of [-2.4, 1.2]) box(0.3, 1.2, 2.0, mullMat, dx, 0.6, 0, meet);
  for (const [cx, cz, ry] of [[-2.6, -2.1, 0], [-0.6, -2.1, 0], [1.4, -2.1, 0],
                              [-2.6, 2.1, Math.PI], [-0.6, 2.1, Math.PI], [1.4, 2.1, Math.PI]]) {
    const ch = new THREE.Group(); ch.position.set(cx, 0, cz); ch.rotation.y = ry; meet.add(ch);
    box(1.05, 0.16, 1.05, M(0x51606e), 0, 0.92, 0, ch);
    box(1.05, 1.25, 0.16, M(0x51606e), 0, 1.6, 0.52, ch);
    cyl(0.09, 0.09, 0.85, mullMat, 0, 0.45, 0, ch);
  }
  const screen = box(3.4, 1.9, 0.14, mullMat, -4.55, 3.2, 0, meet);
  screen.rotation.y = Math.PI / 2;
  const screenFace = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.62),
    M(0xdff2fa, { emissive: 0x9fd4ea, emissiveIntensity: 0.7 }));
  screenFace.rotation.y = Math.PI / 2; screenFace.position.set(-4.45, 3.2, 0); meet.add(screenFace);
}
// lounge sofa (depan-kanan)
{
  const lounge = new THREE.Group(); lounge.position.set(17.6, 0.24, 10.2); interior.add(lounge);
  box(9.4, 0.09, 6.4, M(0x8a6a58, { roughness: 1 }), 0, 0.05, 0, lounge).castShadow = false;
  const sofaMat = M(0x3f6b6e, { roughness: 0.95 });
  box(7.4, 1.05, 2.3, sofaMat, 0, 0.85, 1.9, lounge);                 // dudukan sofa utama
  box(7.4, 1.7, 0.65, sofaMat, 0, 1.55, 3.05, lounge);                // sandaran
  for (const dx of [-3.85, 3.85]) box(0.75, 1.55, 2.9, sofaMat, dx, 1.15, 2.0, lounge);
  for (const dx of [-1.85, 1.85]) box(3.3, 0.42, 1.9, M(0x4c7d80, { roughness: 0.95 }), dx, 1.5, 1.75, lounge);
  box(1.15, 1.15, 0.4, M(0xe8a13c, { roughness: 0.95 }), -2.6, 1.95, 2.55, lounge).rotation.z = 0.12;
  box(1.15, 1.15, 0.4, M(0xd96a7b, { roughness: 0.95 }), 2.6, 1.95, 2.55, lounge).rotation.z = -0.1;
  box(3.6, 0.2, 1.7, M(0x8a6a48, { roughness: 0.7 }), 0, 0.78, -0.6, lounge);  // meja kopi
  for (const dx of [-1.5, 1.5]) box(0.24, 0.7, 1.3, mullMat, dx, 0.36, -0.6, lounge);
  box(1.1, 0.14, 0.8, M(0xd96a7b), -0.7, 0.95, -0.6, lounge);                  // buku
  cyl(0.32, 0.26, 0.55, M(0xb4653f), 0.9, 1.15, -0.6, lounge);
  const sprig = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 9), M(0x5da355, { flatShading: true, roughness: 1 }));
  sprig.position.set(0.9, 1.8, -0.6); sprig.castShadow = true; lounge.add(sprig);
  cyl(0.08, 0.12, 4.3, mullMat, -5.1, 2.15, 2.6, lounge);                       // lampu lantai
  const lshade = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.95, 20, 1, true),
    M(0xf0c98a, { emissive: 0xffb45e, emissiveIntensity: 0.65, side: THREE.DoubleSide }));
  lshade.position.set(-5.1, 4.55, 2.6); lounge.add(lshade);
}
// rak buku sudut belakang + papan tulis samping
for (const sx of [-1, 1]) {
  const shelf = new THREE.Group(); shelf.position.set(sx * 21.6, 0.24, -6); shelf.rotation.y = sx * Math.PI / 2;
  interior.add(shelf);
  box(5.4, 5.4, 0.55, M(0x6e4f33, { roughness: 0.85 }), 0, 2.7, 0, shelf);
  for (let r = 0; r < 3; r++) {
    box(5.0, 0.14, 0.62, M(0x8a6a48), 0, 0.95 + r * 1.6, 0.06, shelf);
    for (let i = 0; i < 9; i++) {
      if (rnd() < 0.18) continue;
      box(0.34, 0.85 + rnd() * 0.25, 0.42,
        M(flowerCols[Math.floor(rnd() * 4)]), -2.15 + i * 0.52, 1.5 + r * 1.6, 0.1, shelf);
    }
  }
}



// ---------- 10 agent clone + meja kerja L1 ----------
const AGENTS = [
  { key: 'orchestrator', name: 'Orka',  role: 'Orchestrator', color: 0xf0c98a, skin: 0xe8b48c, hair: 0x2e2620, style: 'short', x: -16.8, z: -7.6 },
  { key: 'research',     name: 'Nara',  role: 'Research',     color: 0x4a9fd8, skin: 0xc98a5e, hair: 0x1d1a17, style: 'bob',   x: -8.4,  z: -7.6 },
  { key: 'ideation',     name: 'Kira',  role: 'Ideation',     color: 0xd96a7b, skin: 0xf0c8a0, hair: 0x5a3a22, style: 'cap',   x: 0,     z: -7.6 },
  { key: 'scriptwriter', name: 'Dewi',  role: 'Scriptwriter', color: 0x9a7fd4, skin: 0xd9a06b, hair: 0x241c16, style: 'long',  x: 8.4,   z: -7.6 },
  { key: 'visual',       name: 'Sinta', role: 'Visual',       color: 0xe87fa1, skin: 0xe8b48c, hair: 0x3a2418, style: 'bun',   x: 16.8,  z: -7.6 },
  { key: 'video',        name: 'Raka',  role: 'Video',        color: 0xe87a3c, skin: 0xb87a4e, hair: 0x1d1a17, style: 'short', x: -16.8, z: 2.2 },
  { key: 'optimizer',    name: 'Laras', role: 'Optimizer',    color: 0x3cb8a6, skin: 0xf0c8a0, hair: 0x2e2620, style: 'long',  x: -8.4,  z: 2.2 },
  { key: 'publisher',    name: 'Bima',  role: 'Publisher',    color: 0x5d8fe8, skin: 0xc98a5e, hair: 0x241c16, style: 'beard', x: 0,     z: 2.2 },
  { key: 'analytics',    name: 'Fajar', role: 'Analytics',    color: 0x6ab86a, skin: 0xd9a06b, hair: 0x1d1a17, style: 'cap',   x: 8.4,   z: 2.2 },
  { key: 'qa',           name: 'Galih', role: 'QA',           color: 0xd8c95a, skin: 0xe8b48c, hair: 0x4a4a4a, style: 'glasses', x: 16.8, z: 2.2 },
];
// pil status adopsi UI space: idle abu, working amber, waiting sky,
// blocked/failed merah, review violet, done emerald
const STATUS_COLORS = {
  idle: 0x8a97a5, working: 0xe8a13c, waiting: 0x38bdf8, blocked: 0xd64545,
  review: 0x8b5cf6, done: 0x10b981, failed: 0xb91c1c,
};
const STATUS_LABEL = {
  idle: 'Idle', working: 'Working', waiting: 'Waiting', blocked: 'Blocked',
  review: 'Review', done: 'Done', failed: 'Failed',
};
function limb(a, b, r, mat, parent) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.88, len, 10), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = true; parent.add(m); return m;
}
function blob(rx, ry, rz, mat, x, y, z, parent) {
  const m = new THREE.Mesh(cachedGeo('blob', () => new THREE.SphereGeometry(1, 14, 10)), mat);
  m.scale.set(rx, ry, rz); m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function capsule(r, len, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function deskLabelTexture(agent) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 150;
  const g = c.getContext('2d');
  g.fillStyle = '#26313d'; g.fillRect(0, 0, 640, 150);
  g.fillStyle = '#' + agent.color.toString(16).padStart(6, '0');
  g.fillRect(0, 0, 18, 150);
  g.textAlign = 'center';
  g.fillStyle = '#f5efe2'; g.font = '700 62px "Segoe UI", system-ui, sans-serif';
  g.fillText(agent.name, 329, 68);
  g.fillStyle = 'rgba(245,239,226,.75)'; g.font = '500 40px "Segoe UI", system-ui, sans-serif';
  g.fillText(agent.role, 329, 122);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function screenTexture(agent) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d');
  g.fillStyle = '#16222e'; g.fillRect(0, 0, 512, 320);
  g.fillStyle = '#' + agent.color.toString(16).padStart(6, '0');
  g.fillRect(0, 0, 512, 44);
  g.fillStyle = '#16222e'; g.font = '700 26px "Segoe UI", system-ui, sans-serif';
  g.fillText(agent.name + ' · ' + agent.role, 18, 31);
  const cols = ['#7fd4a8', '#8fc0e4', '#f0c98a', '#d96a7b', '#c9d4de'];
  let y = 78;
  for (let r = 0; r < 8; r++) {
    let x = 22 + (r % 3) * 34;
    while (x < 430) {
      const w = 42 + rnd() * 95;
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.globalAlpha = 0.85; g.fillRect(x, y, Math.min(w, 490 - x), 13);
      x += w + 18;
    }
    y += 29;
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function nameSprite(agent) {
  // label kecil nama saja (peran ada di meja + panel), tidak menutupi papan pipeline
  const c = document.createElement('canvas'); c.width = 384; c.height = 96;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const draw = (status) => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 384, 96);
    g.fillStyle = 'rgba(19,28,38,.82)';
    g.beginPath(); g.roundRect(72, 18, 240, 60, 30); g.fill();
    g.strokeStyle = 'rgba(245,239,226,.3)'; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = '#' + STATUS_COLORS[status].toString(16).padStart(6, '0');
    g.beginPath(); g.arc(108, 48, 11, 0, Math.PI * 2); g.fill();
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = '#f5efe2'; g.font = '700 40px "Segoe UI", system-ui, sans-serif';
    g.fillText(agent.name, 132, 50);
    tex.needsUpdate = true;
  };
  draw('idle');
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.95 }));
  sp.scale.set(2.05, 0.51, 1);
  return { sprite: sp, redraw: draw };
}
const agentState = {};   // key -> { data, status, task, note, updatedAt, group, ringMat, redrawLabel }
const deskTopMat = M(0xd8c39a, { roughness: 0.62 });
const deskSideMat = M(0x51606e, { roughness: 0.7 });
for (const agent of AGENTS) {
  const g = new THREE.Group();
  g.position.set(agent.x, 0.24, agent.z);
  interior.add(g);
  const accent = M(agent.color, { roughness: 0.6 });
  // meja: daun tepi membulat, kaki ramping miring, strip aksen warna agent
  box(5.9, 0.2, 2.42, deskTopMat, 0, 1.58, -0.04, g);
  const deskEdge = cyl(0.11, 0.11, 5.9, deskTopMat, 0, 1.58, 1.17, g);
  deskEdge.rotation.z = Math.PI / 2;
  for (const dx of [-2.95, 2.95]) blob(0.11, 0.11, 0.11, deskTopMat, dx, 1.58, 1.17, g);
  box(5.5, 0.13, 0.1, accent, 0, 1.4, 1.24, g).castShadow = false;
  for (const dx of [-2.62, 2.62]) for (const dz of [-0.95, 0.95]) {
    const leg = cyl(0.07, 0.09, 1.52, deskSideMat, dx, 0.76, dz, g);
    leg.rotation.z = dx > 0 ? 0.05 : -0.05;
    blob(0.13, 0.06, 0.13, deskSideMat, dx * 1.02, 0.05, dz, g);
  }
  box(4.9, 0.62, 0.12, M(0x71808e, { roughness: 0.8 }), 0, 1.05, -1.08, g); // panel privasi ramping
  // label nama+peran di muka meja (menghadap kamera/plaza)
  const label = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 0.87),
    new THREE.MeshStandardMaterial({ map: deskLabelTexture(agent), roughness: 0.55 }));
  label.position.set(0, 0.95, 1.02); g.add(label);
  // monitor bezel tipis + stand leher/alas oval, keyboard, mouse, mug, buku
  box(2.62, 1.64, 0.07, mullMat, 0, 2.66, -0.64, g);
  const scrTex = screenTexture(agent);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.52),
    new THREE.MeshStandardMaterial({ map: scrTex, emissive: 0xffffff, emissiveMap: scrTex, emissiveIntensity: 0.55, roughness: 0.4 }));
  screen.position.set(0, 2.66, -0.6); g.add(screen);
  const neck = box(0.16, 0.8, 0.12, mullMat, 0, 1.98, -0.78, g); neck.rotation.x = 0.12;
  const base = cyl(0.52, 0.58, 0.09, mullMat, 0, 1.72, -0.66, g); base.scale.z = 0.62;
  const kb = box(2.0, 0.08, 0.7, M(0xe8e2d2, { roughness: 0.6 }), 0, 1.73, 0.42, g);
  kb.rotation.x = -0.05;
  for (let r = 0; r < 3; r++)
    box(1.82, 0.03, 0.13, M(0xb9c2ca, { roughness: 0.7 }), 0, 1.79, 0.24 + r * 0.19, g).castShadow = false;
  blob(0.17, 0.1, 0.26, M(0x33424f, { roughness: 0.5 }), 1.32, 1.76, 0.42, g); // mouse
  cyl(0.17, 0.14, 0.42, accent, 1.95, 1.9, 0.35, g);
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 16), accent);
  mugHandle.position.set(2.14, 1.9, 0.35); g.add(mugHandle);
  box(1.0, 0.12, 1.35, accent, -2.05, 1.75, 0.3, g).rotation.y = 0.22;
  box(0.9, 0.05, 1.2, M(0xf5efe2, { roughness: 0.9 }), -2.05, 1.83, 0.3, g).rotation.y = 0.22;
  if (agent.key === 'visual' || agent.key === 'video') {
    const mon2 = box(1.72, 1.08, 0.06, mullMat, 2.08, 2.42, -0.52, g); mon2.rotation.y = -0.38;
    const scr2 = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.96),
      M(0x9fd4ea, { emissive: 0x7fc4de, emissiveIntensity: 0.6 }));
    scr2.position.set(2.06, 2.42, -0.47); scr2.rotation.y = -0.38; g.add(scr2);
    cyl(0.06, 0.06, 0.62, mullMat, 2.12, 1.98, -0.62, g);
  }
  if (['research', 'ideation', 'qa'].includes(agent.key)) {
    // tanaman meja kecil
    cyl(0.2, 0.15, 0.34, M(0xb4653f, { roughness: 0.9 }), -2.45, 1.86, -0.55, g);
    blob(0.3, 0.36, 0.3, M(0x5da355, { roughness: 1, flatShading: true }), -2.45, 2.3, -0.55, g);
    blob(0.2, 0.26, 0.2, M(0x74b86a, { roughness: 1, flatShading: true }), -2.28, 2.48, -0.48, g);
  }
  if (['scriptwriter', 'analytics', 'orchestrator'].includes(agent.key)) {
    // lampu meja lengan miring + kap menyala
    blob(0.26, 0.07, 0.26, mullMat, 2.5, 1.72, -0.6, g);
    limb(new THREE.Vector3(2.5, 1.76, -0.6), new THREE.Vector3(2.28, 2.75, -0.55), 0.05, mullMat, g);
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.42, 18, 1, true),
      M(0xf0c98a, { emissive: 0xffb45e, emissiveIntensity: 0.9, side: THREE.DoubleSide }));
    lampShade.position.set(2.2, 2.85, -0.5); lampShade.rotation.z = 0.5; g.add(lampShade);
  }
  // kursi kantor menghadap meja (-z): sandaran di belakang agent (+z)
  const chair = new THREE.Group(); chair.position.set(0, 0, 2.15); g.add(chair);
  const chairMat = M(0x4a5a6a, { roughness: 0.92 });
  const chairSoft = M(0x46586a, { roughness: 0.98 });
  blob(0.82, 0.2, 0.78, chairSoft, 0, 1.04, 0, chair);                        // dudukan empuk membulat
  const backLow = blob(0.84, 0.54, 0.17, chairMat, 0, 1.82, 0.72, chair);      // sandaran melengkung 2 segmen
  backLow.rotation.x = 0.16;
  const backUp = blob(0.8, 0.6, 0.16, chairMat, 0, 2.66, 0.88, chair);
  backUp.rotation.x = 0.1;
  blob(0.44, 0.17, 0.14, chairMat, 0, 3.34, 0.98, chair).rotation.x = 0.1;       // headrest aksen
  limb(new THREE.Vector3(0, 1.15, 0.62), new THREE.Vector3(0, 2.2, 0.86), 0.09, mullMat, chair);
  for (const dx of [-0.94, 0.94]) {
    const pad = capsule(0.11, 0.78, chairSoft, dx, 1.66, 0.02, chair);        // bantalan lengan
    pad.rotation.x = Math.PI / 2;
    limb(new THREE.Vector3(dx, 1.08, 0.42), new THREE.Vector3(dx, 1.6, 0.34), 0.06, mullMat, chair);
  }
  cyl(0.1, 0.13, 0.82, mullMat, 0, 0.56, 0, chair);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    limb(new THREE.Vector3(0, 0.22, 0),
      new THREE.Vector3(Math.cos(a) * 0.92, 0.14, Math.sin(a) * 0.92), 0.07, mullMat, chair);
    blob(0.13, 0.13, 0.13, M(0x26313d, { roughness: 0.6 }),
      Math.cos(a) * 0.98, 0.13, Math.sin(a) * 0.98, chair);                   // roda caster
  }
  // cincin status di lantai mengelilingi kursi
  const ringMat = new THREE.MeshStandardMaterial({
    color: STATUS_COLORS.idle, emissive: STATUS_COLORS.idle, emissiveIntensity: 0.55, roughness: 0.5,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.09, 10, 44), ringMat);
  ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.1, 2.15); g.add(ring);
  // avatar duduk menghadap monitor (-z)
  const av = new THREE.Group(); av.position.set(0, 0, 2.1); g.add(av);
  const skin = M(agent.skin, { roughness: 0.75 });
  const shirt = M(agent.color, { roughness: 0.9 });
  const pants = M(0x3a4450, { roughness: 0.95 });
  const torso = capsule(0.6, 0.85, shirt, 0, 2.05, 0.16, av);
  torso.scale.set(1.14, 1, 0.88); torso.rotation.x = 0.13;
  blob(0.72, 0.34, 0.5, shirt, 0, 2.52, 0.1, av);                             // bahu membulat
  cyl(0.2, 0.24, 0.42, skin, 0, 2.82, 0.02, av);                              // leher
  blob(0.6, 0.36, 0.48, pants, 0, 1.3, 0.12, av);                             // panggul membulat
  const head = blob(0.52, 0.58, 0.54, skin, 0, 3.2, -0.02, av);
  for (const sx of [-1, 1]) blob(0.1, 0.14, 0.08, skin, sx * 0.52, 3.18, 0.02, av); // telinga
  const hairMat = M(agent.hair, { roughness: 0.95 });
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.57, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairCap.position.set(0, 3.24, 0.05); hairCap.rotation.x = 0.35; hairCap.castShadow = true; av.add(hairCap);
  if (agent.style === 'long' || agent.style === 'bob') {
    const len = agent.style === 'long' ? 1.55 : 0.8;
    const fall = capsule(0.42, len, hairMat, 0, 3.05 - len / 2, 0.42, av);
    fall.scale.set(1.18, 1, 0.55);
    for (const sx of [-1, 1]) {
      const side = capsule(0.17, len * 0.72, hairMat, sx * 0.5, 2.95 - len / 2, 0.12, av);
      side.scale.z = 0.7;
    }
  }
  if (agent.style === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), hairMat);
    bun.position.set(0, 3.78, 0.34); bun.castShadow = true; av.add(bun);
  }
  if (agent.style === 'cap') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.6, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), accent);
    cap.position.set(0, 3.3, 0.02); av.add(cap);
    const brim = blob(0.38, 0.05, 0.32, accent, 0, 3.4, -0.58, av);           // lidah topi membulat
  }
  if (agent.style === 'beard') {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 12), hairMat);
    beard.scale.set(0.92, 0.85, 0.7); beard.position.set(0, 2.86, -0.3); av.add(beard);
  }
  if (agent.style === 'glasses') {
    for (const dx of [-0.24, 0.24]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 20), mullMat);
      lens.position.set(dx, 3.22, -0.5); av.add(lens);
    }
    box(0.2, 0.05, 0.05, mullMat, 0, 3.26, -0.5, av);
  }
  // lengan ke keyboard, kaki duduk (paha ke depan, betis turun, sepatu)
  for (const sx of [-1, 1]) {
    const shoulder = new THREE.Vector3(sx * 0.66, 2.5, 0.02);
    const elbow = new THREE.Vector3(sx * 0.88, 1.85, -0.35);
    const hand = new THREE.Vector3(sx * 0.48, 1.82, -1.28);
    blob(0.26, 0.26, 0.26, shirt, shoulder.x, shoulder.y, shoulder.z, av);    // sendi bahu
    limb(shoulder, elbow, 0.2, shirt, av);
    blob(0.17, 0.17, 0.17, shirt, elbow.x, elbow.y, elbow.z, av);             // siku
    limb(elbow, hand, 0.145, skin, av);
    blob(0.17, 0.09, 0.26, skin, hand.x, hand.y - 0.02, hand.z - 0.1, av);    // telapak di keyboard
    const hip = new THREE.Vector3(sx * 0.36, 1.3, -0.05);
    const knee = new THREE.Vector3(sx * 0.44, 1.12, -1.25);
    const ankle = new THREE.Vector3(sx * 0.46, 0.22, -1.18);
    limb(hip, knee, 0.26, pants, av);
    blob(0.22, 0.22, 0.22, pants, knee.x, knee.y, knee.z, av);                // lutut
    limb(knee, ankle, 0.19, pants, av);
    const shoe = capsule(0.17, 0.42, M(0xf0ece2, { roughness: 0.8 }), sx * 0.46, 0.14, -1.42, av);
    shoe.rotation.x = Math.PI / 2; shoe.scale.y = 1; shoe.scale.z = 0.72;
  }
  // label nama melayang
  const { sprite, redraw } = nameSprite(agent);
  sprite.position.set(0, 4.18, 2.0); g.add(sprite);
  agentState[agent.key] = {
    data: agent, status: 'idle', task: '', note: '', updatedAt: null,
    group: g, ringMat, redrawLabel: redraw, sprite, avatar: av,
  };
}




// ---------- slice 7: agent idle beraktivitas di luar (rotasi, maks 4) ----------
// HANYA agent berstatus idle yang boleh keluar; background life ini tidak
// mengubah status nyata (tetap Idle di panel/pipeline/HUD, label lokasi di
// panel agent). Satu avatar terlihat pada satu waktu: avatar duduk di meja
// disembunyikan saat rig luar berjalan, dan sebaliknya saat kembali.
// Jalur selalu lewat pintu utama -> plaza -> jalur pejalan kaki; tidak ada
// aktivitas yang menyeberang jalan (security berjaga di dalam gerbang),
// jadi tidak ada penyeberangan di luar zebra cross.
const OUT_MAX = 4;
const OUT_ORDER = ['cafe', 'gazebo', 'futsal', 'amphi', 'security', 'garden'];
const OUT_ACT = {
  cafe:     { label: 'CAFE',        loc: 'di CAFE',          going: 'jalan ke CAFE',        capacity: 1 },
  gazebo:   { label: 'Gazebo',      loc: 'di gazebo taman',  going: 'jalan ke gazebo',      capacity: 1 },
  futsal:   { label: 'Futsal',      loc: 'main futsal',      going: 'jalan ke futsal',      capacity: 2 },
  amphi:    { label: 'Amphitheater', loc: 'di amphitheater', going: 'jalan ke amphitheater', capacity: 1 },
  security: { label: 'Gerbang',     loc: 'jaga gerbang',     going: 'jalan ke gerbang',     capacity: 1 },
  garden:   { label: 'Taman',       loc: 'di bangku taman',  going: 'jalan ke taman',       capacity: 1 },
};
const outClock = { t: 0, nextDepart: 1.5, orderIdx: 0, assignSeq: 0 };
const P = (x, y, z, pose = 'walk', heading = null) => ({ x, y, z, pose, heading });

// rig avatar luar artikulasi (menghadap +z), skala sama dengan avatar duduk
function buildOutdoorAvatar(agent) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const skin = M(agent.skin, { roughness: 0.75 });
  const shirt = M(agent.color, { roughness: 0.9 });
  const pants = M(0x3a4450, { roughness: 0.95 });
  const hairMat = M(agent.hair, { roughness: 0.95 });
  const accent = M(agent.color, { roughness: 0.6 });
  const joints = {};
  for (const sx of [-1, 1]) {
    const side = sx < 0 ? 'L' : 'R';
    const leg = new THREE.Group(); leg.position.set(sx * 0.34, 1.8, 0); body.add(leg);
    const thigh = capsule(0.26, 0.5, pants, 0, -0.42, 0, leg);
    const knee = new THREE.Group(); knee.position.y = -0.84; leg.add(knee);
    capsule(0.19, 0.46, pants, 0, -0.38, 0, knee);
    const shoe = capsule(0.16, 0.4, M(0xf0ece2, { roughness: 0.8 }), 0, -0.8, 0.13, knee);
    shoe.rotation.x = Math.PI / 2; shoe.scale.z = 0.72;
    joints['leg' + side] = leg; joints['knee' + side] = knee;
    const arm = new THREE.Group(); arm.position.set(sx * 0.68, 2.94, 0); body.add(arm);
    blob(0.26, 0.26, 0.26, shirt, 0, 0, 0, arm);
    capsule(0.2, 0.42, shirt, 0, -0.38, 0, arm);
    const elbow = new THREE.Group(); elbow.position.y = -0.74; arm.add(elbow);
    capsule(0.145, 0.4, skin, 0, -0.34, 0, elbow);
    blob(0.16, 0.2, 0.16, skin, 0, -0.72, 0, elbow);
    joints['arm' + side] = arm; joints['elbow' + side] = elbow;
  }
  blob(0.6, 0.36, 0.48, pants, 0, 1.84, 0, body);                       // panggul
  const torso = capsule(0.6, 0.85, shirt, 0, 2.44, 0, body);
  torso.scale.set(1.14, 1, 0.88);
  blob(0.72, 0.34, 0.5, shirt, 0, 2.98, 0, body);                       // bahu
  cyl(0.2, 0.24, 0.42, skin, 0, 3.1, 0, body);                          // leher
  const head = new THREE.Group(); head.position.y = 3.44; body.add(head);
  blob(0.52, 0.58, 0.54, skin, 0, 0, 0, head);
  for (const sx of [-1, 1]) blob(0.1, 0.14, 0.08, skin, sx * 0.52, -0.02, 0, head);
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.57, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairCap.position.set(0, 0.05, -0.05); hairCap.rotation.x = -0.35;
  hairCap.castShadow = true; head.add(hairCap);
  if (agent.style === 'long' || agent.style === 'bob') {
    const len = agent.style === 'long' ? 1.55 : 0.8;
    const fall = capsule(0.42, len, hairMat, 0, -0.15 - len / 2, -0.42, head);
    fall.scale.set(1.18, 1, 0.55);
    for (const sx of [-1, 1]) {
      const side = capsule(0.17, len * 0.72, hairMat, sx * 0.5, -0.25 - len / 2, -0.12, head);
      side.scale.z = 0.7;
    }
  }
  if (agent.style === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), hairMat);
    bun.position.set(0, 0.58, -0.34); bun.castShadow = true; head.add(bun);
  }
  if (agent.style === 'cap') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), accent);
    cap.position.set(0, 0.1, 0); head.add(cap);
    blob(0.38, 0.05, 0.32, accent, 0, 0.2, 0.58, head);
  }
  if (agent.style === 'beard') {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 12), hairMat);
    beard.scale.set(0.92, 0.85, 0.7); beard.position.set(0, -0.34, 0.3); head.add(beard);
  }
  if (agent.style === 'glasses') {
    for (const dx of [-0.24, 0.24]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 20), mullMat);
      lens.position.set(dx, 0.02, 0.5); head.add(lens);
    }
    box(0.2, 0.05, 0.05, mullMat, 0, 0.06, 0.5, head);
  }
  joints.head = head;
  // rompi hi-vis security (hanya tampil saat bertugas di gerbang)
  const vest = new THREE.Group(); vest.visible = false; body.add(vest);
  const vestMat = M(0xd8e64a, { roughness: 0.7, emissive: 0x8a9420, emissiveIntensity: 0.25 });
  for (const sz of [-1, 1]) {
    box(1.02, 1.2, 0.13, vestMat, 0, 2.46, sz * 0.53, vest);
    box(1.04, 0.18, 0.14, M(0xdfe6ea, { roughness: 0.35, metalness: 0.4 }), 0, 2.28, sz * 0.53, vest);
  }
  for (const sx of [-1, 1]) box(0.13, 1.2, 0.9, vestMat, sx * 0.66, 2.46, 0, vest);
  // cincin status mengikuti avatar luar + label nama kecil dengan dot status
  const ringMat = new THREE.MeshStandardMaterial({
    color: STATUS_COLORS.idle, emissive: STATUS_COLORS.idle,
    emissiveIntensity: 0.55, roughness: 0.5,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.07, 10, 40), ringMat);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.07; root.add(ring);
  const { sprite, redraw } = nameSprite(agent);
  sprite.scale.set(2.15, 0.54, 1);
  sprite.position.y = 4.55; root.add(sprite);
  root.visible = false;
  scene.add(root);
  return { root, body, joints, ring, ringMat, sprite, redrawLabel: redraw, vest };
}
for (const agent of AGENTS) {
  const rig = buildOutdoorAvatar(agent);
  agentState[agent.key].out = {
    state: 'desk', activity: null, partner: null, path: [], seg: 0,
    outbound: [], speed: 4.3, phase: 0, heading: 0, pose: 'stand',
    timer: 0, cooldownUntil: 0, lastOutStart: AGENTS.indexOf(agent) - AGENTS.length,
    rig: rig.root, body: rig.body, joints: rig.joints, ring: rig.ring,
    ringMat: rig.ringMat, sprite: rig.sprite, redrawLabel: rig.redrawLabel, vest: rig.vest, kick: 0,
  };
}
// bola futsal: dipassing antar 2 agent idle yang main; mug di meja CAFE
const futsalBall = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#f5f2e8'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#26313d';
  for (let i = 0; i < 14; i++) {
    g.beginPath();
    g.arc((i * 67) % 256, 18 + (i * 41) % 92, 13, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 16),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }));
  ball.castShadow = true;
  ball.position.set(50, 0.66, -8); ball.visible = false;
  scene.add(ball);
  return ball;
})();
const ballState = { holder: null, target: null, t: 0, dur: 1, wait: 0,
  from: new THREE.Vector3(), to: new THREE.Vector3() };
const cafeMug = (() => {
  const mug = new THREE.Group();
  cyl(0.17, 0.14, 0.42, M(0xe87a3c, { roughness: 0.5 }), 0, 0.21, 0, mug);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 16),
    M(0xe87a3c, { roughness: 0.5 }));
  handle.position.set(0.2, 0.21, 0); mug.add(handle);
  mug.position.set(-53.55, 1.53, 15.65);   // tepi meja teras menghadap kursi agent
  mug.visible = false;
  scene.add(mug);
  return mug;
})();
function outdoorLocLabel(s) {
  const o = s.out;
  if (!o || o.state === 'desk' || !o.activity) return '';
  if (o.state === 'leaving') return OUT_ACT[o.activity].going;
  if (o.state === 'returning') return 'kembali ke meja';
  return OUT_ACT[o.activity].loc;
}
function logOutdoor(agent, text) {
  if (typeof logActivity !== 'function') return;
  const now = new Date();
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map(n => String(n).padStart(2, '0')).join(':');
  activityLog.unshift({ time, text: `${agent.name} (${agent.role}): ${text}` });
  if (activityLog.length > 80) activityLog.pop();
  renderActivityLog();
}
function refreshOutdoorUi() {
  if (typeof renderAgentPanel === 'function' && agentListEl) renderAgentPanel();
}

// --- jalur keluar: meja -> celah antar-meja -> koridor -> pintu -> plaza ---
const ROW1_GAP = { orchestrator: -12.6, research: -4.2, ideation: 4.2, scriptwriter: 4.2, visual: 12.6 };
function insideRoute(agent) {
  const stand = P(agent.x - 8, 0.24, agent.z + 4.1 - 20);       // berdiri di belakang kursi
  const pts = [stand];
  let laneX = agent.x;
  if (agent.z < 0) { laneX = ROW1_GAP[agent.key]; pts.push(P(laneX - 8, 0.24, stand.z)); }
  pts.push(P(laneX - 8, 0.24, -12.4));                            // koridor selatan L1
  pts.push(P(-8, 0.24, -12.4));                                   // sejajar pintu utama
  pts.push(P(-8, 0.24, -8.5));                                    // lobi
  pts.push(P(-8, 0.1, -5.2));                                     // lewat pintu geser
  pts.push(P(-8, 0.22, -1));                                      // plaza
  pts.push(P(-8, 0.22, 12));                                      // hub plaza
  return pts;
}
function exteriorRoute(activity, slotIdx = 0) {
  const hub = [P(-20, 0.22, 12)];
  const east = [P(14, 0.22, 12), P(20, 0.18, 10), P(26.5, 0.18, 4),
    P(26.5, 0.18, -20), P(26.5, 0.18, -36.8)];
  switch (activity) {
    case 'cafe': return [...hub, P(-36, 0.18, 13.5), P(-46, 0.18, 17),
      P(-52, 0.18, 19), P(-50.6, 0.2, 16.8), P(-52.6, 0.2, 13.7),
      P(-52.57, -0.6, 15.64, 'sit-cafe', -Math.PI / 2)];   // kursi teras, menghadap meja
    case 'security': return [P(-8, 0.22, 20), P(-3.8, 0.22, 23.2, 'security', 0)];
    case 'futsal': {
      const base = [P(14, 0.22, 12), P(20, 0.18, 10), P(30, 0.1, 0), P(35, 0.24, -2.5)];
      return slotIdx === 0
        ? [...base, P(42, 0.24, -8, 'futsal', Math.PI / 2)]
        : [...base, P(50, 0.24, -2.5), P(58, 0.24, -8, 'futsal', -Math.PI / 2)];
    }
    case 'gazebo': return [...east, P(14, 0.18, -36.8), P(14, 0.05, -52),
      P(7, 0.05, -57), P(8.8, 0.69, -62), P(12.5, 0.69, -63.8), P(14, 0.69, -64.8),
      P(14, -0.15, -66.35, 'sit', 0)];                      // bangku utara gazebo, menghadap tengah
    case 'garden': return [...east, P(-4, 0.18, -36.8), P(-4, 0.05, -54),
      P(-9.6, 0.05, -57), P(-9.6, 0.05, -60),
      P(-11.2, -0.76, -60, 'sit', -Math.PI / 2)];           // bangku taman menghadap kolam
    case 'amphi': return [...east, P(37, 0.18, -37.5), P(36.8, 0.05, -60),
      P(38, 2.41, -60), P(40.5, 1.79, -60), P(43.5, 1.17, -60),
      P(46.5, 0.55, -60), P(49.1, 0.55, -59.4),
      P(47.55, -0.29, -58.98, 'sit', 1.67)];                // kursi baris depan, menghadap panggung
    default: return [];
  }
}
function outCount() {
  return AGENTS.filter(a => agentState[a.key].out.state !== 'desk').length;
}
function activityOccupied(activity) {
  return AGENTS.some(a => {
    const o = agentState[a.key].out;
    return o.activity === activity && (o.state === 'leaving' || o.state === 'activity');
  });
}
function eligibleAgents() {
  return AGENTS
    .filter(a => {
      const s = agentState[a.key];
      return s.status === 'idle' && s.out.state === 'desk' &&
        s.out.cooldownUntil <= outClock.t;
    })
    .sort((a, b) => agentState[a.key].out.lastOutStart - agentState[b.key].out.lastOutStart);
}
function assignOutdoor(agent, activity, slotIdx = 0, partnerKey = null) {
  const s = agentState[agent.key], o = s.out;
  if (s.status !== 'idle' || o.state !== 'desk') return false;
  const route = [...insideRoute(agent), ...exteriorRoute(activity, slotIdx)];
  o.state = 'leaving'; o.activity = activity; o.partner = partnerKey;
  o.outbound = route; o.path = route.slice(1); o.seg = 0;
  o.speed = 4.3; o.pose = 'walk'; o.heading = 0; o.phase = 0;
  o.lastOutStart = outClock.t;
  o.timer = 45 + ((outClock.assignSeq++ * 13) % 25);   // durasi aktivitas 45-69 dtk
  o.rig.position.set(route[0].x, route[0].y, route[0].z);
  o.rig.rotation.y = 0;
  o.rig.visible = true;
  o.vest.visible = activity === 'security';
  s.avatar.visible = false;                            // satu avatar terlihat
  s.sprite.visible = false;
  refreshOutdoorUi();
  return true;
}
function startReturn(agent, speed = 5.2) {
  const o = agentState[agent.key].out;
  if (o.state === 'desk' || o.state === 'returning') return false;
  // pulang menyusuri jalur yang sama terbalik (dari posisi saat ini)
  const visited = o.state === 'activity'
    ? o.outbound.slice(0, -1).reverse()
    : o.outbound.slice(0, o.seg + 1).reverse();
  o.path = visited.map(p => P(p.x, p.y, p.z));
  o.seg = 0; o.state = 'returning'; o.speed = speed; o.pose = 'walk';
  refreshOutdoorUi();
  return true;
}
function arriveDesk(agent) {
  const s = agentState[agent.key], o = s.out;
  o.state = 'desk'; o.activity = null; o.partner = null; o.path = [];
  o.cooldownUntil = outClock.t + 18;                   // giliran agent lain dulu
  o.rig.visible = false;
  o.vest.visible = false;
  s.avatar.visible = true;
  s.sprite.visible = true;
  refreshOutdoorUi();
}
function scheduleOutdoor() {
  if (outClock.t < outClock.nextDepart || outCount() >= OUT_MAX) return;
  for (let tries = 0; tries < OUT_ORDER.length; tries++) {
    const activity = OUT_ORDER[outClock.orderIdx % OUT_ORDER.length];
    if (activityOccupied(activity)) { outClock.orderIdx++; continue; }
    const need = OUT_ACT[activity].capacity;
    if (outCount() + need > OUT_MAX) {
      // futsal butuh 2 slot: tunggu slot kedua kosong, jangan diisi aktivitas lain
      if (activity === 'futsal') return;
      outClock.orderIdx++; continue;
    }
    const pool = eligibleAgents();
    if (pool.length < need) return;
    outClock.orderIdx++;
    outClock.nextDepart = outClock.t + 5.5;            // berangkat bergantian
    if (need === 2) {
      assignOutdoor(pool[0], activity, 0, pool[1].key);
      assignOutdoor(pool[1], activity, 1, pool[0].key);
      logOutdoor(pool[0], `Idle di luar — ${OUT_ACT[activity].going} bersama ${pool[1].name}`);
    } else {
      assignOutdoor(pool[0], activity);
      logOutdoor(pool[0], `Idle di luar — ${OUT_ACT[activity].going}`);
    }
    return;
  }
}
const dampAngle = (a, b, k) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};
function poseOutdoor(o, dt) {
  const j = o.joints, t = outClock.t;
  const want = { legL: 0, legR: 0, kneeL: 0.04, kneeR: 0.04, armL: 0.06, armR: -0.06,
    elbowL: -0.18, elbowR: -0.18, headY: 0, lean: 0, bob: 0, armZL: 0.08, armZR: -0.08,
    legZL: 0, legZR: 0 };
  if (o.pose === 'walk') {
    const sw = Math.sin(o.phase);
    want.legL = sw * 0.55; want.legR = -sw * 0.55;
    want.kneeL = Math.max(0, -sw) * 0.75 + 0.05;
    want.kneeR = Math.max(0, sw) * 0.75 + 0.05;
    want.armL = -sw * 0.45; want.armR = sw * 0.45;
    want.elbowL = want.elbowR = -0.3;
    want.lean = 0.07; want.bob = Math.abs(Math.cos(o.phase)) * 0.07;
  } else if (o.pose === 'sit' || o.pose === 'sit-cafe') {
    want.legL = want.legR = -1.42;                     // paha ke depan sejajar dudukan
    want.kneeL = want.kneeR = 1.38;                    // betis turun, kaki menapak
    want.lean = 0.09;
    if (o.pose === 'sit-cafe') {                       // tangan ke meja
      want.armL = want.armR = -0.38;
      want.elbowL = want.elbowR = -1.05;
      want.headY = Math.sin(t * 0.4 + o.phase) * 0.16;
    } else {                                           // tangan di pangkuan, lihat sekeliling
      want.armL = want.armR = -0.18;
      want.elbowL = want.elbowR = -0.8;
      want.headY = Math.sin(t * 0.3 + o.phase) * 0.34;
    }
  } else if (o.pose === 'futsal') {
    want.legL = -0.18; want.legR = 0.18;
    want.kneeL = want.kneeR = 0.28;
    want.legZL = 0.12; want.legZR = -0.12;
    want.armZL = 0.45; want.armZR = -0.45;
    want.elbowL = want.elbowR = -0.4;
    want.lean = 0.12;
    want.bob = Math.abs(Math.sin(t * 3 + o.phase)) * 0.06;
    if (o.kick > 0) {                                  // ayunan kaki menendang bola
      const pr = 1 - o.kick / 0.45;
      want.legR = -1.05 * Math.sin(Math.PI * Math.min(1, pr));
      want.kneeR = 0.15;
      want.armL = -0.5; want.armR = 0.4;
      want.lean = 0.2;
    }
  } else if (o.pose === 'security') {
    want.legZL = 0.1; want.legZR = -0.1;               // kuda-kuda santai di gerbang
    want.armL = want.armR = -0.55;                     // lengan menyilang di dada
    want.armZL = 0.5; want.armZR = -0.5;
    want.elbowL = -1.9; want.elbowR = -1.7;
    want.headY = Math.sin(t * 0.5 + o.phase) * 0.55;   // memantau gerbang/zebra
  } else {  // stand: goyangan halus, tidak kaku
    want.armL = Math.sin(t * 1.1 + o.phase) * 0.06;
    want.armR = -Math.sin(t * 1.1 + o.phase) * 0.06;
    want.headY = Math.sin(t * 0.35 + o.phase) * 0.22;
    want.bob = Math.sin(t * 1.6 + o.phase) * 0.015;
  }
  const k = 1 - Math.exp(-dt * (o.pose === 'walk' ? 16 : 7));
  for (const name of ['legL', 'legR', 'kneeL', 'kneeR', 'armL', 'armR', 'elbowL', 'elbowR'])
    j[name].rotation.x += (want[name] - j[name].rotation.x) * k;
  j.armL.rotation.z += (want.armZL - j.armL.rotation.z) * k;
  j.armR.rotation.z += (want.armZR - j.armR.rotation.z) * k;
  j.legL.rotation.z += (want.legZL - j.legL.rotation.z) * k;
  j.legR.rotation.z += (want.legZR - j.legR.rotation.z) * k;
  o.ring.visible = !o.pose.startsWith('sit');
  j.head.rotation.y += (want.headY - j.head.rotation.y) * k;
  o.body.rotation.x += (want.lean - o.body.rotation.x) * k;
  o.body.position.y += (want.bob - o.body.position.y) * k;
}
function updateOutdoor(dt) {
  outClock.t += dt;
  scheduleOutdoor();
  for (const agent of AGENTS) {
    const o = agentState[agent.key].out;
    if (o.state === 'desk') continue;
    if (o.state === 'activity') {
      o.timer -= dt;
      if (o.kick > 0) o.kick -= dt;
      if (o.timer <= 0) {
        // rotasi: pulang, slot diisi agent idle berikutnya
        if (o.activity === 'futsal' && o.partner)
          startReturn(AGENTS.find(a => a.key === o.partner));
        startReturn(agent);
      }
    } else if (o.seg < o.path.length) {
      const target = o.path[o.seg];
      const pos = o.rig.position;
      const dx = target.x - pos.x, dy = target.y - pos.y, dz = target.z - pos.z;
      const dist = Math.hypot(dx, dz);
      const step = o.speed * dt;
      if (target.pose.startsWith('sit')) {             // mulai duduk di segmen akhir
        o.pose = target.pose;
        if (target.heading !== null) o.heading = target.heading;
      }
      o.phase += dt * o.speed * 2.0;
      if (dist <= step) {
        pos.set(target.x, target.y, target.z);
        o.seg++;
        if (o.seg >= o.path.length) {
          if (o.state === 'leaving') {
            o.state = 'activity';
            o.pose = target.pose === 'walk' ? 'stand' : target.pose;
            if (target.heading !== null) o.heading = target.heading;
            refreshOutdoorUi();
          } else arriveDesk(agent);
        }
      } else {
        pos.x += dx / dist * step; pos.z += dz / dist * step;
        pos.y += dy * (step / dist);
        if (!target.pose.startsWith('sit')) o.heading = Math.atan2(dx, dz);
      }
    }
    o.rig.rotation.y = dampAngle(o.rig.rotation.y, o.heading, 1 - Math.exp(-dt * 7));
    poseOutdoor(o, dt);
    const d = camera.position.distanceTo(o.rig.position);
    o.sprite.material.opacity = d < 7 ? 0.3 : 0.95;   // label tetap terlihat dari preset Semua
  }
  updateFutsalBall(dt);
  cafeMug.visible = AGENTS.some(a => {
    const o = agentState[a.key].out;
    return o.activity === 'cafe' && o.state === 'activity';
  });
}
function updateFutsalBall(dt) {
  const players = AGENTS.filter(a => {
    const o = agentState[a.key].out;
    return o.activity === 'futsal' && (o.state === 'leaving' || o.state === 'activity');
  });
  futsalBall.visible = players.length === 2;
  if (!futsalBall.visible) { ballState.holder = null; ballState.target = null; return; }
  const active = players.filter(a => agentState[a.key].out.state === 'activity');
  if (active.length < 2) {                             // menunggu kedua pemain tiba
    futsalBall.position.set(50, 0.66, -8);
    ballState.holder = null; ballState.target = null;
    return;
  }
  const frontOf = agent => {
    const o = agentState[agent.key].out;
    return new THREE.Vector3(
      o.rig.position.x + Math.sin(o.heading) * 1.15, 0.66,
      o.rig.position.z + Math.cos(o.heading) * 1.15);
  };
  if (ballState.target) {                              // bola meluncur ke partner
    ballState.t += dt / ballState.dur;
    const k = Math.min(1, ballState.t);
    futsalBall.position.lerpVectors(ballState.from, ballState.to, k);
    futsalBall.position.y = 0.66 + Math.sin(k * Math.PI) * 1.1;
    futsalBall.rotation.x += dt * 9;
    if (k >= 1) {
      ballState.holder = ballState.target; ballState.target = null;
      ballState.wait = 0.7 + (outClock.assignSeq % 3) * 0.25;
    }
    return;
  }
  if (!ballState.holder || !active.some(a => a.key === ballState.holder))
    ballState.holder = active[0].key;
  const holder = active.find(a => a.key === ballState.holder);
  const partner = active.find(a => a.key !== ballState.holder);
  futsalBall.position.copy(frontOf(holder));            // bola di kaki pemegang
  ballState.wait -= dt;
  if (ballState.wait <= 0 && partner) {                // passing ke partner
    agentState[holder.key].out.kick = 0.45;
    ballState.from.copy(futsalBall.position);
    ballState.to.copy(frontOf(partner));
    ballState.dur = ballState.from.distanceTo(ballState.to) / 16;
    ballState.t = 0;
    ballState.target = partner.key;
    ballState.holder = null;
  }
}
// hook audit deterministik (pola sama dengan __stepSim lalu lintas)
window.__stepOutdoor = seconds => {
  const steps = Math.round(seconds * 30);
  for (let i = 0; i < steps; i++) updateOutdoor(1 / 30);
  return window.__outdoorAudit();
};
window.__outdoorAudit = () => {
  const agents = AGENTS.map(a => {
    const s = agentState[a.key], o = s.out;
    return {
      key: a.key, name: a.name, status: s.status, state: o.state,
      activity: o.activity, pose: o.pose,
      pos: o.rig.position.toArray().map(n => Math.round(n * 10) / 10),
      seatedVisible: s.avatar.visible, outdoorVisible: o.rig.visible,
    };
  });
  const violations = [];
  if (outCount() > OUT_MAX) violations.push(`outside ${outCount()} > ${OUT_MAX}`);
  for (const a of agents) {
    if (a.status !== 'idle' && (a.state === 'leaving' || a.state === 'activity'))
      violations.push(`${a.key} non-idle (${a.status}) masih ${a.state} di ${a.activity}`);
    if (a.seatedVisible === a.outdoorVisible)
      violations.push(`${a.key} avatar duduk/luar tidak eksklusif`);
  }
  const acts = agents.filter(a => a.state === 'leaving' || a.state === 'activity')
    .map(a => a.activity);
  for (const act of new Set(acts)) {
    const n = acts.filter(x => x === act).length;
    if (n > OUT_ACT[act].capacity) violations.push(`aktivitas ${act} kelebihan ${n}`);
  }
  return {
    t: Math.round(outClock.t * 10) / 10, outside: outCount(),
    agents, violations,
    ball: { visible: futsalBall.visible, holder: ballState.holder,
      target: ballState.target,
      pos: futsalBall.position.toArray().map(n => Math.round(n * 10) / 10) },
  };
};
function recallAgent(key) {
  const s = agentState[key], o = s.out;
  if (o.state === 'desk') return false;
  if (o.state === 'returning') { o.speed = Math.max(o.speed, 6.8); return true; }
  const actLabel = OUT_ACT[o.activity].label;
  if (o.activity === 'futsal' && o.partner) {
    // pasangan futsal ikut pulang: aktivitas berhenti, bola hilang
    const partner = AGENTS.find(a => a.key === o.partner);
    if (partner) startReturn(partner, 5.6);
  }
  startReturn(s.data, 6.8);                            // jalan pulang cepat tapi wajar
  logOutdoor(s.data, `Status ${STATUS_LABEL[s.status]} — dipanggil kembali ke meja dari ${actLabel}`);
  return true;
}
window.__assignOutdoor = (key, activity) => {
  const agent = AGENTS.find(a => a.key === key);
  if (!agent || !OUT_ACT[activity] || activityOccupied(activity)) return false;
  if (OUT_ACT[activity].capacity === 2) {
    const partner = eligibleAgents().find(a => a.key !== key);
    if (!partner) return false;
    return assignOutdoor(agent, activity, 0, partner.key) &&
      assignOutdoor(partner, activity, 1, key);
  }
  return assignOutdoor(agent, activity);
};


// ---------- interior lantai 2-4 (sederhana, rapi, pintu lift bebas) ----------
const UPPER_FLOORS = [
  { f: 1, title: 'LANTAI 2', sub: 'Ruang Kolaborasi', accent: 0x4a9fd8 },
  { f: 2, title: 'LANTAI 3', sub: 'Studio & Meeting', accent: 0xe87fa1 },
  { f: 3, title: 'LANTAI 4', sub: 'Ruang Fokus & Arsip', accent: 0xf0c98a },
];
function genericDesk(parent, x, z, accentColor, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0.24, z); g.rotation.y = ry; parent.add(g);
  const accent = M(accentColor, { roughness: 0.6 });
  box(5.4, 0.2, 2.3, deskTopMat, 0, 1.58, 0, g);
  const edge = cyl(0.11, 0.11, 5.4, deskTopMat, 0, 1.58, 1.12, g); edge.rotation.z = Math.PI / 2;
  box(5.0, 0.13, 0.1, accent, 0, 1.4, 1.18, g).castShadow = false;
  for (const dx of [-2.4, 2.4]) for (const dz of [-0.9, 0.9])
    cyl(0.07, 0.09, 1.52, deskSideMat, dx, 0.76, dz, g);
  box(2.4, 1.5, 0.07, mullMat, 0, 2.6, -0.6, g);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.28, 1.38),
    M(0xbfe3f2, { emissive: 0x7fc4de, emissiveIntensity: 0.5, roughness: 0.4 }));
  scr.position.set(0, 2.6, -0.56); g.add(scr);
  cyl(0.06, 0.06, 0.72, mullMat, 0, 1.95, -0.72, g);
  box(1.9, 0.08, 0.66, M(0xe8e2d2, { roughness: 0.6 }), 0, 1.73, 0.4, g);
  cyl(0.16, 0.13, 0.4, accent, 1.8, 1.9, 0.32, g);
  box(0.95, 0.12, 1.25, accent, -1.95, 1.75, 0.28, g).rotation.y = 0.2;
  // kursi menghadap meja (-z), sandaran di belakang (+z)
  const chair = new THREE.Group(); chair.position.set(0, 0, 2.05); g.add(chair);
  const chairMat = M(0x4a5a6a, { roughness: 0.92 });
  blob(0.8, 0.2, 0.76, chairMat, 0, 1.04, 0, chair);
  blob(0.82, 0.62, 0.17, chairMat, 0, 2.05, 0.78, chair).rotation.x = 0.13;
  blob(0.42, 0.16, 0.14, chairMat, 0, 2.85, 0.9, chair);
  cyl(0.1, 0.13, 0.82, mullMat, 0, 0.56, 0, chair);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    limb(new THREE.Vector3(0, 0.22, 0),
      new THREE.Vector3(Math.cos(a) * 0.9, 0.14, Math.sin(a) * 0.9), 0.07, mullMat, chair);
    blob(0.13, 0.13, 0.13, M(0x26313d, { roughness: 0.6 }),
      Math.cos(a) * 0.96, 0.13, Math.sin(a) * 0.96, chair);
  }
  return g;
}
for (const { f, title, sub, accent } of UPPER_FLOORS) {
  const room = new THREE.Group(); room.position.y = f * FH; office.add(room);
  const accentMat = M(accent, { roughness: 0.6 });
  const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(BW - 1.2, 0.24, BD - 1.2),
    new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.72 }));
  floorMesh.position.y = 0.12; floorMesh.receiveShadow = true; room.add(floorMesh);
  const rugU = box(34, 0.07, 13.5, M(0x66727c, { roughness: 1 }), -5, 0.27, -2.6, room);
  rugU.castShadow = false;
  box(34.6, 0.05, 14.1, accentMat, -5, 0.245, -2.6, room).castShadow = false;
  // plafon terang + panel akustik + strip lampu + balok (seperti L1)
  box(BW - 1.2, 0.18, BD - 1.2, new THREE.MeshBasicMaterial({ color: 0xf6ecd8 }), 0, FH - 0.09, 0, room).castShadow = false;
  for (let ix = 0; ix < 8; ix++) for (let iz = 0; iz < 4; iz++) {
    if ((ix + iz + f) % 3 === 2) continue;
    box(4.7, 0.09, 4.6, acousticMats[(ix + iz + f) % 3], -20.4 + ix * 5.85, FH - 0.23, -9.8 + iz * 6.4, room).castShadow = false;
  }
  for (const bz of [-7.6, 2.2, 10.6]) {
    box(41, 0.1, 0.5, stripLightMat, 0, FH - 0.44, bz, room).castShadow = false;
    box(41, 0.16, 0.55, new THREE.MeshBasicMaterial({ color: 0xcbb691 }), 0, FH - 0.24, bz, room).castShadow = false;
  }
  for (const bz of [-10.5, -4.5, 1.5, 7.5, 12])
    box(BW - 1.4, 0.26, 0.38, new THREE.MeshBasicMaterial({ color: 0xb99068 }), 0, FH - 0.3, bz, room).castShadow = false;
  // panel dinding terang belakang + samping (timur ber-bukaan pintu lift)
  box(BW - 1.4, FH - 0.4, 0.18, M(0xf1e7d0, { roughness: 0.95, emissive: 0xdcc9a4, emissiveIntensity: 0.14 }),
    0, FH / 2, -BD / 2 + 0.72, room).castShadow = false;
  const sidePanelMat = M(0xefe3cb, { roughness: 0.95, emissive: 0xd8c49c, emissiveIntensity: 0.12 });
  box(0.14, FH - 0.5, BD - 1.6, sidePanelMat, -(BW / 2 - 0.66), FH / 2, 0, room).castShadow = false;
  box(0.14, FH - 0.5, 18.35, sidePanelMat, BW / 2 - 0.66, FH / 2, -4.03, room).castShadow = false;
  box(0.14, FH - 0.5, 4.55, sidePanelMat, BW / 2 - 0.66, FH / 2, 10.93, room).castShadow = false;
  box(0.14, 1.8, 3.5, sidePanelMat, BW / 2 - 0.66, 5.85, STAIR_DOOR_Z, room).castShadow = false;
  // papan label lantai di dinding belakang + sign kecil dekat pintu lift
  const boardTex = signTexture(title + ' · ' + sub, { w: 1600, h: 220, font: 104, spacing: 10 });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(17, 2.34),
    new THREE.MeshStandardMaterial({ map: boardTex, emissive: 0xffffff, emissiveMap: boardTex, emissiveIntensity: 0.3, roughness: 0.6 }));
  board.position.set(-8, 4.6, -BD / 2 + 0.86); room.add(board);
  box(17.5, 2.8, 0.16, mullMat, -8, 4.6, -BD / 2 + 0.78, room).castShadow = false;
  const doorSignTex = signTexture(title, { w: 768, h: 192, font: 104, spacing: 12 });
  const doorSign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9),
    new THREE.MeshStandardMaterial({ map: doorSignTex, emissive: 0xffffff, emissiveMap: doorSignTex, emissiveIntensity: 0.35, roughness: 0.6 }));
  doorSign.rotation.y = -Math.PI / 2;
  doorSign.position.set(BW / 2 - 0.78, 5.35, STAIR_DOOR_Z); room.add(doorSign);
  // lampu gantung + cahaya hangat
  for (const px of [-14, 2]) for (const pz of [-7.5, 2.5]) {
    cyl(0.03, 0.03, 1.35, mullMat, px, FH - 0.85, pz, room).castShadow = false;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.68, 22, 1, true), pendantShade);
    shade.position.set(px, FH - 1.82, pz); room.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10),
      M(0xffe9bd, { emissive: 0xffd28a, emissiveIntensity: 2.4 }));
    bulb.position.set(px, FH - 2.05, pz); room.add(bulb);
  }
  for (const [lx, lz, li] of [[-4, 0, 170]]) {
    const pl = new THREE.PointLight(0xffe9c9, li, 58, 1.6);
    pl.position.set(lx, FH - 1.55, lz); room.add(pl);
  }
  // 6 meja generic: jalur timur (x>10) dan jalur pintu lift (z~6.9) tetap bebas
  for (const dx of [-16, -6, 4]) for (const dz of [-7.6, 1.6])
    genericDesk(room, dx, dz, accent);
  plantIn(-21.5, 12, 1.35, room); plantIn(21.5, -11.5, 1.2, room);
  plantIn(-21.8, -11.5, 1.15, room);
  if (f === 1) {
    // L2: meja kolaborasi panjang depan-barat + kursi keliling
    const meet = new THREE.Group(); meet.position.set(-13, 0.24, 10); room.add(meet);
    box(11, 0.24, 3.4, M(0x8a6a48, { roughness: 0.7 }), 0, 1.5, 0, meet);
    for (const dx of [-4.6, 4.6]) box(0.36, 1.42, 2.8, mullMat, dx, 0.72, 0, meet);
    for (const cx of [-4, -1.4, 1.4, 4]) for (const cz of [-2.7, 2.7]) {
      blob(0.78, 0.18, 0.72, M(0x51606e, { roughness: 0.95 }), cx, 1.02, cz, meet);
      blob(0.8, 0.58, 0.16, M(0x51606e, { roughness: 0.95 }), cx, 1.95, cz + Math.sign(cz) * 0.72, meet);
      cyl(0.09, 0.12, 0.85, mullMat, cx, 0.5, cz, meet);
    }
    cyl(0.34, 0.27, 0.58, M(0xb4653f), 0, 1.92, 0, meet);
    blob(0.55, 0.5, 0.55, M(0x5da355, { roughness: 1, flatShading: true }), 0, 2.55, 0, meet);
  }
  if (f === 2) {
    // L3: lounge sofa + papan tulis kaca depan-barat
    const lounge = new THREE.Group(); lounge.position.set(-14, 0.24, 10.2); room.add(lounge);
    const sofaMat = M(0x7a5a7e, { roughness: 0.95 });
    box(8.6, 1.05, 2.3, sofaMat, 0, 0.85, 1.9, lounge);
    box(8.6, 1.7, 0.65, sofaMat, 0, 1.55, 3.05, lounge);
    for (const dx of [-4.45, 4.45]) box(0.75, 1.55, 2.9, sofaMat, dx, 1.15, 2.0, lounge);
    box(4.2, 0.2, 1.8, M(0x8a6a48, { roughness: 0.7 }), 0, 0.78, -0.7, lounge);
    for (const dx of [-1.8, 1.8]) box(0.24, 0.7, 1.4, mullMat, dx, 0.36, -0.7, lounge);
    const wb = box(0.16, 3.6, 8.6, M(0xeaf4f6, { emissive: 0xbfe0ea, emissiveIntensity: 0.35, roughness: 0.35 }),
      -22.9, 3.4, 2, room);
    wb.castShadow = false;
    box(0.2, 3.9, 9.0, mullMat, -23.05, 3.4, 2, room).castShadow = false;
  }
  if (f === 3) {
    // L4: rak arsip + lemari trofi di dinding belakang/barat (jauh dari pintu lift)
    for (const sx of [-19.5, -12.5]) {
      const shelf = new THREE.Group(); shelf.position.set(sx, 0.24, -12.2); room.add(shelf);
      box(6.2, 5.6, 0.8, M(0x6e4f33, { roughness: 0.85 }), 0, 2.8, 0, shelf);
      for (let r = 0; r < 3; r++) {
        box(5.7, 0.14, 0.9, M(0x8a6a48), 0, 1.0 + r * 1.65, 0.08, shelf);
        for (let i = 0; i < 10; i++) {
          if (rnd() < 0.15) continue;
          box(0.36, 0.9 + rnd() * 0.3, 0.5,
            M(flowerCols[Math.floor(rnd() * 4)]), -2.5 + i * 0.56, 1.58 + r * 1.65, 0.12, shelf);
        }
      }
    }
    const trophy = new THREE.Group(); trophy.position.set(14, 0.24, -12.1); room.add(trophy);
    box(8.4, 4.6, 0.85, M(0x33424f, { roughness: 0.55 }), 0, 2.3, 0, trophy);
    box(7.8, 3.7, 0.14, glassL1Mat, 0, 2.45, 0.5, trophy).castShadow = false;
    for (let i = 0; i < 4; i++) {
      const cup = cyl(0.34, 0.2, 0.72, M(0xd8b95e, { metalness: 0.75, roughness: 0.3 }),
        -2.9 + i * 1.95, 1.65, 0.18, trophy);
      cyl(0.09, 0.16, 0.42, M(0xd8b95e, { metalness: 0.75, roughness: 0.3 }),
        -2.9 + i * 1.95, 1.1, 0.18, trophy);
      box(0.72, 0.16, 0.55, M(0x26313d), -2.9 + i * 1.95, 0.82, 0.18, trophy);
    }
    box(7.8, 0.14, 0.6, M(0xc9a86a), 0, 0.72, 0.12, trophy);
  }
}



// ---------- lift kaca timur (menggantikan menara tangga) ----------
// lokal office: shaft x 24..31, z 1.2..9.8; kabin di tengah z=6.9 sejajar
// bukaan pintu timur tiap lantai. Pintu shaft per lantai + pintu kabin
// geser; indikator lantai di atas pintu (luar) dan di dalam kabin.
const LIFT = { x: 27.5, z: STAIR_DOOR_Z };
const liftState = { y: 0, floor: 0, door: 0, dir: 0, moving: false };
let liftCabin, liftCabinDoors = [], liftShaftDoors = [], liftIndicators = [];
function liftIndicatorTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { c, t };
}
function drawLiftIndicators() {
  const f = Math.max(0, Math.min(3, Math.round(liftState.y / FH))) + 1;
  const arrow = liftState.moving ? (liftState.dir > 0 ? '▲' : '▼') : '●';
  for (const ind of liftIndicators) {
    const g = ind.c.getContext('2d');
    g.fillStyle = '#141c26'; g.fillRect(0, 0, 512, 160);
    g.strokeStyle = 'rgba(240,201,138,.7)'; g.lineWidth = 5;
    g.strokeRect(8, 8, 496, 144);
    g.fillStyle = '#f0c98a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 84px "Segoe UI", system-ui, sans-serif';
    g.fillText('L' + f + ' ' + arrow, 256, 84);
    ind.t.needsUpdate = true;
  }
  // tombol panel kabin: lantai kabin menyala
  if (liftCabin) liftCabin.userData.buttons.forEach((b, i) => {
    b.material.emissiveIntensity = i === f - 1 ? 1.9 : 0.25;
  });
}
function applyLift() {
  liftCabin.position.y = liftState.y;
  const k = liftState.door * liftState.door * (3 - 2 * liftState.door);
  for (const leaf of liftCabinDoors)
    leaf.m.position.z = leaf.closed + (leaf.open - leaf.closed) * k;
  liftShaftDoors.forEach((leaves, f) => {
    const amt = Math.abs(liftState.y - f * FH) < 0.06 ? k : 0;
    for (const leaf of leaves)
      leaf.m.position.z = leaf.closed + (leaf.open - leaf.closed) * amt;
  });
  drawLiftIndicators();
}
{
  const TX0 = 24, TX1 = 31, TZ0 = 1.2, TZ1 = 9.8;
  const shaftGlass = M(0x9fc4d8, { roughness: 0.14, metalness: 0.2, transparent: true, opacity: 0.18, depthWrite: false });
  const shaft = new THREE.Group(); office.add(shaft);
  // tiang sudut + balok keliling tiap lantai + atap shaft + sign LIFT
  for (const px of [TX0 + 0.25, TX1 - 0.25]) for (const pz of [TZ0 + 0.25, TZ1 - 0.25])
    box(0.5, BH, 0.5, mullMat, px, BH / 2, pz, shaft);
  for (let f = 0; f <= FLOORS; f++) {
    const y = f * FH;
    box(TX1 - TX0, 0.42, 0.42, mullMat, (TX0 + TX1) / 2, y + 0.1, TZ0 + 0.25, shaft);
    box(TX1 - TX0, 0.42, 0.42, mullMat, (TX0 + TX1) / 2, y + 0.1, TZ1 - 0.25, shaft);
    box(0.42, 0.42, TZ1 - TZ0, mullMat, TX1 - 0.25, y + 0.1, (TZ0 + TZ1) / 2, shaft);
    box(0.42, 0.42, TZ1 - TZ0, mullMat, TX0 + 0.25, y + 0.1, (TZ0 + TZ1) / 2, shaft);
  }
  box(TX1 - TX0 + 1.4, 0.55, TZ1 - TZ0 + 1.4, roofMat, (TX0 + TX1) / 2, BH + 0.55, (TZ0 + TZ1) / 2, shaft);
  const liftSignTex = signTexture('LIFT', { w: 768, h: 220, font: 130, spacing: 22 });
  const liftSign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.32),
    new THREE.MeshStandardMaterial({ map: liftSignTex, emissive: 0xffffff, emissiveMap: liftSignTex, emissiveIntensity: 0.45, roughness: 0.6 }));
  liftSign.rotation.y = Math.PI / 2;
  liftSign.position.set(TX1 + 0.06, BH - 1.4, LIFT.z); shaft.add(liftSign);
  // dinding kaca shaft timur/utara/selatan + mullion + rel pemandu kabin
  for (let f = 0; f < FLOORS; f++) {
    const y = f * FH + FH / 2;
    const east = box(0.22, FH - 0.7, TZ1 - TZ0 - 0.8, shaftGlass, TX1 - 0.12, y, (TZ0 + TZ1) / 2, shaft);
    east.castShadow = false;
    for (const pz of [TZ0 + 0.12, TZ1 - 0.12]) {
      const end = box(TX1 - TX0 - 0.8, FH - 0.7, 0.22, shaftGlass, (TX0 + TX1) / 2, y, pz, shaft);
      end.castShadow = false;
    }
    for (const mz of [3.2, 5.5, 8.3])
      box(0.34, FH - 0.6, 0.24, mullMat, TX1 - 0.14, y, mz, shaft).castShadow = false;
    box(0.16, 0.16, TZ1 - TZ0 - 2, M(0xffd9a0, { emissive: 0xffb45e, emissiveIntensity: 1.2 }),
      TX1 - 0.55, f * FH + FH - 0.55, (TZ0 + TZ1) / 2, shaft).castShadow = false;
    // lantai lobi lift tiap lantai rata lantai ruangan (+0.24)
    box(1.1, 0.3, TZ1 - TZ0 - 0.6, M(0xcbb691, { roughness: 0.85 }),
      TX0 + 0.55, f * FH + 0.09, (TZ0 + TZ1) / 2, shaft);
    box(TX1 - TX0 - 0.6, 0.3, 2.6, M(0xcbb691, { roughness: 0.85 }),
      (TX0 + TX1) / 2, f * FH + 0.09, TZ0 + 1.55, shaft);
  }
  for (const rz of [4.15, 9.65])
    box(0.3, BH, 0.3, M(0x51606e, { roughness: 0.45, metalness: 0.5 }), TX1 - 0.75, BH / 2, rz, shaft);
  // pintu shaft + indikator + sign lantai di sisi ruangan (barat)
  for (let f = 0; f < FLOORS; f++) {
    const y0 = f * FH;
    for (const dz of [-1.62, 1.62])
      box(0.5, 4.85, 0.36, mullMat, TX0 + 0.1, y0 + 2.42, LIFT.z + dz, shaft);
    box(0.5, 0.4, 3.6, mullMat, TX0 + 0.1, y0 + 4.78, LIFT.z, shaft);
    // frame pintu di sisi ruangan: kusen menonjol dari panel dinding agar
    // bukaan terbaca sebagai pintu lift, bukan lubang di tembok
    const frameMat = M(0x8a6f4d, { roughness: 0.45, metalness: 0.35 });
    for (const dz of [-1.58, 1.58])
      box(0.34, 4.95, 0.42, frameMat, BW / 2 - 0.72, y0 + 2.48, LIFT.z + dz, shaft);
    box(0.34, 0.46, 3.58, frameMat, BW / 2 - 0.72, y0 + 4.82, LIFT.z, shaft);
    // vestibule pendek dinding->pintu shaft: dinding samping + plafon,
    // ambang logam rata lantai menyambung ruangan ke kabin
    for (const dz of [-1.68, 1.68])
      box(0.72, 4.85, 0.22, wallMat, TX0 - 0.32, y0 + 2.42, LIFT.z + dz, shaft);
    box(0.72, 0.22, 3.58, wallMat, TX0 - 0.32, y0 + 4.96, LIFT.z, shaft);
    box(1.9, 0.09, 3.14, M(0x9aa7b1, { roughness: 0.35, metalness: 0.6 }),
      TX0 + 0.28, y0 + 0.2, LIFT.z, shaft).castShadow = false;
    const leaves = [];
    for (const sz of [-1, 1]) {
      const leaf = new THREE.Group();
      leaf.position.set(TX0 + 0.18, y0, LIFT.z + sz * 0.78); shaft.add(leaf);
      box(0.16, 4.9, 1.56, M(0xb9c4cc, { roughness: 0.35, metalness: 0.55 }), 0, 2.45, 0, leaf);
      box(0.2, 1.5, 0.9, shaftGlass, 0, 3.1, 0, leaf).castShadow = false;
      leaves.push({ m: leaf, closed: LIFT.z + sz * 0.78, open: LIFT.z + sz * 2.25 });
    }
    liftShaftDoors.push(leaves);
    const ind = liftIndicatorTexture(); liftIndicators.push(ind);
    const indMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.78),
      new THREE.MeshStandardMaterial({ map: ind.t, emissive: 0xffffff, emissiveMap: ind.t, emissiveIntensity: 0.55, roughness: 0.6 }));
    indMesh.rotation.y = -Math.PI / 2;
    indMesh.scale.set(0.82, 0.62, 1);
    // di muka header frame pintu: terlihat dari titik tunggu lobi
    box(0.14, 0.56, 2.2, mullMat, BW / 2 - 0.94, y0 + 4.82, LIFT.z, shaft);
    indMesh.position.set(BW / 2 - 1.02, y0 + 4.82, LIFT.z); shaft.add(indMesh);
    // panel tombol panggil di samping pintu, menempel muka panel ruangan
    box(0.18, 1.15, 0.55, mullMat, BW / 2 - 0.76, y0 + 2.5, LIFT.z + 2.2, shaft);
    for (const dy of [0.26, -0.26]) {
      const btn = cyl(0.13, 0.13, 0.12,
        M(0xffd9a0, { emissive: 0xffb45e, emissiveIntensity: 0.9 }), BW / 2 - 0.88, y0 + 2.5 + dy, LIFT.z + 2.2, shaft, 14);
      btn.rotation.z = Math.PI / 2;
    }
  }
  // ---- kabin lift kaca ----
  liftCabin = new THREE.Group();
  liftCabin.position.set(0, 0, 0); office.add(liftCabin);
  const cab = liftCabin;
  const cabFrame = M(0x33424f, { roughness: 0.4, metalness: 0.45 });
  box(5.9, 0.34, 5.5, M(0x8a97a5, { roughness: 0.5, metalness: 0.4 }), LIFT.x, 0.05, LIFT.z, cab);
  box(5.5, 0.12, 5.1, M(0xd8c39a, { roughness: 0.7 }), LIFT.x, 0.18, LIFT.z, cab).castShadow = false;
  box(5.9, 0.4, 5.5, cabFrame, LIFT.x, 5.15, LIFT.z, cab);
  box(4.6, 0.14, 3.8, M(0xfff2cf, { emissive: 0xffe2a8, emissiveIntensity: 1.6 }),
    LIFT.x, 4.92, LIFT.z, cab).castShadow = false;
  for (const px of [LIFT.x - 2.8, LIFT.x + 2.8]) for (const pz of [LIFT.z - 2.6, LIFT.z + 2.6])
    box(0.34, 5.0, 0.34, cabFrame, px, 2.65, pz, cab);
  // kaca timur/utara/selatan kabin (pemandangan saat naik)
  const cabGlass = M(0xa9cddd, { roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.22, depthWrite: false });
  box(0.16, 4.3, 5.0, cabGlass, LIFT.x + 2.82, 2.7, LIFT.z, cab).castShadow = false;
  for (const sz of [-1, 1])
    box(5.5, 4.3, 0.16, cabGlass, LIFT.x, 2.7, LIFT.z + sz * 2.62, cab).castShadow = false;
  // dinding barat kabin: panel samping + pintu geser
  for (const sz of [-1, 1]) {
    box(0.2, 4.7, 1.15, cabFrame, LIFT.x - 2.85, 2.7, LIFT.z + sz * 2.15, cab);
    const leaf = new THREE.Group();
    leaf.position.set(LIFT.x - 2.85, 0, LIFT.z + sz * 0.78); cab.add(leaf);
    box(0.16, 4.9, 1.56, M(0xc7d2da, { roughness: 0.3, metalness: 0.55 }), 0, 2.45, 0, leaf);
    box(0.2, 1.6, 0.95, cabGlass, 0, 3.4, 0, leaf).castShadow = false;
    liftCabinDoors.push({ m: leaf, closed: LIFT.z + sz * 0.78, open: LIFT.z + sz * 2.25 });
  }
  box(0.24, 0.5, 3.4, cabFrame, LIFT.x - 2.85, 5.0, LIFT.z, cab);
  // handrail timur + panel tombol & indikator di dinding pintu (barat),
  // agar penumpang yang menghadap pintu melihatnya selama perjalanan
  limb(new THREE.Vector3(LIFT.x + 2.58, 2.35, LIFT.z - 2.3),
       new THREE.Vector3(LIFT.x + 2.58, 2.35, LIFT.z + 2.3), 0.05, cabFrame, cab);
  box(0.18, 2.1, 0.62, cabFrame, LIFT.x - 2.7, 2.75, LIFT.z + 2.15, cab);
  liftCabin.userData.buttons = [];
  for (let i = 0; i < 4; i++) {
    const btn = cyl(0.11, 0.11, 0.12,
      M(0xffd9a0, { emissive: 0xffb45e, emissiveIntensity: 0.25 }),
      LIFT.x - 2.58, 3.5 - i * 0.5, LIFT.z + 2.15, cab, 16);
    btn.rotation.z = Math.PI / 2;
    liftCabin.userData.buttons.push(btn);
  }
  const indIn = liftIndicatorTexture(); liftIndicators.push(indIn);
  const indInMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.46),
    new THREE.MeshStandardMaterial({ map: indIn.t, emissive: 0xffffff, emissiveMap: indIn.t, emissiveIntensity: 0.6, roughness: 0.6 }));
  indInMesh.rotation.y = Math.PI / 2;   // menghadap ke dalam kabin
  indInMesh.position.set(LIFT.x - 2.7, 5.0, LIFT.z); cab.add(indInMesh);
  const cabLight = new THREE.PointLight(0xffe9c9, 26, 30, 1.8);
  cabLight.position.set(LIFT.x, 4.6, LIFT.z); cab.add(cabLight);
  applyLift();
}
window.__liftSet = (floor, door = 0) => {   // posisi kabin untuk audit visual
  liftState.y = floor * FH; liftState.floor = floor; liftState.door = door;
  liftState.moving = false; applyLift();
};
window.__liftAudit = () => ({
  floor: liftState.floor, y: Math.round(liftState.y * 10) / 10,
  door: Math.round(liftState.door * 100) / 100, moving: liftState.moving,
  journey: journey ? journey.steps[journey.i]?.type : null,
});

// ---------- papan pipeline dinding belakang (gaya n8n) ----------
const PIPE_COLS = [
  [{ label: 'Brief', sub: 'User', icon: '✎', key: null }],
  [{ label: 'Orka', sub: 'Orchestrator', icon: '⬢', key: 'orchestrator' }],
  [{ label: 'Nara', sub: 'Research', icon: '◎', key: 'research' },
   { label: 'Kira', sub: 'Ideation', icon: '✦', key: 'ideation' }],
  [{ label: 'Dewi', sub: 'Scriptwriter', icon: '✒', key: 'scriptwriter' }],
  [{ label: 'Sinta', sub: 'Visual', icon: '▣', key: 'visual' },
   { label: 'Raka', sub: 'Video', icon: '▶', key: 'video' }],
  [{ label: 'Laras', sub: 'Optimizer', icon: '⇄', key: 'optimizer' }],
  [{ label: 'Galih', sub: 'QA', icon: '✓', key: 'qa' }],
  [{ label: 'Human', sub: 'Approval', icon: '★', key: null }],
  [{ label: 'Bima', sub: 'Publisher', icon: '➤', key: 'publisher' }],
  [{ label: 'Fajar', sub: 'Analytics', icon: '↗', key: 'analytics' }],
];
const pipeCanvas = document.createElement('canvas');
pipeCanvas.width = 2048; pipeCanvas.height = 280;
const pipeTex = new THREE.CanvasTexture(pipeCanvas);
pipeTex.colorSpace = THREE.SRGBColorSpace; pipeTex.anisotropy = 8;
function drawPipeline() {
  const g = pipeCanvas.getContext('2d');
  const W = 2048, H = 280;
  g.fillStyle = '#1b2430'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(245,239,226,.16)';
  for (let x = 16; x < W; x += 32) for (let y = 48; y < H; y += 32) {
    g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill();
  }
  // header editor
  g.fillStyle = '#141c26'; g.fillRect(0, 0, W, 40);
  g.fillStyle = '#f0c98a'; g.font = '700 24px "Segoe UI", system-ui, sans-serif';
  g.textAlign = 'left'; g.fillText('Pipeline Konten', 22, 29);
  g.fillStyle = 'rgba(245,239,226,.6)'; g.font = '500 21px "Segoe UI", system-ui, sans-serif';
  g.fillText('Brief → QA → Human Approval → Publish → Analytics', 252, 29);
  g.fillStyle = '#3cb86a'; g.beginPath(); g.arc(W - 150, 20, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(245,239,226,.85)'; g.font = '600 21px "Segoe UI", system-ui, sans-serif';
  g.fillText('Active', W - 132, 28);
  const colX = PIPE_COLS.map((_, i) => 118 + i * 202);
  const nodeW = 172;
  const centers = PIPE_COLS.map((col, i) => col.map((n, j) => ({
    ...n, x: colX[i],
    y: col.length === 1 ? 162 : (j === 0 ? 104 : 220),
    h: col.length === 1 ? 118 : 92,
  })));
  // konektor melengkung antar kolom (split/merge untuk cabang paralel)
  g.lineWidth = 5;
  for (let i = 0; i < centers.length - 1; i++) {
    for (const a of centers[i]) for (const b of centers[i + 1]) {
      const x1 = a.x + nodeW / 2, x2 = b.x - nodeW / 2;
      g.strokeStyle = 'rgba(240,201,138,.75)';
      g.beginPath(); g.moveTo(x1, a.y);
      g.bezierCurveTo(x1 + 42, a.y, x2 - 42, b.y, x2 - 8, b.y); g.stroke();
      g.fillStyle = 'rgba(240,201,138,.9)';
      g.beginPath(); g.moveTo(x2, b.y); g.lineTo(x2 - 13, b.y - 7); g.lineTo(x2 - 13, b.y + 7);
      g.closePath(); g.fill();
      // port
      g.fillStyle = '#f0c98a';
      g.beginPath(); g.arc(x1, a.y, 6, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x2, b.y, 6, 0, Math.PI * 2); g.fill();
    }
  }
  // node
  for (const col of centers) for (const n of col) {
    const st = n.key ? agentState[n.key].status : null;
    const stColor = st ? '#' + STATUS_COLORS[st].toString(16).padStart(6, '0')
      : (n.label === 'Human' ? '#e8a13c' : '#8a97a5');
    g.fillStyle = '#26313d';
    g.beginPath(); g.roundRect(n.x - nodeW / 2, n.y - n.h / 2, nodeW, n.h, 16); g.fill();
    g.strokeStyle = stColor; g.lineWidth = st && st !== 'idle' ? 5 : 3; g.stroke();
    // ikon
    g.fillStyle = 'rgba(240,201,138,.16)';
    g.beginPath(); g.arc(n.x - nodeW / 2 + 34, n.y - n.h / 2 + 34, 21, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f0c98a'; g.font = '700 27px "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'center'; g.fillText(n.icon, n.x - nodeW / 2 + 34, n.y - n.h / 2 + 44);
    // badge status
    g.fillStyle = stColor;
    g.beginPath(); g.arc(n.x + nodeW / 2 - 20, n.y - n.h / 2 + 20, 10, 0, Math.PI * 2); g.fill();
    g.textAlign = 'left';
    g.fillStyle = '#f5efe2'; g.font = '700 31px "Segoe UI", system-ui, sans-serif';
    g.fillText(n.label, n.x - nodeW / 2 + 16, n.y + 12);
    g.fillStyle = 'rgba(245,239,226,.68)'; g.font = '500 23px "Segoe UI", system-ui, sans-serif';
    g.fillText(n.sub, n.x - nodeW / 2 + 16, n.y + 42);
  }
  pipeTex.needsUpdate = true;
}
drawPipeline();
{
  const frame = box(39.2, 5.5, 0.22, mullMat, 0, 3.95, -13.22, interior);
  frame.castShadow = false;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(38.6, 5.14),
    new THREE.MeshStandardMaterial({ map: pipeTex, emissive: 0xffffff, emissiveMap: pipeTex, emissiveIntensity: 0.38, roughness: 0.6 }));
  board.position.set(0, 3.95, -13.09); interior.add(board);
  const strip = box(39.2, 0.14, 0.14,
    M(0xffd9a0, { emissive: 0xffb45e, emissiveIntensity: 1.5 }), 0, 6.82, -13.15, interior);
  strip.castShadow = false;
}


// ---------- preset kamera + POV jalan antar-lantai ----------
// koordinat dunia gedung: x -32..16 (ruangan) + shaft lift x 16..23,
// z -34 (dinding belakang) .. -6 (fasad/pintu utama), tiap lantai tinggi 7
const EYE = 2.85;  // tinggi mata presisi skala avatar (kepala ~2.66-3.0, lantai 7)
const W = (x, y, z) => new THREE.Vector3(x - 8, y, z - 20);   // lokal office -> dunia
const floorEyeY = f => f * FH + EYE;
const VIEWS = {
  gedung: { pos: [66, 43, 80], tgt: [-8, 14, -14], fov: 46 },
  cafe: { pos: [-28, 17, 46], tgt: [-60, 6, 6], fov: 46 },
  futsal: { pos: [16, 26, 34], tgt: [50, 2, -8], fov: 46 },
  halte: { pos: [-40, 13, 94], tgt: [-12, 2.2, 66], fov: 50 },
  taman: { pos: [2, 82, -158], tgt: [-2, 0, -56], fov: 52 },
  semua: { pos: [88, 62, 122], tgt: [-4, 12, -6], fov: 46 },
  // L1: di dalam ruangan dekat lounge/pintu masuk, setinggi mata berdiri
  l1: { pos: [3.4, 2.9, -7.2], tgt: [-6.0, 1.6, -28], fov: 68, floor: 0 },
  // L2-L4: baru keluar lift di timur, memandang melintasi ruangan
  l2: { pos: [10.2, floorEyeY(1), -13.1], tgt: [-20, FH + 2, -26], fov: 68, floor: 1 },
  l3: { pos: [10.2, floorEyeY(2), -13.1], tgt: [-20, FH * 2 + 2, -26], fov: 68, floor: 2 },
  l4: { pos: [10.2, floorEyeY(3), -13.1], tgt: [-20, FH * 3 + 2, -26], fov: 68, floor: 3 },
};
let camAnim = null;
let animSpeed = 1;
let interiorFloor = null;   // lantai yang sedang dimasuki (fasadnya dibuka), null = eksterior/lift
let currentFloor = null;    // lantai tujuan terakhir POV, null = eksterior
const interiorZoneMeshes = [];   // diisi mergeStatic() di akhir file
function setInteriorFloor(f) {
  interiorFloor = f;
  frontGroups.forEach((g, i) => { g.visible = i !== f; });
  // interior lantai lain tertutup slab: sembunyikan saat POV di dalam
  for (const m of interiorZoneMeshes)
    m.visible = f === null || m.userData.zone === 'L' + f;
  document.body.classList.toggle('interior-mode', f === 0);   // panel agent hanya L1
  const inside = f !== null;
  controls.minDistance = inside ? 2.5 : 6;
  controls.maxDistance = inside ? 36 : 340;
  controls.minPolarAngle = inside ? 0.3 : 0;
  controls.maxPolarAngle = inside ? Math.PI * 0.52 : Math.PI * 0.495;
  camera.near = inside ? 0.1 : 0.5;
  camera.updateProjectionMatrix();
}
const V3 = a => new THREE.Vector3(...a);
// ---------- mesin POV presisi ----------
// Jalur Catmull-Rom di-dedupe, lalu profil kecepatan trapesium per zona
// (eksterior terbang halus, ruangan jalan, lift/lobi lebih lambat, pintu pelan,
// tikungan tajam melambat) dengan batas akselerasi: ease in/out hanya di
// awal/akhir perjalanan + perubahan zona, bukan berhenti-jalan per segmen.
// Pandangan memakai look-ahead di kurva + smoothing arah + cap kecepatan
// sudut, jadi belokan diantisipasi halus tanpa snap look-at.
const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)').matches;
function povSpeedLimit(p, extSpeed = 40) {
  const inB = p.x > -33 && p.x < 25 && p.z > -35 && p.z < -4 && p.y < BH + 1;
  if (!inB) return extSpeed;                                   // terbang eksterior
  for (const d of animatedDoors)
    if (p.distanceTo(d.center) < 7) return 5.2;          // pelan lewat pintu
  return p.x > 15 ? 5.6 : 9.4;                           // lobi/kabin lift / ruangan
}
function buildPovAnim(keys, fov, onDone) {
  const raw = keys.map(k => k.p);
  const pts = [raw[0]];
  for (let i = 1; i < raw.length - 1; i++)
    if (raw[i].distanceTo(pts[pts.length - 1]) > 1.1) pts.push(raw[i]);
  pts.push(raw[raw.length - 1]);
  // Chaikin corner-cutting: sudut waypoint dibulatkan agar tangent tidak patah
  let smoothPts = pts;
  if (pts.length > 2) {
    smoothPts = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      smoothPts.push(pts[i].clone().lerp(pts[i + 1], 0.22));
      smoothPts.push(pts[i].clone().lerp(pts[i + 1], 0.78));
    }
    smoothPts.push(pts[pts.length - 1]);
  }
  const curve = smoothPts.length > 2
    ? new THREE.CatmullRomCurve3(smoothPts, false, 'centripetal')
    : new THREE.LineCurve3(smoothPts[0], smoothPts[1]);
  curve.arcLengthDivisions = 2400;   // parameterisasi arc-length presisi
  const len = curve.getLength();
  const N = Math.max(60, Math.min(1400, Math.round(len * 6)));
  const pos = [], lim = [];
  for (let i = 0; i <= N; i++) {
    const p = curve.getPointAt(i / N);
    pos.push(p); lim.push(povSpeedLimit(p, THREE.MathUtils.clamp(len / 5.5, 38, 62)));
  }
  // tikungan tajam -> batas kecepatan turun (halus, bukan rem mendadak)
  for (let i = 2; i < N - 1; i++) {
    const a = pos[i].clone().sub(pos[i - 2]).normalize();
    const b = pos[i + 2].clone().sub(pos[i]).normalize();
    const ang = a.angleTo(b);
    if (ang > 0.35) lim[i] *= Math.max(0.55, 1 - (ang - 0.35) * 0.6);
  }
  const ds = len / N;
  const vel = new Array(N + 1).fill(0);
  const accelAt = i => (lim[i] > 12 ? 36 : 6.2);   // akselerasi orang jalan
  for (let i = 1; i <= N; i++)                            // maju: batas akselerasi
    vel[i] = Math.min(lim[i], Math.sqrt(vel[i - 1] ** 2 + 2 * accelAt(i) * ds));
  vel[N] = 0;
  for (let i = N - 1; i >= 0; i--)                        // mundur: batas deselerasi
    vel[i] = Math.min(vel[i], Math.sqrt(vel[i + 1] ** 2 + 2 * accelAt(i) * ds));
  vel[0] = 0;
  for (let pass = 0; pass < 3; pass++) {
    const src = [...vel];
    for (let i = 1; i < N; i++)
      vel[i] = Math.min(lim[i], (src[i - 1] + 2 * src[i] + src[i + 1]) / 4);
  }
  vel[0] = 0; vel[N] = 0;
  const times = [0];
  for (let i = 1; i <= N; i++) {
    const v = Math.max(0.9, (vel[i] + vel[i - 1]) / 2);
    times.push(times[i - 1] + ds / v);
  }
  const dur = Math.max(0.9, times[N]);
  // fase gait dari JARAK tempuh: panjang langkah memendek saat pelan
  // (mendekati pintu/berhenti), frekuensi langkah tetap manusiawi ~1,85/dtk.
  // Satu siklus gait = 2 langkah = 2π: bob vertikal 2x, sway lateral 1x.
  const gaitPhase = [0];
  for (let i = 1; i <= N; i++) {
    const vAvg = (vel[i] + vel[i - 1]) / 2;
    const stepLen = THREE.MathUtils.clamp(vAvg / 1.85, 1.7, 5.2);
    gaitPhase.push(gaitPhase[i - 1] + Math.PI * ds / stepLen);
  }
  // lirikan halus: saat jalan, kepala sesekali menoleh ke titik menarik
  // terdekat di depan (pintu, papan pipeline, lift, CAFE) lalu kembali.
  const INTEREST = [
    new THREE.Vector3(-8, 2.6, -6),     // pintu utama
    new THREE.Vector3(-8, 3.9, -33),    // papan pipeline L1
    new THREE.Vector3(16, 3.4, -13.1),  // pintu lift
    new THREE.Vector3(-58, 5, 4),       // CAFE
    new THREE.Vector3(-18, 2.6, -26),   // baris meja agent
  ];
  const glances = [];
  if (!REDUCED_MOTION) for (const ip of INTEREST) {
    let bi = -1, bd = 1e9;
    for (let i = 0; i <= N; i++) {
      const d = pos[i].distanceTo(ip);
      if (d < bd) { bd = d; bi = i; }
    }
    if (bi < 4 || bd < 7 || bd > 34) continue;
    const tan = pos[Math.min(N, bi + 2)].clone().sub(pos[bi]).normalize();
    const toIp = ip.clone().sub(pos[Math.max(0, bi - 6)]).normalize();
    if (tan.dot(toIp) < 0.15) continue;               // hanya yang di depan
    const sStar = bi * ds;
    if (glances.some(g => Math.abs(g.s - sStar) < 20)) continue;
    glances.push({ s: sStar, p: ip });
    if (glances.length >= 3) break;
  }
  const destTgt = keys[keys.length - 1].t.clone();
  const fromTgt = controls.target.clone();
  const lookDir = destTgt.clone().sub(camera.position).normalize();
  const curDir = fromTgt.clone().sub(camera.position).normalize();
  function sample(time, outPos, outTgt) {
    const tt = Math.min(time, dur);
    let lo = 0, hi = N;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (times[mid] < tt) lo = mid + 1; else hi = mid; }
    const i = Math.max(1, lo);
    const span = times[i] - times[i - 1] || 1;
    const k = Math.min(1, Math.max(0, (tt - times[i - 1]) / span));
    const k2 = k * k, k3 = k2 * k;
    const s = (2 * k3 - 3 * k2 + 1) * (i - 1) * ds
      + (k3 - 2 * k2 + k) * span * vel[i - 1]
      + (-2 * k3 + 3 * k2) * i * ds
      + (k3 - k2) * span * vel[i];
    curve.getPointAt(Math.min(1, s / len), outPos);
    const v = vel[i - 1] + (vel[i] - vel[i - 1]) * k;
    const inB = outPos.x > -33 && outPos.x < 25 && outPos.z > -35 && outPos.z < -4;
    // ---- gait orang berjalan: bob 2x + sway 1x per siklus, roll mengikuti.
    // Hanya saat benar-benar jalan setinggi mata (bukan terbang eksterior,
    // bukan di kabin lift); amplitudo diskalakan kecepatan, hilang saat diam.
    const eyeMod = ((outPos.y % FH) + FH) % FH;
    const atEye = Math.abs(eyeMod - EYE) < 1.25 || outPos.y < 4.6;
    const speedF = THREE.MathUtils.smoothstep(v, 0.7, 3.2)
      * (1 - THREE.MathUtils.smoothstep(v, 11, 17));
    const walk = (!REDUCED_MOTION && atEye) ? speedF : 0;
    const phi = gaitPhase[i - 1] + (gaitPhase[i] - gaitPhase[i - 1]) * k;
    const bobAmp = 0.085 * walk * Math.min(1, 0.35 + v / 8);
    const bob = -Math.cos(2 * phi) * bobAmp;              // naik-turun tiap langkah
    const sway = Math.sin(phi) * 0.065 * walk;            // badan bergeser kiri-kanan
    const roll = Math.sin(phi) * 0.011 * walk;            // miring halus ~0,6°
    if (walk > 0.001) {
      const tan = curve.getTangentAt(Math.min(1, s / len));
      const lat = Math.hypot(tan.x, tan.z) || 1;
      outPos.x += (-tan.z / lat) * sway;
      outPos.z += (tan.x / lat) * sway;
      outPos.y += bob;
    }
    // kepala mendahului badan: pandangan menoleh ke arah belokan/pintu
    // lebih dulu (look-ahead lebih jauh + geser mengikuti tangent depan),
    // badan menyusul lewat kurva. Blend ke target akhir di ujung.
    const aheadS = Math.min(len, s + THREE.MathUtils.clamp(v * 1.9, 13, 52));
    const ahead = curve.getPointAt(Math.min(1, aheadS / len));
    if (walk > 0.01 && aheadS < len) {
      const tanNow = curve.getTangentAt(Math.min(1, s / len));
      const tanAhead = curve.getTangentAt(Math.min(1, aheadS / len));
      const turn = tanNow.angleTo(tanAhead);
      ahead.addScaledVector(tanAhead, turn * 7 * walk);   // toleh ke arah belok
    }
    ahead.y -= inB ? 0.35 : 0;
    // lirikan sesekali ke titik menarik (jendela gaussian di sepanjang rute)
    if (walk > 0.01) for (const g of glances) {
      const w = 0.34 * walk * Math.exp(-(((s - (g.s - 7)) / 7.5) ** 2));
      if (w > 0.01) ahead.lerp(g.p, w);
    }
    const endBlend = THREE.MathUtils.smoothstep(s / len, 0.82, 1);
    ahead.lerp(destTgt, endBlend);
    const startBlend = 1 - THREE.MathUtils.smoothstep(s / len, 0, 0.1);
    ahead.lerp(fromTgt, startBlend * 0.85);
    ahead.y += bob * 0.45;      // kepala mengkompensasi sebagian bob (tidak kaku)
    outTgt.copy(ahead);
    return { s, v, bob, sway, roll, walk };
  }
  return { t: 0, dur, len, sample, fromF: camera.fov, toF: fov, onDone,
           dir: curDir, destTgt };
}
function flyKeys(keys, fov = 46, instant = false, dur = 1.7, onDone = null) {
  if (instant) {
    camAnim = null;
    const last = keys[keys.length - 1];
    camera.position.copy(last.p); controls.target.copy(last.t);
    camera.fov = fov; camera.updateProjectionMatrix(); controls.update();
    if (onDone) onDone();
    return;
  }
  camAnim = buildPovAnim(keys, fov, onDone);
  window.__routeLog = [];
}
function flyTo(pos, tgt, fov = 46, instant = false) {
  flyKeys([
    { p: camera.position.clone(), t: controls.target.clone() },
    { p: pos.clone(), t: tgt.clone() },
  ], fov, instant);
}
const insideRoom = () =>
  camera.position.x > -32 && camera.position.x < 16 &&
  camera.position.z > -34 && camera.position.z < -6 &&
  camera.position.y < BH;
const insideL1 = () => insideRoom() && camera.position.y < FH;
// --- pembangun rute POV seperti orang berjalan ---
// titik kunci (lokal office): pintu utama (0,14), lobi lift (20.5,6.9),
// kabin lift (27.5,6.9). Antar-lantai selalu lewat lift kaca: jalan ke
// lobi -> pintu membuka -> masuk kabin -> pintu menutup -> kabin naik/turun
// melewati lantai antara -> pintu membuka -> keluar ke ruangan.
function liftPoints(fromF, toF) {
  // dari kabin lantai fromF ke kabin lantai toF, waypoint tiap lantai antara
  const pts = [];
  const step = toF > fromF ? 1 : -1;
  for (let f = fromF + step; ; f += step) {
    pts.push(W(LIFT.x, floorEyeY(f), LIFT.z));
    if (f === toF) break;
  }
  return pts;
}
function roomToLiftPoints(f) {
  return [W(18.2, floorEyeY(f), LIFT.z)];                 // titik tunggu lobi, pintu+indikator terbaca
}
function liftToRoomPoints(f) {
  return [W(18.2, floorEyeY(f), LIFT.z)];
}
function enterBuildingPoints() {
  // eksterior -> pintu utama -> lorong L1 -> lobi lift L1
  return [
    new THREE.Vector3(-8, 3.8, 7),        // di depan pintu utama
    W(0, EYE, 14),                        // lewat pintu utama
    W(0, EYE, 10.2),                      // baru masuk, di lobi L1
    W(8, EYE, 7.2),                       // lorong selatan L1 (bebas meja/lounge)
    ...roomToLiftPoints(0),
  ];
}
function exitBuildingPoints() {
  return [
    W(8, EYE, 7.2), W(0, EYE, 10.2), W(0, EYE, 14),
    new THREE.Vector3(-8, 4.2, 9),        // sudah di luar, di plaza
  ];
}
function buildRoute(fromFloor, toFloor, startPos, destPos) {
  const pts = [startPos.clone()];
  if (toFloor === null) {
    if (fromFloor === null) { pts.push(destPos.clone()); return pts; }
    pts.push(...roomToLiftPoints(fromFloor));
    pts.push(W(LIFT.x, floorEyeY(fromFloor), LIFT.z));
    if (fromFloor > 0) pts.push(...liftPoints(fromFloor, 0));
    pts.push(...liftToRoomPoints(0));
    pts.push(...exitBuildingPoints());
    pts.push(destPos.clone());
    return pts;
  }
  if (fromFloor === null) {
    pts.push(...enterBuildingPoints());
    pts.push(W(LIFT.x, floorEyeY(0), LIFT.z));
    if (toFloor > 0) pts.push(...liftPoints(0, toFloor));
    pts.push(...liftToRoomPoints(toFloor));
  } else if (fromFloor === toFloor) {
    // sesama lantai: langsung di dalam ruangan
  } else {
    pts.push(...roomToLiftPoints(fromFloor));
    pts.push(W(LIFT.x, floorEyeY(fromFloor), LIFT.z));
    pts.push(...liftPoints(fromFloor, toFloor));
    pts.push(...liftToRoomPoints(toFloor));
  }
  if (toFloor === 0 && fromFloor !== 0) pts.push(W(13, EYE, 7.8));
  pts.push(destPos.clone());
  return pts;
}
function pointsToKeys(pts, destTgt) {
  return pts.map((p, i) => {
    if (i === pts.length - 1) return { p, t: destTgt.clone() };
    const next = pts[i + 1];
    const t = next.clone(); t.y -= 0.55;        // pandang ke arah jalan, sedikit turun
    return { p, t };
  });
}
function routeDuration(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]);
  return THREE.MathUtils.clamp(len / 8.5, 1.6, 15);
}

// ---------- journey lift berfase (pintu, kabin, ride smooth) ----------
let journey = null;
const cabinWorld = f => W(LIFT.x, floorEyeY(f), LIFT.z);
const lobbyWorld = f => W(18.2, floorEyeY(f), LIFT.z);
const eastView = f => new THREE.Vector3(48, floorEyeY(f) - 0.4, LIFT.z - 20);
function startJourney(steps, onDone) {
  journey = { steps, i: 0, t: 0, phase: null, fromY: 0, toY: 0, dur: 0, onDone };
  advanceJourney();
}
function advanceJourney() {
  if (!journey) return;
  const step = journey.steps[journey.i];
  if (!step) {
    const done = journey.onDone; journey = null;
    if (done) done();
    return;
  }
  journey.t = 0; journey.phase = null;
  if (step.type === 'walk') {
    const pts = [camera.position.clone(), ...step.pts];
    flyKeys(pointsToKeys(pts, step.tgt), step.fov || 68, false, 1.7, () => {
      if (journey) { journey.i++; advanceJourney(); }
    });
  }
  // langkah lift (call/ride) dijalankan updateJourney per frame
}
function liftDoorStep(dt, target) {
  const d = THREE.MathUtils.clamp(target - liftState.door, -dt / 0.85, dt / 0.85);
  liftState.door += d;
  applyLift();
  return Math.abs(liftState.door - target) < 0.01;
}
function liftRideStep(dt, withCamera) {
  const j = journey;
  j.t += dt;
  const u = Math.min(1, j.t / j.dur);
  const e = u * u * u * (u * (u * 6 - 15) + 10);          // smootherstep kabin
  liftState.y = j.fromY + (j.toY - j.fromY) * e;
  liftState.moving = u < 1;
  liftState.dir = Math.sign(j.toY - j.fromY) || 0;
  applyLift();
  if (withCamera) {
    // di kabin: bob langkah berhenti, hanya ayunan kabin sangat halus
    const swayK = REDUCED_MOTION ? 0 : 1;
    camera.position.set(
      LIFT.x - 8 + Math.sin(j.t * 0.9) * 0.016 * swayK,
      EYE + liftState.y + Math.sin(j.t * 1.7) * 0.008 * swayK,
      LIFT.z - 20 + Math.cos(j.t * 0.7) * 0.013 * swayK);
    // target pandangan diatur updateJourney (indikator -> pintu kabin)
  }
  if (u >= 1) {
    liftState.floor = Math.round(liftState.y / FH);
    liftState.moving = false; liftState.dir = 0;
    applyLift();
    return true;
  }
  return false;
}
function updateJourney(rawDt) {
  if (!journey) return;
  const step = journey.steps[journey.i];
  if (!step || step.type === 'walk') return;              // walk via camAnim
  const dt = Math.min(rawDt, 0.1) * animSpeed;
  if (step.type === 'call') {
    // menunggu di lobi seperti orang: napas halus, mata ke indikator
    // lalu turun ke pintu saat membuka, jeda mikro sebelum melangkah masuk
    if (!journey.basePos) {
      journey.basePos = camera.position.clone();
      journey.waitT = 0;
      journey.lookTgt = controls.target.clone();
    }
    journey.waitT += dt;
    if (!REDUCED_MOTION) {
      camera.position.set(
        journey.basePos.x + Math.sin(journey.waitT * 0.55) * 0.02,
        journey.basePos.y + Math.sin(journey.waitT * 1.35) * 0.022,   // napas
        journey.basePos.z + Math.cos(journey.waitT * 0.45) * 0.016);
    }
    const indY = step.floor * FH + 5.55;
    const wantLook = new THREE.Vector3(16.5,
      THREE.MathUtils.lerp(indY, step.floor * FH + 2.5, liftState.door), -13.1);
    journey.lookTgt.lerp(wantLook, 1 - Math.exp(-dt * 2.2));
    controls.target.copy(journey.lookTgt);
    // panggil kabin ke lantai step.floor lalu buka pintu
    if (!journey.phase) {
      journey.phase = Math.abs(liftState.y - step.floor * FH) < 0.06
        ? 'door-open' : 'door-close';
    }
    if (journey.phase === 'door-close') {
      if (liftDoorStep(dt, 0)) {
        journey.phase = 'ride-empty'; journey.t = 0;
        journey.fromY = liftState.y; journey.toY = step.floor * FH;
        journey.dur = Math.abs(journey.toY - journey.fromY) / 5.2 + 0.9;
      }
    } else if (journey.phase === 'ride-empty') {
      if (liftRideStep(dt, false)) journey.phase = 'door-open';
    } else if (journey.phase === 'settle') {
      journey.t += dt;
      if (journey.t > 0.32) { journey.i++; advanceJourney(); }
    } else if (liftDoorStep(dt, 1)) {
      journey.phase = 'settle'; journey.t = 0;   // jeda natural sebelum masuk
    }
  } else if (step.type === 'ride') {
    // kamera di kabin: berbalik menghadap pintu (seperti penumpang) sambil
    // pintu menutup -> naik/turun -> pintu membuka di depan mata
    if (!journey.phase) {
      journey.phase = 'door-close';
      const d = controls.target.clone().sub(camera.position);
      journey.lookAngle = Math.atan2(d.z, d.x);
    }
    {
      // putar pandangan ke arah pintu (barat, sudut PI) maks ~66°/detik
      let diff = Math.PI - journey.lookAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const stepA = THREE.MathUtils.clamp(diff, -1.15 * dt, 1.15 * dt);
      journey.lookAngle += stepA;
      const eyeY = EYE + liftState.y;
      // mata penumpang: ke indikator saat pintu menutup/awal naik,
      // turun ke pintu saat tiba dan pintu membuka
      const toIndicator = journey.phase === 'door-close'
        || (journey.phase === 'ride-cam' && journey.t / Math.max(0.1, journey.dur) < 0.3);
      const wantPitch = toIndicator ? 2.35 : -0.3;
      journey.lookPitch = (journey.lookPitch ?? -0.3)
        + (wantPitch - (journey.lookPitch ?? -0.3)) * (1 - Math.exp(-dt * 2.0));
      controls.target.set(
        camera.position.x + Math.cos(journey.lookAngle) * 12,
        eyeY + journey.lookPitch,
        camera.position.z + Math.sin(journey.lookAngle) * 12);
    }
    if (journey.phase === 'door-close') {
      if (liftDoorStep(dt, 0)) {
        journey.phase = 'ride-cam'; journey.t = 0;
        journey.fromY = liftState.y; journey.toY = step.floor * FH;
        journey.dur = Math.abs(journey.toY - journey.fromY) / 3.9 + 1.15;
      }
    } else if (journey.phase === 'ride-cam') {
      if (liftRideStep(dt, true)) journey.phase = 'door-open';
    } else if (journey.phase === 'settle') {
      journey.t += dt;
      if (journey.t > 0.28) { journey.i++; advanceJourney(); }
    } else if (liftDoorStep(dt, 1)) {
      journey.phase = 'settle'; journey.t = 0;   // jeda mikro sebelum keluar
    }
  }
}
function buildLiftJourney(fromFloor, toFloor, destPos, destTgt, fov, inCabin) {
  // mengembalikan langkah journey; toFloor null = tujuan eksterior
  const steps = [];
  const targetFloor = toFloor === null ? 0 : toFloor;
  if (inCabin) {
    steps.push({ type: 'ride', floor: targetFloor });
  } else {
    const startFloor = fromFloor === null ? 0 : fromFloor;
    if (fromFloor === null) {
      steps.push({ type: 'walk', pts: enterBuildingPoints(),
                   tgt: new THREE.Vector3(24, EYE, LIFT.z - 20), fov: 68 });
    } else {
      steps.push({ type: 'walk', pts: [lobbyWorld(fromFloor)],
                   tgt: new THREE.Vector3(24, floorEyeY(fromFloor), LIFT.z - 20), fov: 68 });
    }
    steps.push({ type: 'call', floor: startFloor });
    steps.push({ type: 'walk', pts: [cabinWorld(startFloor)], tgt: eastView(startFloor), fov: 68 });
    steps.push({ type: 'ride', floor: targetFloor });
  }
  if (toFloor === null) {
    steps.push({ type: 'walk',
      pts: [lobbyWorld(0), ...exitBuildingPoints(), destPos.clone()],
      tgt: destTgt, fov });
  } else {
    const exitPts = [lobbyWorld(toFloor)];
    if (toFloor === 0) exitPts.push(W(13, EYE, 7.8));
    exitPts.push(destPos.clone());
    steps.push({ type: 'walk', pts: exitPts, tgt: destTgt, fov });
  }
  return steps;
}

function setView(name, instant = false) {
  const v = VIEWS[name]; if (!v) return;
  let inCabin = false;
  if ((camAnim || journey) && !instant) {
    // interrupt mulus: asal rute diturunkan dari posisi kamera saat ini
    const p = camera.position;
    inCabin = p.x > 15 && p.x < 25 && p.z > -20 && p.z < -6;
    currentFloor = insideRoom() ? Math.max(0, Math.min(3, Math.floor(p.y / FH)))
      : inCabin ? Math.max(0, Math.min(3, Math.round((p.y - EYE) / FH))) : null;
    camAnim = null; journey = null; liftState.moving = false;
  }
  if (instant) { camAnim = null; journey = null; }   // teleport audit
  document.querySelectorAll('[data-view]').forEach(b =>
    b.classList.toggle('active', b.dataset.view === name));
  const destPos = V3(v.pos), destTgt = V3(v.tgt);
  const toFloor = v.floor !== undefined ? v.floor : null;
  if (instant) {
    currentFloor = toFloor;
    setInteriorFloor(toFloor);
    flyKeys([{ p: destPos, t: destTgt }], v.fov, true);
    return;
  }
  const pts = buildRoute(currentFloor, toFloor, camera.position, destPos);
  // bukti rute untuk audit: lantai yang dilewati kabin lift
  window.__lastRoute = {
    from: currentFloor, to: toFloor,
    waypoints: pts.map(p => p.toArray().map(n => Math.round(n * 10) / 10)),
    floorsPassed: [...new Set(pts
      .filter(p => p.x > 15 && p.x < 24)                  // di kabin lift
      .map(p => Math.round((p.y - EYE) / FH) + 1))].sort(),
  };
  const needsLift = inCabin || currentFloor !== toFloor;
  if (needsLift) {
    const steps = buildLiftJourney(currentFloor, toFloor, destPos, destTgt, v.fov, inCabin);
    startJourney(steps, () => {
      currentFloor = toFloor;
      setInteriorFloor(toFloor);
    });
  } else {
    flyKeys(pointsToKeys(pts, destTgt), v.fov, false, routeDuration(pts), () => {
      currentFloor = toFloor;
      setInteriorFloor(toFloor);
    });
  }
  currentFloor = toFloor;
}
document.querySelectorAll('[data-view]').forEach(b =>
  b.addEventListener('click', () => setView(b.dataset.view)));
window.__setView = setView;
window.__cam = () => ({ pos: camera.position.toArray(), tgt: controls.target.toArray(), fov: camera.fov });
window.__isFlying = () => camAnim !== null || journey !== null;
window.__setAnimSpeed = s => { animSpeed = s; };
window.__povMetrics = (fromName, toName) => {
  const from = VIEWS[fromName], to = VIEWS[toName];
  const savedPos = camera.position.clone(), savedTgt = controls.target.clone();
  camera.position.copy(V3(from.pos)); controls.target.copy(V3(from.tgt));
  const pts = buildRoute(from.floor !== undefined ? from.floor : null,
    to.floor !== undefined ? to.floor : null, V3(from.pos), V3(to.pos));
  const anim = buildPovAnim(pointsToKeys(pts, V3(to.tgt)), to.fov, null);
  const dt = 1 / 60, N = Math.round(anim.dur / dt);
  const pos = [], dirs = [], infos = [];
  const dir = V3(from.tgt).sub(V3(from.pos)).normalize();
  for (let i = 0; i <= N; i++) {
    const p = new THREE.Vector3(), g = new THREE.Vector3();
    infos.push(anim.sample(Math.min(anim.dur, i * dt), p, g));
    const want = g.clone().sub(p).normalize();
    const ang = dir.angleTo(want);
    const step = Math.min(ang * (1 - Math.exp(-dt * 2.1)), THREE.MathUtils.degToRad(70) * dt);
    if (ang > 1e-5) dir.lerp(want, Math.min(1, step / ang)).normalize();
    pos.push(p); dirs.push(dir.clone());
  }
  const vel = [], acc = [], jerk = [], angV = [];
  for (let i = 1; i < pos.length; i++) vel.push(pos[i].clone().sub(pos[i - 1]).divideScalar(dt));
  for (let i = 1; i < vel.length; i++) acc.push(vel[i].clone().sub(vel[i - 1]).divideScalar(dt));
  for (let i = 1; i < acc.length; i++) jerk.push(acc[i].clone().sub(acc[i - 1]).length() / dt);
  for (let i = 1; i < dirs.length; i++) angV.push(dirs[i].angleTo(dirs[i - 1]) * 180 / Math.PI / dt);
  const sp = vel.map(v => v.length());
  const q = (a, f) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))];
  const eyes = pos.filter(p => p.x > -32 && p.x < 24 && p.z > -34 && p.z < -6 && p.y < 28)
    .map(p => ((p.y % FH) + FH) % FH);
  camera.position.copy(savedPos); controls.target.copy(savedTgt);
  return { dur: +anim.dur.toFixed(1), len: Math.round(anim.len),
    speedP50: +q(sp, .5).toFixed(1), speedP95: +q(sp, .95).toFixed(1), speedMax: +Math.max(...sp).toFixed(1),
    jerkP95: Math.round(q(jerk, .95)), jerkMax: Math.round(Math.max(...jerk)),
    angP95: Math.round(q(angV, .95)), angMax: Math.round(Math.max(...angV)),
    eyeMin: eyes.length ? +Math.min(...eyes).toFixed(2) : null,
    eyeMax: eyes.length ? +Math.max(...eyes).toFixed(2) : null,
    bobP2P: +(Math.max(...infos.map(x => x.bob)) - Math.min(...infos.map(x => x.bob))).toFixed(3),
    swayP2P: +(Math.max(...infos.map(x => x.sway)) - Math.min(...infos.map(x => x.sway))).toFixed(3),
    rollMaxDeg: +(Math.max(...infos.map(x => Math.abs(x.roll))) * 180 / Math.PI).toFixed(2),
    walkFrac: +(infos.filter(x => x.walk > 0.5).length / infos.length).toFixed(2) };
};
window.__planRoute = (fromName, toName) => {
  const from = VIEWS[fromName], to = VIEWS[toName];
  const pts = buildRoute(from.floor !== undefined ? from.floor : null,
    to.floor !== undefined ? to.floor : null, V3(from.pos), V3(to.pos));
  return {
    waypoints: pts.map(p => p.toArray().map(n => Math.round(n * 10) / 10)),
    floorsPassed: [...new Set(pts.filter(p => p.x > 15 && p.x < 24)
      .map(p => Math.round((p.y - EYE) / FH) + 1))].sort(),
  };
};
window.__camTo = (p, t, f = 50) => {   // kamera eksterior bebas untuk audit dekat
  setInteriorFloor(null); currentFloor = null;
  flyTo(new THREE.Vector3(...p), new THREE.Vector3(...t), f, true);
};
window.__flyTo = (p, t, f = 55) => {
  const fl = Math.max(0, Math.min(3, Math.floor(p[1] / FH)));
  setInteriorFloor(p[0] < 16 ? fl : null);
  currentFloor = fl;
  flyTo(new THREE.Vector3(...p), new THREE.Vector3(...t), f, true);
};


// ---------- status nyata agent: panel UI + API console ----------
const agentListEl = document.getElementById('agent-list');
const escHtml = t => String(t).replace(/[&<>"']/g, ch =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
function renderAgentPanel() {
  if (!agentListEl) return;
  agentListEl.innerHTML = AGENTS.map(a => {
    const s = agentState[a.key];
    const avatarHex = '#' + a.color.toString(16).padStart(6, '0');
    const loc = outdoorLocLabel(s);
    const task = (s.task || loc)
      ? `<span class="agent-task">${escHtml(s.task)}${s.task && loc ? ' · ' : ''}${loc ? `<span class="agent-loc">${escHtml(loc)}</span>` : ''}</span>` : '';
    return `<button class="agent-row st-${s.status}" data-agent="${a.key}" title="Fokus ke ${a.name}">
      <span class="agent-avatar" style="background:${avatarHex}">${a.name[0]}</span>
      <span class="agent-main"><span class="agent-line"><span class="agent-name">${a.name}</span>
      <span class="agent-role">${a.role}</span></span>${task}</span>
      <span class="agent-status">${STATUS_LABEL[s.status]}</span>
    </button>`;
  }).join('');
  agentListEl.querySelectorAll('[data-agent]').forEach(b =>
    b.addEventListener('click', () => focusAgent(b.dataset.agent)));
}
function setAgentStatus(key, status, task = '', note = '') {
  const s = agentState[key];
  if (!s || !(status in STATUS_COLORS)) return false;
  const prevStatus = s.status;
  s.status = status; s.task = task || ''; s.note = note || '';
  s.updatedAt = new Date().toISOString();
  s.ringMat.color.setHex(STATUS_COLORS[status]);
  s.ringMat.emissive.setHex(STATUS_COLORS[status]);
  s.redrawLabel(status);
  if (s.out) {                                         // label+ring luar satu sumber status
    s.out.redrawLabel(status);
    s.out.ringMat.color.setHex(STATUS_COLORS[status]);
    s.out.ringMat.emissive.setHex(STATUS_COLORS[status]);
    if (status !== 'idle') recallAgent(key);           // HANYA idle boleh di luar
  }
  drawPipeline();
  renderAgentPanel();
  updateHud();
  if (typeof renderPipelinePanel === 'function') renderPipelinePanel();
  if (typeof logActivity === 'function' && prevStatus !== status)
    logActivity(agentState[key].data, prevStatus, status, s.task);
  return true;
}
function setTeamStatus(reports = []) {
  let ok = 0;
  for (const r of reports) if (setAgentStatus(r.key, r.status, r.task, r.note)) ok++;
  return ok;
}
function getTeamStatus() {
  return AGENTS.map(a => {
    const s = agentState[a.key];
    return { key: a.key, name: a.name, role: a.role, status: s.status,
             task: s.task, note: s.note, updatedAt: s.updatedAt };
  });
}
function focusAgent(key) {
  const s = agentState[key]; if (!s) return false;
  const a = s.data;
  const o = s.out;
  if (o && s.status === 'idle' && (o.state === 'activity' || o.state === 'leaving')) {
    // agent idle di luar: fokus ke posisi luarnya, bukan meja kosong
    const target = o.rig.position.clone().add(new THREE.Vector3(0, 2.2, 0));
    const ang = o.heading + 0.75;
    const pos = o.rig.position.clone().add(
      new THREE.Vector3(Math.sin(ang) * 13, 6.5, Math.cos(ang) * 13));
    document.querySelectorAll('[data-view]').forEach(b => b.classList.remove('active'));
    setInteriorFloor(null); currentFloor = null;
    flyKeys([{ p: camera.position.clone(), t: controls.target.clone() },
             { p: pos, t: target }], 50, false, 1.6);
    return true;
  }
  const agentPos = new THREE.Vector3(a.x - 8, 2.6, a.z - 18);      // posisi agent di dunia
  const target = agentPos.clone().add(new THREE.Vector3(1.3, 0.1, 0)); // panel ramping: geser sedikit saja
  // dari lorong antar-meja sisi kanan; clamp di bawah menjaga kamera tetap di dalam ruangan
  const pos = agentPos.clone().add(new THREE.Vector3(7.5, 2.1, 6.2));
  pos.x = THREE.MathUtils.clamp(pos.x, -29.5, 13.5);
  pos.y = THREE.MathUtils.clamp(pos.y, 1.2, 6.2);
  pos.z = THREE.MathUtils.clamp(pos.z, -31.5, -7.2);
  document.querySelectorAll('[data-view]').forEach(b =>
    b.classList.toggle('active', b.dataset.view === 'l1'));
  if (insideL1()) {
    setInteriorFloor(0); currentFloor = 0;
    flyKeys([{ p: camera.position.clone(), t: controls.target.clone() },
             { p: pos, t: target }], 50, false, 1.4);
  } else if (currentFloor !== null && currentFloor !== 0) {
    // dari lantai atas: turun pakai lift seperti POV biasa
    const from = currentFloor; currentFloor = 0;
    startJourney(buildLiftJourney(from, 0, pos, target, 50, false),
      () => setInteriorFloor(0));
  } else {
    const pts = buildRoute(currentFloor, 0, camera.position, pos);
    currentFloor = 0;
    flyKeys(pointsToKeys(pts, target), 50, false, routeDuration(pts),
      () => setInteriorFloor(0));
  }
  return true;
}
window.livingWorld = { setAgentStatus, setTeamStatus, getTeamStatus, focusAgent, agents: AGENTS };
window.__focusAgent = focusAgent;
// contoh status terlabel jelas [DEMO] + reset jujur ke idle
const demoBtn = document.getElementById('demo-status');
const resetBtn = document.getElementById('reset-status');
if (demoBtn) demoBtn.addEventListener('click', () => setTeamStatus([
  { key: 'orchestrator', status: 'working', task: '[DEMO] Menyusun rencana konten' },
  { key: 'research', status: 'working', task: '[DEMO] Riset tren kaos anime' },
  { key: 'ideation', status: 'working', task: '[DEMO] Ide hook carousel' },
  { key: 'scriptwriter', status: 'waiting', task: '[DEMO] Menunggu riset + ide' },
  { key: 'visual', status: 'waiting', task: '[DEMO] Menunggu master konten' },
  { key: 'video', status: 'waiting', task: '[DEMO] Menunggu master konten' },
  { key: 'optimizer', status: 'idle' },
  { key: 'qa', status: 'idle' },
  { key: 'publisher', status: 'blocked', task: '[DEMO] Akun sosial belum ada' },
  { key: 'analytics', status: 'idle' },
]));
if (resetBtn) resetBtn.addEventListener('click', () =>
  setTeamStatus(AGENTS.map(a => ({ key: a.key, status: 'idle', task: '' }))));
renderAgentPanel();
// panel agent bisa dilipat agar tidak menutupi ruangan
const panelToggle = document.getElementById('panel-toggle');
if (panelToggle) panelToggle.addEventListener('click', () => {
  const panel = panelToggle.closest('.agent-panel');
  const collapsed = panel.classList.toggle('collapsed');
  panelToggle.textContent = collapsed ? '+' : '–';
  panelToggle.setAttribute('aria-label', collapsed ? 'Buka panel agent' : 'Lipat panel agent');
});


// ---------- HUD adopsi UI space: jam, fase hari, hitungan status nyata ----------
function updateHud() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const clockEl = document.getElementById('hud-clock');
  const phaseEl = document.getElementById('hud-phase');
  const countsEl = document.getElementById('hud-counts');
  if (clockEl) clockEl.textContent = `${hh}:${mm}`;
  const h = now.getHours();
  const phase = h < 5 ? 'Malam' : h < 11 ? 'Pagi' : h < 15 ? 'Siang' : h < 19 ? 'Sore' : 'Malam';
  if (phaseEl) phaseEl.textContent = phase;
  const st = AGENTS.map(a => agentState[a.key].status);
  const aktif = st.filter(x => x === 'working' || x === 'waiting' || x === 'review').length;
  const bekerja = st.filter(x => x === 'working').length;
  const perhatian = st.filter(x => x === 'blocked' || x === 'failed').length;
  if (countsEl) countsEl.innerHTML =
    `<b>${aktif}</b> aktif · <b>${bekerja}</b> bekerja · ` +
    `<span class="${perhatian ? 'warn' : ''}"><b>${perhatian}</b> perhatian</span>`;
}
updateHud();
setInterval(updateHud, 15000);


// ---------- panel Pipeline gelap ala n8n (satu sumber status) ----------
const PIPE_LAYOUT = PIPE_COLS.map((col, i) => col.map((n, j) => ({
  ...n,
  x: 78 + i * 122,
  y: col.length === 1 ? 220 : (j === 0 ? 128 : 312),
})));
function pipeNodeColor(n) {
  if (n.key) {
    const a = AGENTS.find(x => x.key === n.key);
    return '#' + a.color.toString(16).padStart(6, '0');
  }
  return n.label === 'Human' ? '#e8a13c' : '#98a2b3';
}
function renderPipelinePanel() {
  const el = document.getElementById('pipe-canvas');
  if (!el) return;
  const W = 1240, H = 440, nodeW = 118;
  let edges = '';
  for (let i = 0; i < PIPE_LAYOUT.length - 1; i++)
    for (const a of PIPE_LAYOUT[i]) for (const b of PIPE_LAYOUT[i + 1]) {
      const x1 = a.x + nodeW / 2, x2 = b.x - nodeW / 2;
      edges += `<path d="M ${x1} ${a.y} C ${x1 + 34} ${a.y}, ${x2 - 34} ${b.y}, ${x2 - 7} ${b.y}"
        fill="none" stroke="rgba(240,163,94,.75)" stroke-width="2.5"/>
        <path d="M ${x2} ${b.y} l -10 -5 v 10 z" fill="rgba(240,163,94,.9)"/>
        <circle cx="${x1}" cy="${a.y}" r="4" fill="#f0a35e"/>
        <circle cx="${x2}" cy="${b.y}" r="4" fill="#f0a35e"/>`;
    }
  // loop REVISI: Galih QA (kolom 6) kembali ke Dewi (kolom 3), jalur bawah putus-putus
  const qa = PIPE_LAYOUT[6][0], dewi = PIPE_LAYOUT[3][0];
  edges += `<path d="M ${qa.x} ${qa.y + 52} C ${qa.x} 408, ${dewi.x} 408, ${dewi.x} ${dewi.y + 58}"
    fill="none" stroke="rgba(240,163,94,.65)" stroke-width="2.5" stroke-dasharray="7 6"/>
    <path d="M ${dewi.x} ${dewi.y + 50} l -6 11 h 12 z" fill="rgba(240,163,94,.9)"/>`;
  const nodes = PIPE_LAYOUT.flat().map(n => {
    const st = n.key ? agentState[n.key].status : null;
    const stHex = st ? '#' + STATUS_COLORS[st].toString(16).padStart(6, '0') : '#e8a13c';
    const badge = st ? STATUS_LABEL[st].toUpperCase() : (n.label === 'Human' ? 'GERBANG' : 'BRIEF');
    const col = pipeNodeColor(n);
    return `<div class="pipe-node ${n.label === 'Human' ? 'gate' : ''}"
        style="left:${n.x}px;top:${n.y}px;border-color:${st && st !== 'idle' ? stHex : ''}">
      <div class="pn-top"><span class="pn-icon" style="background:${col}">${n.icon}</span>
      <span class="pn-name">${n.label}</span></div>
      <div class="pn-sub">${n.sub}</div>
      <span class="pn-badge" style="background:${stHex}">${badge}</span>
    </div>`;
  }).join('');
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${edges}</svg>${nodes}
    <div class="pipe-loop-label" style="left:${(qa.x + dewi.x) / 2}px;top:408px">REVISI QA</div>`;
}
renderPipelinePanel();

// ---------- panel Aktivitas: log perubahan status nyata ----------
const activityLog = [];
function logActivity(agent, from, to, task) {
  const now = new Date();
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map(n => String(n).padStart(2, '0')).join(':');
  activityLog.unshift({ time, text:
    `${agent.name} (${agent.role}): ${STATUS_LABEL[from]} → ${STATUS_LABEL[to]}` +
    (task ? ` — ${task}` : '') });
  if (activityLog.length > 80) activityLog.pop();
  renderActivityLog();
}
function renderActivityLog() {
  const el = document.getElementById('log-list');
  if (!el) return;
  el.innerHTML = activityLog.length
    ? activityLog.map(e => `<div class="log-item"><span class="log-time">${e.time}</span>
        <span>${escHtml(e.text)}</span></div>`).join('')
    : '<div class="log-empty">Belum ada perubahan status. Semua agent idle — ' +
      'status berubah lewat API livingWorld atau tombol contoh demo terlabel.</div>';
}
renderActivityLog();

// ---------- sheet + rel ikon / nav mobile ----------
const SHEETS = { pipeline: 'sheet-pipeline', aktivitas: 'sheet-aktivitas', pengaturan: 'sheet-pengaturan' };
let openSheetName = null;
function setRailActive() {
  document.querySelectorAll('[data-rail]').forEach(b => {
    const k = b.dataset.rail;
    const on = k === openSheetName ||
      (k === 'agent' && (document.body.classList.contains('agent-open') ||
        (document.body.classList.contains('interior-mode') &&
         !document.body.classList.contains('agent-hidden'))));
    b.classList.toggle('active', !!on);
  });
}
function openSheet(name) {
  openSheetName = name;
  for (const k in SHEETS)
    document.getElementById(SHEETS[k]).classList.toggle('open', k === name);
  document.getElementById('sheet-backdrop').classList.toggle('open', !!name);
  if (name === 'pipeline') renderPipelinePanel();
  if (name === 'aktivitas') renderActivityLog();
  setRailActive();
}
function toggleAgentPanel() {
  const body = document.body;
  if (body.classList.contains('interior-mode')) {
    body.classList.toggle('agent-hidden');
  } else {
    body.classList.toggle('agent-open');
    body.classList.remove('agent-hidden');
  }
  setRailActive();
}
document.querySelectorAll('[data-rail]').forEach(b =>
  b.addEventListener('click', () => {
    const k = b.dataset.rail;
    if (k === 'gedung') { openSheet(null); setView('gedung'); }
    else if (k === 'agent') { openSheet(null); toggleAgentPanel(); }
    else openSheet(openSheetName === k ? null : k);
  }));
document.querySelectorAll('[data-close]').forEach(b =>
  b.addEventListener('click', () => openSheet(null)));
document.getElementById('sheet-backdrop')
  .addEventListener('click', () => openSheet(null));
addEventListener('keydown', e => { if (e.key === 'Escape') openSheet(null); });
window.__openSheet = openSheet;
// panel agent ikut menyala di rel saat masuk/keluar L1
new MutationObserver(setRailActive)
  .observe(document.body, { attributes: true, attributeFilter: ['class'] });

// ---------- pengaturan: kualitas render + reset (berfungsi nyata) ----------
const qualitySelect = document.getElementById('quality-select');
if (qualitySelect) {
  qualitySelect.value = 'auto';
  qualitySelect.addEventListener('change', () => {
    if (qualitySelect.value === 'auto') { adaptiveQuality = true; return; }
    adaptiveQuality = false;
    renderer.setPixelRatio(Math.min(parseFloat(qualitySelect.value), devicePixelRatio || 1));
    resize();
  });
}
const timeSelect = document.getElementById('time-select');
if (timeSelect) timeSelect.addEventListener('change', () => setTimeMode(timeSelect.value));
const settingsReset = document.getElementById('settings-reset');
if (settingsReset) settingsReset.addEventListener('click', () =>
  setTeamStatus(AGENTS.map(a => ({ key: a.key, status: 'idle', task: '' }))));

let frozen = false;
window.__freeze = () => { frozen = true; };

// ---------- loop & resize ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- optimasi: gabung geometri statis per material ----------
// Audit 2026-12-15: 4.373 mesh -> 6.749 draw call/frame (termasuk shadow pass),
// 890rb segitiga, 2.836 caster. Semua mesh statis digabung per material+flag
// bayangan; objek bergerak/ber-toggle dikecualikan. Fasad tiap lantai digabung
// terpisah di grupnya agar setInteriorFloor tetap bisa menyembunyikannya.
function mergeStatic() {
  const dynamic = new Set();
  const mark = o => { if (o) dynamic.add(o); };
  mark(sky); mark(futsalBall); mark(cafeMug); mark(parkBarrier); mark(liftCabin);
  for (const v of traffic) {
    mark(v.obj);
    for (const w of v.obj.userData.wheels || []) mark(w);
    for (const leaves of v.obj.userData.busDoors || []) for (const leaf of leaves) mark(leaf.m);
  }
  for (const h of HALTES) for (const p of h.passengers) mark(p.obj);
  for (const key in agentState) {
    const s = agentState[key];
    mark(s.avatar); mark(s.sprite); if (s.out) mark(s.out.rig);
  }
  for (const d of animatedDoors) for (const leaf of d.leaves) mark(leaf.m);
  for (const leaves of liftShaftDoors) for (const leaf of leaves) mark(leaf.m);
  for (const d of gardenAnim.droplets) mark(d);
  for (const r of gardenAnim.ripples) mark(r);
  const isDynamic = (o, root) => {
    for (let n = o; n && n !== root; n = n.parent) if (dynamic.has(n)) return true;
    return false;
  };
  scene.updateMatrixWorld(true);
  let mergedMeshes = 0, mergedGroups = 0;
  const mergeInto = (root, excludeFront) => {
    const buckets = new Map();
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const found = [];
    root.traverse(o => { if (o.isMesh) found.push(o); });
    for (const o of found) {
      if (isDynamic(o, root) || Array.isArray(o.material) || o.isSkinnedMesh) continue;
      if (excludeFront && frontGroups.some(g => { for (let n = o; n; n = n.parent) if (n === g) return true; return false; })) continue;
      const geo = o.geometry;
      if (!geo.attributes.position || !geo.attributes.normal) continue;
      // benda sangat kecil tidak perlu cast shadow (hemat shadow pass)
      geo.computeBoundingSphere();
      const r = geo.boundingSphere.radius *
        Math.max(o.matrixWorld.elements[0], o.matrixWorld.elements[5], o.matrixWorld.elements[10]);
      const cast = o.castShadow && Math.abs(r) > 0.32;
      const sig = Object.keys(geo.attributes).sort().join(',') + (geo.index ? '|i' : '|n');
      // zona lantai interior: saat POV di dalam satu lantai, interior lantai
      // lain disembunyikan (tertutup slab) — hemat segitiga/draw call
      let zone = '';
      if (root === scene) {
        geo.computeBoundingBox();
        const bb = geo.boundingBox.clone().applyMatrix4(o.matrixWorld);
        const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
        if (cx > -32 && cx < 16 && cz > -34 && cz < -6 && bb.max.y - bb.min.y < FH * 0.92) {
          const f = Math.floor(((bb.min.y + bb.max.y) / 2) / FH);
          if (f >= 0 && f < FLOORS && bb.min.y >= f * FH - 0.6 && bb.max.y <= (f + 1) * FH + 0.6)
            zone = 'L' + f;
        }
      }
      const key = `${zone}|${o.material.uuid}|${cast ? 1 : 0}${o.receiveShadow ? 1 : 0}|${sig}`;
      if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast, recv: o.receiveShadow, zone, geos: [], src: [] });
      const b = buckets.get(key);
      const g = geo.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      b.geos.push(g); b.src.push(o);
    }
    for (const b of buckets.values()) {
      if (b.geos.length < 2) {
        if (b.zone && b.src[0]) { b.src[0].userData.zone = b.zone; interiorZoneMeshes.push(b.src[0]); }
        continue;
      }
      const merged = mergeGeometries(b.geos, false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, b.mat);
      if (b.zone) { mesh.userData.zone = b.zone; interiorZoneMeshes.push(mesh); }
      mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
      mesh.frustumCulled = false;   // bounding mencakup area luas; 1 call saja
      root.add(mesh);
      for (const o of b.src) { o.parent.remove(o); mergedMeshes++; }
      mergedGroups++;
    }
  };
  mergeInto(scene, true);
  for (const g of frontGroups) mergeInto(g, false);
  for (const v of traffic) mergeInto(v.obj, false);   // badan kendaraan, roda/pintu tetap
  return { mergedMeshes, mergedGroups };
}
const mergeStats = mergeStatic();
window.__perfStats = () => {
  let meshes = 0, casters = 0, lights = 0;
  scene.traverse(o => { if (o.isMesh) { meshes++; if (o.castShadow) casters++; } if (o.isLight) lights++; });
  return { meshes, casters, lights, ...mergeStats,
    calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    pixelRatio: renderer.getPixelRatio() };
};

const clock = new THREE.Clock();
let camRoll = 0;   // roll gait saat ini, diterapkan setelah controls.update()
let frames = 0;
let fpsFrames = 0, fpsTime = 0;   // meter FPS pengaturan
// kualitas adaptif: pixel ratio turun saat frame berat, naik lagi saat ringan
// (pilihan manual di Pengaturan mematikan adaptasi ini)
let adaptiveQuality = true;
let frameEma = 16, qualityCooldown = 0;
const PR_STEPS = [1, 1.25, 1.5, 1.75, 2];
function adaptQuality(rawDt) {
  if (!adaptiveQuality) return;
  frameEma = frameEma * 0.95 + Math.min(rawDt * 1000, 100) * 0.05;
  if (--qualityCooldown > 0) return;
  const cur = renderer.getPixelRatio();
  const cap = Math.min(devicePixelRatio || 1, 2);
  let next = cur;
  if (frameEma > 26) next = [...PR_STEPS].reverse().find(s => s < cur - 0.01) ?? cur;
  else if (frameEma < 12.5) next = PR_STEPS.find(s => s > cur + 0.01 && s <= cap) ?? cur;
  if (next !== cur) {
    renderer.setPixelRatio(next);
    resize();
    qualityCooldown = 180;   // beri waktu stabil sebelum ubah lagi
  }
}
const _tgt = new THREE.Vector3(), _want = new THREE.Vector3(), _wp = new THREE.Vector3();
function tick() {
  requestAnimationFrame(tick);
  const rawDt = clock.getDelta();
  adaptQuality(rawDt);
  // shadow terjadwal: tiap 2 frame (tiap frame saat matahari bergerak/blend waktu)
  if (frames % 2 === 0 || timeState.blend) renderer.shadowMap.needsUpdate = true;
  const dt = Math.min(rawDt, 0.05);
  if (!frozen) { updateTraffic(dt); updateGarden(dt); updateOutdoor(dt); }
  updateTimeMode(Math.min(rawDt, 0.25));
  updateJourney(rawDt);
  if (camAnim) {
    camAnim.t += Math.min(rawDt, 0.1) * animSpeed;
    const anim = camAnim;
    const info = anim.sample(Math.min(anim.t, anim.dur), camera.position, _tgt);
    camRoll = info.roll || 0;
    // smoothing arah pandang + cap kecepatan sudut (anti snap)
    const want = _want.copy(_tgt).sub(camera.position);
    const dist = Math.max(4, want.length());
    want.normalize();
    const ang = anim.dir.angleTo(want);
    const maxStep = THREE.MathUtils.degToRad(70) * Math.min(rawDt, 0.1) * animSpeed;
    const k = 1 - Math.exp(-Math.min(rawDt, 0.1) * animSpeed * 2.1);
    let step = Math.min(ang * k, maxStep);
    if (ang > 1e-5) anim.dir.lerp(want, Math.min(1, step / ang)).normalize();
    controls.target.copy(camera.position).addScaledVector(anim.dir, dist);
    const ft = Math.min(1, anim.t / anim.dur);
    const fe = ft * ft * (3 - 2 * ft);                    // FOV gradual terease
    // FOV manusiawi: basis tujuan (68 jalan / 50 fokus agent / 46 eksterior)
    // + sedikit melebar saat badan bergerak, menyempit lagi saat berhenti
    camera.fov = anim.fromF + (anim.toF - anim.fromF) * fe + (info.walk || 0) * 3.5;
    camera.near = (info.walk || 0) > 0.05 ? 0.08 : (interiorFloor !== null ? 0.1 : 0.5);
    camera.updateProjectionMatrix();
    if (window.__routeLog) window.__routeLog.push(
      camera.position.toArray().map(n => Math.round(n * 10) / 10));
    const roomFloor = insideRoom()
      ? Math.max(0, Math.min(3, Math.floor(camera.position.y / FH))) : null;
    if (roomFloor !== interiorFloor) setInteriorFloor(roomFloor);
    if (anim.t >= anim.dur) {
      anim.sample(anim.dur, camera.position, _tgt);
      controls.target.copy(anim.destTgt);
      const done = anim.onDone; camAnim = null;
      if (done) done();
    }
  }
  // pintu geser otomatis: terbuka saat kamera POV mendekat, menutup setelah lewat
  for (const door of animatedDoors) {
    // pintu utama juga terbuka untuk agent idle yang keluar/masuk gedung
    const agentNear = AGENTS.some(a => {
      const o = agentState[a.key].out;
      return o && o.state !== 'desk' && o.rig.position.distanceTo(door.center) < 8;
    });
    // penumpang bus yang jalan masuk/keluar gedung juga membuka pintu utama
    const paxNear = HALTES[0].passengers.some(p =>
      p.obj.position.distanceTo(door.center) < 8);
    const near = camera.position.distanceTo(door.center) < 14 || agentNear || paxNear;
    door.amount += ((near ? 1 : 0) - door.amount) * Math.min(1, rawDt * 4.6);
    const k = door.amount * door.amount * (3 - 2 * door.amount);
    for (const leaf of door.leaves)
      leaf.m.position[leaf.axis] = leaf.closed + (leaf.open - leaf.closed) * k;
  }
  controls.update();
  if (!camAnim) camRoll *= Math.max(0, 1 - rawDt * 5);  // roll reda saat diam
  if (Math.abs(camRoll) > 1e-5) camera.rotateZ(camRoll);   // miring badan mengikuti sway
  if (interiorFloor !== null && !camAnim) {
    // jaga kamera + target orbit tetap di dalam ruangan lantai yang dimasuki
    const y0 = interiorFloor * FH;
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, -30.5, 14.5);
    camera.position.y = THREE.MathUtils.clamp(camera.position.y, y0 + 0.7, y0 + 6.45);
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, -32.5, -6.7);
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -29, 13);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, y0 + 0.6, y0 + 5.8);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -32, -8);
  }
  for (const key in agentState) {
    const st = agentState[key];
    if (!st.sprite) continue;
    st.sprite.getWorldPosition(_wp);
    const d = camera.position.distanceTo(_wp);
    st.sprite.material.opacity = d < 7 ? 0.25 : d > 55 ? Math.max(0, 0.95 - (d - 55) / 45) : 0.95;
  }
  renderer.render(scene, camera);
  if (++frames === 5) window.__ready = true;
  fpsFrames++; fpsTime += rawDt;
  if (fpsTime >= 0.5) {
    const fpsEl = document.getElementById('fps-num');
    if (fpsEl) fpsEl.textContent = Math.round(fpsFrames / fpsTime);
    fpsFrames = 0; fpsTime = 0;
  }
}
tick();
