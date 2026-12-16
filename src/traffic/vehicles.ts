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
function updateTraffic(dt, place = true) {
  ctx.simTime += dt;
  for (const v of traffic) {
    if (v.parkPhase) continue;              // sedang di driveway/petak parkir
    if (v.state === 'dwell') {
      v.speed = 0;
      v.dwell += dt;
      v.door = doorAmountAt(v.dwell);
      if (v.dwell >= DWELL) {
        v.state = 'cruise'; v.door = 0;
        logEvent('bus-depart', { bus: v.id, halte: v.halte.name });
        v.halte = null;
      }
      continue;
    }
    let desired = v.cruise;
    // bus melambat halus menuju halte arahnya, berhenti tepat di titik halte
    if (v.isBus) {
      const halte = ctx.HALTES.find(h => h.dir === v.dir);
      const d = distAhead(v.p, halte.stopP);
      if (d < 62) {
        // speed>0.8: bus yang baru berangkat dari halte ini tidak langsung
        // terdeteksi tiba lagi di titik yang sama
        if (d < 0.35 && v.speed > 0.8) {
          v.p = halte.stopP; v.speed = 0; v.state = 'dwell'; v.dwell = 0;
          v.halte = halte; v.door = 0;
          logEvent('bus-arrive', { bus: v.id, halte: halte.name });
          if (ctx.onBusArrive) ctx.onBusArrive(v, halte);
          continue;
        }
        desired = Math.min(desired, Math.sqrt(2 * 2.3 * d) + 0.25);
      }
    }
    // mengalah di zebra cross gerbang saat ada penumpang menyeberang
    if (ctx.zebraYield) {
      const lineP = v.dir > 0 ? 42.5 : ROAD_LEN - 48.8;
      const d = distAhead(v.p + v.len / 2, lineP);
      if (d < 55) desired = Math.min(desired,
        d < 0.25 ? 0 : Math.sqrt(2 * 2.6 * d) + 0.2);
    }
    // mobil tujuan parkir: melambat menuju titik belok, berhenti bila
    // lajur dalam belum aman diseberangi (kendaraan belakang ikut antri)
    if (v.parkIntent) {
      const dTurn = distAhead(v.p, ctx.PARK_S - 16);
      if (dTurn < 75) {
        const cap = ctx.parkClearToCross()
          ? Math.sqrt(2 * 2.2 * Math.max(0, dTurn - 6)) + 3.2
          : (dTurn < 0.4 ? 0 : Math.sqrt(2 * 2.6 * dTurn) + 0.2);
        desired = Math.min(desired, cap);
      }
    }
    // kendaraan di belakang mengantri: jaga jarak ke kendaraan terdepan searah
    let leader = null, leaderGap = Infinity;
    for (const o of traffic) {
      if (o === v || o.dir !== v.dir || o.parkPhase) continue;
      const gap = distAhead(v.p, o.p) - (v.len + o.len) / 2;
      if (gap > -1 && gap < leaderGap) { leaderGap = gap; leader = o; }
    }
    if (leader && leaderGap < 32)
      desired = Math.min(desired,
        leader.speed + Math.sqrt(2 * 2.6 * Math.max(0, leaderGap - 7)));
    // akselerasi/rem terbatas agar gerak halus
    v.speed += THREE.MathUtils.clamp(desired - v.speed, -4.8 * dt, 2.1 * dt);
    if (v.speed < 0) v.speed = 0;
    v.p = (v.p + v.speed * dt) % ROAD_LEN;
    v.lastGap = leader ? leaderGap : null;
  }
  ctx.updatePassengers(dt);
  ctx.updateParking(dt);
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
  })),
  haltes: ctx.HALTES.map(h => ({
    name: h.name, queue: h.queue.length,
    passengers: h.passengers.map(p => p.state),
  })),
  events: simEvents.slice(),
});

  Object.assign(ctx, { headlampMat, vehicle, traffic, carCols, busCols, addVehicle, distAhead, simEvents, logEvent, DWELL, doorAmountAt, updateTraffic, placeTraffic });
}
