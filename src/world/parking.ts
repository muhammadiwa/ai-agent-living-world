import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 1115-1414), perilaku dipertahankan. */
export function buildParking(ctx: WorldContext) {
  const { scene, M, box, cyl, signTexture, glassMat, mullMat, fenceMat, ROAD_LEN, roadPoint, dashMat, vehicle, traffic, distAhead, simEvents, logEvent } = ctx;
// ---------- parkir kecil timur (mobil diam, barrier tertutup) ----------
{
  const slab = box(36, 0.2, 15, M(0x4a5058, { roughness: 0.96 }), 52, 0.1, 25);
  slab.castShadow = false;
  box(36.8, 0.24, 0.6, M(0xcfc4ab, { roughness: 1 }), 52, 0.12, 32.8).castShadow = false;
  box(36.8, 0.24, 0.6, M(0xcfc4ab, { roughness: 1 }), 52, 0.12, 17.2).castShadow = false;
  // garis petak parkir
  for (let i = 0; i <= 6; i++) {
    box(0.32, 0.05, 6.4, M(0xe8e4d8), 37 + i * 5.4, 0.22, 21.4).castShadow = false;
    box(0.32, 0.05, 6.4, M(0xe8e4d8), 37 + i * 5.4, 0.22, 28.6).castShadow = false;
  }
  // 4 mobil parkir diam (tidak masuk traffic)
  const parkedCols = [0xd8d3c4, 0x3c5a78, 0x8a4f3a, 0x5d7a52];
  [[39.7, 21.4, Math.PI / 2], [50.5, 21.4, Math.PI / 2], [45.1, 28.6, -Math.PI / 2], [61.3, 28.6, -Math.PI / 2]]
    .forEach(([px, pz, ry], i) => {
      const car = vehicle({ len: 5.4, wid: 2.45, hgt: 1.3, color: parkedCols[i] });
      car.position.set(px, 0.2, pz); car.rotation.y = ry;
    });
  // sisi barat ditutup tanaman: satu-satunya akses kendaraan dari jalan timur
  box(1.4, 0.8, 8, M(0x477f43, { roughness: 1, flatShading: true }), 33.4, 0.4, 25);
  // rak sepeda di dekat parkir
  for (let i = 0; i < 4; i++) {
    const rack = cyl(0.07, 0.07, 1.5, fenceMat, 36 + i * 1.6, 0.75, 35.5);
    rack.rotation.z = 0.0;
  }
  box(6.4, 0.14, 0.14, fenceMat, 38.4, 1.5, 35.5);
}

// ---------- akses parkiran: entrance 2 lajur + pulau palang ----------
// Entrance tegak lurus dari tepi dalam jalan lingkar timur (aspal x>=78.25)
// ke parkir (x<=70): lajur masuk selatan (z=27.05, arah barat), lajur keluar
// utara (z=22.95, arah timur), pulau median + booth + palang di tengah yang
// hanya menutup lajur masuk. Mulut entrance beradius (apron) menyambung ke
// garis tepi jalan lingkar; trotoar dalam menerus menyeberangi entrance
// sebagai zebra + dropped curb. Satu mobil ring sesekali masuk, parkir,
// lalu keluar lagi (tetap 4 mobil + 4 bus). Plaza tetap pejalan kaki.
const PARK_S = 108 + Math.PI * 30 / 2 + 9;   // titik belok di segmen timur (z=25)
const PARK_SLOT = { x: 55.9, z: 28.6 };
const PARK_BARRIER_X = 74.6;
ctx.parkBarrier = undefined; ctx.parkBarrierAmount = 0;
{
  const asphalt = M(0x3c4148, { roughness: 0.96 });        // sama dgn jalan lingkar
  const curbMat = M(0xcfc4ab, { roughness: 1 });
  const paintMat = M(0xf5f2e8, { roughness: 0.9 });
  // poligon datar di bidang XZ (shape y = -z agar rotasi -90° benar)
  const flatPoly = (pts, y, mat) => {
    const s = new THREE.Shape();
    pts.forEach(([x, z], i) => i ? s.lineTo(x, -z) : s.moveTo(x, -z));
    s.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 20), mat);
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true;
    scene.add(m); return m;
  };
  // pita datar selebar w mengikuti jalur titik (marka tepi / curb rendah)
  const ribbon = (pts, w, y, mat) => {
    const pos = [], idx = [];
    pts.forEach(([x, z], i) => {
      const [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(pts.length - 1, i + 1)];
      let dx = nx - px, dz = nz - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      pos.push(x - dz * w / 2, y, z + dx * w / 2, x + dz * w / 2, y, z - dx * w / 2);
      if (i) { const a = i * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
  };
  const quad = (p0, pc, p1, n = 10) => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * pc[0] + t * t * p1[0],
            u * u * p0[1] + 2 * u * t * pc[1] + t * t * p1[1]];
  });
  // apron entrance: leher 8.4 (z 20.8..29.2) melebar beradius ke mulut jalan
  const northEdge = [[69.4, 20.8], [74.5, 20.8], ...quad([74.5, 20.8], [78.1, 20.8], [79.3, 18.2]).slice(1)];
  const southEdge = [[69.4, 29.2], [74.5, 29.2], ...quad([74.5, 29.2], [78.1, 29.2], [79.3, 31.8]).slice(1)];
  flatPoly([...northEdge, [79.3, 31.8], ...[...southEdge].reverse()], 0.125, asphalt);
  // curb mengikuti kedua tepi (kotak-kotak kecil sepanjang kurva, tinggi 0.3)
  for (const edge of [northEdge, southEdge]) {
    const out = edge === northEdge ? -0.28 : 0.28;
    for (let i = 0; i < edge.length - 1; i++) {
      const [ax, az] = edge[i], [bx, bz] = edge[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const c = box(len + 0.12, 0.3, 0.5, curbMat, (ax + bx) / 2, 0.15, (az + bz) / 2 + out);
      c.rotation.y = -Math.atan2(bz - az, bx - ax); c.castShadow = false;
    }
    // garis tepi putih di dalam curb, menyambung ke garis tepi jalan lingkar
    ribbon(edge.map(([x, z]) => [x, z - out * 1.9]), 0.34, 0.155, paintMat);
  }
  // trotoar dalam menerus: zebra pejalan kaki menyeberangi entrance di jalur
  // trotoar (x≈77.1) + dropped curb (rampa) di kedua ujungnya
  for (let z = 21.6; z <= 28.6; z += 1.18)
    box(1.7, 0.05, 0.62, paintMat, 77.1, 0.16, z).castShadow = false;
  for (const sz of [-1, 1]) {
    const ramp = box(1.9, 0.16, 1.5, curbMat, 77.1, 0.1, 25 + sz * 4.85);
    ramp.rotation.x = sz * 0.16; ramp.castShadow = false;
    // strip taktil kuning di ujung zebra
    box(1.7, 0.06, 0.42, M(0xe8b13c, { roughness: 0.9 }), 77.1, 0.17, 25 + sz * 3.95).castShadow = false;
    // curb trotoar dalam berlanjut di luar mulut entrance
    box(0.5, 0.3, 7.5, curbMat, 76.35, 0.15, 25 + sz * 9.6).castShadow = false;
  }
  // pulau median: curb membulat + permukaan rumput
  box(4.4, 0.36, 1.45, curbMat, 73.1, 0.18, 25).castShadow = false;
  for (const ex of [70.9, 75.3]) cyl(0.72, 0.72, 0.36, curbMat, ex, 0.18, 25).castShadow = false;
  box(4.3, 0.12, 1.05, M(0x6da35c, { roughness: 1 }), 73.1, 0.4, 25).castShadow = false;
  for (const ex of [70.95, 75.25]) cyl(0.52, 0.52, 0.12, M(0x6da35c, { roughness: 1 }), ex, 0.4, 25).castShadow = false;
  // garis kuning tepi pulau menghadap kedua lajur
  for (const sz of [-1, 1])
    box(5.6, 0.05, 0.3, M(0xe8b13c, { roughness: 0.9 }), 73.1, 0.16, 25 + sz * 0.95).castShadow = false;
  // booth kecil di ujung barat pulau: dinding krem, jendela kaca, atap teal
  const booth = new THREE.Group(); booth.position.set(71.55, 0.36, 25); scene.add(booth);
  box(1.75, 2.25, 1.18, M(0xe9e0cd), 0, 1.12, 0, booth);
  box(1.82, 0.85, 1.25, glassMat, 0, 1.62, 0, booth).castShadow = false;
  box(2.15, 0.18, 1.55, M(0x1d4a44, { roughness: 0.6 }), 0, 2.36, 0, booth);
  box(1.85, 0.34, 1.28, M(0xc0452f, { roughness: 0.6 }), 0, 0.17, 0, booth);
  const boothSign = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 1.7),
    [new THREE.MeshStandardMaterial({
       map: signTexture('PARKIR', { w: 900, h: 300, font: 170, bg: '#1d4a44', spacing: 6 }),
       roughness: 0.5 }),
     mullMat, mullMat, mullMat, mullMat, mullMat]);
  boothSign.position.set(0.95, 2.0, 0); boothSign.castShadow = true; booth.add(boothSign);
  // kabinet palang di pulau + lengan merah-putih menutup lajur masuk saja
  box(0.85, 1.25, 0.85, M(0xe9e0cd), PARK_BARRIER_X, 0.98, 25);
  box(0.95, 0.22, 0.95, M(0xc0452f, { roughness: 0.55 }), PARK_BARRIER_X, 1.7, 25);
  const lampB = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10),
    M(0xff8a5e, { emissive: 0xff6a2e, emissiveIntensity: 1.4 }));
  lampB.position.set(PARK_BARRIER_X, 2.05, 25); scene.add(lampB);
  ctx.parkBarrier = new THREE.Group();
  ctx.parkBarrier.position.set(PARK_BARRIER_X, 1.52, 25.5); scene.add(ctx.parkBarrier);
  box(0.26, 0.26, 3.55, M(0xf2ede0, { roughness: 0.55 }), 0, 0, 1.78, ctx.parkBarrier);
  for (let i = 0; i < 3; i++)
    box(0.32, 0.32, 0.62, M(0xc0452f, { roughness: 0.55 }), 0, 0, 0.75 + i * 1.18, ctx.parkBarrier);
  box(0.42, 0.6, 0.7, mullMat, 0, -0.08, -0.55, ctx.parkBarrier);   // pemberat
  // tiang penopang ujung lengan di tepi selatan lajur masuk
  cyl(0.13, 0.16, 1.45, mullMat, PARK_BARRIER_X, 0.72, 28.95);
  box(0.4, 0.16, 0.4, mullMat, PARK_BARRIER_X, 1.5, 28.95);
  // rambu STOP di ujung timur pulau, menghadap mobil masuk
  cyl(0.09, 0.09, 2.5, mullMat, 75.85, 1.6, 25);
  const stopSign = cyl(0.62, 0.62, 0.1, M(0xc0452f, { roughness: 0.5 }), 75.85, 3.05, 25, scene, 8);
  stopSign.rotation.z = Math.PI / 2;
  const stopTxt = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.42),
    new THREE.MeshBasicMaterial({ map: signTexture('STOP', { w: 512, h: 224, font: 150, bg: '#c0452f', spacing: 4 }) }));
  stopTxt.position.set(75.92, 3.05, 25); stopTxt.rotation.y = Math.PI / 2; scene.add(stopTxt);
  // marka: stop line sebelum palang, panah masuk/keluar, pemisah lajur
  box(0.5, 0.06, 2.9, paintMat, 75.55, 0.16, 27.05).castShadow = false;
  const arrow = (cx, cz, dirX) => {
    const pts = [[-1.5, -0.32], [0.35, -0.32], [0.35, -0.85], [1.6, 0],
                 [0.35, 0.85], [0.35, 0.32], [-1.5, 0.32]]
      .map(([dx, dz]) => [cx + dx * dirX, cz + dz]);
    flatPoly(pts, 0.16, paintMat);
  };
  arrow(72.3, 27.05, -1);          // masuk: ke barat, di samping pulau
  arrow(72.3, 22.95, 1);           // keluar: ke timur
  arrow(66.5, 27.05, -1);          // pengarah di lorong parkir
  arrow(66.5, 22.95, 1);
  for (const dx of [69.9, 76.05])
    box(0.9, 0.05, 0.36, dashMat, dx, 0.16, 25).castShadow = false;
  for (let x = 42; x <= 63; x += 4.2)   // garis tengah lorong parkir
    box(2.2, 0.05, 0.34, dashMat, x, 0.24, 25).castShadow = false;
  // curb ujung timur slab parkir di luar mulut entrance + bollard sudut
  for (const sz of [-1, 1]) {
    box(0.55, 0.34, 3.1, curbMat, 70.15, 0.17, 25 + sz * 6.05).castShadow = false;
    cyl(0.17, 0.19, 0.95, M(0xe8b13c, { roughness: 0.6 }), 69.9, 0.48, 25 + sz * 4.55);
  }
  // landscaping tepi entrance: hedge rendah + semak bunga, tidak menutup pandangan
  const hedgeMat = M(0x477f43, { roughness: 1, flatShading: true });
  for (const sz of [-1, 1]) {
    box(5.2, 0.62, 0.85, hedgeMat, 72.2, 0.31, 25 + sz * 5.15);
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
        M([0xe87a9e, 0xf2b134, 0xe85d5d][i % 3], { roughness: 0.9, flatShading: true }));
      f.position.set(70.2 + i * 1.05, 0.72, 25 + sz * 5.15); f.castShadow = true; scene.add(f);
    }
    const bush = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 10), hedgeMat);
    bush.position.set(77.6, 0.62, 25 + sz * 7.6); bush.scale.y = 0.72;
    bush.castShadow = true; scene.add(bush);
    cyl(0.1, 0.13, 3.6, mullMat, 75.6, 1.8, 25 + sz * 5.6);   // lampu entrance
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
      M(0xffe2a8, { emissive: 0xffc46b, emissiveIntensity: 1.8 }));
    bulb.position.set(75.6, 3.8, 25 + sz * 5.6); scene.add(bulb);
  }
  // totem sign PARKIR di rumput sudut tenggara mulut (di dalam tepi trotoar
  // x<76,45, bebas aspal/trotoar), menghadap mobil yang datang dari selatan
  // (belok kiri masuk); panah menunjuk ke barat
  const totem = new THREE.Group(); totem.position.set(73.4, 0, 34.9); scene.add(totem);
  for (const dx of [-1.7, 1.7]) {
    cyl(0.13, 0.15, 3.4, mullMat, dx, 1.7, 0, totem);
    cyl(0.42, 0.5, 0.28, curbMat, dx, 0.14, 0, totem).castShadow = false;   // pondasi beton
  }
  box(4.6, 0.16, 1.1, curbMat, 0, 0.08, 0, totem).castShadow = false;
  const tSign = new THREE.Mesh(new THREE.BoxGeometry(4.7, 1.55, 0.3),
    [mullMat, mullMat, mullMat, mullMat,
     new THREE.MeshStandardMaterial({
       map: signTexture('← PARKIR', { w: 1400, h: 420, font: 230, bg: '#1d4a44', spacing: 10 }),
       roughness: 0.5 }),
     mullMat]);
  tSign.position.y = 4.15; tSign.castShadow = true; totem.add(tSign);
  const tBack = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.45),
    new THREE.MeshStandardMaterial({
      map: signTexture('PARKIR →', { w: 1400, h: 420, font: 230, bg: '#1d4a44', spacing: 10 }),
      roughness: 0.5 }));
  tBack.position.set(0, 4.15, -0.16); tBack.rotation.y = Math.PI; totem.add(tBack);
}
// mesin keadaan mobil parkir: ring -> belok masuk -> parkir -> keluar -> ring
const parkState: any = { nextAt: 30, car: null, phase: 'idle', t: 0, curve: null, dur: 0, dwell: 0, heading: 0, yielding: false, yieldTime: 0, minMergeGap: null };
function parkCurve(pts) {
  const c = new THREE.CatmullRomCurve3(
    pts.map(([x, z]) => new THREE.Vector3(x, 0.2, z)), false, 'centripetal');
  c.arcLengthDivisions = 400;
  return c;
}
// lajur masuk selatan (z=27.05) dan keluar utara (z=22.95), mengitari pulau
const PARK_IN_PTS = [[86.85, 42], [86.8, 35], [85.2, 30.5], [81.5, 27.8],
                     [76, 27.05], [70, 27.05], [63, 26.4], [57.8, 26.0],
                     [PARK_SLOT.x, PARK_SLOT.z]];
const PARK_OUT_PTS = [[PARK_SLOT.x, PARK_SLOT.z], [56.6, 24.8], [62, 23.2],
                      [70, 22.95], [76, 22.95], [80.5, 22.6], [84.6, 19.5],
                      [86.5, 13], [86.85, 8]];
function parkClearToCross() {
  // tidak ada kendaraan lajur dalam (dir -1) yang akan melintasi titik belok
  const revP = ROAD_LEN - PARK_S;
  return !traffic.some(o => o.dir < 0 && !o.parkPhase &&
    (distAhead(o.p, revP) < 48 || distAhead(revP, o.p) < 22));
}
function parkClearToMerge() {
  return parkClearToCross() && !traffic.some(o => o.dir > 0 && o !== parkState.car &&
    !o.parkPhase && (distAhead(o.p, PARK_S + 16) < 42 || distAhead(PARK_S + 16, o.p) < 36));
}
// Cek merge yang lebih ketat untuk yield di mulut entrance: dari titik yield
// (x~76) mobil masih butuh ~3 dtk sampai bergabung di ring, kendaraan ring
// 13,5/dtk menempuh ~40 dalam waktu itu — jadi kendaraan yang <58 di
// belakang titik merge harus ditunggu, bukan hanya <42 seperti cek awal.
function parkClearToMergeStrict() {
  return parkClearToCross() && !traffic.some(o => o.dir > 0 && o !== parkState.car &&
    !o.parkPhase && (distAhead(o.p, PARK_S + 16) < 58 || distAhead(PARK_S + 16, o.p) < 30));
}
function updateParking(dt) {
  const ps = parkState;
  // palang hanya menutup lajur masuk: membuka saat mobil masuk mendekat,
  // mobil keluar lewat lajur utara yang bebas tanpa mengangkat palang
  let wantOpen = 0;
  if (ps.car && ps.phase === 'in') {
    const d = Math.abs(ps.car.obj.position.x - PARK_BARRIER_X);
    if (d < 13) wantOpen = 1;
  }
  const prev = ctx.parkBarrierAmount;
  ctx.parkBarrierAmount += THREE.MathUtils.clamp(wantOpen - ctx.parkBarrierAmount, -dt * 0.55, dt * 0.55);
  if (prev < 0.95 && ctx.parkBarrierAmount >= 0.95) logEvent('barrier-open', {});
  if (prev > 0.05 && ctx.parkBarrierAmount <= 0.05 && ps.phase !== 'idle')
    logEvent('barrier-closed', {});
  const lift = ctx.parkBarrierAmount * ctx.parkBarrierAmount * (3 - 2 * ctx.parkBarrierAmount);
  ctx.parkBarrier.rotation.x = -lift * 1.42;      // lengan terangkat ~81°
  if (ps.phase === 'idle') {
    if (ctx.simTime < ps.nextAt) return;
    // pilih mobil dir+1 terdekat di belakang titik belok (bukan bus)
    let best = null, bestD = Infinity;
    for (const v of traffic) {
      if (v.isBus || v.dir < 0 || v.parkPhase) continue;
      const d = distAhead(v.p, PARK_S - 16);
      if (d > 55 && d < bestD) { bestD = d; best = v; }
    }
    if (best) { ps.car = best; best.parkIntent = true; ps.phase = 'approach'; }
    return;
  }
  const v = ps.car;
  if (ps.phase === 'approach') {
    // updateTraffic mengerem mobil ini sebelum titik belok bila belum aman;
    // di sini mulai belok begitu sampai titik awal kurva dan jalur aman
    if (distAhead(v.p, PARK_S - 16) > ROAD_LEN - 1.2 || distAhead(v.p, PARK_S - 16) < 0.6) {
      if (!parkClearToCross()) return;        // tunggu di ring, kendaraan lain antri
      v.parkPhase = 'in'; ps.phase = 'in'; ps.t = 0; ps.heading = v.obj.rotation.y;
      ps.curve = parkCurve(PARK_IN_PTS);
      ps.dur = ps.curve.getLength() / 5.6;
      logEvent('park-enter-start', { car: v.id });
    }
    return;
  }
  if (ps.phase === 'in' || ps.phase === 'out') {
    // Yield merge berkelanjutan: keamanan merge TIDAK hanya dicek saat mulai
    // keluar slot — kendaraan ring bisa tiba di titik merge selama ~8 dtk
    // manuver keluar. Di mulut entrance (x 68..75,8, sebelum masuk jalan)
    // laju manuver melambat sampai berhenti bila merge belum aman menurut
    // cek ketat; sesudah x>75,8 mobil sudah committed dan menyelesaikan
    // merge (kendaraan belakang ring mengerem lewat logika leader).
    // Titik yield x=75,8: buritan mobil (panjang 5,6) di ~78,6, belum masuk
    // lajur dalam ring (tepi bus dir-1 di x~79,6).
    let rate = 1;
    ps.yielding = false;
    if (ps.phase === 'out') {
      const cx = v.obj.position.x;
      if (cx > 68 && cx <= 75.8 && !parkClearToMergeStrict()) {
        rate = THREE.MathUtils.clamp((75.8 - cx) / 7, 0, 1);
        ps.yielding = rate < 0.98;
        if (ps.yielding) ps.yieldTime = (ps.yieldTime || 0) + dt;
      }
      // audit: jarak terdekat mobil merge ke kendaraan lain (posisi jalan
      // eksak dari roadPoint, bukan obj.position yang basi saat stepSim)
      for (const o of traffic) {
        if (o === v || o.parkPhase) continue;
        const rp = roadPoint(o.dir * o.p);
        const ox = rp.x + (-rp.tz) * o.lane;
        const oz = rp.z + rp.tx * o.lane;
        const d = Math.hypot(v.obj.position.x - ox, v.obj.position.z - oz);
        if (d < (ps.minMergeGap ?? Infinity)) ps.minMergeGap = d;
      }
    }
    ps.t += dt * rate;
    const u = Math.min(1, ps.t / ps.dur);
    const e = u * u * u * (u * (u * 6 - 15) + 10);       // smootherstep
    const pos = ps.curve.getPointAt(e);
    const tan = ps.curve.getTangentAt(Math.min(0.999, e));
    v.obj.position.copy(pos);
    // heading mengejar tangent dengan laju terbatas: tidak snap ~170° saat
    // keluar slot / ~36° saat tiba
    const want = -Math.atan2(tan.z, tan.x);
    let diff = want - ps.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ps.heading += THREE.MathUtils.clamp(diff, -dt * 1.15, dt * 1.15);
    v.obj.rotation.y = ps.heading;
    v.speed = (ps.curve.getLength() / ps.dur * 1.6 * Math.sin(Math.PI * Math.min(1, u)) + 0.4) * rate;
    for (const w of v.obj.userData.wheels) w.rotation.y += v.speed * dt / 0.55;
    if (u >= 1) {
      if (ps.phase === 'in') {
        ps.phase = 'parked'; ps.dwell = 0; v.speed = 0;
        logEvent('park-parked', { car: v.id, slot: [PARK_SLOT.x, PARK_SLOT.z] });
      } else {
        // bergabung lagi ke ring di segmen timur, lajur luar
        v.parkPhase = null; v.parkIntent = false;
        v.p = PARK_S + 16; v.speed = 6.5; v.state = 'cruise';
        ps.car = null; ps.phase = 'idle'; ps.nextAt = ctx.simTime + 95;
        logEvent('park-exit-done', { car: v.id });
      }
    }
    return;
  }
  if (ps.phase === 'parked') {
    ps.dwell += dt;
    // luruskan heading ke arah slot perlahan, bukan snap
    let diff = -Math.PI / 2 - ps.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ps.heading += THREE.MathUtils.clamp(diff, -dt * 0.7, dt * 0.7);
    v.obj.rotation.y = ps.heading;
    if (ps.dwell > 42 && parkClearToMerge()) {
      ps.phase = 'out'; ps.t = 0; ps.heading = v.obj.rotation.y;
      ps.minMergeGap = Infinity; ps.yieldTime = 0; ps.yielding = false;
      ps.curve = parkCurve(PARK_OUT_PTS);
      ps.dur = ps.curve.getLength() / 5.6;
      logEvent('park-exit-start', { car: v.id });
    }
  }
}
(window as any).__parkingAudit = () => ({
  phase: parkState.phase, car: parkState.car ? parkState.car.id : null,
  barrier: Math.round(ctx.parkBarrierAmount * 100) / 100,
  yielding: !!parkState.yielding,
  yieldTime: Math.round((parkState.yieldTime || 0) * 10) / 10,
  minMergeGap: parkState.minMergeGap == null || !isFinite(parkState.minMergeGap)
    ? null : Math.round(parkState.minMergeGap * 10) / 10,
  mergeClearStrict: parkClearToMergeStrict(),
  dwell: Math.round(parkState.dwell * 10) / 10,
  mergeP: Math.round((PARK_S + 16) * 10) / 10,
  carPos: parkState.car ? parkState.car.obj.position.toArray().map(n => Math.round(n * 10) / 10) : null,
  events: simEvents.filter(e => e.type.startsWith('park') || e.type.startsWith('barrier')),
});

  Object.assign(ctx, { PARK_S, PARK_SLOT, PARK_BARRIER_X, parkState, parkCurve, PARK_IN_PTS, PARK_OUT_PTS, parkClearToCross, parkClearToMerge, updateParking });
}
