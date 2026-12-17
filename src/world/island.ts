import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 121-200), perilaku dipertahankan. */
export function buildIsland(ctx: WorldContext) {
  const { scene, M, box, rnd } = ctx;
// ---------- laut, pulau persegi, gunung ----------
// Tekstur prosedural halus (canvas noise bersama): permukaan besar tidak
// lagi warna datar polos. Satu tekstur dipakai laut/rumput/pasir dengan
// tint material berbeda; offset laut digeser pelan di updateIsland.
function noiseTexture(base: string, flecks: string[], n = 2600) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  let seed = 42;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < n; i++) {
    g.fillStyle = flecks[Math.floor(rand() * flecks.length)];
    g.globalAlpha = 0.16 + rand() * 0.3;
    const w = 2 + rand() * 7;
    g.fillRect(rand() * 256, rand() * 256, w, 1 + rand() * 2.4);
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const seaTex = noiseTexture('#2e7fa8', ['#3d92bd', '#256e96', '#57a8cc', '#1f6488']);
seaTex.repeat.set(46, 46);
const sea = new THREE.Mesh(
  new THREE.CircleGeometry(740, 64),
  new THREE.MeshStandardMaterial({ map: seaTex, roughness: 0.3, metalness: 0.12 })
);
sea.rotation.x = -Math.PI / 2; sea.position.y = -2.4; sea.receiveShadow = true;
scene.add(sea);

const sandTex = noiseTexture('#e8d3a2', ['#dcc28d', '#f2e2b8', '#d3b57e'], 1800);
sandTex.repeat.set(30, 30);
box(228, 3, 228, new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1 }),
  0, -1.7, 0);                                                            // pasir
const grassTex = noiseTexture('#74a95e', ['#679a52', '#83b76d', '#5d8f4c', '#8fc178'], 4200);
grassTex.repeat.set(34, 34);
const grass = box(210, 2.4, 210,
  new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }),
  0, -1.2, 0); // rumput, permukaan y=0
grass.castShadow = false;

// gunung alami: cincin lereng ber-noise (bukan kerucut), puncak bergeser,
// garis salju tidak rata, warna batu menyatu ke langit sore lewat fog
function hashNoise(a, b) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function mountain(x, z, r, h, seedOff) {
  const LEVELS = 11, SEGS = 38;
  const pos = [], col = [], idx = [];
  const rockA = new THREE.Color(0x546c84), rockB = new THREE.Color(0x7d97ad);
  const snowC = new THREE.Color(0xf6f9fc), tmp = new THREE.Color();
  const peakShift = (hashNoise(seedOff, 3) - 0.5) * r * 0.55;
  for (let li = 0; li <= LEVELS; li++) {
    const t = li / LEVELS;                                  // 0 kaki → 1 puncak
    const y = -4 + t * (h + 4);
    const profile = Math.pow(1 - t, 0.82);                  // lereng melandai di kaki
    for (let si = 0; si <= SEGS; si++) {
      const a = (si / SEGS) * Math.PI * 2;
      // ridge: tonjolan besar + detail kecil, konsisten antar-level
      const ridge = 1
        + 0.38 * Math.sin(a * 3 + seedOff * 2.1)
        + 0.22 * Math.sin(a * 5 - seedOff * 1.3 + t * 2.2)
        + 0.10 * Math.sin(a * 9 + seedOff * 4.7 - t * 3.5)
        + (hashNoise(si % SEGS, seedOff) - 0.5) * 0.16 * (1 - t);
      const rad = Math.max(r * profile * ridge, 0.6);
      const cx = peakShift * t * t;
      pos.push(cx + Math.cos(a) * rad, y, Math.sin(a) * rad * 0.62);
      // warna: batu bervariasi, salju hanya di atas garis tak rata dekat puncak
      const snowLine = 0.865 + 0.045 * Math.sin(a * 4 + seedOff) + (hashNoise(si % SEGS, seedOff + 9) - 0.5) * 0.05;
      tmp.copy(rockA).lerp(rockB, hashNoise(si % SEGS, li + seedOff) * 0.8 + t * 0.2);
      if (t > snowLine) tmp.lerp(snowC, Math.min(1, (t - snowLine) / 0.06));
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let li = 0; li < LEVELS; li++) for (let si = 0; si < SEGS; si++) {
    const a = li * (SEGS + 1) + si, b = a + SEGS + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 1, metalness: 0,
  }));
  m.position.set(x, 0, z);
  m.rotation.y = hashNoise(seedOff, 7) * Math.PI;
  scene.add(m);
}
// lebih jauh & lebih rendah dari sebelumnya: latar, bukan pemeran utama
mountain(-310, -465, 200, 64, 11); mountain(-95, -515, 250, 80, 23);
mountain(140, -495, 215, 72, 37); mountain(360, -440, 175, 58, 41);
mountain(-510, -385, 160, 52, 53); mountain(545, -365, 150, 48, 67);

// awan sore
const cloudMat = M(0xfff6e8, { roughness: 1, transparent: true, opacity: 0.92 });
const clouds: { g: THREE.Group; speed: number }[] = [];
function cloud(x, y, z, s) {
  const g = new THREE.Group();
  // puff digabung jadi 1 mesh per awan (awan bergerak, tidak bisa ikut
  // merge statis global; 6 awan = 6 mesh, bukan 30)
  const geos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const geo = new THREE.SphereGeometry(6 + rnd() * 6, 12, 9);
    geo.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(i * 8 - 16 + rnd() * 4, rnd() * 2.5, rnd() * 5 - 2.5),
      new THREE.Quaternion(), new THREE.Vector3(1, 0.42, 1)));
    geos.push(geo);
  }
  const puff = new THREE.Mesh(mergeGeometries(geos, false)!, cloudMat);
  puff.castShadow = false; puff.receiveShadow = false; g.add(puff);
  g.position.set(x, y, z); g.scale.setScalar(s); scene.add(g);
  clouds.push({ g, speed: 0.55 + rnd() * 0.5 });
}
cloud(-150, 118, -190, 1.7); cloud(60, 132, -230, 2.1);
cloud(190, 108, -120, 1.4); cloud(-230, 126, -60, 1.5);
cloud(-40, 142, -320, 2.4); cloud(300, 122, -260, 1.8);

// burung: kawanan kecil melingkar jauh di atas taman/gedung, sayap mengepak.
// Geometri/material bersama, 5 burung x 3 mesh — murah, terasa hidup.
const birds: { g: THREE.Group; wl: THREE.Mesh; wr: THREE.Mesh;
  r: number; h: number; ph: number; sp: number }[] = [];
{
  const birdMat = M(0x33424f, { roughness: 0.9 });
  const bodyGeo = new THREE.ConeGeometry(0.32, 1.7, 8);
  const wingGeo = new THREE.BoxGeometry(1.9, 0.07, 0.62);
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, birdMat);
    body.rotation.x = Math.PI / 2; g.add(body);
    const wl = new THREE.Mesh(wingGeo, birdMat);
    wl.position.x = -0.95; g.add(wl);
    const wr = new THREE.Mesh(wingGeo, birdMat);
    wr.position.x = 0.95; g.add(wr);
    g.traverse((o) => { o.castShadow = false; });
    scene.add(g);
    birds.push({ g, wl, wr, r: 95 + i * 13, h: 74 + (i % 3) * 9,
      ph: i * 0.9, sp: 0.045 + (i % 3) * 0.006 });
  }
}
let islandT = 0;
function updateIsland(dt: number) {
  islandT += dt;
  // permukaan laut bergeser sangat pelan (dua arah beda kecepatan)
  seaTex.offset.set((islandT * 0.004) % 1, (islandT * 0.0016) % 1);
  for (const c of clouds) {
    c.g.position.x += c.speed * dt;
    if (c.g.position.x > 430) c.g.position.x = -430;
  }
  for (const b of birds) {
    const a = islandT * b.sp + b.ph;
    b.g.position.set(Math.cos(a) * b.r - 10,
      b.h + Math.sin(islandT * 0.5 + b.ph) * 2.4,
      Math.sin(a) * b.r - 30);
    b.g.rotation.y = -a;
    const flap = Math.sin(islandT * 7 + b.ph * 3) * 0.55;
    b.wl.rotation.z = flap; b.wr.rotation.z = -flap;
  }
}

  Object.assign(ctx, { sea, grass, hashNoise, mountain, cloudMat, cloud, clouds, birds, updateIsland });
}
