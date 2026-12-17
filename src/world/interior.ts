import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 1819-1994), perilaku dipertahankan. */
export function buildInterior(ctx: WorldContext) {
  const { M, box, cyl, signTexture, rnd, office, BW, BD, FH, STAIR_DOOR_Z, mullMat, trunkMat, leafCols } = ctx;
// ---------- interior L1: kantor creative agency ----------
// koordinat lokal office: x -24..24, z -14 (belakang) .. +14 (fasad/pintu masuk)
const interior = new THREE.Group(); office.add(interior);
function woodTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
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
// karpet area kerja: panel segmen 4x2 dengan celah nat + bingkai tepi
const rug = new THREE.Group(); rug.position.set(3, 0, -1.7); interior.add(rug);
for (let ix = 0; ix < 4; ix++) for (let iz = 0; iz < 2; iz++) {
  const seg = box(6.82, 0.07, 6.32,
    M((ix + iz) % 2 ? 0xc3d9e6 : 0xcfe0ea, { roughness: 1 }),
    -10.5 + ix * 7, 0.27, -3.25 + iz * 6.5, rug);
  seg.castShadow = false;
}
for (const sz of [-1, 1]) box(28.1, 0.09, 0.32, M(0x9fb8c8, { roughness: 1 }), 0, 0.28, sz * 6.58, rug).castShadow = false;
for (const sx of [-1, 1]) box(0.32, 0.09, 13.1, M(0x9fb8c8, { roughness: 1 }), sx * 14.05, 0.28, 0, rug).castShadow = false;
box(28, 0.09, 0.5, M(0xff8a3d, { roughness: 1 }), 3, 0.28, 4.9, interior).castShadow = false; // strip oranye tepi depan karpet
// plafon terang off-white + panel akustik + strip lampu + balok kayu muda.
// Seluruh rakitan diturunkan 0,38 di bawah slab L2 (dasar slab FH-0,36) agar
// plafon terang + panel terlihat dari dalam, bukan tertutup slab tan.
const CEIL_DY = -0.38;
box(BW - 1.2, 0.18, BD - 1.2, new THREE.MeshBasicMaterial({ color: 0xf6ecd8 }), 0, FH - 0.09 + CEIL_DY, 0, interior).castShadow = false;
const acousticMats = [0xe7dbc2, 0xd9e2d0, 0xefe3cb].map(c => new THREE.MeshBasicMaterial({ color: c }));
for (let ix = 0; ix < 8; ix++) for (let iz = 0; iz < 4; iz++) {
  if ((ix + iz) % 3 === 2) continue; // celah ritmis, tidak penuh sesak
  box(4.7, 0.09, 4.6, acousticMats[(ix + iz) % 3], -20.4 + ix * 5.85, FH - 0.23 + CEIL_DY, -9.8 + iz * 6.4, interior).castShadow = false;
}
const stripLightMat = new THREE.MeshBasicMaterial({ color: 0xfff6de });
for (const bz of [-7.6, 2.2, 10.6]) {
  box(41, 0.1, 0.5, stripLightMat, 0, FH - 0.44 + CEIL_DY, bz, interior).castShadow = false;
  box(41, 0.16, 0.55, new THREE.MeshBasicMaterial({ color: 0xcbb691 }), 0, FH - 0.24 + CEIL_DY, bz, interior).castShadow = false;
}
for (const bz of [-10.5, -4.5, 1.5, 7.5, 12])
  box(BW - 1.4, 0.26, 0.38, new THREE.MeshBasicMaterial({ color: 0xb99068 }), 0, FH - 0.3 + CEIL_DY, bz, interior).castShadow = false;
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
plantIn(-21.5, 12, 1.45);   // sudut studio (21,5,12) dikosongkan: meja props/green screen
plantIn(-21.8, -11.5, 1.2); plantIn(21.8, -11.5, 1.2);
plantIn(-14.5, 12.3, 0.85);   // di antara resepsionis & meeting, tidak menghalangi pintu/kamera
// ---------- helper furnitur bersama (dipakai L1-L4, layout meniru space) ----------
const glassInMat = M(0xbfe3f5, { roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.28, depthWrite: false });
function glassWall(parent, x, z, len, ry, h = 5.9) {
  const g = new THREE.Group(); g.position.set(x, 0.24, z); g.rotation.y = ry; parent.add(g);
  const pane = box(len, h, 0.12, glassInMat, 0, h / 2, 0, g); pane.castShadow = false;
  box(len, 0.22, 0.2, mullMat, 0, h + 0.05, 0, g);
  box(len, 0.16, 0.18, mullMat, 0, 0.08, 0, g);
  for (const dx of [-len / 2, 0, len / 2]) box(0.2, h, 0.2, mullMat, dx, h / 2, 0, g);
  return g;
}
function sofaUnit(parent, x, z, ry, w, color) {
  // sofa standar space: dudukan + 2 bantalan krem, sandaran belakang (-z lokal), lengan samping
  const g = new THREE.Group(); g.position.set(x, 0.24, z); g.rotation.y = ry; parent.add(g);
  const mat = M(color, { roughness: 0.95 });
  box(w, 1.0, 2.2, mat, 0, 0.82, 0, g);
  box(w, 1.65, 0.6, mat, 0, 1.5, -1.05, g);
  for (const dx of [-w / 2 - 0.32, w / 2 + 0.32]) box(0.7, 1.5, 2.7, mat, dx, 1.1, -0.1, g);
  for (const dx of [-w / 4, w / 4]) box(w / 2 - 0.25, 0.4, 1.85, M(0xf7f0df, { roughness: 0.95 }), dx, 1.45, 0.08, g);
  // kaki kayu di 4 sudut (dudukan tidak melayang di atas lantai)
  for (const dx of [-w / 2 - 0.25, w / 2 + 0.25]) for (const dz of [-1.05, 0.95])
    cyl(0.09, 0.12, 0.36, M(0x5a4230, { roughness: 0.8 }), dx, 0.18, dz, g);
  box(w + 0.9, 0.14, 2.3, M(0x4a3828, { roughness: 0.85 }), 0, 0.3, -0.05, g).castShadow = false; // plint bayang
  return g;
}
function simpleChair(parent, x, z, ry, color) {
  const g = new THREE.Group(); g.position.set(x, 0.24, z); g.rotation.y = ry; parent.add(g);
  const mat = M(color, { roughness: 0.92 });
  box(1.15, 0.18, 1.15, mat, 0, 0.95, 0, g);
  const back = box(1.15, 1.35, 0.16, mat, 0, 1.75, 0.56, g); back.rotation.x = 0.1;
  // headrest bantalan di atas sandaran, ditopang 2 tiang pendek
  for (const dx of [-0.3, 0.3]) cyl(0.045, 0.045, 0.42, mullMat, dx, 2.58, 0.66, g).castShadow = false;
  const head = box(0.78, 0.42, 0.18, mat, 0, 2.88, 0.68, g); head.rotation.x = 0.1;
  cyl(0.09, 0.09, 0.88, mullMat, 0, 0.48, 0, g);
  cyl(0.52, 0.58, 0.09, mullMat, 0, 0.06, 0, g);
  return g;
}
function analyticsTexture() {
  // Layar command center: header, kartu status pipeline, grafik batang +
  // garis tren, dan daftar tahap — tanpa angka bisnis karangan (label saja).
  const c = document.createElement('canvas'); c.width = 1536; c.height = 640;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 640);
  grad.addColorStop(0, '#1b2a3a'); grad.addColorStop(1, '#101a26');
  g.fillStyle = grad; g.fillRect(0, 0, 1536, 640);
  g.fillStyle = '#e8730c'; g.fillRect(0, 0, 1536, 10);
  g.textAlign = 'left';
  g.fillStyle = '#f5efe2'; g.font = '800 58px "Segoe UI", system-ui, sans-serif';
  g.fillText('ANALYTICS · COMMAND CENTER', 56, 92);
  g.fillStyle = '#9fb2bf'; g.font = '600 30px "Segoe UI", system-ui, sans-serif';
  g.fillText('Pipeline Konten — status tahap produksi', 58, 140);
  g.fillStyle = '#2ea88a'; g.beginPath(); g.arc(1420, 74, 16, 0, 7); g.fill();
  g.fillStyle = '#f5efe2'; g.font = '700 30px "Segoe UI", system-ui, sans-serif';
  g.fillText('LIVE', 1352, 86);
  // kartu tahap pipeline
  const stages = [
    ['Research', '#2ea88a'], ['Ideation', '#8b5cf6'], ['Script', '#f2b134'],
    ['Visual', '#e85d9e'], ['QA', '#d64545'], ['Approval', '#e8730c'],
  ];
  stages.forEach(([label, col], i) => {
    const x = 56 + i * 242;
    g.fillStyle = 'rgba(245,239,226,.07)';
    g.beginPath(); g.roundRect(x, 176, 218, 108, 18); g.fill();
    g.fillStyle = col; g.beginPath(); g.arc(x + 34, 212, 13, 0, 7); g.fill();
    g.fillStyle = '#f5efe2'; g.font = '700 32px "Segoe UI", system-ui, sans-serif';
    g.fillText(label, x + 60, 224);
    g.fillStyle = 'rgba(245,239,226,.45)';
    g.fillRect(x + 28, 248, 150 - (i % 3) * 34, 12);
  });
  // panel grafik batang + garis tren
  g.fillStyle = 'rgba(245,239,226,.05)';
  g.beginPath(); g.roundRect(56, 322, 930, 262, 20); g.fill();
  const cols = ['#2ea88a', '#f2b134', '#e85d9e', '#2f7fd0', '#5da85f', '#8b5cf6', '#ef4444'];
  const tops: number[] = [];
  for (let i = 0; i < 7; i++) {
    const h = 74 + ((i * 53) % 132);
    const x = 116 + i * 124, y = 548 - h;
    tops.push(y);
    g.fillStyle = cols[i];
    g.beginPath(); g.roundRect(x, y, 72, h, 10); g.fill();
  }
  g.strokeStyle = '#ffe3c2'; g.lineWidth = 6; g.lineJoin = 'round';
  g.beginPath();
  tops.forEach((y, i) => {
    const x = 152 + i * 124;
    if (i === 0) g.moveTo(x, y - 18); else g.lineTo(x, y - 18);
  });
  g.stroke();
  g.fillStyle = '#ffe3c2';
  tops.forEach((y, i) => { g.beginPath(); g.arc(152 + i * 124, y - 18, 9, 0, 7); g.fill(); });
  g.strokeStyle = 'rgba(245,239,226,.4)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(92, 548); g.lineTo(950, 548); g.stroke();
  // panel kanan: daftar cek QA / approval
  g.fillStyle = 'rgba(245,239,226,.05)';
  g.beginPath(); g.roundRect(1022, 322, 458, 262, 20); g.fill();
  g.fillStyle = '#f5efe2'; g.font = '700 34px "Segoe UI", system-ui, sans-serif';
  g.fillText('Gerbang kualitas', 1058, 380);
  const rows = [['QA fakta & brand', '#2ea88a'], ['Hak cipta aset', '#f2b134'],
    ['Human Approval', '#e8730c'], ['Jadwal publish', '#2f7fd0']];
  rows.forEach(([label, col], i) => {
    const y = 424 + i * 44;
    g.fillStyle = col; g.beginPath(); g.arc(1078, y - 10, 11, 0, 7); g.fill();
    g.fillStyle = '#dbe6ee'; g.font = '600 30px "Segoe UI", system-ui, sans-serif';
    g.fillText(label, 1108, y);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const analyticsTex = analyticsTexture();
function analyticsScreen(parent, x, y, z, w, h, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  box(w + 0.35, h + 0.35, 0.18, mullMat, 0, 0, -0.08, g).castShadow = false;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: analyticsTex }));
  scr.position.z = 0.06; g.add(scr); return g;
}
function signBoard(parent, text, x, y, z, w, h, ry = 0, opts = {}) {
  // papan berbingkai: backing gelap + rel bingkai di belakang muka teks,
  // jadi sign tidak terbaca sebagai plane melayang
  const tex = signTexture(text, { w: 1600, h: Math.round(1600 * h / w), font: 150, spacing: 16, ...opts });
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  box(w + 0.22, h + 0.22, 0.12, mullMat, 0, 0, -0.08, g).castShadow = false;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex }));
  m.position.z = 0.0; g.add(m);
  for (const sy of [-1, 1]) box(w + 0.3, 0.12, 0.16, mullMat, 0, sy * (h / 2 + 0.08), -0.05, g).castShadow = false;
  for (const sx of [-1, 1]) box(0.12, h + 0.3, 0.16, mullMat, sx * (w / 2 + 0.08), 0, -0.05, g).castShadow = false;
  return g;
}
function bookShelf(parent, x, z, ry, w, levels, perLevel, hgt = 3.8) {
  const g = new THREE.Group(); g.position.set(x, 0.24, z); g.rotation.y = ry; parent.add(g);
  box(w, hgt, 0.55, M(0x8a6844, { roughness: 0.85 }), 0, hgt / 2, -0.22, g);
  const bookCols = [0xd64545, 0x2f7fd0, 0xf2b134, 0x5da85f, 0xe85d9e, 0x8b5cf6];
  for (let r = 0; r < levels; r++) {
    const yBase = 0.35 + r * (hgt - 0.5) / levels;
    box(w - 0.25, 0.12, 0.75, M(0xa87f52, { roughness: 0.85 }), 0, yBase, 0.05, g);
    for (let i = 0; i < perLevel; i++) {
      if (rnd() < 0.06) continue;
      const bw2 = (w - 0.7) / perLevel;
      box(bw2 * 0.72, 0.62 + rnd() * 0.22, 0.48,
        M(bookCols[(i + r * 3) % 6], { roughness: 0.9 }),
        -w / 2 + 0.45 + i * bw2 + bw2 / 2, yBase + 0.45, 0.08, g).castShadow = false;
    }
  }
  return g;
}
function counterUnit(parent, x, z, ry, w, topColor) {
  const g = new THREE.Group(); g.position.set(x, 0.24, z); g.rotation.y = ry; parent.add(g);
  box(w, 1.65, 1.5, M(0x22303a, { roughness: 0.6 }), 0, 0.83, 0, g);
  box(w + 0.3, 0.2, 1.8, M(topColor, { roughness: 0.55 }), 0, 1.76, 0, g);
  return g;
}
function coffeeTable(parent, x, z, w = 4.4) {
  const g = new THREE.Group(); g.position.set(x, 0.24, z); parent.add(g);
  box(w, 0.2, 2.0, M(0x8a6844, { roughness: 0.7 }), 0, 0.82, 0, g);
  for (const dx of [-w / 2 + 0.4, w / 2 - 0.4]) box(0.28, 0.75, 1.6, mullMat, dx, 0.38, 0, g);
  return g;
}
// ---------- L1 sama seperti space: ruang kaca Orchestrator kiri-belakang ----------
glassWall(interior, -13.2, -7.7, 8.6, Math.PI / 2);
glassWall(interior, -21.3, -3.4, 3.4, 0);
glassWall(interior, -14.7, -3.4, 3.4, 0);
box(3.4, 0.5, 0.24, mullMat, -18, 6.05, -3.4, interior); // ambang gelap di atas bukaan pintu
{
  // meja meeting ruang Orka menempel dinding barat (diputar 90°): koridor
  // pintu ruang kaca x -19,6..-16,4 menuju meja Orka bebas furnitur
  const meet = new THREE.Group(); meet.position.set(-21.9, 0.24, -6.4);
  meet.rotation.y = Math.PI / 2; interior.add(meet);
  box(4.6, 0.22, 2.3, M(0x8a6844, { roughness: 0.7 }), 0, 1.42, 0, meet);
  for (const dx of [-1.9, 1.9]) box(0.32, 1.35, 1.9, mullMat, dx, 0.68, 0, meet);
  simpleChair(interior, -20.2, -5.2, Math.PI / 2, 0x22303a);
  simpleChair(interior, -20.2, -7.6, Math.PI / 2, 0x22303a);
}
sofaUnit(interior, -20.2, -11.2, 0, 4.6, 0x22303a);
plantIn(-14.1, -11.9, 1.1);
// ---------- studio produksi kanan-depan (green screen) ----------
// Zona bebas lobi lift: koridor pintu lift (x 12..24, z 4,6..9,0) dan titik
// tunggu (18,2, 6,9) bebas furnitur; studio dimampatkan ke sisi selatan
// (z>=9,2) menghadap green screen di fasad.
box(10.2, 0.08, 4.6, M(0x2b3944, { roughness: 1 }), 17.6, 0.27, 11.3, interior).castShadow = false;
{
  const gs = box(8.6, 4.9, 0.22, M(0x1fae54, { roughness: 0.9, emissive: 0x0d6e33, emissiveIntensity: 0.35 }), 17.4, 2.7, 12.5, interior);
  gs.castShadow = false;
  const slope = box(8.6, 0.1, 2.6, M(0x27c463, { roughness: 0.95 }), 17.4, 0.42, 11.1, interior);
  slope.rotation.x = 0.22; slope.castShadow = false;
  // sign studio menempel fasad di atas green screen + bracket ke mullion
  signBoard(interior, '● STUDIO PRODUKSI', 17.4, 5.95, 13.55, 7.6, 1.05, Math.PI);
  for (const dx of [-3.2, 3.2]) box(0.16, 0.16, 0.75, mullMat, 17.4 + dx, 5.95, 13.85, interior).castShadow = false;
  // kamera tripod menghadap green screen (selatan koridor lift)
  const cam = new THREE.Group(); cam.position.set(17.4, 0.24, 9.7); interior.add(cam);
  box(1.15, 0.85, 1.7, M(0x22303a, { roughness: 0.5 }), 0, 2.6, 0, cam);
  cyl(0.34, 0.42, 0.8, M(0x11181f, { roughness: 0.35 }), 0, 2.6, 1.15, cam).rotation.x = Math.PI / 2;
  const rec = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8),
    M(0xff3b30, { emissive: 0xff3b30, emissiveIntensity: 2.2 }));
  rec.position.set(0.45, 3.15, 0.4); cam.add(rec);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + 0.5;
    const leg = cyl(0.055, 0.055, 2.6, mullMat, Math.cos(a) * 0.75, 1.1, Math.sin(a) * 0.75, cam);
    leg.rotation.z = Math.cos(a) * 0.5; leg.rotation.x = -Math.sin(a) * 0.5;
  }
  // ring light + softbox
  const ringLight = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.11, 10, 36),
    M(0xffffff, { emissive: 0xfff3d6, emissiveIntensity: 1.8 }));
  ringLight.position.set(14.6, 3.1, 10.1); ringLight.rotation.y = 0.5; interior.add(ringLight);
  cyl(0.05, 0.05, 2.4, mullMat, 14.6, 1.35, 10.1, interior);
  const soft = box(1.9, 2.4, 0.5, M(0xf7ecd2, { emissive: 0xffe2ae, emissiveIntensity: 0.85 }), 20.4, 3.3, 10.0, interior);
  soft.rotation.y = -0.55; soft.rotation.x = 0.18;
  cyl(0.05, 0.05, 2.3, mullMat, 20.4, 1.3, 10.0, interior);
  // meja props menempel dinding timur segmen depan + kotak kamera
  box(1.7, 0.2, 4.4, M(0x8a6844, { roughness: 0.7 }), 22.35, 1.5, 11.2, interior);
  for (const dz of [-1.9, 1.9]) box(1.4, 1.42, 0.3, mullMat, 22.35, 0.72, 11.2 + dz, interior);
  [0x22303a, 0xd64545, 0x2f7fd0, 0xf2b134].forEach((c, i) =>
    box(0.85, 0.7, 0.85, M(c, { roughness: 0.6 }), 22.35, 1.98, 9.8 + i * 0.95, interior));
}
// ---------- lounge kiri-depan: sofa oranye/teal berhadapan ----------
box(11.6, 0.08, 8.2, M(0xffe3c2, { roughness: 1 }), -16.2, 0.27, 9.3, interior).castShadow = false;
for (const dx of [-3.87, 0, 3.87])
  box(0.14, 0.1, 8.2, M(0xe8c9a0, { roughness: 1 }), -16.2 + dx, 0.28, 9.3, interior).castShadow = false;
box(11.6, 0.1, 0.14, M(0xe8c9a0, { roughness: 1 }), -16.2, 0.28, 9.3, interior).castShadow = false;
sofaUnit(interior, -16.4, 7.3, 0, 6.2, 0xff8a3d);
sofaUnit(interior, -16.4, 11.6, Math.PI, 6.2, 0x2ea88a);
coffeeTable(interior, -16.4, 9.5);
cyl(0.17, 0.14, 0.42, M(0xffffff, { roughness: 0.5 }), -17.3, 1.32, 9.5, interior);
cyl(0.17, 0.14, 0.42, M(0xe85d9e, { roughness: 0.5 }), -15.6, 1.32, 9.5, interior);
plantIn(-10.7, 12.3, 1.25);   // tanaman sudut lounge (dulu dobel dgn -21,5,12)
// ---------- pantry kanan-belakang + 3 bangku bar ----------
counterUnit(interior, 17.6, -12.4, 0, 8.4, 0xf2b134);
box(1.3, 1.5, 1.1, M(0x22303a, { roughness: 0.45 }), 20.9, 2.62, -12.4, interior); // mesin kopi
cyl(0.17, 0.14, 0.42, M(0xffffff, { roughness: 0.5 }), 19.6, 2.08, -12.3, interior);
for (const sx of [15.2, 17.6, 20.0]) {
  cyl(0.72, 0.72, 0.18, M(0x8a6844, { roughness: 0.7 }), sx, 1.85, -10.2, interior);
  cyl(0.09, 0.09, 1.65, mullMat, sx, 0.95, -10.2, interior);
  cyl(0.5, 0.56, 0.09, mullMat, sx, 0.3, -10.2, interior);
}
// rak server/render kanan-belakang, lampu status hijau
for (const sz of [-10.7, -9.2]) {
  box(1.5, 4.4, 1.25, M(0x2b3944, { roughness: 0.55 }), 22.6, 2.44, sz, interior);
  for (let i = 0; i < 6; i++)
    box(0.14, 0.14, 0.14, M(0x3cb86a, { emissive: 0x3cb86a, emissiveIntensity: 1.8 }),
      21.82, 1.0 + i * 0.62, sz, interior).castShadow = false;
}
// ---------- resepsionis tengah-depan + papan logo ----------
counterUnit(interior, -2.8, 11.0, 0, 7.0, 0xff8a3d);
// sign resepsionis berbingkai di atas 2 tiang lantai di belakang counter
signBoard(interior, 'AI AGENT LIVING WORLD', -2.8, 3.35, 12.85, 8.6, 1.55, Math.PI);
for (const dx of [-3.6, 3.6]) {
  cyl(0.09, 0.11, 2.75, mullMat, -2.8 + dx, 1.62, 12.95, interior);
  cyl(0.34, 0.4, 0.14, mullMat, -2.8 + dx, 0.31, 12.95, interior).castShadow = false;
}
// rak buku vertikal + whiteboard ideation + tanaman pembatas
bookShelf(interior, -11.9, 5.9, Math.PI / 2, 6.8, 3, 7, 3.6);
{
  // whiteboard di segmen selatan tepi studio, di luar koridor lift (z>=9)
  const wb = new THREE.Group(); wb.position.set(12.15, 0.24, 11.15);
  wb.rotation.y = -Math.PI / 2; wb.scale.setScalar(0.86); interior.add(wb);
  for (const dx of [-2.3, 2.3]) cyl(0.07, 0.09, 1.7, mullMat, dx, 0.85, -0.12, wb);
  box(5.4, 3.3, 0.16, mullMat, 0, 3.1, -0.06, wb).castShadow = false;
  box(5.15, 3.05, 0.1, M(0xf4f0fb, { emissive: 0xd9ccf5, emissiveIntensity: 0.3, roughness: 0.4 }), 0, 3.1, 0.02, wb).castShadow = false;
  signBoard(wb, 'IDEATION BOARD', 0, 4.15, 0.1, 4.6, 0.72, 0, { bg: '#8b5cf6' });
  [0xf2b134, 0xe85d9e, 0x2ea88a, 0xff8a3d, 0x2f7fd0, 0x5da85f].forEach((c, i) =>
    box(0.72, 0.72, 0.06, M(c, { roughness: 0.9 }), -1.9 + (i % 3) * 1.9, 3.15 - Math.floor(i / 3) * 1.15, 0.1, wb).castShadow = false);
}
plantIn(11.7, 2.4, 1.15); plantIn(-11, -11.9, 1.2); plantIn(11.6, -11.9, 1.2);

  Object.assign(ctx, { interior, woodTexture, floorIn, rug, CEIL_DY, acousticMats, stripLightMat, pendantShade, plantIn, glassWall, sofaUnit, simpleChair, analyticsScreen, analyticsTex, signBoard, bookShelf, counterUnit, coffeeTable });
}
