import * as THREE from 'three';
import type { WorldContext } from '../types';
import { peopleFaceMesh } from '../agents/face';

/** Modul hasil migrasi dari main.js (baris 634-839), perilaku dipertahankan. */
export function initTraffic(ctx: WorldContext) {
  const { scene, M, box, cyl, ROAD_LEN, roadPoint } = ctx;
// ---------- kendaraan: 4 mobil + 4 bus, hanya di jalan ----------
const headlampMat = M(0xffe9b0, { emissive: 0xffd97a, emissiveIntensity: 1.6 });
// Kaca kendaraan tembus pandang (beda dari glassMat gedung yang opak) agar
// sopir + interior terlihat; depthWrite mati, renderOrder di bawah wajah.
const vehicleGlassMat = M(0xa8c8dc, {
  transparent: true, opacity: 0.36, roughness: 0.12, metalness: 0.1, depthWrite: false,
});
function glassBox(w, h, d, x, y, z, parent) {
  const m = box(w, h, d, vehicleGlassMat, x, y, z, parent);
  m.castShadow = false; m.receiveShadow = false; m.renderOrder = 2;
  return m;
}
// Sopir + interior: semua part opak memakai 1 material vertex-color bersama,
// jadi merge per kendaraan (three/merge.ts) menggabungkannya menjadi 1 mesh
// per kendaraan + 1 mesh wajah pool = +2 draw call per kendaraan.
const driverMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const _c = new THREE.Color();
function part(geo, color, x, y, z, parent, o: any = {}) {
  _c.setHex(color);
  const n = geo.attributes.position.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { cols[i * 3] = _c.r; cols[i * 3 + 1] = _c.g; cols[i * 3 + 2] = _c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = new THREE.Mesh(geo, driverMat);
  m.position.set(x, y, z);
  if (o.rx) m.rotation.x = o.rx;
  if (o.ry) m.rotation.y = o.ry;
  if (o.rz) m.rotation.z = o.rz;
  if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]);
  m.castShadow = false; m.receiveShadow = false;
  parent.add(m);
  return m;
}
const pBox = (w, h, d, color, x, y, z, parent, o?: any) =>
  part(new THREE.BoxGeometry(w, h, d), color, x, y, z, parent, o);
const pSph = (r, color, x, y, z, parent, o?: any) =>
  part(new THREE.SphereGeometry(r, 14, 10), color, x, y, z, parent, o);
function pLimb(from, to, r, color, parent) {   // kapsul lengan bahu -> tangan di setir
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a), len = dir.length();
  const m = part(new THREE.CapsuleGeometry(r, Math.max(0.05, len - r), 4, 10), color,
    (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, parent);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}
const DRIVER_SKIN = [0xe8b48c, 0xc98a5e, 0xf0c8a0, 0xd9a06b, 0xb87a4e, 0xe8b48c, 0xf0c8a0, 0xc98a5e];
const DRIVER_HAIR = [0x2e2620, 0x1d1a17, 0x5a3a22, 0x4a4a4a, 0x7a4a2a, 0x241c16, 0x3a2418, 0x8a8a8a];
const CAR_SHIRT = [0x4a9fd8, 0xd96a7b, 0x3cb8a6, 0xe8a13c, 0x9a7fd4, 0xe87a3c, 0x6ab86a, 0xd8c95a];
const BUS_UNIFORM = [0x2e5f8a, 0x3a6ea5, 0x2e5f8a, 0x35506e];
let carDriverSeq = 0, busDriverSeq = 0;
// Figur sopir duduk menghadap +z lokal grup (diputar ke +x kendaraan =
// arah jalan), di sisi kanan kendaraan (+z lokal kendaraan, setir kanan
// Indonesia; moncong +x). Tangan di rim setir, kepala di bawah atap/kaca.
function buildDriver(g, bus) {
  const variant = bus ? [5, 2, 7, 4][busDriverSeq % 4] : [1, 3, 6, 0][carDriverSeq % 4];
  const seq = bus ? busDriverSeq++ : carDriverSeq++;
  const skin = DRIVER_SKIN[variant], hair = DRIVER_HAIR[variant];
  const shirt = bus ? BUS_UNIFORM[seq % 4] : CAR_SHIRT[variant];
  const seatCol = bus ? 0x35506e : 0x3c4652;
  const d = new THREE.Group();
  // posisi duduk: mobil kepala y1,92 di bawah atap 2,25; bus kepala y3,30
  // di pita kaca 2,60-3,72, mulut di atas dasbor/sill
  d.position.set(bus ? 4.35 : 0.22, bus ? 2.62 : 1.28, bus ? 0.78 : 0.48);
  d.rotation.y = Math.PI / 2;
  g.add(d);
  const headR = bus ? 0.33 : 0.31, headY = bus ? 0.68 : 0.64;
  // kursi sopir
  pBox(0.88, 0.18, 0.85, seatCol, 0, -0.02, -0.05, d);
  pBox(0.88, 0.95, 0.18, seatCol, 0, 0.38, -0.44, d, { rx: 0.1 });
  // torso + kepala + telinga
  part(new THREE.CapsuleGeometry(0.41, 0.45, 5, 12), shirt, 0, 0.16, 0, d, { s: [1, 1, 0.78] });
  pSph(headR, skin, 0, headY, 0, d);
  for (const sx of [-1, 1]) pSph(0.08, skin, sx * headR, headY - 0.02, 0, d, { s: [0.55, 1, 0.8] });
  // wajah pool bersama, mood fokus menyetir (varian selaras aksesoris)
  const face = peopleFaceMesh(variant, 'driving', 0.67 * headR / 0.35);
  face.position.y = headY;
  d.add(face);
  // rambut / topi seragam bus / variasi gaya seperti penumpang
  const cap = bus ? (variant === 5 || variant === 7) : variant === 0;
  if (cap) {
    part(new THREE.SphereGeometry(headR + 0.05, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
      bus ? 0x24384e : shirt, 0, headY + 0.06, 0, d);
    pSph(1, bus ? 0x24384e : shirt, 0, headY + 0.14, headR + 0.08, d, { s: [0.24, 0.03, 0.2], rx: -0.14 });
    part(new THREE.SphereGeometry(headR + 0.04, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hair, 0, headY + 0.04, -0.07, d, { rx: -0.55 });
  } else {
    part(new THREE.SphereGeometry(headR + 0.045, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hair, 0, headY + 0.05, -0.05, d, { rx: -0.38 });
    if (variant === 1 || variant === 6) {          // rambut panjang di belakang
      part(new THREE.CapsuleGeometry(0.26, 0.55, 4, 10), hair, 0, headY - 0.42, -0.26, d,
        { s: [1.15, 1, 0.55] });
      for (const sx of [-1, 1])
        part(new THREE.CapsuleGeometry(0.1, 0.4, 4, 8), hair, sx * 0.31, headY - 0.3, -0.07, d, { s: [1, 1, 0.7] });
    }
    if (variant === 2 || variant === 4) pSph(0.17, hair, 0, headY + 0.34, -0.22, d);  // bun
  }
  if (variant === 3) {                              // kacamata bertangkai
    for (const sx of [-1, 1]) {
      part(new THREE.TorusGeometry(0.102, 0.018, 8, 20), 0x33424f, sx * 0.12, headY + 0.03, 0.306, d);
      pBox(0.03, 0.03, 0.32, 0x33424f, sx * 0.24, headY + 0.06, 0.14, d, { ry: sx * 0.18 });
    }
    pBox(0.11, 0.03, 0.03, 0x33424f, 0, headY + 0.06, 0.31, d);
  }
  if (variant === 5)                                // jenggot rahang, mulut terlihat
    pSph(0.26, hair, 0, headY - 0.27, 0.13, d, { s: [0.92, 0.72, 0.62] });
  // setir + kolom + tangan di rim (jam 9 & 3)
  const wheelY = bus ? 0.24 : 0.26, wheelZ = bus ? 0.72 : 0.7, wheelR = bus ? 0.34 : 0.25;
  part(new THREE.TorusGeometry(wheelR, 0.045, 8, 20), 0x22282f, 0, wheelY, wheelZ, d, { rx: -0.45 });
  pBox(wheelR * 1.7, 0.07, 0.06, 0x22282f, 0, wheelY, wheelZ, d, { rx: -0.45 });
  pLimb([0, wheelY - 0.05, wheelZ - 0.02], [0, wheelY - 0.34, wheelZ + 0.3], 0.06, 0x2c343e, d);
  for (const sx of [-1, 1]) {
    const hand = [sx * wheelR * 0.92, wheelY + 0.04, wheelZ - 0.03];
    pLimb([sx * 0.4, 0.44, 0.02], hand, 0.13, shirt, d);
    pSph(0.125, skin, hand[0], hand[1], hand[2], d);
  }
  g.userData.driver = {
    side: 'kanan',
    head: [d.position.x, d.position.y + headY, d.position.z],
    wheel: [d.position.x + wheelZ, d.position.y + wheelY, d.position.z],
    variant,
  };
}
function vehicle({ len, wid, hgt, color, bus = false }) {
  const g = new THREE.Group();
  const paint = M(color, { roughness: 0.32, metalness: 0.35 });
  // bus: badan cat hanya sampai sill jendela (y2,60) agar interior + sopir
  // terlihat lewat pita kaca; mobil: badan seperti semula
  const bodyY = bus ? 1.575 : hgt * 0.42 + 0.5;
  box(len, bus ? 2.05 : hgt * 0.85, wid, paint, 0, bodyY, 0, g);
  if (bus) {
    glassBox(len - 0.7, 1.12, wid + 0.06, 0, 3.16, 0, g);
    box(len - 0.4, 0.34, wid + 0.06, paint, 0, 3.86, 0, g);          // rim atap
    box(len - 1.6, 0.5, wid - 0.5, M(0xe8e2d2), 0, hgt + 1.05, 0, g);
    glassBox(0.3, 1.15, wid - 0.7, len / 2 + 0.05, 3.18, 0, g);     // kaca depan
    // pilar jendela samping + depan (cat, ter-merge ke badan)
    for (const px of [-3.6, -1.2, 1.2, 3.6]) for (const pz of [-1, 1])
      box(0.16, 1.12, 0.1, paint, px, 3.16, pz * (wid / 2 + 0.03), g);
    for (const pz of [-1, 1])
      box(0.25, 1.15, 0.18, paint, len / 2 - 0.12, 3.16, pz * (wid / 2 - 0.05), g);
    // interior: lantai, plafon, dinding belakang, dasbor, baris kursi kosong
    pBox(len - 1.0, 0.14, wid - 0.3, 0x3c4652, 0, 2.56, 0, g);
    pBox(len - 1.0, 0.12, wid - 0.3, 0xd8d2c2, 0, 3.76, 0, g);
    pBox(0.14, 1.15, wid - 0.3, 0xb8b0a0, -5.3, 3.15, 0, g);
    pBox(0.5, 0.24, wid - 0.5, 0x2c343e, 5.38, 2.72, 0, g);
    for (const rx of [2.6, 0.6, -1.4, -3.4]) for (const rz of [-0.8, 0.8]) {
      pBox(0.75, 0.16, 0.95, 0x35506e, rx, 2.95, rz, g);
      pBox(0.16, 0.85, 0.95, 0x2e4a66, rx - 0.38, 3.3, rz, g);
    }
    // pintu geser depan (+4.2, untuk naik) & belakang (-4.2, untuk turun)
    // di sisi trotoar (lokal +z); daun pintu meluncur membuka ke samping
    g.userData.busDoors = [];
    for (const dx of [4.2, -4.2]) {
      box(1.78, 2.85, 0.14, M(0x141c24, { roughness: 0.9 }), dx, 1.78, wid / 2 + 0.03, g)
        .castShadow = false;                                     // bukaan pintu gelap
      box(1.6, 0.2, 0.62, M(0x8a97a5, { roughness: 0.7 }), dx, 0.3, wid / 2 + 0.28, g); // pijakan
      const leaves = [];
      for (const sx of [-1, 1]) {
        const leaf = new THREE.Group();
        leaf.position.set(dx + sx * 0.42, 1.78, wid / 2 + 0.13);
        box(0.8, 2.68, 0.1, paint, 0, 0, 0, leaf);
        glassBox(0.62, 1.15, 0.06, 0, 0.55, 0.05, leaf);
        box(0.62, 0.16, 0.06, M(0xf0c98a), 0, -1.05, 0.05, leaf).castShadow = false;
        g.add(leaf);
        leaves.push({ m: leaf, closed: dx + sx * 0.42, open: dx + sx * 1.28 });
      }
      g.userData.busDoors.push(leaves);
    }
    // papan tujuan kecil di sisi pintu
    box(2.6, 0.55, 0.1, M(0x16222e), 0.4, 3.32, wid / 2 + 0.06, g).castShadow = false;
  } else {
    glassBox(len * 0.52, hgt * 0.72, wid - 0.55, -len * 0.04, hgt + 0.42, 0, g);
    box(len * 0.56, 0.22, wid - 0.4, paint, -len * 0.04, hgt * 1.38 + 0.5, 0, g);
    // interior mobil: lantai kabin, dasbor, kursi penumpang depan + bangku
    // belakang (vertex-color, ter-merge bersama sopir jadi 1 mesh)
    pBox(0.4, 0.22, 1.7, 0x2c343e, 1.05, 1.48, 0, g);
    for (const px of [1.14, -1.58]) for (const pz of [-1, 1])
      box(0.11, 0.98, 0.11, paint, px, 1.8, pz * 0.94, g);
    for (const pz of [-1, 1])
      box(0.1, 0.98, 0.1, paint, -0.55, 1.8, pz * 0.95, g);  // pilar B di belakang sopir
    pBox(0.85, 0.18, 0.88, 0x3c4652, 0.17, 1.26, -0.48, g);
    pBox(0.18, 0.95, 0.88, 0x3c4652, -0.22, 1.66, -0.48, g, { rz: 0.1 });
    pBox(0.5, 0.5, 1.7, 0x3c4652, -1.05, 1.4, 0, g);
    pBox(0.18, 0.8, 1.7, 0x35404c, -1.38, 1.75, 0, g);
  }
  buildDriver(g, bus);
  const wheelMat = M(0x1d2126, { roughness: 0.9 });
  const wr = bus ? 0.72 : 0.55;
  const wheels = [];
  for (const wx of [len / 2 - 1.35, -len / 2 + 1.35]) for (const wz of [wid / 2 - 0.12, -wid / 2 + 0.12]) {
    const w = cyl(wr, wr, 0.42, wheelMat, wx, wr, wz, g, 18);
    w.rotation.x = Math.PI / 2; wheels.push(w);
    const hub = cyl(wr * 0.45, wr * 0.45, 0.46, M(0xb9c0c7, { metalness: 0.6, roughness: 0.35 }), wx, wr, wz, g, 12);
    hub.rotation.x = Math.PI / 2;
  }
  // lampu depan menyala sore hari
  for (const wz of [wid / 2 - 0.55, -wid / 2 + 0.55]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), headlampMat);
    lamp.position.set(len / 2 + 0.12, bus ? 1.35 : 1.15, wz); g.add(lamp);
  }
  // bayangan kontak menempel
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(len + 1.2, wid + 1.0),
    new THREE.MeshBasicMaterial({ color: 0x10151c, transparent: true, opacity: 0.34, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2; contact.position.y = 0.16; contact.renderOrder = 1; g.add(contact);
  g.userData.wheels = wheels;
  scene.add(g);
  return g;
}
// Lalu lintas 2 arah: lajur luar (lane +2.85) arah dir=+1, lajur dalam
// (lane -2.85) arah dir=-1; tiap arah 2 bus + 2 mobil berselang-seling,
// mobil di belakang bus agar terlihat mengantri saat bus berhenti di halte.
// p = koordinat perjalanan searah gerak kendaraan (selalu bertambah).
const traffic = [];
const carCols = [0xb8452f, 0x2f6db8, 0xe8e4da, 0x6a4fa3];
const busCols = [0xe8a13c, 0x2e8f86, 0xd96a3c, 0x4a7fb5];
ctx.busSeq = 0; ctx.carSeq = 0;
function addVehicle(dir, p, isBus) {
  const len = isBus ? 11.5 : 5.6;
  const obj = isBus
    ? vehicle({ len, wid: 3.1, hgt: 3.0, color: busCols[ctx.busSeq++ % 4], bus: true })
    : vehicle({ len, wid: 2.5, hgt: 1.35, color: carCols[ctx.carSeq++ % 4] });
  traffic.push({
    obj, dir, lane: dir > 0 ? 2.85 : -2.85, p, len, isBus,
    cruise: isBus ? 11 : 13.5, speed: isBus ? 11 : 13.5,
    state: 'cruise', dwell: 0, door: 0, halte: null, id: traffic.length,
  });
}
addVehicle(1, 0, true);   addVehicle(1, 215, false);
addVehicle(1, 270, true); addVehicle(1, 485, false);
addVehicle(-1, 150, true); addVehicle(-1, 95, false);
addVehicle(-1, 420, true); addVehicle(-1, 365, false);
const distAhead = (from, to) => ((to - from) % ROAD_LEN + ROAD_LEN) % ROAD_LEN;
ctx.simTime = 0;
const simEvents = [];   // bukti timing untuk audit: arrive/depart/boarding/dll
const logEvent = (type, data = {}) => { simEvents.push({ t: Math.round(ctx.simTime * 100) / 100, type, ...data }); if (simEvents.length > 4000) simEvents.splice(0, simEvents.length - 4000); };
ctx.onBusArrive = null;
const DWELL = 6.0;      // total bus berhenti di halte (detik)
function doorAmountAt(dwell) {
  // pintu membuka 0-0.7 dtk, terbuka penuh, menutup 5.0-5.7 dtk
  const ss = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  if (dwell < 0.7) return ss(dwell / 0.7);
  if (dwell < 5.0) return 1;
  if (dwell < 5.7) return 1 - ss((dwell - 5.0) / 0.7);
  return 0;
}
// Mobil yang sedang manuver parkir (parkPhase) tetap jadi "leader" selama
// badannya masih di area jalan timur: posisi proyeksinya ke koordinat
// perjalanan follower dihitung dari posisi dunia (p-nya basi selama manuver).
// Lajur luar (dir+1): hanya sampai x>=81,5 (buritan sudah lepas lajur luar).
// Lajur dalam (dir-1): saat masuk hanya bila sudah committed menyeberang
// (x<84,2) — sebelum itu mobil parkir yang mengalah (lihat wrapper di bawah),
// jadi tidak deadlock; saat keluar selalu, karena ia menyeberangi lajur dalam.
function parkObstacleP(o, forDir) {
  if (!o.parkPhase) return null;
  const pos = o.obj.position;
  if (pos.x < 77.5 || pos.x > 90 || pos.z < 2 || pos.z > 48) return null;
  if (forDir > 0 && pos.x < 81.5) return null;
  if (forDir < 0 && o.parkPhase === 'in' && pos.x > 84.2) return null;
  const s = ctx.PARK_S + (25 - pos.z);       // proyeksi ke segmen timur
  return forDir > 0 ? s : ROAD_LEN - s;
}
const smootherDeriv = u => 30 * u * u * (1 - u) * (1 - u);
// Kecepatan minimum manuver: profil smootherstep parkir mulai/berakhir di 0,
// sehingga mobil masuk berhenti di lajur (pengikut menembus) dan mobil keluar
// melambat ke ~0 sebelum pop ke kecepatan ring. Majukan ps.t ekstra agar
// kecepatan aktual kurva tidak di bawah minimum di zona kritis.
function parkMinSpeedBoost(ps, minSpeed, dt, maxBoostRate) {
  if (!ps.curve || !ps.dur) return 0;
  const u = Math.min(1, ps.t / ps.dur);
  const avg = ps.curve.getLength() / ps.dur;         // ~5,6
  const cur = avg * smootherDeriv(u);
  if (cur >= minSpeed) return 0;
  const extraDist = (minSpeed - cur) * dt;
  const du = extraDist / (ps.curve.getLength() * Math.max(smootherDeriv(u), 0.02));
  return Math.min(du * ps.dur, maxBoostRate * dt);
}
// Wrapper mesin parkir (world/parking.ts): yield masuk berkelanjutan,
// kecepatan masuk/keluar minimum, dan penyamaan endpoint agar tidak pop.
// - Masuk: keamanan menyeberangi lajur dalam dicek TERUS selama mobil masih
//   di lajur luar (x>84,2), bukan hanya saat mulai belok; kendaraan lajur
//   dalam yang tiba selama manuver ditunggu di lajur luar (pengikut antri
//   lewat leader-check parkPhase), sesudah committed (x<=84,2) mobil
//   menyelesaikan penyeberangan dengan kecepatan minimum.
// - Endpoint masuk: kurva mulai di (86,85,42) padahal titik belok ring di
//   z=41 — majukan kurva ~1,05 satuan saat transisi agar posisi kontinu.
// - Endpoint keluar: kurva berakhir di (86,85,8) = titik ring PARK_S+17,
//   bukan PARK_S+16 (pop 1 satuan), dan kecepatan ring disamakan dengan
//   kecepatan akhir kurva (minimum 5,2), bukan lompat 0,4 -> 6,5.
function updateParkingGuarded(dt) {
  const ps = ctx.parkState;
  if (!ps) { ctx.updateParking(dt); return; }
  const prevPhase = ps.phase, prevCar = ps.car;
  if (ps.phase === 'in' && ps.car && ps.car.obj.position.x > 84.2
      && !ctx.parkClearToCross()) {
    ps.yielding = true;
    ps.yieldTime = (ps.yieldTime || 0) + dt;
    ps.car.speed = 0;
    return;                                   // tunggu di lajur luar
  }
  let boost = 0;
  if (ps.phase === 'in' && ps.car && ps.car.obj.position.x > 76)
    boost = parkMinSpeedBoost(ps, 3.4, dt, 2.2);
  else if (ps.phase === 'out' && ps.car && ps.car.obj.position.x > 80)
    boost = parkMinSpeedBoost(ps, 5.2, dt, 9);
  if (boost > 0) ps.t += boost;
  ctx.updateParking(dt);
  if (prevPhase === 'approach' && ps.phase === 'in' && ps.car && ps.curve) {
    const len = ps.curve.getLength();
    const eTarget = Math.min(0.2, 1.05 / len);
    let lo = 0, hi = 1;                       // invers smootherstep (bisection)
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const e = mid * mid * mid * (mid * (mid * 6 - 15) + 10);
      if (e < eTarget) lo = mid; else hi = mid;
    }
    ps.t = ((lo + hi) / 2) * ps.dur;
    ps.car.obj.position.copy(ps.curve.getPointAt(eTarget));
    ps.car.speed = Math.max(3.4, (len / ps.dur) * smootherDeriv(ps.t / ps.dur));
  }
  if (prevPhase === 'out' && ps.phase === 'idle' && prevCar) {
    prevCar.p = ctx.PARK_S + 17;              // = endpoint kurva (86,85,8)
    prevCar.speed = Math.max(5.2, Math.min(6.5, prevCar.speed));
  }
  if ((ps.phase === 'in' || ps.phase === 'out') && ps.car && ps.curve && ps.dur) {
    // kecepatan aktual kurva untuk leader-check pengikut (bukan rumus sin)
    const u = Math.min(1, ps.t / ps.dur);
    const actual = (ps.curve.getLength() / ps.dur) * smootherDeriv(u)
      * (1 + (dt > 0 ? boost / dt : 0));
    ps.car.speed = ps.yielding ? Math.min(ps.car.speed, actual) : actual;
    if (ps.phase === 'in' && ps.car.obj.position.x > 76)
      ps.car.speed = Math.max(ps.car.speed, 3.4);   // minimum masuk terjaga
  }
}
function arriveBus(v, halte) {
  v.p = halte.stopP; v.speed = 0; v.state = 'dwell'; v.dwell = 0;
  v.halte = halte; v.door = 0; v.dwellHold = 0;
  logEvent('bus-arrive', { bus: v.id, halte: halte.name });
  if (ctx.onBusArrive) ctx.onBusArrive(v, halte);
}
function updateTraffic(dt, place = true) {
  ctx.simTime += dt;
  for (const v of traffic) {
    if (v.parkPhase) continue;              // sedang di driveway/petak parkir
    if (v.state === 'dwell') {
      v.speed = 0;
      v.dwell += dt;
      // Bus tidak berangkat sebelum pertukaran penumpang tuntas: yang turun
      // sudah keluar jalan (clear zebra/trotoar) dan yang naik sudah masuk.
      // Kamera berkemah di pintu bus menahan spawn penumpang turun maks
      // 1,2 dtk; tanpa penahanan dwell ini bus berangkat menembus zebra
      // selagi penumpang masih menyeberang di depannya. Pintu ditahan
      // terbuka (dwell dibekukan di 4,9) maks +8 dtk sebagai failsafe.
      const ex = v.halte && v.halte.exchange;
      const exchangeDone = !ex || (ex.alightingClear >= 2
        && ex.boardingDone >= (ex.boardingTotal ?? 0));
      if (v.dwell >= 4.9 && !exchangeDone && (v.dwellHold || 0) < 8) {
        v.dwell = 4.9;
        v.dwellHold = (v.dwellHold || 0) + dt;
      }
      v.door = doorAmountAt(v.dwell);
      if (v.dwell >= DWELL) {
        v.state = 'cruise'; v.door = 0;
        logEvent('bus-depart', { bus: v.id, halte: v.halte.name });
        v.halte = null;
      }
      continue;
    }
    let desired = v.cruise;
    // garis berhenti keras (guard overshoot): langkah integrasi tidak boleh
    // melewati titik ini walau rem tidak cukup — posisi di-clamp tepat di
    // garis, bukan menembus zebra/titik belok lalu mengitari ring lagi.
    let stopP = null, stopKind = null;
    // bus melambat halus menuju halte arahnya, berhenti tepat di titik halte
    if (v.isBus) {
      const halte = ctx.HALTES.find(h => h.dir === v.dir);
      const d = distAhead(v.p, halte.stopP);
      if (d < 62) {
        // speed>0.8: bus yang baru berangkat dari halte ini tidak langsung
        // terdeteksi tiba lagi di titik yang sama
        if (d < 0.35 && v.speed > 0.8) { arriveBus(v, halte); continue; }
        desired = Math.min(desired, Math.sqrt(2 * 2.3 * d) + 0.25);
        if (d < 20 && v.speed > 0.8) { stopP = halte.stopP; stopKind = 'halte'; }
      }
    }
    // mengalah di zebra cross gerbang saat ada penumpang menyeberang:
    // mulai mengerem lebih awal (80, profil lebih landai) dan moncong
    // berhenti sebelum zebra (garis dir+1 s=41,8 / dir-1 s=50,3; zebra
    // x -10,8..-5,2 = s 43,2..48,8, jadi celah moncong >=1,4 kedua arah)
    if (ctx.zebraYield) {
      const lineP = v.dir > 0 ? 41.8 : ROAD_LEN - 50.3;
      const d = distAhead(v.p + v.len / 2, lineP);
      if (d < 80) {
        desired = Math.min(desired,
          d < 0.25 ? 0 : Math.sqrt(2 * 2.0 * d) + 0.15);
        if (d < 24) { stopP = lineP - v.len / 2; stopKind = 'zebra'; }
      }
    }
    // mobil tujuan parkir: melambat menuju titik belok, berhenti bila
    // lajur dalam belum aman diseberangi (kendaraan belakang ikut antri);
    // guard overshoot memastikan titik belok tidak kelewat dalam satu langkah
    if (v.parkIntent) {
      const dTurn = distAhead(v.p, ctx.PARK_S - 16);
      if (dTurn < 90) {
        const cap = ctx.parkClearToCross()
          ? Math.sqrt(2 * 2.2 * Math.max(0, dTurn - 6)) + 3.4
          : (dTurn < 0.4 ? 0 : Math.sqrt(2 * 2.2 * dTurn) + 0.15);
        desired = Math.min(desired, cap);
        if (dTurn < 24) { stopP = ctx.PARK_S - 16; stopKind = 'park'; }
      }
    }
    // kendaraan di belakang mengantri: jaga jarak ke kendaraan terdepan
    // searah, termasuk mobil parkPhase yang badannya masih di lajur jalan
    let leader = null, leaderGap = Infinity;
    for (const o of traffic) {
      if (o === v) continue;
      const oP = o.parkPhase
        ? parkObstacleP(o, v.dir)
        : (o.dir === v.dir ? o.p : null);
      if (oP === null) continue;
      const gap = distAhead(v.p, oP) - (v.len + o.len) / 2;
      if (gap > -1 && gap < leaderGap) { leaderGap = gap; leader = o; }
    }
    if (leader && leaderGap < 32)
      desired = Math.min(desired,
        leader.speed + Math.sqrt(2 * 2.6 * Math.max(0, leaderGap - 7)));
    // akselerasi/rem terbatas agar gerak halus
    v.speed += THREE.MathUtils.clamp(desired - v.speed, -4.8 * dt, 2.1 * dt);
    if (v.speed < 0) v.speed = 0;
    let step = v.speed * dt;
    // jangan menembus leader walau ia berhenti mendadak (yield parkir):
    // langkah maks menutup celah sampai sisa 2,2 + gerak leader frame ini
    if (leader && leaderGap < 32)
      step = Math.min(step, Math.max(0, leaderGap - 2.2) + leader.speed * dt);
    if (stopP !== null) {
      const dStop = distAhead(v.p, stopP);
      if (dStop < 24 && step >= dStop) {
        step = dStop;
        if (stopKind === 'halte') {
          v.p = stopP;
          arriveBus(v, ctx.HALTES.find(h => h.dir === v.dir));
          v.lastGap = leader ? leaderGap : null;
          continue;
        }
        // zebra/parkir: berhenti tepat di garis (kecepatan masuk parkir
        // dipertahankan 3,4 bila jalur aman agar transisi belok mulus)
        v.speed = stopKind === 'park' && ctx.parkClearToCross()
          ? Math.min(v.speed, 3.4) : 0;
      }
    }
    v.p = (v.p + step) % ROAD_LEN;
    if (dt > 0 && step < v.speed * dt) v.speed = step / dt;
    v.lastGap = leader ? leaderGap : null;
  }
  ctx.updatePassengers(dt);
  updateParkingGuarded(dt);
  if (place) placeTraffic(dt);
}
function placeTraffic(dt = 0) {
  for (const v of traffic) {
    if (v.parkPhase) continue;              // posisi diatur mesin parkir
    const p = roadPoint(v.dir * v.p);
    const nx = -p.tz, nz = p.tx; // normal kiri arah garis tengah
    v.obj.position.set(p.x + nx * v.lane, 0.1, p.z + nz * v.lane);
    const heading = Math.atan2(p.tz * v.dir, p.tx * v.dir);
    v.obj.rotation.y = -heading;
    for (const w of v.obj.userData.wheels) w.rotation.y += (v.speed * dt) / 0.6;
    if (v.isBus && v.obj.userData.busDoors)
      for (const leaves of v.obj.userData.busDoors)
        for (const leaf of leaves)
          leaf.m.position.x = leaf.closed + (leaf.open - leaf.closed) * v.door;
  }
}
placeTraffic(0);
// audit programatis: majukan simulasi deterministik + baca keadaan/traffic
(window as any).__stepSim = seconds => {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) updateTraffic(1 / 60, false);
  placeTraffic(0);
  return (window as any).__trafficAudit();
};
// hook audit: referensi traffic untuk skenario paksa (mis. yield merge)
(window as any).__trafficRef = traffic;
(window as any).__trafficAudit = () => ({
  simTime: Math.round(ctx.simTime * 100) / 100,
  vehicles: traffic.map(v => ({
    id: v.id, bus: v.isBus, dir: v.dir, p: Math.round(v.p * 10) / 10,
    speed: Math.round(v.speed * 100) / 100, state: v.state,
    door: Math.round(v.door * 100) / 100,
    halte: v.halte ? v.halte.name : null,
    gap: v.lastGap == null ? null : Math.round(v.lastGap * 10) / 10,
    parkPhase: v.parkPhase || null, parkIntent: !!v.parkIntent,
  })),
  zebraYield: !!ctx.zebraYield,
  haltes: ctx.HALTES.map(h => ({
    name: h.name, queue: h.queue.length,
    passengers: h.passengers.map(p => p.state),
  })),
  events: simEvents.slice(),
});

  Object.assign(ctx, { headlampMat, vehicle, traffic, carCols, busCols, addVehicle, distAhead, simEvents, logEvent, DWELL, doorAmountAt, updateTraffic, placeTraffic });
}
