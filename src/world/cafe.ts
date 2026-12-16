import * as THREE from 'three';
import type { WorldContext } from '../types';
import { peopleFaceMesh } from '../agents/face';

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

// ---------- pengunjung CAFE + server (non-agent, wajah dari pool bersama) ----------
// Teras sebelumnya kosong: yang duduk di CAFE hanya agent idle sesekali.
// 4 pengunjung duduk berpasangan di meja barat/timur (meja tengah tetap
// bebas untuk agent idle), 1 server berdiri dekat pintu memegang nampan.
// Semua menghadap meja/teras, ekspresi santai; statis sehingga ter-merge
// per material bersama furnitur teras.
{
  const skins = [0xe8b48c, 0xc98a5e, 0xf0c8a0, 0xd9a06b, 0xb87a4e];
  const hairs = [0x2e2620, 0x5a3a22, 0x1d1a17, 0x7a4a2a, 0x241c16];
  const shirts = [0xd96a7b, 0x4a9fd8, 0xe8a13c, 0x3cb8a6, 0xf0e3cb];
  const capsule = (r: number, len: number, mat: THREE.Material,
    x: number, y: number, z: number, parent: THREE.Object3D) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat);
    m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
  };
  const ball = (r: number, mat: THREE.Material, x: number, y: number, z: number,
    parent: THREE.Object3D) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat);
    m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
  };
  // kepala+wajah+rambut di titik (0,hy,0) grup orang, menghadap +z lokal
  const headWithFace = (g: THREE.Group, hy: number, variant: number, style: number) => {
    const skin = M(skins[variant % skins.length], { roughness: 0.8 });
    const hairMat = M(hairs[variant % hairs.length], { roughness: 0.95 });
    ball(0.35, skin, 0, hy, 0, g);
    for (const sx of [-1, 1]) {
      const ear = ball(0.09, skin, sx * 0.35, hy - 0.02, 0, g);
      ear.scale.set(0.55, 1, 0.8);
    }
    const face = peopleFaceMesh(variant, 'relaxed');
    face.position.y = hy; g.add(face);
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.395, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hairCap.position.set(0, hy + 0.06, -0.06); hairCap.rotation.x = -0.38;
    hairCap.castShadow = true; g.add(hairCap);
    if (style === 1) {           // rambut panjang di belakang
      const fall = capsule(0.28, 0.8, hairMat, 0, hy - 0.55, -0.28, g);
      fall.scale.set(1.15, 1, 0.55);
    } else if (style === 2) {    // bun
      ball(0.19, hairMat, 0, hy + 0.38, -0.24, g);
    } else if (style === 3) {    // topi
      const capMat = M(0xc9553e, { roughness: 0.8 });
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), capMat);
      cap.position.set(0, hy + 0.08, 0); cap.castShadow = true; g.add(cap);
      const brim = ball(1, capMat, 0, hy + 0.2, 0.4, g);
      brim.scale.set(0.26, 0.035, 0.22); brim.rotation.x = -0.14;
    }
    return skin;
  };
  const seated = (tx: number, tz: number, chairIdx: number, variant: number, style: number) => {
    const a = (chairIdx / 3) * Math.PI * 2 + 0.5;
    const cx = tx + Math.cos(a) * 2.15, cz = tz + Math.sin(a) * 2.15;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = Math.atan2(tx - cx, tz - cz);   // wajah/badan ke meja
    cafe.add(g);
    const shirt = M(shirts[variant % shirts.length], { roughness: 0.9 });
    const pants = M(0x3c4a5a, { roughness: 0.95 });
    const hips = ball(0.42, pants, 0, 1.0, -0.05, g); hips.scale.set(1.05, 0.72, 0.9);
    const torso = capsule(0.42, 0.5, shirt, 0, 1.52, -0.08, g); torso.scale.z = 0.78;
    const shoulders = ball(0.42, shirt, 0, 1.86, -0.05, g); shoulders.scale.set(1.25, 0.62, 0.85);
    const skin = headWithFace(g, 2.34, variant, style);
    for (const sx of [-1, 1]) {
      const arm = capsule(0.13, 0.55, shirt, sx * 0.44, 1.68, 0.3, g);
      arm.rotation.x = -1.05;                       // lengan ke arah meja
      ball(0.13, skin, sx * 0.4, 1.56, 0.66, g);    // tangan di tepi meja
      const thigh = capsule(0.17, 0.5, pants, sx * 0.2, 0.98, 0.28, g);
      thigh.rotation.x = Math.PI / 2;               // paha horizontal
      capsule(0.14, 0.55, pants, sx * 0.2, 0.5, 0.58, g);   // betis vertikal
      box(0.26, 0.14, 0.46, M(0xf0ead8, { roughness: 0.8 }), sx * 0.2, 0.08, 0.72, g);
    }
  };
  seated(-6, 9.5, 0, 1, 1);
  seated(-6, 9.5, 1, 4, 0);
  seated(6, 9.5, 1, 6, 3);
  seated(6, 9.5, 2, 2, 2);
  // cangkir di meja yang ditempati
  for (const [tx, tz] of [[-6, 9.5], [6, 9.5]]) for (const dx of [-0.55, 0.55]) {
    cyl(0.16, 0.13, 0.22, M(0xffffff, { roughness: 0.4 }), tx + dx, 1.64, tz + 0.3, cafe);
    cyl(0.13, 0.13, 0.03, M(0x5a3a22, { roughness: 0.6 }), tx + dx, 1.74, tz + 0.3, cafe)
      .castShadow = false;
  }
  // server berdiri dekat pintu menghadap teras, nampan di tangan kiri
  {
    const g = new THREE.Group();
    g.position.set(3.4, 0, 7.7); cafe.add(g);       // menghadap +z (teras)
    const shirt = M(0xf0e3cb, { roughness: 0.9 });
    const pants = M(0x33424f, { roughness: 0.95 });
    for (const sx of [-1, 1]) {
      capsule(0.17, 0.95, pants, sx * 0.21, 0.76, 0, g);
      box(0.3, 0.16, 0.52, M(0x33424f, { roughness: 0.8 }), sx * 0.21, 0.08, 0.1, g);
    }
    const torso = capsule(0.46, 0.62, shirt, 0, 1.86, 0, g); torso.scale.z = 0.78;
    box(0.72, 1.05, 0.1, M(0x2e8f86, { roughness: 0.85 }), 0, 1.72, 0.38, g);   // apron
    const shoulders = ball(0.46, shirt, 0, 2.14, 0, g); shoulders.scale.set(1.2, 0.6, 0.85);
    const skin = headWithFace(g, 2.82, 6, 2);
    const armR = capsule(0.14, 0.72, shirt, 0.55, 1.78, 0, g); armR.rotation.z = 0.12;
    ball(0.14, skin, 0.62, 1.28, 0, g);
    const upperL = capsule(0.14, 0.4, shirt, -0.55, 1.98, 0.05, g); upperL.rotation.z = -0.25;
    const foreL = capsule(0.12, 0.42, skin, -0.68, 1.82, 0.34, g);
    foreL.rotation.x = Math.PI / 2;                 // lengan bawah horizontal menopang nampan
    ball(0.13, skin, -0.68, 1.82, 0.62, g);
    cyl(0.52, 0.52, 0.06, M(0x8a97a5, { metalness: 0.6, roughness: 0.35 }), -0.68, 1.98, 0.55, g);
    cyl(0.15, 0.12, 0.24, M(0xffffff, { roughness: 0.4 }), -0.68, 2.13, 0.55, g);
  }
}

  Object.assign(ctx, { cafe, cafeRoofH, cafeSlope, cafeAng, cafeSign, terrace });
}
