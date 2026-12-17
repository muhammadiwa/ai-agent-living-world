import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 1415-1718), perilaku dipertahankan. */
export function buildGarden(ctx: WorldContext) {
  const { scene, M, box, cyl, signTexture, rnd, mullMat, pathSeg, shrub, cafe } = ctx;
// ---------- pohon & lampu taman ----------
const trunkMat = M(0x6e4f33, { roughness: 1 });
const leafCols = [0x4e8f4a, 0x5da355, 0x3f7d44, 0x74b364];
function tree(x, z, s = 1) {
  const g = new THREE.Group();
  cyl(0.28, 0.4, 3.4, trunkMat, 0, 1.7, 0, g);
  if (rnd() < 0.32) { // varian pinus bertingkat
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.5 - i * 0.62, 3.4, 10),
        M(leafCols[Math.floor(rnd() * 4)], { roughness: 1, flatShading: true }));
      cone.position.y = 4.3 + i * 1.9; cone.castShadow = true; g.add(cone);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(2.3 - i * 0.45, 12, 9),
        M(leafCols[Math.floor(rnd() * 4)], { roughness: 1, flatShading: true }));
      b.position.set((rnd() - 0.5) * 1.6, 4.4 + i * 1.35, (rnd() - 0.5) * 1.6);
      b.castShadow = true; g.add(b);
    }
  }
  g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
}
// semua batang di dalam pulau (tepi dalam trotoar x ±76,45 / z 56,45..-84,45):
// pohon lama di aspal barat (-84,8), timur (86,4)/(80,-30), trotoar (-76,-34),
// slab parkir (38,22) dan mepet tikungan (75,41)/(74,44) digeser masuk rumput
[[-42, -38, 1.2], [26, -42, 1.1], [28, 22, 1.0], [-44, 30, 1.15], [-72, -22, 1.25],
 [69, 39, 1.05], [-70, 38, 1.0], [24, 38, 0.95], [-38, -8, 0.9], [30, -20, 0.9],
 [-58, -42, 1.15], [64, -38, 1.1], [-16, 46, 0.9], [2, 46, 0.9], [-73, 6, 1.1], [73, -3, 1.0],
 [-30, 44, 1.0], [16, 48, 0.95], [-62, 44, 1.1], [67, 43, 1.0], [-71, -36, 1.15], [72, -34, 1.05]
].forEach(([x, z, s]) => tree(x, z, s));

const lampGlow = M(0xffe2a8, { emissive: 0xffc46b, emissiveIntensity: 1.8 });
function lamp(x, z) {
  cyl(0.11, 0.14, 4.6, mullMat, x, 2.3, z);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), lampGlow);
  bulb.position.set(x, 4.85, z); scene.add(bulb);
}
[[-34, 22], [18, 22], [-34, -3], [18, -3], [-14, 34], [-2, 34], [-14, 52], [-2, 52],
 [-46, 18], [34, 8], [66, 12], [-72, -6],
 [-44, 21], [25, 8], [24, 34], [-24, 38], [44, 36], [68, 36]].forEach(([x, z]) => lamp(x, z));

// ---------- taman belakang: kolam refleksi, air mancur, gazebo ----------
// Area belakang lebar di dalam jalan lingkar (dinding belakang gedung
// z=-34, trotoar jalan belakang z≈-84). Koridor penumpang halte belakang
// x -6..5 / z -74..-84 dibiarkan bebas; kendaraan tetap hanya di jalan.
const gardenAnim = { droplets: [], ripples: [], t: 0 };
const stoneMat = M(0xcfc4ab, { roughness: 0.95 });
const stoneDarkMat = M(0xa89a7c, { roughness: 0.95 });
const woodMat = M(0x9a6b44, { roughness: 0.85 });
const terraMat = M(0x8a4f3a, { roughness: 0.8 });
// material lampu taman/kolam/string: intensitasnya diatur mode waktu (slice 6)
const poolGlowMat = M(0x9fd8e8, { emissive: 0x3fa8c8, emissiveIntensity: 0.25, roughness: 0.3 });
// air kolam: tekstur noise prosedural yang offset-nya digeser di
// updateGarden — permukaan tidak lagi bidang warna datar yang diam.
const poolWaterTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#4fb3cf'; g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 900; i++) {
    g.strokeStyle = ['#6fc6de', '#3d9dbd', '#8fd4e8'][Math.floor(rand() * 3)];
    g.globalAlpha = 0.18 + rand() * 0.3; g.lineWidth = 1 + rand() * 1.6;
    const x = rand() * 256, y = rand() * 256, w = 8 + rand() * 26;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + w / 2, y + (rand() - 0.5) * 5, x + w, y); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();
const poolWaterMat = new THREE.MeshStandardMaterial({
  map: poolWaterTex, roughness: 0.12, metalness: 0.25,
  transparent: true, opacity: 0.92,
});
const stringBulbMat = M(0xffe2a8, { emissive: 0xffc46b, emissiveIntensity: 0.12, roughness: 0.4 });
const stringWireMat = M(0x2b3540, { roughness: 0.7 });
// string lights: kabel melengkung (catenary sederhana) + bohlam kecil
function stringLights(parent, a, b, sag = 1.1, bulbs = 9) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    pts.push(new THREE.Vector3(
      a.x + (b.x - a.x) * t,
      a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag,
      a.z + (b.z - a.z) * t));
  }
  const wire = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.035, 5), stringWireMat);
  parent.add(wire);
  for (let i = 1; i < bulbs; i++) {
    const p = pts[Math.round(i / bulbs * 16)];
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), stringBulbMat);
    bulb.position.set(p.x, p.y - 0.24, p.z);
    parent.add(bulb);
    const drop = cyl(0.025, 0.025, 0.22, stringWireMat, p.x, p.y - 0.1, p.z, parent, 5);
    drop.castShadow = false;
  }
}

// kolam refleksi persegi panjang di barat-tengah taman
const POOL = { x: -36, z: -60, w: 46, d: 24 };   // kolam diperbesar proporsional
{
  const rim = box(POOL.w + 2.4, 0.62, POOL.d + 2.4, stoneMat, POOL.x, 0.31, POOL.z);
  rim.castShadow = false;
  const basin = box(POOL.w + 0.6, 0.5, POOL.d + 0.6, M(0x2e6b7a, { roughness: 0.6 }),
    POOL.x, 0.36, POOL.z);
  basin.castShadow = false;
  const water = new THREE.Mesh(new THREE.BoxGeometry(POOL.w, 0.16, POOL.d),
    poolWaterMat);
  water.position.set(POOL.x, 0.62, POOL.z); water.receiveShadow = true; scene.add(water);
  // garis cahaya lampu kolam di tepi dalam (menyala malam)
  for (const sz of [-1, 1]) {
    const strip = box(POOL.w - 1, 0.1, 0.22, poolGlowMat, POOL.x, 0.66, POOL.z + sz * (POOL.d / 2 - 0.35));
    strip.castShadow = false;
  }
  for (const sx of [-1, 1]) {
    const strip = box(0.22, 0.1, POOL.d - 1, poolGlowMat, POOL.x + sx * (POOL.w / 2 - 0.35), 0.66, POOL.z);
    strip.castShadow = false;
  }
  // kilau refleksi langit di permukaan air
  for (let i = 0; i < 7; i++) {
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(3.5 + rnd() * 5, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xeaf7fb, transparent: true, opacity: 0.35, depthWrite: false }));
    streak.rotation.x = -Math.PI / 2;
    streak.position.set(POOL.x - 19 + rnd() * 38, 0.72, POOL.z - 9 + rnd() * 18);
    scene.add(streak);
  }
  // air mancur tengah: pedestal + mangkuk + pancaran tetesan animasi
  cyl(1.15, 1.45, 1.5, stoneDarkMat, POOL.x, 1.15, POOL.z, scene, 18);
  cyl(2.15, 1.15, 0.55, stoneMat, POOL.x, 2.05, POOL.z, scene, 22);
  cyl(0.32, 0.42, 1.1, stoneDarkMat, POOL.x, 2.75, POOL.z, scene, 12);
  cyl(0.95, 0.5, 0.4, stoneMat, POOL.x, 3.42, POOL.z, scene, 18);
  const jetMat = M(0xcfeef8, { roughness: 0.15, transparent: true, opacity: 0.75 });
  const jet = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.6, 12, 1, true), jetMat);
  jet.position.set(POOL.x, 4.85, POOL.z); scene.add(jet);
  for (let i = 0; i < 42; i++) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), jetMat);
    drop.userData = { ang: (i / 42) * Math.PI * 2 + rnd() * 0.3, phase: rnd(), speed: 0.55 + rnd() * 0.3 };
    scene.add(drop); gardenAnim.droplets.push(drop);
  }
  for (let i = 0; i < 3; i++) {
    const ripple = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 6, 40),
      new THREE.MeshBasicMaterial({ color: 0xeaf7fb, transparent: true, opacity: 0.5, depthWrite: false }));
    ripple.rotation.x = Math.PI / 2;
    ripple.position.set(POOL.x, 0.74, POOL.z);
    ripple.userData.phase = i / 3;
    scene.add(ripple); gardenAnim.ripples.push(ripple);
  }
}
function updateGarden(dt) {
  gardenAnim.t += dt;
  const t = gardenAnim.t;
  poolWaterTex.offset.set((t * 0.008) % 1, (t * 0.003) % 1);
  for (const drop of gardenAnim.droplets) {
    const u = drop.userData;
    const k = (t * u.speed + u.phase) % 1;               // 0 puncak -> 1 jatuh ke kolam
    const r = 0.25 + k * 2.5;
    drop.position.set(
      POOL.x + Math.cos(u.ang) * r,
      6.05 - k * k * 5.25,
      POOL.z + Math.sin(u.ang) * r);
    const s = 0.7 + k * 0.7; drop.scale.setScalar(s);
  }
  for (const ripple of gardenAnim.ripples) {
    const k = (t * 0.22 + ripple.userData.phase) % 1;
    const r = 2.6 + k * 7.5;
    ripple.scale.set(r, r, 1);
    ripple.material.opacity = 0.5 * (1 - k);
  }
}
updateGarden(0);

// gazebo segi delapan di timur kolam, dekat koridor halte tapi tidak menghalangi
const GAZEBO = { x: 14, z: -62 };
{
  const g = new THREE.Group(); g.position.set(GAZEBO.x, 0, GAZEBO.z); scene.add(g);
  cyl(6.3, 6.6, 0.5, stoneMat, 0, 0.25, 0, g, 8).castShadow = false;
  cyl(5.6, 5.6, 0.22, woodMat, 0, 0.58, 0, g, 8).castShadow = false;
  const postTops = [];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * 5.1, pz = Math.sin(a) * 5.1;
    cyl(0.17, 0.2, 4.6, woodMat, px, 2.85, pz, g, 10);
    postTops.push(new THREE.Vector3(px, 5.05, pz));
    // bangku melengkung antar-tiang (sisi barat dibiarkan terbuka untuk masuk)
    if (i !== 3 && i !== 4) {
      const a2 = a + Math.PI / 8;
      const bench = new THREE.Group();
      bench.position.set(Math.cos(a2) * 4.35, 0, Math.sin(a2) * 4.35);
      bench.rotation.y = -a2 + Math.PI / 2; g.add(bench);
      box(3.6, 0.22, 0.95, woodMat, 0, 1.35, 0, bench);
      box(3.6, 0.8, 0.18, woodMat, 0, 1.95, 0.47, bench);
      // kaki/pedestal: 2 panel ujung dari dek (y 0,69) ke dudukan + penopang sandaran
      for (const dx of [-1.45, 1.45]) {
        box(0.3, 0.68, 0.85, stoneDarkMat, dx, 1.0, 0, bench);
        box(0.18, 0.75, 0.16, woodMat, dx, 1.72, 0.47, bench);
      }
      box(3.2, 0.14, 0.6, stoneDarkMat, 0, 0.76, 0, bench).castShadow = false;
    }
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.3, 3.1, 8), terraMat);
  roof.position.y = 6.7; roof.rotation.y = Math.PI / 8;
  roof.castShadow = true; g.add(roof);
  cyl(0.09, 0.09, 1.1, mullMat, 0, 8.6, 0, g, 8);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
    M(0xd8c690, { metalness: 0.6, roughness: 0.35 }));
  finial.position.y = 9.25; g.add(finial);
  // string lights keliling atap gazebo + menyilang di tengah
  for (let i = 0; i < 8; i++)
    stringLights(g, postTops[i], postTops[(i + 1) % 8], 0.55, 6);
  stringLights(g, postTops[0], postTops[4], 0.8, 9);
  stringLights(g, postTops[2], postTops[6], 0.8, 9);
}

// bangku menghadap kolam + pohon rindang + lampu taman + semak bunga
function gardenBench(x, z, ry) {
  const bench = new THREE.Group(); bench.position.set(x, 0, z); bench.rotation.y = ry;
  box(4.2, 0.26, 1.15, woodMat, 0, 0.82, 0, bench);
  box(4.2, 0.95, 0.2, woodMat, 0, 1.32, 0.52, bench);
  for (const dx of [-1.7, 1.7]) box(0.28, 0.72, 0.95, mullMat, dx, 0.36, 0, bench);
  scene.add(bench);
}
// sandaran di +z lokal -> duduk menghadap -z lokal; ry dipilih agar muka ke kolam
gardenBench(-48, -45.8, 0); gardenBench(-36, -45.8, 0); gardenBench(-24, -45.8, 0);
gardenBench(-48, -74.2, Math.PI); gardenBench(-36, -74.2, Math.PI); gardenBench(-24, -74.2, Math.PI);
gardenBench(-11.2, -60, Math.PI / 2); gardenBench(24.5, -50, Math.PI / 2);
gardenBench(38, -70, Math.PI / 2); gardenBench(-64, -60, -Math.PI / 2);
[[-64, -44, 1.5], [-64, -72, 1.4], [24, -72, 1.45], [4, -44, 1.15],
 [-8, -76, 1.3], [70, -74, 1.45], [-72, -58, 1.35], [36, -42, 1.2],
 [-58, -80, 1.25], [30, -80, 1.2]].forEach(([x, z, s]) => tree(x, z, s));
[[-52, -37.5], [-16, -37.5], [4, -37.5], [22, -37.5], [-52, -81.5], [-16, -81.5],
 [22, -81.5], [6.5, -62], [21.5, -62], [-36, -44], [44, -60]].forEach(([x, z]) => lamp(x, z));
[[-49, -43.5], [-19, -43.5], [-49, -76.5], [2, -48], [24, -70], [-66, -60],
 [-24, -76.5], [40, -48]].forEach(([x, z]) => shrub(x, z, 1.1));

// ---------- amphitheater outdoor kecil (sisi timur taman) ----------
// Panggung di timur menghadap barat ke kursi melengkung; tidak menghalangi
// jalan/halte/pintu lift (shaft lift di sisi timur gedung).
const AMPHI = { x: 58, z: -60 };
{
  const g = new THREE.Group(); g.position.set(AMPHI.x, 0, AMPHI.z); scene.add(g);
  // panggung + layar backdrop + speaker
  box(8.5, 1.1, 17, woodMat, 0, 0.55, 0, g);
  box(9.3, 0.35, 17.8, stoneDarkMat, 0, 0.18, 0, g).castShadow = false;
  for (const pz of [-7.6, 7.6]) cyl(0.22, 0.26, 9.6, mullMat, 4.4, 4.8, pz, g, 10);
  box(0.5, 0.5, 16.4, mullMat, 4.4, 9.7, 0, g);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7.6, 14.6),
    [mullMat, new THREE.MeshStandardMaterial({
      map: signTexture('AMPHITHEATER', { w: 1600, h: 700, font: 170, bg: '#1d3550', spacing: 14 }),
      emissive: 0xffffff, emissiveMap: signTexture('AMPHITHEATER', { w: 1600, h: 700, font: 170, bg: '#1d3550', spacing: 14 }),
      emissiveIntensity: 0.32, roughness: 0.6 }),
     mullMat, mullMat, mullMat, mullMat]);
  screen.position.set(4.4, 5.3, 0); screen.castShadow = true; g.add(screen);
  for (const pz of [-8.6, 8.6]) {
    box(1.5, 3.4, 1.5, M(0x22282f, { roughness: 0.7 }), -3.4, 2.8, pz, g);
    cyl(0.5, 0.5, 0.2, M(0x3c4652), -4.2, 3.6, pz, g, 16).rotation.z = Math.PI / 2;
    cyl(0.34, 0.34, 0.2, M(0x3c4652), -4.2, 2.3, pz, g, 16).rotation.z = Math.PI / 2;
  }
  // kursi melengkung 4 tingkat menghadap panggung, lorong tengah terbuka
  const seatCols = [0xd96a7b, 0xe8a13c, 0x3cb8a6, 0x4a9fd8];
  for (let row = 0; row < 4; row++) {
    const r = 10.5 + row * 3.1, h = 0.55 + row * 0.62;
    const tier = new THREE.Mesh(
      new THREE.CylinderGeometry(r + 1.5, r + 1.5, h, 40, 1, false, Math.PI * 1.22, Math.PI * 0.56),
      stoneMat);
    tier.position.y = h / 2; tier.receiveShadow = true; g.add(tier);
    for (let i = 0; i < 15; i++) {
      const a = Math.PI * (0.78 + i * 0.0315);       // busur barat, celah di tengah (a=π)
      if (i === 7) continue;                          // lorong tengah
      const seat = box(1.55, 0.5, 1.5, M(seatCols[(i + row) % 4], { roughness: 0.85 }),
        Math.cos(a) * r, h + 0.42, Math.sin(a) * r, g);
      seat.rotation.y = -a;
      // pedestal beton di bawah dudukan + penopang sandaran (tidak melayang)
      const ped = box(1.05, 0.42, 1.05, stoneDarkMat,
        Math.cos(a) * r, h + 0.02, Math.sin(a) * r, g);
      ped.rotation.y = -a;
      const back = box(0.24, 1.05, 1.5, M(seatCols[(i + row) % 4], { roughness: 0.85 }),
        Math.cos(a) * (r + 0.78), h + 0.85, Math.sin(a) * (r + 0.78), g);
      back.rotation.y = -a;
      const brace = box(0.16, 0.85, 0.9, stoneDarkMat,
        Math.cos(a) * (r + 0.82), h + 0.28, Math.sin(a) * (r + 0.82), g);
      brace.rotation.y = -a;
    }
  }
  // tiang + string lights di atas area penonton
  const poleTops = [];
  for (const [px, pz] of [[-20.5, -8.5], [-20.5, 8.5], [-6, -11.5], [-6, 11.5]]) {
    cyl(0.14, 0.18, 7.6, mullMat, px, 3.8, pz, g, 10);
    poleTops.push(new THREE.Vector3(px, 7.55, pz));
  }
  stringLights(g, poleTops[0], poleTops[2], 1.3, 11);
  stringLights(g, poleTops[1], poleTops[3], 1.3, 11);
  stringLights(g, poleTops[0], poleTops[1], 1.6, 13);
  stringLights(g, poleTops[2], new THREE.Vector3(4.4, 9.6, -7.6), 1.2, 11);
  stringLights(g, poleTops[3], new THREE.Vector3(4.4, 9.6, 7.6), 1.2, 11);
}

// ---------- jalur taman: plaza/gedung -> taman -> halte belakang ----------
pathSeg(-64, -37.5, 40, -37.5, 3.6);        // promenade selatan taman (belakang gedung)
pathSeg(-64, -81.5, 40, -81.5, 3.2);        // jalur utara di depan halte belakang
pathSeg(-64, -60, -61.5, -60, 3.0);         // promenade barat kolam
pathSeg(-37, 10, -37, -37.5, 3.4);          // plaza barat -> taman (mengelilingi gedung)
pathSeg(26.5, 4, 26.5, -37.5, 3.4);         // sisi timur gedung/futsal -> taman
pathSeg(3.2, -37.5, 3.2, -79.5, 3.2);       // taman -> koridor halte belakang
pathSeg(-4, -60, -4, -81.5, 3.0);           // kolam timur -> halte belakang
pathSeg(37, -37.5, 37, -60, 3.2);           // promenade -> pintu amphitheater
pathSeg(14, -37.5, 14, -55.5, 3.0);         // promenade -> gazebo
pathSeg(-36, -37.5, -36, -47.4, 3.0);       // promenade -> tepi kolam
pathSeg(-36, -72.6, -36, -81.5, 3.0);       // kolam -> jalur utara
// papan petunjuk arah di persimpangan taman
function directionSign(x, z, ry, lines) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  cyl(0.11, 0.14, 4.4, woodMat, 0, 2.2, 0, g, 10);
  lines.forEach(([text, dir], i) => {
    const faceMat = new THREE.MeshStandardMaterial({
      map: signTexture(text, { w: 1200, h: 190, font: 104, bg: '#5a4632', spacing: 4 }),
      roughness: 0.8 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.85, 0.16), woodMat);
    board.position.set(dir * 0.7, 3.95 - i * 0.98, 0);
    board.castShadow = true; g.add(board);
    // muka teks dua sisi (plane belakang diputar agar tidak mirror)
    for (const sz of [1, -1]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 0.8), faceMat);
      face.position.set(dir * 0.7, 3.95 - i * 0.98, sz * 0.09);
      face.rotation.y = sz > 0 ? 0 : Math.PI;
      g.add(face);
    }
    const tip = box(0.7, 0.6, 0.16, woodMat, dir * 3.75, 3.95 - i * 0.98, 0, g);
    tip.rotation.z = dir * Math.PI / 4;
  });
}
directionSign(-35.2, -35.6, 0.5, [['TAMAN BELAKANG', 1], ['KOLAM · GAZEBO', 1], ['PLAZA', -1]]);
directionSign(-1.8, -35.6, -0.4, [['HALTE BUS', -1], ['AMPHITHEATER', 1], ['GEDUNG', 1]]);
directionSign(28.3, -35.6, 0.4, [['AMPHITHEATER', 1], ['TAMAN · KOLAM', -1], ['FUTSAL', 1]]);

// string lights teras CAFE (menyala malam, seperti space)
{
  const tops = [];
  for (const px of [-9.2, 9.2]) {
    cyl(0.1, 0.13, 5.2, mullMat, px, 2.6, 13.9, cafe, 8);
    tops.push(new THREE.Vector3(px, 5.15, 13.9));
  }
  stringLights(cafe, tops[0], tops[1], 1.2, 13);
  stringLights(cafe, tops[0], new THREE.Vector3(-8.2, 5.7, 6.2), 0.9, 9);
  stringLights(cafe, tops[1], new THREE.Vector3(8.2, 5.7, 6.2), 0.9, 9);
  stringLights(cafe, new THREE.Vector3(-8.2, 5.7, 6.2), new THREE.Vector3(8.2, 5.7, 6.2), 0.8, 13);
}


  Object.assign(ctx, { trunkMat, leafCols, tree, lampGlow, lamp, gardenAnim, stoneMat, stoneDarkMat, woodMat, terraMat, poolGlowMat, stringBulbMat, stringWireMat, stringLights, POOL, updateGarden, GAZEBO, gardenBench, AMPHI, directionSign });
}
