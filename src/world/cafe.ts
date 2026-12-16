import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 482-519), perilaku dipertahankan. */
export function buildCafe(ctx: WorldContext) {
  const { scene, M, box, cyl, signTexture, glassMat, litMat, mullMat } = ctx;
// ---------- CAFE ----------
const cafe = new THREE.Group(); cafe.position.set(-60, 0, 6); cafe.rotation.y = 0.5; scene.add(cafe);
box(17, 5.6, 12, M(0xf0e3cb), 0, 2.8, 0, cafe);
box(17.8, 0.7, 12.8, M(0x9a8b72), 0, 0.35, 0, cafe);
for (const wx of [-6.4, -3.8, 3.8, 6.4]) {
  box(2.3, 3.2, 0.25, Math.abs(wx) > 5 ? litMat : glassMat, wx, 2.9, 6.1, cafe).castShadow = false;
  box(2.55, 0.24, 0.34, mullMat, wx, 4.58, 6.12, cafe).castShadow = false;
  box(2.55, 0.24, 0.4, mullMat, wx, 1.22, 6.14, cafe).castShadow = false;
}
// pintu kaca ganda tengah fasad: ceruk gelap + 2 daun kaca + rangka + gagang + ambang
{
  box(3.5, 4.35, 0.3, M(0x24333f, { roughness: 0.6 }), 0, 2.42, 6.02, cafe).castShadow = false;
  const doorGlass = M(0x9fc4d8, { roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.42, depthWrite: false });
  for (const sx of [-1, 1]) {
    box(1.58, 4.05, 0.14, doorGlass, sx * 0.82, 2.38, 6.22, cafe).castShadow = false;
    box(1.66, 0.26, 0.22, mullMat, sx * 0.82, 4.48, 6.24, cafe);
    box(1.66, 0.34, 0.22, mullMat, sx * 0.82, 0.42, 6.24, cafe);
    box(0.2, 4.2, 0.22, mullMat, sx * 1.62, 2.42, 6.24, cafe);
    cyl(0.06, 0.06, 1.9, M(0xd8c690, { metalness: 0.7, roughness: 0.3 }), sx * 0.24, 2.35, 6.44, cafe);
  }
  box(0.18, 4.2, 0.22, mullMat, 0, 2.42, 6.24, cafe);
  box(3.9, 0.34, 0.5, mullMat, 0, 4.72, 6.18, cafe);
  box(4.1, 0.2, 1.15, M(0xc9bb9c, { roughness: 1 }), 0, 0.28, 6.65, cafe).castShadow = false;
}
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
    // kursi berkaki 4: grup lokal +x menghadap keluar (sandaran di sisi luar)
    const chair = new THREE.Group();
    chair.position.set(cx, 0, cz); chair.rotation.y = -a; cafe.add(chair);
    box(0.95, 0.16, 0.95, M(0x7a5a3c), 0, 0.8, 0, chair);
    box(0.16, 1.05, 0.95, M(0x7a5a3c), 0.45, 1.3, 0, chair);
    box(0.12, 0.3, 0.95, M(0x8a6844), 0.45, 1.68, 0, chair);
    for (const lx of [-0.36, 0.36]) for (const lz of [-0.36, 0.36])
      cyl(0.055, 0.065, 0.54, mullMat, lx, 0.46, lz, chair);
    box(0.78, 0.07, 0.07, mullMat, 0, 0.3, -0.36, chair).castShadow = false;
    box(0.78, 0.07, 0.07, mullMat, 0, 0.3, 0.36, chair).castShadow = false;
  }
}

  Object.assign(ctx, { cafe, cafeRoofH, cafeSlope, cafeAng, cafeSign, terrace });
}
