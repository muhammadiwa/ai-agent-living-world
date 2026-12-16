import * as THREE from 'three';
import type { WorldContext } from '../types';
import { peopleFaceMesh } from '../agents/face';

/** Modul hasil migrasi dari main.js (baris 840-1114), perilaku dipertahankan. */
export function initPassengers(ctx: WorldContext) {
  const { scene, camera, M, box, cyl, signTexture, rnd, pathSeg, ROAD_FRONT, ROAD_BACK, ROAD_LEN, traffic, logEvent } = ctx;
// ---------- halte bus + antrian penumpang ----------
// Koordinat lokal halte: u = searah perjalanan bus yang berhenti di halte ini
// (pintu depan bus di u=+4.2, pintu belakang u=-4.2), v = dari garis tengah
// jalan ke arah trotoar/halte (sisi pintu bus v=4.4, trotoar v~6, shelter v~9).
// Halte 1 di sisi luar depan gerbang: penumpang turun menyeberang zebra cross
// (x=-8) -> gerbang -> plaza -> pintu gedung. Halte 2 di sisi belakang.
// Bus 2 arah: arah dir=+1 (lajur luar) berhenti di halte 1, dir=-1 (lajur
// dalam) berhenti di halte 2; pintu bus selalu di sisi trotoar halte-nya.
const HALTES: any[] = [
  { name: 'HALTE GERBANG UTAMA', cx: -16, cz: ROAD_FRONT, dir: 1, stopS: 36.5 },
  // stopS 36,5: pusat bus u=-1,5, moncong u=4,25 (x=-11,75) tidak overlap
  // zebra (x -10,8..-5,2); pintu depan u=2,7 sejajar slot antrian pertama,
  // pintu belakang u=-5,7
  // stopS: depan 108 + arc + timur 96 + arc + (54-(-4)) di segmen belakang
  { name: 'HALTE TAMAN BELAKANG', cx: -4, cz: ROAD_BACK, dir: -1, stopS: 356.25 },
];
for (const h of HALTES) {
  h.stopP = ((h.dir * h.stopS) % ROAD_LEN + ROAD_LEN) % ROAD_LEN; // koordinat perjalanan bus
  h.queue = [];        // penumpang yang sedang antri (maks 2)
  h.passengers = [];   // semua figur aktif di halte ini
}
const haltePoint = (h, u, v) => new THREE.Vector3(h.cx + u, 0, h.cz + v);
// figur penumpang sederhana tapi rapi: kaki/lengan berayun saat jalan
const personCols = [0xd96a7b, 0x4a9fd8, 0xe8a13c, 0x3cb8a6, 0x9a7fd4, 0xe87a3c, 0x6ab86a, 0xd8c95a];
const skinCols = [0xe8b48c, 0xc98a5e, 0xf0c8a0, 0xd9a06b, 0xb87a4e];
const hairCols = [0x2e2620, 0x1d1a17, 0x5a3a22, 0x4a4a4a, 0x7a4a2a, 0x8a8a8a];
ctx.personSeq = 0;
function person() {
  const i = ctx.personSeq++;
  const g = new THREE.Group();
  const shirt = M(personCols[i % personCols.length], { roughness: 0.9 });
  const pants = M([0x33424f, 0x5a4a3a, 0x3c4a5a, 0x6e5a44][i % 4], { roughness: 0.95 });
  const skin = M(skinCols[i % skinCols.length], { roughness: 0.8 });
  const limbs = {};
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(sx * 0.21, 1.38, 0); g.add(leg);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.95, 4, 10), pants);
    shin.position.y = -0.62; shin.castShadow = true; leg.add(shin);
    const shoe = box(0.3, 0.16, 0.52, M(0xf0ead8, { roughness: 0.8 }), 0, -1.3, 0.1, leg);
    shoe.castShadow = true;
    limbs[sx < 0 ? 'legL' : 'legR'] = leg;
    const arm = new THREE.Group(); arm.position.set(sx * 0.52, 2.18, 0); g.add(arm);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.72, 4, 10), shirt);
    sleeve.position.y = -0.42; sleeve.castShadow = true; arm.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), skin);
    hand.position.y = -0.92; arm.add(hand);
    limbs[sx < 0 ? 'armL' : 'armR'] = arm;
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.62, 6, 14), shirt);
  torso.position.y = 1.86; torso.scale.set(1, 1, 0.78); torso.castShadow = true; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), skin);
  head.position.y = 2.82; head.castShadow = true; g.add(head);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), skin);
    ear.position.set(sx * 0.35, 2.8, 0); ear.scale.set(0.55, 1, 0.8); g.add(ear);
  }
  // wajah dari pool bersama (menghadap +z = arah jalan/antri), ekspresi
  // tenang menunggu; varian selaras aksesoris di bawah (3 kacamata, 5 kumis)
  const face = peopleFaceMesh(i % 8, 'calm');
  face.position.y = 2.82; g.add(face);
  const hairMat = M(hairCols[i % hairCols.length], { roughness: 0.95 });
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.395, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairCap.position.set(0, 2.88, -0.06); hairCap.rotation.x = -0.38;
  hairCap.castShadow = true; g.add(hairCap);
  const style = i % 5;
  if (style === 1 || style === 4) {          // bob / rambut panjang di belakang
    const len = style === 4 ? 0.95 : 0.5;
    const fall = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, len, 4, 10), hairMat);
    fall.position.set(0, 2.68 - len / 2, -0.28); fall.scale.set(1.15, 1, 0.55);
    g.add(fall);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, len * 0.7, 4, 8), hairMat);
      side.position.set(sx * 0.34, 2.72 - len * 0.35, -0.08); side.scale.z = 0.7; g.add(side);
    }
  } else if (style === 2) {                  // bun
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 8), hairMat);
    bun.position.set(0, 3.2, -0.24); g.add(bun);
  } else if (style === 3) {                  // topi: kubah + lidah ke depan
    const capMat = M(personCols[(i + 2) % personCols.length], { roughness: 0.8 });
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), capMat);
    cap.position.set(0, 2.9, 0); g.add(cap);
    const brim = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), capMat);
    brim.scale.set(0.26, 0.035, 0.22); brim.position.set(0, 3.02, 0.4);
    brim.rotation.x = -0.14; g.add(brim);
  }
  if (i % 8 === 3) {                         // kacamata bertangkai ke telinga
    const frame = M(0x33424f, { roughness: 0.4, metalness: 0.4 });
    for (const sx of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.02, 8, 20), frame);
      lens.position.set(sx * 0.135, 2.85, 0.345); g.add(lens);
      const temple = box(0.03, 0.03, 0.36, frame, sx * 0.27, 2.89, 0.16, g);
      temple.rotation.y = sx * 0.18; temple.castShadow = false;
    }
    box(0.12, 0.03, 0.03, frame, 0, 2.88, 0.35, g).castShadow = false;
  }
  if (i % 8 === 5) {                         // jenggot rahang, mulut tetap terlihat
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 10), hairMat);
    beard.scale.set(0.92, 0.72, 0.62); beard.position.set(0, 2.52, 0.15);
    g.add(beard);
  }
  if (i % 3 === 0) box(0.55, 0.72, 0.3, M(personCols[(i + 3) % personCols.length], { roughness: 0.9 }),
    0.62, 1.55, -0.1, g);   // tas selempang sebagian penumpang
  g.userData.limbs = limbs;
  g.userData.phase = rnd() * Math.PI * 2;
  scene.add(g);
  return g;
}
const QUEUE_SLOTS = [[2.7, 7.7], [1.0, 7.7]];   // [u, v] antrian dekat pintu depan bus
function buildHalte(h) {
  const g = new THREE.Group();
  g.position.set(h.cx, 0, h.cz); scene.add(g);   // lokal: x=u, z=v
  // alas trotoar halte
  const pad = box(17, 0.22, 4.6, M(0xd8cfbc, { roughness: 1 }), 0, 0.11, 8.6, g);
  pad.castShadow = false;
  box(17, 0.26, 0.5, M(0xe8a13c, { roughness: 0.9 }), 0, 0.13, 6.45, g).castShadow = false; // garis kuning tepi
  // shelter: tiang, atap melengkung sederhana, kaca belakang, bangku
  const frameMat = M(0x33424f, { roughness: 0.45, metalness: 0.4 });
  for (const px of [-6.4, 6.4]) for (const pz of [7.6, 10.2])
    cyl(0.14, 0.14, 4.4, frameMat, px, 2.2, pz, g);
  const roof = box(14.6, 0.28, 4.4, M(0x2e8f86, { roughness: 0.55, metalness: 0.2 }), 0, 4.62, 8.9, g);
  roof.rotation.x = -0.07;
  box(14.6, 0.5, 0.24, frameMat, 0, 4.28, 6.82, g);
  const backGlass = box(13.4, 2.9, 0.14,
    M(0xa9cddd, { roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.32, depthWrite: false }),
    0, 2.15, 10.25, g);
  backGlass.castShadow = false;
  for (const px of [-6.4, -2.15, 2.15, 6.4]) box(0.2, 3.1, 0.2, frameMat, px, 2.05, 10.25, g);
  // bangku panjang di dalam shelter
  box(9.5, 0.24, 1.05, M(0x9a6b44, { roughness: 0.85 }), -1, 1.02, 9.55, g);
  box(9.5, 0.85, 0.2, M(0x9a6b44, { roughness: 0.85 }), -1, 1.62, 10.05, g);
  for (const px of [-5.2, -1, 3.2]) box(0.28, 0.95, 0.9, frameMat, px, 0.5, 9.55, g);
  // sign halte di atap menghadap jalan + tiang sign bundar di ujung depan
  const signMat = new THREE.MeshStandardMaterial({
    map: signTexture(h.name, { w: 1600, h: 210, font: 118, bg: '#1d4a44', spacing: 12 }),
    roughness: 0.5 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.35, 0.3),
    [frameMat, frameMat, frameMat, frameMat, signMat, signMat]);
  sign.position.set(0, 5.55, 8.9); sign.castShadow = true; g.add(sign);
  for (const px of [-4, 4]) cyl(0.1, 0.1, 1.1, frameMat, px, 4.95, 8.9, g);
  cyl(0.11, 0.11, 5.2, frameMat, 7.6, 2.6, 7.0, g);
  const disc = cyl(0.95, 0.95, 0.18, M(0x2e8f86, { roughness: 0.5 }), 7.6, 5.5, 7.0, g, 28);
  disc.rotation.x = Math.PI / 2;
  const discFace = new THREE.Mesh(new THREE.CircleGeometry(0.88, 28),
    new THREE.MeshStandardMaterial({
      map: signTexture('BUS', { w: 512, h: 512, font: 190, bg: '#2e8f86', spacing: 6 }), roughness: 0.5 }));
  discFace.position.set(7.6, 5.5, 6.88); discFace.rotation.y = Math.PI; g.add(discFace);
  // muka belakang disc (menghadap shelter/gedung) agar terbaca dua sisi
  const discBack = new THREE.Mesh(new THREE.CircleGeometry(0.88, 28),
    new THREE.MeshStandardMaterial({
      map: signTexture('BUS', { w: 512, h: 512, font: 190, bg: '#2e8f86', spacing: 6 }), roughness: 0.5 }));
  discBack.position.set(7.6, 5.5, 7.12); g.add(discBack);
  // tempat sampah + semak kecil di ujung shelter
  cyl(0.42, 0.36, 1.05, M(0x5a6a72, { roughness: 0.6, metalness: 0.4 }), -7.6, 0.53, 7.4, g);
  return g;
}
for (const h of HALTES) {
  buildHalte(h);
  // antrian awal: 2 penumpang menunggu menghadap jalan
  for (const [u, v] of QUEUE_SLOTS) {
    const obj = person();
    const p = haltePoint(h, u, v);
    obj.position.copy(p);
    obj.rotation.y = Math.PI;   // menghadap jalan (-v)
    h.queue.push({ obj, state: 'queue', halte: h, slot: [u, v] });
    h.passengers.push(h.queue[h.queue.length - 1]);
  }
}
// jalur pejalan kaki halte belakang -> taman/area kantor (sisi utara gedung)
pathSeg(-4, -74, -4, -82, 3.2);

// ---------- penumpang naik/turun + antrian terisi lagi ----------
// Saat bus berhenti: 2 penumpang turun lewat pintu belakang, 2 antrian naik
// lewat pintu depan. Setelah naik selesai, 2 penumpang baru datang jalan kaki
// mengisi antrian sebelum bus berikutnya. Halte gerbang: yang turun jalan
// menerus zebra cross -> gerbang -> plaza -> masuk pintu gedung (despawn di
// dalam lobi, lokal [8,-72] = dunia (-8,-8)); yang datang muncul dari dalam
// gedung dan jalan keluar lewat gerbang ke halte. Tidak ada spawn/despawn
// di sekitar gerbang (dunia (-8,25)).
ctx.zebraYield = false;
const WALK_SPEED = 5.2;
function walkPath(h, pts) { return pts.map(([u, v]) => haltePoint(h, u, v)); }
function startWalk(pax, pts, state, onDone) {
  pax.path = walkPath(pax.halte, pts);
  pax.seg = 0; pax.state = state; pax.onDone = onDone || null;
}
const peopleEvents = [];   // audit: posisi spawn/despawn tiap orang
// Spawn/despawn tidak boleh terlihat "pop" bila kamera persis di titiknya
// (lobi gedung, ujung taman belakang, pintu bus). Bila kamera dekat titik
// spawn, penumpang ditahan tak terlihat & tidak bergerak sampai kamera
// menjauh (histeresis 13 -> 17). Penumpang datang (arriving) ditahan tanpa
// batas: antrian memang belum terisi selama kamera mengawasi lobi, itu
// lebih masuk akal daripada orang muncul dari udara. Penumpang turun dari
// bus dibatasi 1,2 dtk agar tetap keluar selagi bus berhenti; sesudah itu
// ia muncul di bukaan pintu bus (seperti memang keluar dari dalam bus).
const SPAWN_HOLD_RADIUS = 13;
const SPAWN_RELEASE_RADIUS = 17;
const DESPAWN_HOLD_CAP = 20;   // berdiri di lobi/taman maks 20 dtk lalu pergi
function spawnPassenger(h, u, v, state, holdCap = Infinity) {
  const obj = person();
  obj.position.copy(haltePoint(h, u, v));
  const pax: any = { obj, halte: h, state, path: null, seg: 0, delay: 0, onDone: null, uv: [u, v] };
  if (camera.position.distanceTo(obj.position) < SPAWN_HOLD_RADIUS) {
    pax.spawnHold = true;
    pax.holdT = 0;
    pax.holdCap = holdCap;
    obj.visible = false;
  }
  h.passengers.push(pax);
  if (peopleEvents.length > 4000) peopleEvents.splice(0, peopleEvents.length - 4000);
  peopleEvents.push({ type: 'spawn', state, halte: h.name, held: !!pax.spawnHold,
    x: Math.round(obj.position.x * 10) / 10, z: Math.round(obj.position.z * 10) / 10 });
  return pax;
}
function doRemovePassenger(pax) {
  peopleEvents.push({ type: 'despawn', state: pax.state, halte: pax.halte.name,
    x: Math.round(pax.obj.position.x * 10) / 10, z: Math.round(pax.obj.position.z * 10) / 10 });
  scene.remove(pax.obj);
  pax.obj.traverse(o => { if (o.isMesh && !o.userData.sharedGeometry) o.geometry.dispose(); });   // material+geometri wajah bersama dari pool, jangan dispose
  const arr = pax.halte.passengers;
  arr.splice(arr.indexOf(pax), 1);
}
function removePassenger(pax, holdIfWatched = false) {
  // akhir perjalanan di lobi/taman: bila kamera mengawasi titik itu, orang
  // berdiri dulu (masuk akal di lobi) sampai kamera menjauh / cap tercapai,
  // bukan menghilang di depan mata. Naik bus tidak ditahan (di dalam bus,
  // dan menahan akan mengganjal pertukaran penumpang).
  if (holdIfWatched && !pax.despawnHold
      && camera.position.distanceTo(pax.obj.position) < SPAWN_HOLD_RADIUS) {
    pax.despawnHold = true;
    pax.holdT = 0;
    // Menunggu di lobi tidak boleh menahan pintu utama terbuka: geser ke
    // titik tunggu timur resepsionis (dunia -3,-14), >8 dari pusat pintu
    // (-8,-5,5) sehingga sensor pintu di loop melepasnya.
    if (pax.halte === HALTES[0]) {
      const off = pax.obj.position.x < -8 ? -0.95 : 0.95;
      pax.speed = 4.2;
      startWalk(pax, [[13 + off, -78]], pax.state, null);
    }
    return;
  }
  doRemovePassenger(pax);
}
(window as any).__peopleAudit = () => ({
  events: peopleEvents.slice(),
  // spawn/despawn dalam radius 12 dari gerbang (-8,25): harus kosong
  nearGate: peopleEvents.filter(e => Math.hypot(e.x + 8, e.z - 25) < 12),
  positions: HALTES.flatMap(h => h.passengers.map(p => ({
    id: p.obj.id, halte: h.name, state: p.state,
    visible: p.obj.visible, spawnHold: !!p.spawnHold, despawnHold: !!p.despawnHold,
    faces: p.obj.children.filter(c => c.userData.isFace).length,
    x: Math.round(p.obj.position.x * 10) / 10,
    z: Math.round(p.obj.position.z * 10) / 10 }))),
});
function spawnArrivals(h) {
  // 2 penumpang baru datang jalan kaki mengisi slot antrian yang kosong
  const taken = new Set(h.passengers.filter(p => p.slot &&
    (p.state === 'queue' || p.state === 'arriving')).map(p => p.slot[0]));
  const free = QUEUE_SLOTS.filter(slot => !taken.has(slot[0]));
  free.forEach((slot, fi) => {
    const fromGate = h === HALTES[0];
    const off = fi === 0 ? 0.95 : -0.95;   // lajur jalan terpisah, tidak bertumpuk
    // halte gerbang: muncul di dalam lobi gedung, jalan keluar pintu ->
    // plaza -> gerbang -> zebra -> halte (kontinu, tidak muncul di gerbang)
    const pax = spawnPassenger(h, ...(fromGate ? [8 + off, -72] : [off, 18]) as [number, number], 'arriving');
    pax.slot = slot;
    pax.delay = fi * 0.9;
    if (fromGate) pax.speed = 5.9;
    startWalk(pax, fromGate
      ? [[8 + off, -69.5], [8 + off, -64], [8 + off, -52], [8 + off, -39],
         [8 + off, -8], [8 + off, 6.6], [slot[0], 6.6], slot]
      : [[7.2 + off * 0.4, 12.5], [7.2 + off * 0.4, 6.6], [slot[0], 6.6], slot],
    'arriving', () => {
      pax.state = 'queue';
      pax.obj.rotation.y = Math.PI;
      h.queue.push(pax);
      if (h.queue.length >= 2) logEvent('queue-refilled', { halte: h.name });
    });
  });
}
ctx.onBusArrive = (bus, h) => {
  const exchange = { boardingDone: 0, alightingClear: 0, boardingTotal: 0 };
  h.exchange = exchange;
  // 2 turun lewat pintu belakang (halte gerbang u=-5,7 karena bus berhenti
  // lebih awal agar moncong tidak overlap zebra; halte belakang u=-4,2)
  const rearU = h === HALTES[0] ? -5.7 : -4.2;
  const frontU = h === HALTES[0] ? 2.7 : 4.2;
  for (let i = 0; i < 2; i++) {
    const pax = spawnPassenger(h, rearU, 3.6, 'alighting', 1.2);
    pax.delay = 0.65 + i * 0.4;
    pax.speed = 6.1;   // turun + menyeberang zebra sebelum bus berangkat
    const toGate = h === HALTES[0];
    const off = i === 0 ? 0.95 : -0.95;
    startWalk(pax, toGate
      ? [[rearU, 6.2], [8 + off, 6.6], [8 + off, -8], [8 + off, -39],
         [8 + off, -52], [8 + off, -64], [8 + off, -69.5], [8 + off, -72]]
      : [[rearU, 6.2], [7.2, 6.6], [7.2, 12.5], [off, 18]],
    'alighting', () => {
      logEvent('alighting-done', { halte: h.name });
      removePassenger(pax, true);   // ditahan bila kamera di lobi/taman tujuan
    });
    pax.clearCheck = toGate
      ? uv => uv[1] < -8        // sudah menyeberang zebra, keluar jalan
      : uv => uv[1] > 7;        // sudah di trotoar, keluar jalan
    pax.onClear = () => {
      if (++exchange.alightingClear === 2)
        logEvent('alighting-clear-road', { halte: h.name });
    };
  }
  // 2 antrian naik lewat pintu depan (u=frontU)
  const boarding = h.queue.splice(0, 2);
  exchange.boardingTotal = boarding.length;
  boarding.forEach((pax, i) => {
    pax.delay = 0.8 + i * 0.55;
    startWalk(pax, [[frontU, 6.1], [frontU, 4.5], [frontU, 3.2]], 'boarding', () => {
      removePassenger(pax);   // masuk bus
      if (++exchange.boardingDone === boarding.length) {
        logEvent('boarding-complete', { halte: h.name, count: boarding.length });
        spawnArrivals(h);
      }
    });
  });
  if (!boarding.length) spawnArrivals(h);
};
function updatePassengers(dt) {
  // selama bus berhenti di halte gerbang, penumpang akan menyeberang zebra:
  // kendaraan mengalah sejak awal agar tidak ada yang terjebak di tengah zebra
  ctx.zebraYield = traffic.some(v => v.state === 'dwell' && v.halte === HALTES[0]);
  for (const h of HALTES) {
    for (const pax of [...h.passengers]) {
      const limbs = pax.obj.userData.limbs;
      if (pax.spawnHold) {
        pax.holdT += dt;
        // delay tetap berkurang selama ditahan: saat kamera berkemah di
        // pintu bus dan hold lepas (cap 1,2 dtk), penumpang langsung jalan
        // tanpa delay tambahan, dan dwell bus ditahan sampai ia clear
        if (pax.delay > 0) pax.delay -= dt;
        if (camera.position.distanceTo(pax.obj.position) > SPAWN_RELEASE_RADIUS
            || pax.holdT > pax.holdCap) {
          pax.spawnHold = false;
          pax.obj.visible = true;
        } else continue;   // tak terlihat & tidak bergerak selama ditahan
      }
      if (pax.despawnHold) {
        pax.holdT += dt;
        if (camera.position.distanceTo(pax.obj.position) > SPAWN_RELEASE_RADIUS
            || pax.holdT > DESPAWN_HOLD_CAP) {
          doRemovePassenger(pax);
          continue;
        }
        if (!pax.path || pax.seg >= pax.path.length) {
          // sudah di titik tunggu (jauh dari pintu): goyangan halus saja
          pax.obj.position.y = Math.abs(Math.sin(ctx.simTime * 1.6 + pax.obj.userData.phase)) * 0.03;
          continue;
        }
        // masih jalan ke titik tunggu: lanjut ke logika jalan di bawah
      }
      if (pax.delay > 0) { pax.delay -= dt; continue; }
      if (!pax.path || pax.seg >= pax.path.length) {
        // diam di antrian: goyangan halus saja
        pax.obj.position.y = Math.abs(Math.sin(ctx.simTime * 1.6 + pax.obj.userData.phase)) * 0.03;
        continue;
      }
      const target = pax.path[pax.seg];
      const pos = pax.obj.position;
      const dx = target.x - pos.x, dz = target.z - pos.z;
      const dist = Math.hypot(dx, dz);
      const step = (pax.speed || WALK_SPEED) * dt;
      if (dist <= step) {
        pos.x = target.x; pos.z = target.z; pax.seg++;
        if (pax.seg >= pax.path.length) {
          const done = pax.onDone; pax.onDone = null; pax.path = null;
          if (done) done();
          continue;
        }
      } else {
        pos.x += dx / dist * step; pos.z += dz / dist * step;
        pax.obj.rotation.y = Math.atan2(dx, dz);
      }
      // animasi jalan: kaki/lengan berayun berlawanan + bobbing
      const ph = pax.obj.userData.phase += dt * (pax.speed || WALK_SPEED) * 2.3;
      limbs.legL.rotation.x = Math.sin(ph) * 0.55;
      limbs.legR.rotation.x = -Math.sin(ph) * 0.55;
      limbs.armL.rotation.x = -Math.sin(ph) * 0.45;
      limbs.armR.rotation.x = Math.sin(ph) * 0.45;
      pos.y = Math.abs(Math.sin(ph)) * 0.07;
      pax.uv = [pos.x - h.cx, pos.z - h.cz];
      if (pax.clearCheck && !pax.cleared && pax.clearCheck(pax.uv)) {
        pax.cleared = true;
        if (pax.onClear) pax.onClear();
      }
      // penumpang halte gerbang sedang menuju/melintasi zebra cross:
      // kendaraan di kedua lajur mengalah sebelum garis zebra
      if (h === HALTES[0] && (pax.state === 'alighting' || pax.state === 'arriving')) {
        const [u, v] = pax.uv;
        if (u > 1 && v > -18 && v < 7.6) ctx.zebraYield = true;   // yield lebih awal: sejak gerbang (kendaraan mengerem dari 80)
      }
    }
  }
}

  Object.assign(ctx, { HALTES, haltePoint, personCols, skinCols, hairCols, person, QUEUE_SLOTS, buildHalte, WALK_SPEED, walkPath, startWalk, peopleEvents, spawnPassenger, removePassenger, spawnArrivals, updatePassengers });
}
