import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 2801-2953), perilaku dipertahankan. */
export function buildUpperFloors(ctx: WorldContext) {
  const { M, box, cyl, office, BW, BD, FH, STAIR_DOOR_Z, mullMat, woodTexture, acousticMats, stripLightMat, pendantShade, plantIn, limb, blob, deskTopMat, deskSideMat, glassWall, sofaUnit, simpleChair, analyticsScreen, analyticsTex, signBoard, bookShelf, counterUnit, coffeeTable } = ctx;
// ---------- interior lantai 2-4 (sederhana, rapi, pintu lift bebas) ----------
const UPPER_FLOORS = [
  { f: 1, title: 'LANTAI 2', sub: 'Meeting & Workspace', carpet: 0xd9f0dc, cw: 31, cd: 13.5, cz: -1 },
  { f: 2, title: 'LANTAI 3', sub: 'Focus & Library', carpet: 0xe6ddf5, cw: 33, cd: 14.5, cz: 0 },
  { f: 3, title: 'LANTAI 4', sub: 'Boardroom & CEO', carpet: 0xf3e2c8, cw: 25, cd: 12.5, cz: 0 },
];
// ---------- konten layar monitor bersama (3 tekstur, dipakai semua meja) ----------
// Dulu monitor L2/L3 putih polos. Tiga canvas kecil ini dipakai bergiliran
// lewat material bersama, jadi mergeStatic menggabungkannya jadi 3 bucket saja.
function monitorTexture(kind) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d')!;
  const cols = ['#2ea88a', '#f2b134', '#e85d9e', '#2f7fd0', '#8b5cf6', '#ef4444'];
  if (kind === 0) {           // dokumen terang
    g.fillStyle = '#f7f3ea'; g.fillRect(0, 0, 512, 320);
    g.fillStyle = '#22303a'; g.fillRect(0, 0, 512, 44);
    g.fillStyle = '#f5efe2'; g.font = '700 24px "Segoe UI", system-ui, sans-serif';
    g.fillText('Dokumen — Brief Konten', 22, 31);
    g.fillStyle = '#e8730c'; g.fillRect(36, 72, 190, 20);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = i % 3 === 2 ? '#c9d4dc' : '#9fb2bf';
      g.fillRect(36, 116 + i * 26, 440 - ((i * 53) % 150), 11);
    }
  } else if (kind === 1) {    // editor kode gelap
    g.fillStyle = '#14161f'; g.fillRect(0, 0, 512, 320);
    g.fillStyle = '#1e2233'; g.fillRect(0, 0, 512, 40); g.fillRect(0, 40, 86, 280);
    cols.forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(26 + i * 30, 20, 8, 0, 7); g.fill(); });
    for (let i = 0; i < 10; i++) {
      g.fillStyle = cols[i % 6];
      g.fillRect(112 + (i % 3) * 34, 62 + i * 25, 90 + ((i * 71) % 220), 10);
      g.fillStyle = 'rgba(245,239,226,.55)';
      g.fillRect(112 + (i % 3) * 34 + 100 + ((i * 71) % 220), 62 + i * 25, 60, 10);
    }
  } else {                    // analytics ringkas
    g.fillStyle = '#16222e'; g.fillRect(0, 0, 512, 320);
    g.fillStyle = '#f5efe2'; g.font = '700 28px "Segoe UI", system-ui, sans-serif';
    g.fillText('ANALYTICS', 28, 48);
    for (let i = 0; i < 6; i++) {
      const h = 70 + ((i * 47) % 130);
      g.fillStyle = cols[i]; g.fillRect(40 + i * 76, 282 - h, 48, h);
    }
    g.strokeStyle = 'rgba(245,239,226,.6)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(28, 282); g.lineTo(484, 282); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const monitorMats = [0, 1, 2].map(k =>
  new THREE.MeshBasicMaterial({ map: monitorTexture(k) }));
let monitorSeq = 0;
const nextMonitorMat = () => monitorMats[monitorSeq++ % 3];
function genericDesk(parent, x, z, accentColor, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0.24, z); g.rotation.y = ry; parent.add(g);
  const accent = M(accentColor, { roughness: 0.6 });
  box(4.4, 0.2, 2.3, deskTopMat, 0, 1.58, 0, g);
  const edge = cyl(0.11, 0.11, 4.4, deskTopMat, 0, 1.58, 1.12, g); edge.rotation.z = Math.PI / 2;
  box(4.1, 0.13, 0.1, accent, 0, 1.4, 1.18, g).castShadow = false;
  for (const dx of [-1.95, 1.95]) for (const dz of [-0.9, 0.9])
    cyl(0.07, 0.09, 1.52, deskSideMat, dx, 0.76, dz, g);
  box(2.4, 1.5, 0.07, mullMat, 0, 2.6, -0.6, g);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.28, 1.38), nextMonitorMat());
  scr.position.set(0, 2.6, -0.56); g.add(scr);
  cyl(0.06, 0.06, 0.72, mullMat, 0, 1.95, -0.72, g);
  box(1.9, 0.08, 0.66, M(0xe8e2d2, { roughness: 0.6 }), 0, 1.73, 0.4, g);
  cyl(0.16, 0.13, 0.4, accent, 1.65, 1.9, 0.32, g);
  box(0.95, 0.12, 1.25, accent, -1.7, 1.75, 0.28, g).rotation.y = 0.2;
  const chair = new THREE.Group(); chair.position.set(0, 0, 2.05); g.add(chair);
  const chairMat = M(accentColor, { roughness: 0.92 });
  blob(0.8, 0.2, 0.76, chairMat, 0, 1.04, 0, chair);
  blob(0.82, 0.62, 0.17, chairMat, 0, 2.05, 0.78, chair).rotation.x = 0.13;
  // headrest ditopang 2 tiang dari sandaran (tidak melayang)
  for (const dx of [-0.26, 0.26]) {
    const post = cyl(0.045, 0.045, 0.5, mullMat, dx, 2.72, 0.9, chair);
    post.rotation.x = 0.13; post.castShadow = false;
  }
  blob(0.42, 0.16, 0.14, chairMat, 0, 2.92, 0.93, chair).rotation.x = 0.13;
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
function meetingRoom(room, cx, cz) {
  // meja meeting 5,6x2,2 di space, diskalakan; 6 kursi teal + layar ANALYTICS
  const g = new THREE.Group(); g.position.set(cx, 0.24, cz); room.add(g);
  box(6.6, 0.24, 2.7, M(0x8a6844, { roughness: 0.7 }), 0, 1.5, 0, g);
  for (const dx of [-2.8, 2.8]) box(0.4, 1.42, 2.2, M(0x6e5238, { roughness: 0.8 }), dx, 0.72, 0, g);
  for (const cx2 of [-2.2, 0, 2.2]) {
    simpleChair(g, cx2, -2.35, Math.PI, 0x2ea88a);
    simpleChair(g, cx2, 2.35, 0, 0x2ea88a);
  }
  // detail meja meeting: laptop terbuka, kertas, mug, tanaman tengah
  for (const [lx, lz, ry] of [[-2.2, -0.75, 0], [0.4, 0.75, Math.PI], [2.4, -0.75, 0.15]]) {
    const lap = new THREE.Group(); lap.position.set(lx, 1.62, lz); lap.rotation.y = ry; g.add(lap);
    box(1.25, 0.08, 0.85, mullMat, 0, 0.04, 0, lap);
    const lid = box(1.25, 0.85, 0.06, mullMat, 0, 0.45, -0.42, lap); lid.rotation.x = -0.22;
    const lscr = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.72), nextMonitorMat());
    lscr.position.set(0, 0.46, -0.37); lscr.rotation.x = -0.22; lap.add(lscr);
  }
  [[-1.1, 0.8], [1.5, -0.85], [-2.9, 0.5]].forEach(([px, pz], i) =>
    box(1.05, 0.05, 1.4, M(0xf7f0df, { roughness: 0.9 }), px, 1.65, pz, g).rotation.y = i * 0.3 - 0.2);
  [[-0.6, -0.95, 0xe85d9e], [1.9, 0.95, 0x2f7fd0], [-3.0, -0.6, 0xf2b134]].forEach(([mx, mz, mc]) =>
    cyl(0.15, 0.12, 0.38, M(mc, { roughness: 0.5 }), mx, 1.81, mz, g));
  cyl(0.34, 0.27, 0.5, M(0xb4653f, { roughness: 0.9 }), 0, 1.87, 0, g);
  const sprout = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 9),
    M(0x5da85f, { roughness: 1, flatShading: true }));
  sprout.position.set(0, 2.42, 0); sprout.castShadow = true; g.add(sprout);
  return g;
}
for (const { f, title, sub, carpet, cw, cd, cz } of UPPER_FLOORS) {
  const room = new THREE.Group(); room.position.y = f * FH; office.add(room);
  const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(BW - 1.2, 0.24, BD - 1.2),
    new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.72 }));
  floorMesh.position.y = 0.12; floorMesh.receiveShadow = true; room.add(floorMesh);
  // karpet panel segmen 3x2 dengan nat + bingkai tepi
  for (let ix = 0; ix < 3; ix++) for (let iz = 0; iz < 2; iz++) {
    const seg = box(cw / 3 - 0.18, 0.07, cd / 2 - 0.18, M(carpet, { roughness: 1 }),
      -cw / 3 + ix * (cw / 3), 0.27, cz - cd / 4 + iz * (cd / 2), room);
    seg.castShadow = false;
  }
  for (const sz of [-1, 1]) box(cw + 0.1, 0.09, 0.3, M(0xb8a888, { roughness: 1 }), 0, 0.28, cz + sz * (cd / 2 + 0.08), room).castShadow = false;
  for (const sx of [-1, 1]) box(0.3, 0.09, cd + 0.1, M(0xb8a888, { roughness: 1 }), sx * (cw / 2 + 0.08), 0.28, cz, room).castShadow = false;
  // plafon terang + panel akustik + strip lampu + balok (seperti L1).
  // L2-L3: rakitan diturunkan 0,38 di bawah slab lantai di atasnya
  // (dasar slab FH-0,36) agar plafon/panel tidak tertutup slab.
  const ceilDy = f < 3 ? -0.38 : 0;
  box(BW - 1.2, 0.18, BD - 1.2, new THREE.MeshBasicMaterial({ color: 0xf6ecd8 }), 0, FH - 0.09 + ceilDy, 0, room).castShadow = false;
  for (let ix = 0; ix < 8; ix++) for (let iz = 0; iz < 4; iz++) {
    if ((ix + iz + f) % 3 === 2) continue;
    box(4.7, 0.09, 4.6, acousticMats[(ix + iz + f) % 3], -20.4 + ix * 5.85, FH - 0.23 + ceilDy, -9.8 + iz * 6.4, room).castShadow = false;
  }
  for (const bz of [-7.6, 2.2, 10.6]) {
    box(41, 0.1, 0.5, stripLightMat, 0, FH - 0.44 + ceilDy, bz, room).castShadow = false;
    box(41, 0.16, 0.55, new THREE.MeshBasicMaterial({ color: 0xcbb691 }), 0, FH - 0.24 + ceilDy, bz, room).castShadow = false;
  }
  for (const bz of [-10.5, -4.5, 1.5, 7.5, 12])
    box(BW - 1.4, 0.26, 0.38, new THREE.MeshBasicMaterial({ color: 0xb99068 }), 0, FH - 0.3 + ceilDy, bz, room).castShadow = false;
  // label lantai berbingkai di dinding timur sisi utara pintu lift
  // (terbaca dari titik tunggu lobi 18,2, 6,9; koridor pintu tetap bebas)
  signBoard(room, `${title} · ${sub.toUpperCase()}`, 23.16, 4.75, 2.35, 5.0, 0.95, -Math.PI / 2,
    { bg: '#22303a', font: 92, spacing: 6 });
  // panel dinding terang belakang + samping (timur ber-bukaan pintu lift)
  box(BW - 1.4, FH - 0.4, 0.18, M(0xf1e7d0, { roughness: 0.95, emissive: 0xdcc9a4, emissiveIntensity: 0.14 }),
    0, FH / 2, -BD / 2 + 0.72, room).castShadow = false;
  const sidePanelMat = M(0xefe3cb, { roughness: 0.95, emissive: 0xd8c49c, emissiveIntensity: 0.12 });
  box(0.14, FH - 0.5, BD - 1.6, sidePanelMat, -(BW / 2 - 0.66), FH / 2, 0, room).castShadow = false;
  box(0.14, FH - 0.5, 18.35, sidePanelMat, BW / 2 - 0.66, FH / 2, -4.03, room).castShadow = false;
  box(0.14, FH - 0.5, 4.55, sidePanelMat, BW / 2 - 0.66, FH / 2, 10.93, room).castShadow = false;
  box(0.14, 1.8, 3.5, sidePanelMat, BW / 2 - 0.66, 5.85, STAIR_DOOR_Z, room).castShadow = false;
  // lampu gantung + cahaya hangat
  for (const px of [-14, 2]) for (const pz of [-7.5, 2.5]) {
    cyl(0.03, 0.03, 1.35, mullMat, px, FH - 0.85, pz, room).castShadow = false;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.68, 22, 1, true), pendantShade);
    shade.position.set(px, FH - 1.82, pz); room.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10),
      M(0xffe9bd, { emissive: 0xffd28a, emissiveIntensity: 2.4 }));
    bulb.position.set(px, FH - 2.05, pz); room.add(bulb);
  }
  const pl = new THREE.PointLight(0xffe9c9, 170, 58, 1.6);
  pl.position.set(-4, FH - 1.55, 0); room.add(pl);

  if (f === 1) {
    // ===== L2 Meeting & Workspace (sama seperti space) =====
    // ruang meeting kaca kiri-belakang, bukaan pintu x -17,6..-14,4
    glassWall(room, -19.3, 2.6, 3.4, 0);
    glassWall(room, -12.2, 2.6, 4.4, 0);
    glassWall(room, -10, -2, 9.4, Math.PI / 2);
    box(3.2, 0.5, 0.24, mullMat, -16, 6.05, 2.6, room);
    meetingRoom(room, -15.5, -2);
    analyticsScreen(room, -15.5, 3.9, -13.05, 5.4, 2.7, 0);
    // ruang meeting kaca kanan-depan; celah di partisi barat sejajar lobi lift.
    // Zona bebas lobi: meja meeting digeser ke selatan-barat (pusat 15,8, 10,45)
    // sehingga koridor pintu lift z 5,2..8,2 dan titik tunggu (18,2, 6,9)
    // di sisi timur-utara ruangan bebas furnitur.
    glassWall(room, 16.4, 3.4, 8.6, 0);
    glassWall(room, 12.1, 4.3, 1.8, Math.PI / 2);
    glassWall(room, 12.1, 10.4, 3.6, Math.PI / 2);
    meetingRoom(room, 15.8, 10.45);
    analyticsScreen(room, 23.15, 3.9, 10.45, 4.6, 2.3, -Math.PI / 2);
    // workspace tengah 6 meja 2 baris x 3, aksen bergilir
    const accents = [0x2f7fd0, 0xff8a3d, 0x2ea88a, 0xe85d9e];
    let ai = 0;
    for (const dz of [-5.85, 0.65]) for (const dx of [-5.5, 0, 5.5])
      genericDesk(room, dx, dz, accents[ai++ % 4]);
    // rak rendah pembagi workspace <-> koridor lift + tanaman di atasnya
    bookShelf(room, -1, 4.7, 0, 11, 2, 12, 1.75);
    // tanaman kecil duduk di atas rak (permukaan rak y 0,24+1,75), bukan di lantai
    plantIn(-5.6, 4.7, 0.45, room).position.y = 1.99;
    plantIn(3.6, 4.7, 0.45, room).position.y = 1.99;
    // whiteboard dinding belakang di antara dua ruang meeting
    box(7.6, 3.6, 0.16, mullMat, 2.5, 3.6, -13.15, room).castShadow = false;
    box(7.3, 3.3, 0.1, M(0xf4f0fb, { emissive: 0xd9ccf5, emissiveIntensity: 0.3, roughness: 0.4 }),
      2.5, 3.6, -13.05, room).castShadow = false;
    signBoard(room, 'WORKSPACE', 2.5, 4.85, -12.96, 5.2, 0.8, 0, { bg: '#2ea88a' });
    [0xf2b134, 0xe85d9e, 0x2ea88a, 0xff8a3d, 0x2f7fd0, 0x5da85f, 0x8b5cf6, 0xd64545].forEach((c, i) =>
      box(0.78, 0.78, 0.06, M(c, { roughness: 0.9 }),
        -0.3 + (i % 4) * 1.85, 3.7 - Math.floor(i / 4) * 1.25, -12.96, room).castShadow = false);
    // 3 phone booth silinder kiri-depan
    [[-19, 0xf2b134], [-16.3, 0x2ea88a], [-13.6, 0xe85d9e]].forEach(([bx, bc]) => {
      cyl(1.25, 1.25, 3.6, M(bc, { roughness: 0.7 }), bx, 2.04, 9.8, room);
      cyl(1.32, 1.32, 0.22, mullMat, bx, 3.95, 9.8, room);
      box(0.95, 2.5, 0.12, M(0x22303a, { roughness: 0.5 }), bx, 1.65, 8.62, room);
    });
    // lounge kanan-belakang
    sofaUnit(room, 16.8, -11.6, 0, 6.4, 0x7fc4e8);
    coffeeTable(room, 16.8, -9.4);
    sofaUnit(room, 21.9, -1.5, -Math.PI / 2, 5.0, 0xffb37a);
    plantIn(-21.9, 12.3, 1.35, room); plantIn(21.9, -12.4, 1.2, room);
    plantIn(4, 11.9, 1.1, room); plantIn(-4, 11.9, 1.1, room);
  }
  if (f === 2) {
    // ===== L3 Focus & Library (sama seperti space) =====
    // 5 rak perpustakaan dinding belakang
    for (const sx of [-16, -8, 0, 8, 16]) bookShelf(room, sx, -12.9, 0, 7.4, 4, 9, 4.4);
    // 2 meja fokus panjang + 8 kursi ungu menghadap perpustakaan
    for (const mx of [-10, 2]) {
      const g = new THREE.Group(); g.position.set(mx, 0.24, -4.5); room.add(g);
      box(11, 0.22, 2.9, deskTopMat, 0, 1.55, 0, g);
      for (const dx of [-5, 5]) box(0.36, 1.45, 2.4, deskSideMat, dx, 0.73, 0, g);
      for (const dx of [-3.9, -1.3, 1.3, 3.9]) {
        box(2.0, 1.3, 0.07, mullMat, dx, 2.55, -0.75, g);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.18), nextMonitorMat());
        scr.position.set(dx, 2.55, -0.7); g.add(scr);
        box(1.7, 0.07, 0.55, M(0xe8e2d2, { roughness: 0.6 }), dx, 1.7, 0.35, g).castShadow = false;
        simpleChair(g, dx, 2.5, 0, 0x8b5cf6);
      }
    }
    // ===== tengah ruangan: meja baca komunal (dulu karpet lavender kosong) =====
    // Karpet oval penanda zona, meja panjang 13x3,2 + 8 kursi baca dua sisi,
    // 3 lampu baca, tumpukan buku + mug. Koridor lift (z~6,9, x>8) tetap bebas:
    // tepi selatan meja z=3,6 dan kursi selatan berakhir z~5,2.
    const ovalRug = cyl(7.6, 7.6, 0.06, M(0xcdbcf0, { roughness: 1 }), -1, 0.34, 2.0, room);
    ovalRug.scale.z = 0.52; ovalRug.castShadow = false;
    {
      const g = new THREE.Group(); g.position.set(-1, 0.24, 2.0); room.add(g);
      box(13, 0.24, 3.2, deskTopMat, 0, 1.55, 0, g);
      box(12.6, 0.14, 2.9, M(0x8b5cf6, { roughness: 0.8 }), 0, 1.38, 0, g).castShadow = false;
      for (const dx of [-5.9, 0, 5.9]) box(0.38, 1.45, 2.6, deskSideMat, dx, 0.73, 0, g);
      // kursi baca: utara menghadap meja (ry=PI), selatan menghadap meja (ry=0)
      for (const dx of [-4.8, -1.6, 1.6, 4.8]) {
        simpleChair(g, dx, -2.65, Math.PI, 0x5da85f);
        simpleChair(g, dx, 2.65, 0, 0xa78bfa);
      }
      // lampu baca meja: tangkai + kap kerucut menyala (tanpa point light baru)
      for (const dx of [-4.2, 0, 4.2]) {
        cyl(0.3, 0.36, 0.12, mullMat, dx, 1.73, 0, g);
        cyl(0.05, 0.05, 1.05, mullMat, dx, 2.28, 0, g);
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.55, 18, 1, true),
          M(0x2ea88a, { roughness: 0.5, emissive: 0x1d7a5f, emissiveIntensity: 0.55 }));
        shade.position.set(dx, 2.92, 0); g.add(shade);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 9),
          M(0xffe9bd, { emissive: 0xffd28a, emissiveIntensity: 2.4 }));
        bulb.position.set(dx, 2.78, 0); g.add(bulb);
      }
      // tumpukan buku + mug + kertas di atas meja
      const stackCols = [0xd64545, 0x2f7fd0, 0xf2b134, 0x5da85f, 0xe85d9e, 0x8b5cf6];
      [[-5.6, 0.9], [-2.6, -1.0], [0.9, 1.0], [3.4, -0.9], [5.7, 0.8]].forEach(([bx, bz], si) => {
        for (let i = 0; i < 3; i++)
          box(1.05 - i * 0.12, 0.13, 0.78, M(stackCols[(si + i) % 6], { roughness: 0.9 }),
            bx, 1.74 + i * 0.14, bz, g).rotation.y = (si - 2) * 0.14;
      });
      [[-3.9, 1.05, 0xe85d9e], [2.2, -1.05, 0x2f7fd0], [5.0, -1.0, 0xf2b134]].forEach(([mx, mz, mc]) =>
        cyl(0.16, 0.13, 0.4, M(mc, { roughness: 0.5 }), mx, 1.87, mz, g));
      box(1.5, 0.05, 1.05, M(0xf7f0df, { roughness: 0.9 }), -0.9, 1.7, -0.95, g).rotation.y = 0.18;
      box(1.5, 0.05, 1.05, M(0xf7f0df, { roughness: 0.9 }), 4.1, 1.7, 0.95, g).rotation.y = -0.12;
    }
    // rak rendah pembagi di kedua ujung meja komunal (tinggi 2,3, tidak menutup pandangan)
    bookShelf(room, -9.6, 2.0, Math.PI / 2, 5.6, 2, 7, 2.3);
    bookShelf(room, 8.8, 1.0, -Math.PI / 2, 4.4, 2, 6, 2.0);
    plantIn(9.8, -2.6, 1.15, room); plantIn(-9.8, 8.4, 1.1, room);
    // area santai: sofa ungu/hijau berhadapan + 4 bean bag
    sofaUnit(room, -14, 5.6, 0, 6.2, 0xa78bfa);
    sofaUnit(room, -14, 11.4, Math.PI, 6.2, 0x5da85f);
    [[-4, 8.6, 0xf2b134], [-1, 10.4, 0xe85d9e], [2, 8.6, 0x2ea88a], [5, 10.4, 0x2f7fd0]].forEach(([bx, bz, bc]) => {
      // bean bag duduk di lantai (dasar rata y 0,24) + jahitan keliling + lekukan atas
      blob(1.3, 0.68, 1.3, M(bc, { roughness: 0.95 }), bx, 0.9, bz, room);
      const seam = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.045, 8, 36),
        new THREE.MeshStandardMaterial({ color: bc, roughness: 1 }));
      seam.rotation.x = Math.PI / 2; seam.position.set(bx, 0.62, bz); room.add(seam);
      blob(0.62, 0.2, 0.62, M(bc, { roughness: 1 }), bx, 1.48, bz, room);
    });
    // pantry kecil kanan-depan + partisi kaca (celah sejajar lobi lift)
    counterUnit(room, 17.8, 12.1, 0, 7.2, 0x2ea88a);
    glassWall(room, 12.7, 3.4, 3.8, Math.PI / 2, 4.4);
    glassWall(room, 12.7, 10.1, 2.8, Math.PI / 2, 4.4);
    plantIn(21.2, -11.6, 1.35, room); plantIn(-21.9, 12.3, 1.3, room);
    plantIn(8.5, -11.2, 1.05, room);
  }
  if (f === 3) {
    // ===== L4 Boardroom & CEO — dipoles agar sebagus space =====
    // Layout tetap seperti space (boardroom tengah, CEO kaca kiri-belakang,
    // lounge kanan, trofi belakang-kanan); yang ditingkatkan material,
    // proporsi, dan detail. Pintu lift (x~23, z 6,9), pintu CEO
    // (x -19,6..-16, z=-1) dan koridornya tetap bebas furnitur.
    const walnut = M(0x6e5238, { roughness: 0.8 });
    const walnutDark = M(0x5a4230, { roughness: 0.85 });
    const brass = M(0xc9a25e, { roughness: 0.32, metalness: 0.8 });
    const leather = M(0x22303a, { roughness: 0.92 });
    const leatherTan = M(0xa9713f, { roughness: 0.7 });
    const cream = M(0xf7f0df, { roughness: 0.9 });
    // --- karpet berlapis di bawah boardroom (di atas karpet krem generik) ---
    box(19.5, 0.07, 11.5, leather, 0, 0.34, 0, room).castShadow = false;
    box(18.7, 0.075, 10.7, leatherTan, 0, 0.345, 0, room).castShadow = false;
    box(17.9, 0.08, 9.9, cream, 0, 0.35, 0, room).castShadow = false;
    for (const sx of [-6, 0, 6])
      box(0.16, 0.085, 9.9, brass, sx, 0.355, 0, room).castShadow = false;
    // --- panel dinding belakang: slat kayu mengapit layar + wainscot ---
    for (let i = 0; i < 9; i++) {
      box(0.42, 5.6, 0.14, i % 2 ? walnut : walnutDark, -11.6 + i * 0.72, 3.1, -13.18, room).castShadow = false;
      box(0.42, 5.6, 0.14, i % 2 ? walnutDark : walnut, 6.2 + i * 0.72, 3.1, -13.18, room).castShadow = false;
    }
    box(44, 1.15, 0.14, walnutDark, 0, 0.82, -13.2, room).castShadow = false;
    box(44, 0.12, 0.18, brass, 0, 1.45, -13.18, room).castShadow = false;
    // sconce dinding hangat di sela slat (emissive, tanpa point light baru)
    for (const sx of [-8.7, 9.1]) {
      box(0.16, 1.5, 0.16, brass, sx, 4.3, -13.05, room).castShadow = false;
      box(0.34, 1.1, 0.3, M(0xffe9bd, { emissive: 0xffd28a, emissiveIntensity: 2.4 }),
        sx, 4.3, -12.92, room).castShadow = false;
    }
    // --- kursi eksekutif membulat: bantalan, lengan, kaki bintang beroda ---
    function execChair(parent, x, z, ry, main = leather, accent = leatherTan) {
      const g = new THREE.Group(); g.position.set(x, 0.24, z); g.rotation.y = ry; parent.add(g);
      blob(0.92, 0.22, 0.86, main, 0, 1.06, 0, g);
      const back = blob(0.88, 0.88, 0.2, main, 0, 2.02, 0.74, g); back.rotation.x = 0.12;
      const backPanel = blob(0.58, 0.58, 0.08, leather, 0, 2.02, 0.9, g); backPanel.rotation.x = 0.12;
      const head = box(0.92, 0.4, 0.3, main, 0, 3.02, 0.88, g); head.rotation.x = 0.12;
      for (const dx of [-0.28, 0.28]) {
        const post = cyl(0.04, 0.04, 0.34, brass, dx, 2.8, 0.82, g);
        post.rotation.x = 0.12; post.castShadow = false;
      }
      // jahitan tengah sandaran + bantal lumbar tan
      box(1.2, 0.62, 0.24, accent, 0, 1.62, 0.52, g).rotation.x = 0.12;
      for (const dx of [-0.98, 0.98]) {
        cyl(0.06, 0.06, 0.62, brass, dx, 1.35, 0.42, g);
        const arm = box(0.3, 0.22, 1.4, main, dx, 1.72, 0.02, g);
        arm.castShadow = false;
      }
      cyl(0.11, 0.14, 0.85, mullMat, 0, 0.58, 0, g);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.35;
        limb(new THREE.Vector3(0, 0.24, 0),
          new THREE.Vector3(Math.cos(a) * 0.92, 0.15, Math.sin(a) * 0.92), 0.065, mullMat, g);
        cyl(0.14, 0.14, 0.12, walnutDark, Math.cos(a) * 0.98, 0.14, Math.sin(a) * 0.98, g);
      }
      return g;
    }
    // --- meja boardroom walnut + runner brass + set per kursi ---
    const bt = new THREE.Group(); bt.position.set(0, 0.24, 0); room.add(bt);
    box(13.2, 0.3, 4.7, walnut, 0, 1.68, 0, bt);
    box(13.45, 0.14, 4.95, walnutDark, 0, 1.5, 0, bt);
    box(12.7, 0.08, 1.15, leather, 0, 1.86, 0, bt).castShadow = false;
    for (const sz of [-0.62, 0.62])
      box(12.7, 0.09, 0.09, brass, 0, 1.86, sz, bt).castShadow = false;
    for (const dx of [-5.4, 5.4]) {
      box(0.65, 1.42, 3.7, walnutDark, dx, 0.72, 0, bt);
      box(0.8, 0.16, 3.9, brass, dx, 0.1, 0, bt).castShadow = false;
    }
    box(10.2, 0.55, 0.3, walnutDark, 0, 1.05, 0, bt);
    // centerpiece: vas + tanaman + karaf & gelas di runner
    cyl(0.42, 0.3, 0.62, brass, 0, 2.2, 0, bt);
    const centerLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10),
      M(0x5da85f, { roughness: 1, flatShading: true }));
    centerLeaf.position.set(0, 2.85, 0); centerLeaf.castShadow = true; bt.add(centerLeaf);
    for (const dx of [-3.4, 3.4]) {
      cyl(0.2, 0.26, 0.72, M(0xbfe3f5, { roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.28, depthWrite: false }),
        dx, 2.26, 0, bt).castShadow = false;
      cyl(0.07, 0.07, 0.22, brass, dx, 2.72, 0, bt).castShadow = false;
    }
    const seatCols = [0xe8730c, 0x2ea88a, 0x2f7fd0, 0xe85d9e];
    [-4.8, -1.6, 1.6, 4.8].forEach((cx, i) => {
      for (const side of [-1, 1]) {
        execChair(bt, cx, side * 3.45, side < 0 ? Math.PI : 0);
        const zSeat = side * 1.62;
        // alas kulit + dokumen ber-header warna + pulpen
        box(1.7, 0.05, 1.35, leather, cx, 1.86, zSeat, bt).castShadow = false;
        const doc = box(1.15, 0.05, 1.5, cream, cx - 0.12, 1.9, zSeat, bt);
        doc.castShadow = false; doc.rotation.y = side * (0.06 + i * 0.03);
        box(1.15, 0.055, 0.3, M(seatCols[i], { roughness: 0.8 }),
          cx - 0.12, 1.905, zSeat - side * 0.58, bt).castShadow = false;
        const pen = cyl(0.035, 0.035, 0.85, brass, cx + 0.62, 1.92, zSeat, bt);
        pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.4; pen.castShadow = false;
        // gelas air + tatakan
        cyl(0.3, 0.3, 0.04, brass, cx + 0.95, 1.86, zSeat - side * 0.42, bt).castShadow = false;
        cyl(0.17, 0.14, 0.44, M(0xbfe3f5, { roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.28, depthWrite: false }),
          cx + 0.95, 2.1, zSeat - side * 0.42, bt).castShadow = false;
        // mikrofon leher angsa menghadap kursi
        const micBase = new THREE.Vector3(cx - 0.85, 1.88, side * 0.95);
        const micMid = new THREE.Vector3(cx - 0.85, 2.5, side * 1.05);
        const micTip = new THREE.Vector3(cx - 0.85, 2.62, side * 1.45);
        cyl(0.22, 0.26, 0.09, walnutDark, micBase.x, 1.88, micBase.z, bt).castShadow = false;
        limb(micBase, micMid, 0.035, mullMat, bt).castShadow = false;
        limb(micMid, micTip, 0.035, mullMat, bt).castShadow = false;
        blob(0.11, 0.11, 0.16, walnutDark, micTip.x, micTip.y, micTip.z, bt).castShadow = false;
      }
    });
    // kursi ujung (ketua) sedikit lebih besar, aksen tan penuh
    const headChairL = execChair(bt, -8.1, 0, -Math.PI / 2, leatherTan, leather);
    headChairL.scale.setScalar(1.12);
    const headChairR = execChair(bt, 8.1, 0, Math.PI / 2, leather, leatherTan);
    headChairR.scale.setScalar(1.12);
    for (const sx of [-1, 1]) {
      box(1.35, 0.05, 1.7, leather, sx * 5.95, 1.86, 0, bt).castShadow = false;
      box(1.15, 0.05, 1.5, cream, sx * 5.95, 1.9, 0, bt).castShadow = false;
    }
    // lampu linear brass di atas meja (emissive, tanpa point light baru)
    for (const dx of [-4.4, 0, 4.4])
      cyl(0.035, 0.035, 1.5, brass, dx, FH - 1.0, 0, room).castShadow = false;
    box(11.6, 0.16, 0.5, brass, 0, FH - 1.78, 0, room).castShadow = false;
    box(11.2, 0.12, 0.34, M(0xffe9bd, { emissive: 0xffd28a, emissiveIntensity: 2.4 }),
      0, FH - 1.9, 0, room).castShadow = false;
    // layar command center dinding belakang, bingkai brass
    box(14.6, 4.9, 0.16, brass, 0, 4.15, -13.14, room).castShadow = false;
    analyticsScreen(room, 0, 4.15, -13.02, 14.1, 4.45, 0);
    plantIn(-10.9, -11.7, 1.35, room); plantIn(11.9, -11.7, 1.2, room);
    // --- ruang kaca CEO kiri-belakang, bukaan pintu x -19,6..-16 ---
    glassWall(room, -12.6, -6.5, 11, Math.PI / 2, 5.2);
    glassWall(room, -21.3, -1, 3.4, 0, 5.2);
    glassWall(room, -14.3, -1, 3.4, 0, 5.2);
    box(3.6, 0.5, 0.24, mullMat, -17.8, 5.45, -1, room);
    // karpet CEO + meja eksekutif custom menghadap pintu
    box(9.6, 0.07, 10.6, leather, -17.8, 0.33, -7, room).castShadow = false;
    box(8.9, 0.075, 9.9, cream, -17.8, 0.335, -7, room).castShadow = false;
    const ceo = new THREE.Group(); ceo.position.set(-17.8, 0.24, -8.6); room.add(ceo);
    box(6.4, 0.3, 2.9, walnut, 0, 1.66, 0, ceo);
    box(6.65, 0.14, 3.15, walnutDark, 0, 1.48, 0, ceo);
    for (const dx of [-2.85, 2.85]) {
      box(0.95, 1.4, 2.6, walnutDark, dx, 0.72, 0, ceo);
      for (let d = 0; d < 3; d++)
        box(0.8, 0.07, 0.08, brass, dx, 0.45 + d * 0.42, 1.34, ceo).castShadow = false;
    }
    // monitor analytics + alas kulit + dokumen + lampu meja brass
    box(2.9, 1.85, 0.09, mullMat, -0.9, 2.95, -0.75, ceo);
    const ceoScr = new THREE.Mesh(new THREE.PlaneGeometry(2.72, 1.68),
      new THREE.MeshBasicMaterial({ map: analyticsTex }));
    ceoScr.position.set(-0.9, 2.95, -0.69); ceo.add(ceoScr);
    cyl(0.07, 0.07, 0.85, mullMat, -0.9, 2.2, -0.85, ceo);
    box(2.2, 0.05, 1.5, leather, 0.4, 1.84, 0.55, ceo).castShadow = false;
    box(1.2, 0.06, 1.55, cream, 0.35, 1.88, 0.55, ceo).castShadow = false;
    box(1.2, 0.065, 0.32, M(0xe8730c, { roughness: 0.8 }), 0.35, 1.885, -0.05, ceo).castShadow = false;
    cyl(0.34, 0.4, 0.12, brass, 2.45, 1.87, -0.7, ceo);
    limb(new THREE.Vector3(2.45, 1.9, -0.7), new THREE.Vector3(2.2, 3.0, -0.45), 0.05, brass, ceo);
    const ceoShade = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.55, 20, 1, true),
      pendantShade);
    ceoShade.position.set(2.12, 3.08, -0.38); ceoShade.rotation.z = 0.5; ceo.add(ceoShade);
    const ceoBulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 9),
      M(0xffe9bd, { emissive: 0xffd28a, emissiveIntensity: 2.4 }));
    ceoBulb.position.set(2.02, 2.92, -0.34); ceo.add(ceoBulb);
    // tumpukan buku + mug + tanaman kecil di meja CEO
    [[-2.55, 0.75, 0xd64545], [-2.5, 0.72, 0x2f7fd0], [-2.58, 0.78, 0xf2b134]].forEach(([bx, bz, bc], i) =>
      box(1.05 - i * 0.1, 0.14, 0.78, M(bc, { roughness: 0.9 }), bx, 1.88 + i * 0.15, bz, ceo)
        .rotation.y = i * 0.16);
    cyl(0.17, 0.14, 0.42, M(0xe8730c, { roughness: 0.8 }), 1.75, 2.02, 0.8, ceo);
    plantIn(2.6, 0.85, 0.42, ceo).position.y = 1.81;
    // kursi CEO di belakang meja + 2 kursi tamu di depan (koridor pintu bebas:
    // tamu di z lokal 3,4 = dunia -5,2, pintu di z=-1 tetap lega)
    const ceoChair = execChair(ceo, 0, -2.55, Math.PI, leatherTan, leather);
    ceoChair.scale.setScalar(1.15);
    execChair(ceo, -1.7, 3.4, 0);
    execChair(ceo, 1.7, 3.4, 0);
    // rak buku + kredenza dinding belakang CEO, sign CEO di atasnya
    bookShelf(room, -20.6, -12.75, 0, 4.6, 3, 7, 3.4);
    box(4.4, 1.5, 1.1, walnutDark, -14.9, 0.99, -12.7, room);
    box(4.6, 0.14, 1.25, walnut, -14.9, 1.8, -12.7, room);
    plantIn(-16.2, -12.7, 0.5, room).position.y = 1.87;
    signBoard(room, 'CEO', -17.8, 5.35, -13.1, 2.8, 0.8, 0);
    // sofa CEO dinding barat + bantal + meja samping + lampu lantai
    sofaUnit(room, -21.85, -5.9, Math.PI / 2, 5.0, 0x22303a);
    box(1.05, 1.05, 0.36, M(0xe8730c, { roughness: 0.95 }), -21.7, 1.85, -7.6, room).rotation.z = 0.2;
    box(1.05, 1.05, 0.36, cream, -21.7, 1.85, -4.3, room).rotation.z = -0.15;
    cyl(0.55, 0.55, 0.12, walnut, -21.9, 1.35, -2.6, room);
    cyl(0.07, 0.09, 1.1, brass, -21.9, 0.8, -2.6, room);
    cyl(0.3, 0.36, 0.14, brass, -13.4, 0.32, -11.9, room);
    cyl(0.05, 0.05, 3.4, brass, -13.4, 2.0, -11.9, room);
    const floorShade = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.8, 20, 1, true),
      cream);
    floorShade.position.set(-13.4, 3.95, -11.9); room.add(floorShade);
    plantIn(-21.6, -11.9, 1.15, room);
    // --- lounge eksekutif kanan-depan: karpet, bantal, detail meja kopi ---
    box(11.5, 0.07, 9.5, M(0x5da85f, { roughness: 0.95 }), 17.6, 0.33, 7.4, room).castShadow = false;
    box(10.8, 0.075, 8.8, cream, 17.6, 0.335, 7.4, room).castShadow = false;
    sofaUnit(room, 16.5, 9.2, Math.PI, 6.4, 0x5da85f);
    sofaUnit(room, 21.6, 2.4, -Math.PI / 2, 5.0, 0xf2b134);
    box(1.15, 1.15, 0.4, M(0xe85d9e, { roughness: 0.95 }), 14.6, 1.9, 9.0, room).rotation.x = -0.25;
    box(1.15, 1.15, 0.4, cream, 18.4, 1.9, 9.0, room).rotation.x = -0.25;
    box(1.15, 1.15, 0.4, M(0x2f7fd0, { roughness: 0.95 }), 21.4, 1.9, 0.9, room).rotation.z = 0.2;
    coffeeTable(room, 15.2, 7.15, 4.6);   // selatan koridor pintu lift/titik tunggu
    box(1.25, 0.14, 0.9, M(0x8b5cf6, { roughness: 0.9 }), 14.4, 1.24, 7.0, room).rotation.y = 0.2;
    box(1.1, 0.13, 0.82, M(0xe8730c, { roughness: 0.9 }), 14.45, 1.37, 7.02, room).rotation.y = -0.1;
    cyl(0.17, 0.14, 0.42, M(0x2ea88a, { roughness: 0.5 }), 16.1, 1.38, 7.45, room);
    plantIn(15.2, 6.55, 0.45, room).position.y = 1.17;
    // lampu lantai lounge + tanaman sudut
    cyl(0.32, 0.38, 0.14, brass, 20.9, 0.32, 11.9, room);
    cyl(0.05, 0.05, 3.6, brass, 20.9, 2.1, 11.9, room);
    const loungeShade = new THREE.Mesh(new THREE.ConeGeometry(0.78, 0.85, 20, 1, true),
      cream);
    loungeShade.position.set(20.9, 4.15, 11.9); room.add(loungeShade);
    plantIn(12.3, 12.2, 1.25, room);
    // --- lemari trofi kaca dinding belakang kanan: 2 rak, 8 piala, backlight ---
    const trophy = new THREE.Group(); trophy.position.set(17.5, 0.24, -12.75); room.add(trophy);
    box(6.6, 4.3, 0.7, walnutDark, 0, 2.15, -0.25, trophy);
    box(6.9, 0.22, 1.05, walnut, 0, 4.42, 0, trophy);
    box(6.9, 0.3, 1.05, walnut, 0, 0.15, 0, trophy);
    for (const sx of [-3.3, 3.3]) box(0.22, 4.3, 1.0, walnut, sx, 2.15, 0, trophy);
    box(6.4, 0.14, 0.9, walnut, 0, 2.25, 0, trophy);
    box(6.2, 0.1, 0.12, M(0xffe9bd, { emissive: 0xffd28a, emissiveIntensity: 2.4 }),
      0, 4.22, 0.32, trophy).castShadow = false;
    box(6.2, 0.1, 0.12, M(0xffe9bd, { emissive: 0xffd28a, emissiveIntensity: 2.4 }),
      0, 2.42, 0.32, trophy).castShadow = false;
    const gold = M(0xd8b95e, { metalness: 0.8, roughness: 0.28 });
    const silver = gold;
    for (let shelf = 0; shelf < 2; shelf++) {
      const yBase = shelf === 0 ? 0.3 : 2.32;
      for (let i = 0; i < 4; i++) {
        const tx = -2.4 + i * 1.6;
        const mat = (i + shelf) % 3 === 2 ? silver : gold;
        box(0.72, 0.16, 0.55, walnutDark, tx, yBase + 0.08, 0.05, trophy);
        cyl(0.09, 0.17, 0.42, mat, tx, yBase + 0.37, 0.05, trophy);
        cyl(0.38, 0.2, 0.8, mat, tx, yBase + 0.95, 0.05, trophy);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 9), mat);
        ball.position.set(tx, yBase + 1.52, 0.05); ball.castShadow = true; trophy.add(ball);
        // pegangan piala dua sisi
        for (const hx of [-0.42, 0.42]) {
          const handle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 8, 18), mat);
          handle.position.set(tx + hx, yBase + 1.02, 0.05); trophy.add(handle);
        }
        box(0.55, 0.2, 0.05, brass, tx, yBase + 0.2, 0.36, trophy).castShadow = false;
      }
    }
    const trophyGlass = box(6.5, 4.15, 0.06,
      M(0xbfe3f5, { roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.28, depthWrite: false }),
      0, 2.2, 0.52, trophy);
    trophyGlass.castShadow = false;
    signBoard(room, 'PENCAPAIAN', 17.5, 5.25, -13.12, 4.6, 0.72, 0, { bg: '#22303a' });
    plantIn(-11.9, 12.3, 1.25, room); plantIn(8.9, 12.3, 1.1, room);
    // karya dinding barat + timur (bingkai walnut, bidang warna tenang)
    for (const [ax, az, ry, col] of [
      [-23.25, 6.5, Math.PI / 2, 0x2ea88a], [-23.25, 10.5, Math.PI / 2, 0xe8730c],
      [23.25, -8.5, -Math.PI / 2, 0x8b5cf6],
    ]) {
      const art = new THREE.Group(); art.position.set(ax, 3.9, az); art.rotation.y = ry; room.add(art);
      box(3.3, 4.3, 0.14, walnutDark, 0, 0, 0, art).castShadow = false;
      box(2.9, 3.9, 0.16, cream, 0, 0, 0.02, art).castShadow = false;
      const disc = cyl(0.95, 0.95, 0.1, M(col, { roughness: 0.85 }), -0.4, 0.7, 0.12, art);
      disc.rotation.x = Math.PI / 2; disc.castShadow = false;
      box(1.9, 0.5, 0.1, M(col, { roughness: 0.85 }), 0.25, -1.15, 0.12, art).castShadow = false;
      box(1.3, 0.28, 0.1, walnut, -0.55, -1.75, 0.12, art).castShadow = false;
    }
  }
}

  Object.assign(ctx, { UPPER_FLOORS, genericDesk });
}
