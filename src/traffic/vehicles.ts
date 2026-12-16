import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 634-839), perilaku dipertahankan. */
export function initTraffic(ctx: WorldContext) {
  const { scene, M, box, cyl, glassMat, ROAD_LEN, roadPoint } = ctx;
// ---------- kendaraan: 4 mobil + 4 bus, hanya di jalan ----------
const headlampMat = M(0xffe9b0, { emissive: 0xffd97a, emissiveIntensity: 1.6 });
function vehicle({ len, wid, hgt, color, bus = false }) {
  const g = new THREE.Group();
  const paint = M(color, { roughness: 0.32, metalness: 0.35 });
  const bodyY = bus ? hgt / 2 + 0.55 : hgt * 0.42 + 0.5;
  box(len, bus ? hgt : hgt * 0.85, wid, paint, 0, bodyY, 0, g);
  if (bus) {
    box(len - 0.7, 1.15, wid + 0.06, glassMat, 0, hgt + 0.15, 0, g).castShadow = false;
    box(len - 1.6, 0.5, wid - 0.5, M(0xe8e2d2), 0, hgt + 1.05, 0, g);
    box(0.3, 1.9, wid - 0.7, glassMat, len / 2 + 0.05, hgt - 0.15, 0, g).castShadow = false;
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
        box(0.62, 1.15, 0.06, glassMat, 0, 0.55, 0.05, leaf).castShadow = false;
        box(0.62, 0.16, 0.06, M(0xf0c98a), 0, -1.05, 0.05, leaf).castShadow = false;
        g.add(leaf);
        leaves.push({ m: leaf, closed: dx + sx * 0.42, open: dx + sx * 1.28 });
      }
      g.userData.busDoors.push(leaves);
    }
    // papan tujuan kecil di sisi pintu
    box(2.6, 0.55, 0.1, M(0x16222e), 0.4, 3.32, wid / 2 + 0.06, g).castShadow = false;
  } else {
    const cabin = box(len * 0.52, hgt * 0.72, wid - 0.55, glassMat, -len * 0.04, hgt + 0.42, 0, g);
    cabin.castShadow = false;
    box(len * 0.56, 0.22, wid - 0.4, paint, -len * 0.04, hgt * 1.38 + 0.5, 0, g);
  }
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
  contact.rotation.x = -Math.PI / 2; contact.position.y = 0.16; g.add(contact);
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
