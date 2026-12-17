import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 201-378), perilaku dipertahankan. */
export function buildBuilding(ctx: WorldContext) {
  const { scene, M, box, cyl, signTexture, rnd } = ctx;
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
// pintu geser otomatis utama (lift diatur mesin ctx.journey): dianimasikan di tick()
const animatedDoors = [];
// pita lantai: hanya strip keliling tepi (bukan slab solid, agar plafon L1 terlihat dari dalam)
for (let f = 1; f < FLOORS; f++) {
  const bandMat = M(0xcbbd9e);
  for (const sz of [-1, 1]) box(BW + 0.5, 0.55, 0.7, bandMat, 0, f * FH, sz * (BD / 2 - 0.1), office);
  for (const sx of [-1, 1]) box(0.7, 0.55, BD + 0.5, bandMat, sx * (BW / 2 - 0.1), f * FH, 0, office);
}

// fasad kaca depan (+z). glassMat/litMat cukup metalik+halus agar memantulkan
// environment langit (PMREM di timeMode); tanpa env keduanya tampak navy pekat.
// litMat = pane "menyala": warnanya di-lerp palet waktu — siang kebiruan
// seperti kaca biasa (bukan checkerboard kuning), senja/malam hangat menyala.
const glassMat = M(0x5d8299, { roughness: 0.16, metalness: 0.55 });
const litMat = M(0xffc978, { emissive: 0xffa63d, emissiveIntensity: 0.95, roughness: 0.18, metalness: 0.35 });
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
// jendela fasad belakang (-z): grid pane + rangka + ambang per lantai,
// sejajar ritme fasad depan; panel interior menutup sisi dalam
for (let f = 0; f < FLOORS; f++) {
  const y = f * FH + FH / 2 + 0.15;
  for (let i = 0; i < 8; i++) {
    const x = -19.25 + i * 5.5;
    const pane = box(3.9, FH - 2.4, 0.3, rnd() < 0.28 ? litMat : glassMat, x, y, -BD / 2 - 0.08, office);
    pane.castShadow = false;
    box(4.2, 0.3, 0.42, mullMat, x, y + (FH - 2.4) / 2 + 0.12, -BD / 2 - 0.1, office).castShadow = false;
    box(4.2, 0.3, 0.5, M(0xbfae8d, { roughness: 0.8 }), x, y - (FH - 2.4) / 2 - 0.14, -BD / 2 - 0.14, office).castShadow = false;
    box(0.24, FH - 2.4, 0.4, mullMat, x, y, -BD / 2 - 0.1, office).castShadow = false;
    box(3.9, 0.22, 0.4, mullMat, x, y, -BD / 2 - 0.1, office).castShadow = false;
    for (const sx of [-1, 1])
      box(0.26, FH - 2.2, 0.42, mullMat, x + sx * 2.02, y, -BD / 2 - 0.1, office).castShadow = false;
  }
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

  Object.assign(ctx, { office, BW, BD, FH, FLOORS, BH, wallMat, STAIR_DOOR_Z, frontGroups, frontL1, animatedDoors, glassMat, litMat, mullMat, glassL1Mat, roofMat, roofH, slopeLen, slopeAng, signBoard, trimMat, transom, canopyStrip, ribMat });
}
