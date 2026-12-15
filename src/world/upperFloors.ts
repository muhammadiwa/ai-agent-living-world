import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 2801-2953), perilaku dipertahankan. */
export function buildUpperFloors(ctx: WorldContext) {
  const { M, box, cyl, signTexture, rnd, office, BW, BD, FH, STAIR_DOOR_Z, mullMat, glassL1Mat, flowerCols, interior, woodTexture, acousticMats, stripLightMat, pendantShade, plantIn, limb, blob, deskTopMat, deskSideMat } = ctx;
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

  Object.assign(ctx, { UPPER_FLOORS, genericDesk });
}
