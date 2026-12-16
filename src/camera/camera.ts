import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 3238-3552), perilaku dipertahankan. */
export function initCamera(ctx: WorldContext) {
  const { camera, controls, FH, BH, frontGroups, animatedDoors, LIFT } = ctx;
// ---------- preset kamera + POV jalan antar-lantai ----------
// koordinat dunia gedung: x -32..16 (ruangan) + shaft lift x 16..23,
// z -34 (dinding belakang) .. -6 (fasad/pintu utama), tiap lantai tinggi 7
const EYE = 2.85;  // tinggi mata presisi skala avatar (kepala ~2.66-3.0, lantai 7)
const W = (x, y, z) => new THREE.Vector3(x - 8, y, z - 20);   // lokal office -> dunia
const floorEyeY = f => f * FH + EYE;
const VIEWS = {
  gedung: { pos: [66, 43, 80], tgt: [-8, 14, -14], fov: 46 },
  cafe: { pos: [-28, 17, 46], tgt: [-60, 6, 6], fov: 46 },
  futsal: { pos: [16, 26, 34], tgt: [50, 2, -8], fov: 46 },
  halte: { pos: [-40, 13, 94], tgt: [-12, 2.2, 66], fov: 50 },
  taman: { pos: [2, 82, -158], tgt: [-2, 0, -56], fov: 52 },
  semua: { pos: [88, 62, 122], tgt: [-4, 12, -6], fov: 46 },
  // L1: di dalam ruangan dekat lounge/pintu masuk, setinggi mata berdiri
  l1: { pos: [-2.5, 2.9, -8.2], tgt: [-18, 1.6, -26], fov: 68, floor: 0 }, // lokal (5,5,11,8) memandang lounge+meja agent
  // L2-L4: baru keluar lift di timur, memandang melintasi ruangan
  l2: { pos: [1, floorEyeY(1), -14.2], tgt: [-24, FH + 2, -26], fov: 68, floor: 1 },
  l3: { pos: [1, floorEyeY(2), -14.2], tgt: [-24, FH * 2 + 2, -26], fov: 68, floor: 2 },
  l4: { pos: [1, floorEyeY(3), -12.6], tgt: [-24, FH * 3 + 2, -26], fov: 68, floor: 3 },
};
ctx.camAnim = null;
ctx.animSpeed = 1;
ctx.interiorFloor = null;
ctx.currentFloor = null;
const interiorZoneMeshes = [];   // diisi mergeStatic() di akhir file
function setInteriorFloor(f) {
  ctx.interiorFloor = f;
  frontGroups.forEach((g, i) => { g.visible = i !== f; });
  // interior lantai lain tertutup slab: sembunyikan saat POV di dalam
  for (const m of interiorZoneMeshes)
    m.visible = f === null || m.userData.zone === 'L' + f;
  ctx.ui.setInteriorMode(f === 0);   // panel agent hanya L1
  const inside = f !== null;
  controls.minDistance = inside ? 2.5 : 6;
  controls.maxDistance = inside ? 36 : 340;
  controls.minPolarAngle = inside ? 0.3 : 0;
  controls.maxPolarAngle = inside ? Math.PI * 0.52 : Math.PI * 0.495;
  camera.near = inside ? 0.1 : 0.5;
  camera.updateProjectionMatrix();
}
const V3 = a => new THREE.Vector3(...a);
// ---------- mesin POV presisi ----------
// Jalur Catmull-Rom di-dedupe, lalu profil kecepatan trapesium per zona
// (eksterior terbang halus, ruangan jalan, lift/lobi lebih lambat, pintu pelan,
// tikungan tajam melambat) dengan batas akselerasi: ease in/out hanya di
// awal/akhir perjalanan + perubahan zona, bukan berhenti-jalan per segmen.
// Pandangan memakai look-ahead di kurva + smoothing arah + cap kecepatan
// sudut, jadi belokan diantisipasi halus tanpa snap look-at.
const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)').matches;
function povSpeedLimit(p, extSpeed = 40) {
  const inB = p.x > -33 && p.x < 25 && p.z > -35 && p.z < -4 && p.y < BH + 1;
  if (!inB) return extSpeed;                                   // terbang eksterior
  for (const d of animatedDoors)
    if (p.distanceTo(d.center) < 7) return 5.2;          // pelan lewat pintu
  return p.x > 15 ? 5.6 : 9.4;                           // lobi/kabin lift / ruangan
}
function buildPovAnim(keys, fov, onDone) {
  const raw = keys.map(k => k.p);
  const pts = [raw[0]];
  for (let i = 1; i < raw.length - 1; i++)
    if (raw[i].distanceTo(pts[pts.length - 1]) > 1.1) pts.push(raw[i]);
  pts.push(raw[raw.length - 1]);
  // Chaikin corner-cutting: sudut waypoint dibulatkan agar tangent tidak patah
  let smoothPts = pts;
  if (pts.length > 2) {
    smoothPts = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      smoothPts.push(pts[i].clone().lerp(pts[i + 1], 0.22));
      smoothPts.push(pts[i].clone().lerp(pts[i + 1], 0.78));
    }
    smoothPts.push(pts[pts.length - 1]);
  }
  const curve = smoothPts.length > 2
    ? new THREE.CatmullRomCurve3(smoothPts, false, 'centripetal')
    : new THREE.LineCurve3(smoothPts[0], smoothPts[1]);
  curve.arcLengthDivisions = 2400;   // parameterisasi arc-length presisi
  const len = curve.getLength();
  const N = Math.max(60, Math.min(1400, Math.round(len * 6)));
  const pos = [], lim = [];
  for (let i = 0; i <= N; i++) {
    const p = curve.getPointAt(i / N);
    pos.push(p); lim.push(povSpeedLimit(p, THREE.MathUtils.clamp(len / 5.5, 38, 62)));
  }
  // tikungan tajam -> batas kecepatan turun (halus, bukan rem mendadak)
  for (let i = 2; i < N - 1; i++) {
    const a = pos[i].clone().sub(pos[i - 2]).normalize();
    const b = pos[i + 2].clone().sub(pos[i]).normalize();
    const ang = a.angleTo(b);
    if (ang > 0.35) lim[i] *= Math.max(0.55, 1 - (ang - 0.35) * 0.6);
  }
  const ds = len / N;
  const vel = new Array(N + 1).fill(0);
  const accelAt = i => (lim[i] > 12 ? 36 : 6.2);   // akselerasi orang jalan
  for (let i = 1; i <= N; i++)                            // maju: batas akselerasi
    vel[i] = Math.min(lim[i], Math.sqrt(vel[i - 1] ** 2 + 2 * accelAt(i) * ds));
  vel[N] = 0;
  for (let i = N - 1; i >= 0; i--)                        // mundur: batas deselerasi
    vel[i] = Math.min(vel[i], Math.sqrt(vel[i + 1] ** 2 + 2 * accelAt(i) * ds));
  vel[0] = 0;
  for (let pass = 0; pass < 3; pass++) {
    const src = [...vel];
    for (let i = 1; i < N; i++)
      vel[i] = Math.min(lim[i], (src[i - 1] + 2 * src[i] + src[i + 1]) / 4);
  }
  vel[0] = 0; vel[N] = 0;
  const times = [0];
  for (let i = 1; i <= N; i++) {
    const v = Math.max(0.9, (vel[i] + vel[i - 1]) / 2);
    times.push(times[i - 1] + ds / v);
  }
  const dur = Math.max(0.9, times[N]);
  // fase gait dari JARAK tempuh: panjang langkah memendek saat pelan
  // (mendekati pintu/berhenti), frekuensi langkah tetap manusiawi ~1,85/dtk.
  // Satu siklus gait = 2 langkah = 2π: bob vertikal 2x, sway lateral 1x.
  const gaitPhase = [0];
  for (let i = 1; i <= N; i++) {
    const vAvg = (vel[i] + vel[i - 1]) / 2;
    const stepLen = THREE.MathUtils.clamp(vAvg / 1.85, 1.7, 5.2);
    gaitPhase.push(gaitPhase[i - 1] + Math.PI * ds / stepLen);
  }
  // lirikan halus: saat jalan, kepala sesekali menoleh ke titik menarik
  // terdekat di depan (pintu, papan pipeline, lift, CAFE) lalu kembali.
  const INTEREST = [
    new THREE.Vector3(-8, 2.6, -6),     // pintu utama
    new THREE.Vector3(-8, 3.9, -33),    // papan pipeline L1
    new THREE.Vector3(16, 3.4, -13.1),  // pintu lift
    new THREE.Vector3(-58, 5, 4),       // CAFE
    new THREE.Vector3(-18, 2.6, -26),   // baris meja agent
  ];
  const glances = [];
  if (!REDUCED_MOTION) for (const ip of INTEREST) {
    let bi = -1, bd = 1e9;
    for (let i = 0; i <= N; i++) {
      const d = pos[i].distanceTo(ip);
      if (d < bd) { bd = d; bi = i; }
    }
    if (bi < 4 || bd < 7 || bd > 34) continue;
    const tan = pos[Math.min(N, bi + 2)].clone().sub(pos[bi]).normalize();
    const toIp = ip.clone().sub(pos[Math.max(0, bi - 6)]).normalize();
    if (tan.dot(toIp) < 0.15) continue;               // hanya yang di depan
    const sStar = bi * ds;
    if (glances.some(g => Math.abs(g.s - sStar) < 20)) continue;
    glances.push({ s: sStar, p: ip });
    if (glances.length >= 3) break;
  }
  const destTgt = keys[keys.length - 1].t.clone();
  const fromTgt = controls.target.clone();
  const curDir = fromTgt.clone().sub(camera.position).normalize();
  function sample(time, outPos, outTgt) {
    const tt = Math.min(time, dur);
    let lo = 0, hi = N;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (times[mid] < tt) lo = mid + 1; else hi = mid; }
    const i = Math.max(1, lo);
    const span = times[i] - times[i - 1] || 1;
    const k = Math.min(1, Math.max(0, (tt - times[i - 1]) / span));
    const k2 = k * k, k3 = k2 * k;
    const s = (2 * k3 - 3 * k2 + 1) * (i - 1) * ds
      + (k3 - 2 * k2 + k) * span * vel[i - 1]
      + (-2 * k3 + 3 * k2) * i * ds
      + (k3 - k2) * span * vel[i];
    curve.getPointAt(Math.min(1, s / len), outPos);
    const v = vel[i - 1] + (vel[i] - vel[i - 1]) * k;
    const inB = outPos.x > -33 && outPos.x < 25 && outPos.z > -35 && outPos.z < -4;
    // ---- gait orang berjalan: bob 2x + sway 1x per siklus, roll mengikuti.
    // Hanya saat benar-benar jalan setinggi mata (bukan terbang eksterior,
    // bukan di kabin lift); amplitudo diskalakan kecepatan, hilang saat diam.
    const eyeMod = ((outPos.y % FH) + FH) % FH;
    const atEye = Math.abs(eyeMod - EYE) < 1.25 || outPos.y < 4.6;
    const speedF = THREE.MathUtils.smoothstep(v, 0.7, 3.2)
      * (1 - THREE.MathUtils.smoothstep(v, 11, 17));
    const walk = (!REDUCED_MOTION && atEye) ? speedF : 0;
    const phi = gaitPhase[i - 1] + (gaitPhase[i] - gaitPhase[i - 1]) * k;
    const bobAmp = 0.085 * walk * Math.min(1, 0.35 + v / 8);
    const bob = -Math.cos(2 * phi) * bobAmp;              // naik-turun tiap langkah
    const sway = Math.sin(phi) * 0.065 * walk;            // badan bergeser kiri-kanan
    const roll = Math.sin(phi) * 0.011 * walk;            // miring halus ~0,6°
    if (walk > 0.001) {
      const tan = curve.getTangentAt(Math.min(1, s / len));
      const lat = Math.hypot(tan.x, tan.z) || 1;
      outPos.x += (-tan.z / lat) * sway;
      outPos.z += (tan.x / lat) * sway;
      outPos.y += bob;
    }
    // kepala mendahului badan: pandangan menoleh ke arah belokan/pintu
    // lebih dulu (look-ahead lebih jauh + geser mengikuti tangent depan),
    // badan menyusul lewat kurva. Blend ke target akhir di ujung.
    const aheadS = Math.min(len, s + THREE.MathUtils.clamp(v * 1.9, 13, 52));
    const ahead = curve.getPointAt(Math.min(1, aheadS / len));
    if (walk > 0.01 && aheadS < len) {
      const tanNow = curve.getTangentAt(Math.min(1, s / len));
      const tanAhead = curve.getTangentAt(Math.min(1, aheadS / len));
      const turn = tanNow.angleTo(tanAhead);
      ahead.addScaledVector(tanAhead, turn * 7 * walk);   // toleh ke arah belok
    }
    ahead.y -= inB ? 0.35 : 0;
    // lirikan sesekali ke titik menarik (jendela gaussian di sepanjang rute)
    if (walk > 0.01) for (const g of glances) {
      const w = 0.34 * walk * Math.exp(-(((s - (g.s - 7)) / 7.5) ** 2));
      if (w > 0.01) ahead.lerp(g.p, w);
    }
    const endBlend = THREE.MathUtils.smoothstep(s / len, 0.82, 1);
    ahead.lerp(destTgt, endBlend);
    const startBlend = 1 - THREE.MathUtils.smoothstep(s / len, 0, 0.1);
    ahead.lerp(fromTgt, startBlend * 0.85);
    ahead.y += bob * 0.45;      // kepala mengkompensasi sebagian bob (tidak kaku)
    outTgt.copy(ahead);
    return { s, v, bob, sway, roll, walk };
  }
  return { t: 0, dur, len, sample, fromF: camera.fov, toF: fov, onDone,
           dir: curDir, destTgt };
}
function flyKeys(keys, fov = 46, instant = false, dur = 1.7, onDone = null) {
  if (instant) {
    ctx.camAnim = null;
    const last = keys[keys.length - 1];
    camera.position.copy(last.p); controls.target.copy(last.t);
    camera.fov = fov; camera.updateProjectionMatrix();
    // teleport audit: orbit langsung aktif lagi (kecuali journey berjalan)
    controls.enabled = !ctx.journey;
    controls.update();
    if (onDone) onDone();
    return;
  }
  // Selama POV berjalan OrbitControls MATI: drag/scroll/pinch tidak boleh
  // melawan animasi kamera (jitter). Sisa damping/pan/zoom dari drag
  // sebelum POV dibuang agar tidak menyentak saat orbit aktif lagi.
  controls.enabled = false;
  const c = controls as any;
  c._sphericalDelta?.set(0, 0, 0);
  c._panOffset?.set(0, 0, 0);
  if (typeof c._scale === 'number') c._scale = 1;
  ctx.camAnim = buildPovAnim(keys, fov, onDone);
  (window as any).__routeLog = [];
}
function flyTo(pos, tgt, fov = 46, instant = false) {
  flyKeys([
    { p: camera.position.clone(), t: controls.target.clone() },
    { p: pos.clone(), t: tgt.clone() },
  ], fov, instant);
}
const insideRoom = () =>
  camera.position.x > -32 && camera.position.x < 16 &&
  camera.position.z > -34 && camera.position.z < -6 &&
  camera.position.y < BH;
const insideL1 = () => insideRoom() && camera.position.y < FH;
// --- pembangun rute POV seperti orang berjalan ---
// titik kunci (lokal office): pintu utama (0,14), lobi lift (20.5,6.9),
// kabin lift (27.5,6.9). Antar-lantai selalu lewat lift kaca: jalan ke
// lobi -> pintu membuka -> masuk kabin -> pintu menutup -> kabin naik/turun
// melewati lantai antara -> pintu membuka -> keluar ke ruangan.
function liftPoints(fromF, toF) {
  // dari kabin lantai fromF ke kabin lantai toF, waypoint tiap lantai antara
  const pts = [];
  const step = toF > fromF ? 1 : -1;
  for (let f = fromF + step; ; f += step) {
    pts.push(W(LIFT.x, floorEyeY(f), LIFT.z));
    if (f === toF) break;
  }
  return pts;
}
function roomToLiftPoints(f) {
  return [W(18.2, floorEyeY(f), LIFT.z)];                 // titik tunggu lobi, pintu+indikator terbaca
}
function liftToRoomPoints(f) {
  return [W(18.2, floorEyeY(f), LIFT.z)];
}
function enterBuildingPoints() {
  // eksterior -> pintu utama -> lorong L1 -> lobi lift L1
  return [
    new THREE.Vector3(-8, 3.8, 7),        // di depan pintu utama
    W(0, EYE, 14),                        // lewat pintu utama
    W(3.4, EYE, 10.6),                    // lobi L1, timur resepsionis
    W(8, EYE, 4.8),                       // koridor depan baris meja, bebas studio/board
    ...roomToLiftPoints(0),
  ];
}
function exitBuildingPoints() {
  return [
    W(8, EYE, 4.8), W(3.4, EYE, 10.6), W(0, EYE, 14),
    new THREE.Vector3(-8, 4.2, 9),        // sudah di luar, di plaza
  ];
}
// Rute dari/ke belakang gedung (taman, z<-40) tidak boleh memotong gedung:
// lewat waypoint depan gedung (-8,27,44) dulu; tujuan/asal rendah di
// belakang (agent taman) juga lewat koridor timur (42,18,-38) agar segmen
// depan->taman tidak menembus atap/dinding belakang.
function frontDetourPoints(fromPos, toPos) {
  const fromBehind = fromPos.z < -40, toBehind = toPos.z < -40;
  if (fromBehind === toBehind) return [];
  if (fromBehind)
    return [...(fromPos.y < 20 ? [new THREE.Vector3(42, 18, -38)] : []),
            new THREE.Vector3(-8, 27, 44)];
  return [new THREE.Vector3(-8, 27, 44),
          ...(toPos.y < 20 ? [new THREE.Vector3(42, 18, -38)] : [])];
}
function buildRoute(fromFloor, toFloor, startPos, destPos) {
  const pts = [startPos.clone()];
  if (toFloor === null) {
    if (fromFloor === null) {
      // eksterior->eksterior menyeberangi gedung pada ketinggian rendah
      if (Math.min(startPos.y, destPos.y) < 34)
        pts.push(...frontDetourPoints(startPos, destPos));
      pts.push(destPos.clone()); return pts;
    }
    if (fromFloor > 0) {
      pts.push(...roomToLiftPoints(fromFloor));
      pts.push(W(LIFT.x, floorEyeY(fromFloor), LIFT.z));
      pts.push(...liftPoints(fromFloor, 0));
      pts.push(...liftToRoomPoints(0));
    }
    pts.push(...exitBuildingPoints());
    pts.push(...frontDetourPoints(pts[pts.length - 1], destPos));
    pts.push(destPos.clone());
    return pts;
  }
  if (fromFloor === null) {
    pts.push(...frontDetourPoints(startPos, new THREE.Vector3(-8, 3.8, 7)));
    pts.push(...enterBuildingPoints());
    if (toFloor > 0) {
      pts.push(W(LIFT.x, floorEyeY(0), LIFT.z));
      pts.push(...liftPoints(0, toFloor));
      pts.push(...liftToRoomPoints(toFloor));
    }
  } else if (fromFloor === toFloor) {
    // sesama lantai: langsung di dalam ruangan
  } else {
    pts.push(...roomToLiftPoints(fromFloor));
    pts.push(W(LIFT.x, floorEyeY(fromFloor), LIFT.z));
    pts.push(...liftPoints(fromFloor, toFloor));
    pts.push(...liftToRoomPoints(toFloor));
  }
  if (toFloor === 0 && fromFloor !== 0) pts.push(W(13, EYE, 4.8));
  pts.push(destPos.clone());
  return pts;
}
function pointsToKeys(pts, destTgt) {
  return pts.map((p, i) => {
    if (i === pts.length - 1) return { p, t: destTgt.clone() };
    const next = pts[i + 1];
    const t = next.clone(); t.y -= 0.55;        // pandang ke arah jalan, sedikit turun
    return { p, t };
  });
}
function routeDuration(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]);
  return THREE.MathUtils.clamp(len / 8.5, 1.6, 15);
}

  Object.assign(ctx, { EYE, W, floorEyeY, VIEWS, interiorZoneMeshes, setInteriorFloor, V3, REDUCED_MOTION, povSpeedLimit, buildPovAnim, flyKeys, flyTo, insideRoom, insideL1, liftPoints, roomToLiftPoints, liftToRoomPoints, enterBuildingPoints, exitBuildingPoints, buildRoute, pointsToKeys, routeDuration, frontDetourPoints });
}
