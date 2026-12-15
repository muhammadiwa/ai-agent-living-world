import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 121-200), perilaku dipertahankan. */
export function buildIsland(ctx: WorldContext) {
  const { scene, M, box, rnd } = ctx;
// ---------- laut, pulau persegi, gunung ----------
const sea = new THREE.Mesh(
  new THREE.CircleGeometry(740, 64),
  M(0x2e7fa8, { roughness: 0.32, metalness: 0.1 })
);
sea.rotation.x = -Math.PI / 2; sea.position.y = -2.4; sea.receiveShadow = true;
scene.add(sea);

box(228, 3, 228, M(0xe8d3a2, { roughness: 1 }), 0, -1.7, 0);            // pasir
const grass = box(210, 2.4, 210, M(0x74a95e, { roughness: 1 }), 0, -1.2, 0); // rumput, permukaan y=0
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
function cloud(x, y, z, s) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(6 + rnd() * 6, 18, 14), cloudMat);
    b.position.set(i * 8 - 16 + rnd() * 4, rnd() * 2.5, rnd() * 5 - 2.5);
    b.scale.y = 0.42; g.add(b);
  }
  g.position.set(x, y, z); g.scale.setScalar(s); scene.add(g);
}
cloud(-150, 118, -190, 1.7); cloud(60, 132, -230, 2.1);
cloud(190, 108, -120, 1.4); cloud(-230, 126, -60, 1.5);

  Object.assign(ctx, { sea, grass, hashNoise, mountain, cloudMat, cloud });
}
