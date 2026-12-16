import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 2954-3140), perilaku dipertahankan. */
export function buildLift(ctx: WorldContext) {
  const { M, box, cyl, signTexture, office, BW, FH, FLOORS, BH, wallMat, STAIR_DOOR_Z, mullMat, roofMat, limb } = ctx;
// ---------- lift kaca timur (menggantikan menara tangga) ----------
// lokal office: shaft x 24..31, z 1.2..9.8; kabin di tengah z=6.9 sejajar
// bukaan pintu timur tiap lantai. Pintu shaft per lantai + pintu kabin
// geser; indikator lantai di atas pintu (luar) dan di dalam kabin.
const LIFT = { x: 27.5, z: STAIR_DOOR_Z };
const liftState = { y: 0, floor: 0, door: 0, dir: 0, moving: false };
ctx.liftCabin = undefined; ctx.liftCabinDoors = []; ctx.liftShaftDoors = []; ctx.liftIndicators = [];
function liftIndicatorTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { c, t };
}
let lastIndicatorKey = '';
function drawLiftIndicators() {
  const f = Math.max(0, Math.min(3, Math.round(liftState.y / FH))) + 1;
  const arrow = liftState.moving ? (liftState.dir > 0 ? '▲' : '▼') : '●';
  const key = f + arrow;
  if (key === lastIndicatorKey) return;   // jangan gambar/upload canvas tiap frame
  lastIndicatorKey = key;
  for (const ind of ctx.liftIndicators) {
    const g = ind.c.getContext('2d')!;
    g.fillStyle = '#141c26'; g.fillRect(0, 0, 512, 160);
    g.strokeStyle = 'rgba(240,201,138,.7)'; g.lineWidth = 5;
    g.strokeRect(8, 8, 496, 144);
    g.fillStyle = '#f0c98a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 84px "Segoe UI", system-ui, sans-serif';
    g.fillText('L' + f + ' ' + arrow, 256, 84);
    ind.t.needsUpdate = true;
  }
  // tombol panel kabin: lantai kabin menyala
  if (ctx.liftCabin) ctx.liftCabin.userData.buttons.forEach((b, i) => {
    b.material.emissiveIntensity = i === f - 1 ? 1.9 : 0.25;
  });
}
function applyLift() {
  ctx.liftCabin.position.y = liftState.y;
  const k = liftState.door * liftState.door * (3 - 2 * liftState.door);
  for (const leaf of ctx.liftCabinDoors)
    leaf.m.position.z = leaf.closed + (leaf.open - leaf.closed) * k;
  ctx.liftShaftDoors.forEach((leaves, f) => {
    const amt = Math.abs(liftState.y - f * FH) < 0.06 ? k : 0;
    for (const leaf of leaves)
      leaf.m.position.z = leaf.closed + (leaf.open - leaf.closed) * amt;
  });
  drawLiftIndicators();
}
{
  const TX0 = 24, TX1 = 31, TZ0 = 1.2, TZ1 = 9.8;
  const shaftGlass = M(0x9fc4d8, { roughness: 0.14, metalness: 0.2, transparent: true, opacity: 0.18, depthWrite: false });
  const shaft = new THREE.Group(); office.add(shaft);
  // tiang sudut + balok keliling tiap lantai + atap shaft + sign LIFT
  for (const px of [TX0 + 0.25, TX1 - 0.25]) for (const pz of [TZ0 + 0.25, TZ1 - 0.25])
    box(0.5, BH, 0.5, mullMat, px, BH / 2, pz, shaft);
  for (let f = 0; f <= FLOORS; f++) {
    const y = f * FH;
    box(TX1 - TX0, 0.42, 0.42, mullMat, (TX0 + TX1) / 2, y + 0.1, TZ0 + 0.25, shaft);
    box(TX1 - TX0, 0.42, 0.42, mullMat, (TX0 + TX1) / 2, y + 0.1, TZ1 - 0.25, shaft);
    box(0.42, 0.42, TZ1 - TZ0, mullMat, TX1 - 0.25, y + 0.1, (TZ0 + TZ1) / 2, shaft);
    box(0.42, 0.42, TZ1 - TZ0, mullMat, TX0 + 0.25, y + 0.1, (TZ0 + TZ1) / 2, shaft);
  }
  box(TX1 - TX0 + 1.4, 0.55, TZ1 - TZ0 + 1.4, roofMat, (TX0 + TX1) / 2, BH + 0.55, (TZ0 + TZ1) / 2, shaft);
  const liftSignTex = signTexture('LIFT', { w: 768, h: 220, font: 130, spacing: 22 });
  const liftSign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.32),
    new THREE.MeshStandardMaterial({ map: liftSignTex, emissive: 0xffffff, emissiveMap: liftSignTex, emissiveIntensity: 0.45, roughness: 0.6 }));
  liftSign.rotation.y = Math.PI / 2;
  liftSign.position.set(TX1 + 0.06, BH - 1.4, LIFT.z); shaft.add(liftSign);
  // dinding kaca shaft timur/utara/selatan + mullion + rel pemandu kabin
  for (let f = 0; f < FLOORS; f++) {
    const y = f * FH + FH / 2;
    const east = box(0.22, FH - 0.7, TZ1 - TZ0 - 0.8, shaftGlass, TX1 - 0.12, y, (TZ0 + TZ1) / 2, shaft);
    east.castShadow = false;
    for (const pz of [TZ0 + 0.12, TZ1 - 0.12]) {
      const end = box(TX1 - TX0 - 0.8, FH - 0.7, 0.22, shaftGlass, (TX0 + TX1) / 2, y, pz, shaft);
      end.castShadow = false;
    }
    for (const mz of [3.2, 5.5, 8.3])
      box(0.34, FH - 0.6, 0.24, mullMat, TX1 - 0.14, y, mz, shaft).castShadow = false;
    box(0.16, 0.16, TZ1 - TZ0 - 2, M(0xffd9a0, { emissive: 0xffb45e, emissiveIntensity: 1.2 }),
      TX1 - 0.55, f * FH + FH - 0.55, (TZ0 + TZ1) / 2, shaft).castShadow = false;
    // lantai lobi lift tiap lantai rata lantai ruangan (+0.24)
    box(1.1, 0.3, TZ1 - TZ0 - 0.6, M(0xcbb691, { roughness: 0.85 }),
      TX0 + 0.55, f * FH + 0.09, (TZ0 + TZ1) / 2, shaft);
    box(TX1 - TX0 - 0.6, 0.3, 2.6, M(0xcbb691, { roughness: 0.85 }),
      (TX0 + TX1) / 2, f * FH + 0.09, TZ0 + 1.55, shaft);
  }
  for (const rz of [4.15, 9.65])
    box(0.3, BH, 0.3, M(0x51606e, { roughness: 0.45, metalness: 0.5 }), TX1 - 0.75, BH / 2, rz, shaft);
  // pintu shaft + indikator + sign lantai di sisi ruangan (barat)
  for (let f = 0; f < FLOORS; f++) {
    const y0 = f * FH;
    for (const dz of [-1.62, 1.62])
      box(0.5, 4.85, 0.36, mullMat, TX0 + 0.1, y0 + 2.42, LIFT.z + dz, shaft);
    box(0.5, 0.4, 3.6, mullMat, TX0 + 0.1, y0 + 4.78, LIFT.z, shaft);
    // frame pintu di sisi ruangan: kusen menonjol dari panel dinding agar
    // bukaan terbaca sebagai pintu lift, bukan lubang di tembok
    const frameMat = M(0x8a6f4d, { roughness: 0.45, metalness: 0.35 });
    for (const dz of [-1.58, 1.58])
      box(0.34, 4.95, 0.42, frameMat, BW / 2 - 0.72, y0 + 2.48, LIFT.z + dz, shaft);
    box(0.34, 0.46, 3.58, frameMat, BW / 2 - 0.72, y0 + 4.82, LIFT.z, shaft);
    // vestibule pendek dinding->pintu shaft: dinding samping + plafon,
    // ambang logam rata lantai menyambung ruangan ke kabin
    for (const dz of [-1.68, 1.68])
      box(0.72, 4.85, 0.22, wallMat, TX0 - 0.32, y0 + 2.42, LIFT.z + dz, shaft);
    box(0.72, 0.22, 3.58, wallMat, TX0 - 0.32, y0 + 4.96, LIFT.z, shaft);
    box(1.9, 0.09, 3.14, M(0x9aa7b1, { roughness: 0.35, metalness: 0.6 }),
      TX0 + 0.28, y0 + 0.2, LIFT.z, shaft).castShadow = false;
    const leaves = [];
    for (const sz of [-1, 1]) {
      const leaf = new THREE.Group();
      leaf.position.set(TX0 + 0.18, y0, LIFT.z + sz * 0.78); shaft.add(leaf);
      box(0.16, 4.9, 1.56, M(0xb9c4cc, { roughness: 0.35, metalness: 0.55 }), 0, 2.45, 0, leaf);
      box(0.2, 1.5, 0.9, shaftGlass, 0, 3.1, 0, leaf).castShadow = false;
      leaves.push({ m: leaf, closed: LIFT.z + sz * 0.78, open: LIFT.z + sz * 2.25 });
    }
    ctx.liftShaftDoors.push(leaves);
    const ind = liftIndicatorTexture(); ctx.liftIndicators.push(ind);
    const indMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.78),
      new THREE.MeshStandardMaterial({ map: ind.t, emissive: 0xffffff, emissiveMap: ind.t, emissiveIntensity: 0.55, roughness: 0.6 }));
    indMesh.rotation.y = -Math.PI / 2;
    indMesh.scale.set(0.82, 0.62, 1);
    // di muka header frame pintu: terlihat dari titik tunggu lobi
    box(0.14, 0.56, 2.2, mullMat, BW / 2 - 0.94, y0 + 4.82, LIFT.z, shaft);
    indMesh.position.set(BW / 2 - 1.02, y0 + 4.82, LIFT.z); shaft.add(indMesh);
    // panel tombol panggil di samping pintu, menempel muka panel ruangan
    box(0.18, 1.15, 0.55, mullMat, BW / 2 - 0.76, y0 + 2.5, LIFT.z + 2.2, shaft);
    for (const dy of [0.26, -0.26]) {
      const btn = cyl(0.13, 0.13, 0.12,
        M(0xffd9a0, { emissive: 0xffb45e, emissiveIntensity: 0.9 }), BW / 2 - 0.88, y0 + 2.5 + dy, LIFT.z + 2.2, shaft, 14);
      btn.material = btn.material.clone();   // material cache bersama: clone agar highlight per tombol
    btn.rotation.z = Math.PI / 2;
    }
  }
  // ---- kabin lift kaca ----
  ctx.liftCabin = new THREE.Group();
  ctx.liftCabin.position.set(0, 0, 0); office.add(ctx.liftCabin);
  const cab = ctx.liftCabin;
  const cabFrame = M(0x33424f, { roughness: 0.4, metalness: 0.45 });
  box(5.9, 0.34, 5.5, M(0x8a97a5, { roughness: 0.5, metalness: 0.4 }), LIFT.x, 0.05, LIFT.z, cab);
  box(5.5, 0.12, 5.1, M(0xd8c39a, { roughness: 0.7 }), LIFT.x, 0.18, LIFT.z, cab).castShadow = false;
  box(5.9, 0.4, 5.5, cabFrame, LIFT.x, 5.15, LIFT.z, cab);
  box(4.6, 0.14, 3.8, M(0xfff2cf, { emissive: 0xffe2a8, emissiveIntensity: 1.6 }),
    LIFT.x, 4.92, LIFT.z, cab).castShadow = false;
  for (const px of [LIFT.x - 2.8, LIFT.x + 2.8]) for (const pz of [LIFT.z - 2.6, LIFT.z + 2.6])
    box(0.34, 5.0, 0.34, cabFrame, px, 2.65, pz, cab);
  // kaca timur/utara/selatan kabin (pemandangan saat naik)
  const cabGlass = M(0xa9cddd, { roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.22, depthWrite: false });
  box(0.16, 4.3, 5.0, cabGlass, LIFT.x + 2.82, 2.7, LIFT.z, cab).castShadow = false;
  for (const sz of [-1, 1])
    box(5.5, 4.3, 0.16, cabGlass, LIFT.x, 2.7, LIFT.z + sz * 2.62, cab).castShadow = false;
  // dinding barat kabin: panel samping + pintu geser
  for (const sz of [-1, 1]) {
    box(0.2, 4.7, 1.15, cabFrame, LIFT.x - 2.85, 2.7, LIFT.z + sz * 2.15, cab);
    const leaf = new THREE.Group();
    leaf.position.set(LIFT.x - 2.85, 0, LIFT.z + sz * 0.78); cab.add(leaf);
    box(0.16, 4.9, 1.56, M(0xc7d2da, { roughness: 0.3, metalness: 0.55 }), 0, 2.45, 0, leaf);
    box(0.2, 1.6, 0.95, cabGlass, 0, 3.4, 0, leaf).castShadow = false;
    ctx.liftCabinDoors.push({ m: leaf, closed: LIFT.z + sz * 0.78, open: LIFT.z + sz * 2.25 });
  }
  box(0.24, 0.5, 3.4, cabFrame, LIFT.x - 2.85, 5.0, LIFT.z, cab);
  // handrail timur + panel tombol & indikator di dinding pintu (barat),
  // agar penumpang yang menghadap pintu melihatnya selama perjalanan
  limb(new THREE.Vector3(LIFT.x + 2.58, 2.35, LIFT.z - 2.3),
       new THREE.Vector3(LIFT.x + 2.58, 2.35, LIFT.z + 2.3), 0.05, cabFrame, cab);
  box(0.18, 2.1, 0.62, cabFrame, LIFT.x - 2.7, 2.75, LIFT.z + 2.15, cab);
  ctx.liftCabin.userData.buttons = [];
  for (let i = 0; i < 4; i++) {
    const btn = cyl(0.11, 0.11, 0.12,
      M(0xffd9a0, { emissive: 0xffb45e, emissiveIntensity: 0.25 }),
      LIFT.x - 2.58, 3.5 - i * 0.5, LIFT.z + 2.15, cab, 16);
    btn.rotation.z = Math.PI / 2;
    ctx.liftCabin.userData.buttons.push(btn);
  }
  const indIn = liftIndicatorTexture(); ctx.liftIndicators.push(indIn);
  const indInMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.46),
    new THREE.MeshStandardMaterial({ map: indIn.t, emissive: 0xffffff, emissiveMap: indIn.t, emissiveIntensity: 0.6, roughness: 0.6 }));
  indInMesh.rotation.y = Math.PI / 2;   // menghadap ke dalam kabin
  indInMesh.position.set(LIFT.x - 2.7, 5.0, LIFT.z); cab.add(indInMesh);
  const cabLight = new THREE.PointLight(0xffe9c9, 26, 30, 1.8);
  cabLight.position.set(LIFT.x, 4.6, LIFT.z); cab.add(cabLight);
  applyLift();
}
(window as any).__liftSet = (floor, door = 0) => {   // posisi kabin untuk audit visual
  liftState.y = floor * FH; liftState.floor = floor; liftState.door = door;
  liftState.moving = false; liftState.dir = 0; ctx.liftIdleT = 0; applyLift();
};
(window as any).__liftAudit = () => ({
  floor: liftState.floor, y: Math.round(liftState.y * 10) / 10,
  door: Math.round(liftState.door * 100) / 100, moving: liftState.moving,
  journey: ctx.journey ? ctx.journey.steps[ctx.journey.i]?.type : null,
});

  Object.assign(ctx, { LIFT, liftState, liftIndicatorTexture, drawLiftIndicators, applyLift });
}
