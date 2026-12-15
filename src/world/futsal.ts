import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 520-558), perilaku dipertahankan. */
export function buildFutsal(ctx: WorldContext) {
  const { canvas, scene, M, box, cyl } = ctx;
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

  Object.assign(ctx, { futsal, courtTexture, court, fenceMat, floodMat });
}
