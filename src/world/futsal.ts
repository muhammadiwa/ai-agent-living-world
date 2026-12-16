import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 520-558), perilaku dipertahankan. */
export function buildFutsal(ctx: WorldContext) {
  const { scene, M, box, cyl } = ctx;
// ---------- lapangan futsal (timur) ----------
const futsal = new THREE.Group(); futsal.position.set(50, 0, -8); scene.add(futsal);
function courtTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640;
  const g = c.getContext('2d')!;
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
for (const sx of [-1, 1]) { // gawang futsal 3,0 lebar x 2,0 tinggi
  const goal = new THREE.Group(); goal.position.set(sx * 17.4, 0, 0); goal.rotation.y = sx > 0 ? Math.PI : 0;
  const postMat = M(0xf5f7f2, { roughness: 0.4 });
  for (const dz of [-1.5, 1.5]) cyl(0.09, 0.09, 2.0, postMat, 0, 1.0, dz, goal);
  const bar = cyl(0.09, 0.09, 3.18, postMat, 0, 2.0, 0, goal); bar.rotation.x = Math.PI / 2;
  // rangka belakang + jaring miring menutup kotak gawang
  for (const dz of [-1.5, 1.5]) {
    const stay = cyl(0.05, 0.05, 1.55, postMat, -0.55, 1.35, dz, goal);
    stay.rotation.z = 0.72;
    cyl(0.05, 0.05, 1.1, postMat, -1.1, 0.55, dz, goal);
  }
  const backBar = cyl(0.05, 0.05, 3.1, postMat, -1.1, 1.1, 0, goal); backBar.rotation.x = Math.PI / 2;
  const net = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.9, 2.95),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, roughness: 1 }));
  net.position.set(-0.58, 0.98, 0); goal.add(net);
  futsal.add(goal);
}
// pagar keliling penuh: sisi panjang + kedua ujung (celah gerbang di ujung barat)
const fenceMat = M(0x5a6a72, { roughness: 0.5, metalness: 0.5 });
for (let x = -20; x <= 20; x += 4) for (const z of [-13.5, 13.5]) cyl(0.09, 0.09, 3.4, fenceMat, x, 1.7, z, futsal);
for (const z of [-13.5, 13.5]) {
  box(40.5, 0.14, 0.14, fenceMat, 0, 3.35, z, futsal);
  box(40.5, 0.1, 0.1, fenceMat, 0, 1.75, z, futsal).castShadow = false;
}
for (const sx of [-1, 1]) {
  for (let z = -12; z <= 12; z += 4) {
    if (sx < 0 && Math.abs(z) < 2) continue;   // gerbang masuk ujung barat
    cyl(0.09, 0.09, 3.4, fenceMat, sx * 20.2, 1.7, z, futsal);
  }
  if (sx > 0) {
    box(0.14, 0.14, 27.2, fenceMat, 20.2, 3.35, 0, futsal);
    box(0.1, 0.1, 27.2, fenceMat, 20.2, 1.75, 0, futsal).castShadow = false;
  } else {
    for (const sz of [-1, 1]) {
      box(0.14, 0.14, 11.4, fenceMat, -20.2, 3.35, sz * 7.9, futsal);
      box(0.1, 0.1, 11.4, fenceMat, -20.2, 1.75, sz * 7.9, futsal).castShadow = false;
      cyl(0.11, 0.11, 3.4, fenceMat, -20.2, 1.7, sz * 2.2, futsal);   // tiang gerbang
    }
    box(0.14, 0.14, 4.6, fenceMat, -20.2, 3.35, 0, futsal);           // ambang atas gerbang
  }
}
// lampu sorot 4 sudut: kepala diarahkan (yaw+pitch) ke tengah lapangan
const floodMat = M(0x2b3540, { emissive: 0xfff2cf, emissiveIntensity: 0.55 });
for (const [lx, lz] of [[-21, -14.5], [21, -14.5], [-21, 14.5], [21, 14.5]]) {
  cyl(0.16, 0.2, 9.5, fenceMat, lx, 4.75, lz, futsal);
  const head = new THREE.Group(); head.position.set(lx, 9.8, lz);
  head.rotation.y = Math.atan2(-lx, -lz);        // muka +z lokal menunjuk pusat lapangan
  futsal.add(head);
  const tilt = new THREE.Group(); tilt.rotation.x = 0.42; head.add(tilt);  // menunduk ke lapangan
  box(2.2, 1.0, 0.4, M(0x2b3540, { roughness: 0.5, metalness: 0.4 }), 0, 0, 0, tilt);
  for (const dx of [-0.72, 0, 0.72])
    box(0.58, 0.72, 0.1, floodMat, dx, 0, 0.24, tilt).castShadow = false;
  box(0.18, 0.7, 0.18, fenceMat, 0, -0.75, -0.1, head);   // yoke penghubung tiang-kepala
}

  Object.assign(ctx, { futsal, courtTexture, court, fenceMat, floodMat });
}
