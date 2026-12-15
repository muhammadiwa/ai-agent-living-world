import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 379-481), perilaku dipertahankan. */
export function buildPlaza(ctx: WorldContext) {
  const { scene, M, box, cyl, signTexture, rnd, glassMat, mullMat, roofMat } = ctx;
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

  Object.assign(ctx, { paveMat, plaza, path, flowerCols, gateMat, gateSign, pathMat, pathSeg, shrubCols, shrub });
}
