import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 482-519), perilaku dipertahankan. */
export function buildCafe(ctx: WorldContext) {
  const { scene, M, box, cyl, signTexture, glassMat, litMat, mullMat } = ctx;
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

  Object.assign(ctx, { cafe, cafeRoofH, cafeSlope, cafeAng, cafeSign, terrace });
}
