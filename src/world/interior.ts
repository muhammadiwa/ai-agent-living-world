import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 1819-1994), perilaku dipertahankan. */
export function buildInterior(ctx: WorldContext) {
  const { canvas, M, box, cyl, signTexture, rnd, office, BW, BD, FH, STAIR_DOOR_Z, mullMat, flowerCols, trunkMat, leafCols } = ctx;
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

  Object.assign(ctx, { interior, woodTexture, floorIn, rug, acousticMats, stripLightMat, pendantShade, plantIn });
}
