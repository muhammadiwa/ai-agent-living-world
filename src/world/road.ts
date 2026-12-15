import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 559-633), perilaku dipertahankan. */
export function buildRoad(ctx: WorldContext) {
  const { scene, M, box } = ctx;
// ---------- jalan melingkar dua lajur ----------
// asimetris: sisi depan tetap z=64, sisi belakang digeser ke pinggir pulau
// z=-92 (tepi rumput -105) agar area/taman belakang jauh lebih lebar
const ROAD = { hx: 84, hz: 78, cz: -14, r: 30, w: 11.5 };
const ROAD_FRONT = ROAD.cz + ROAD.hz;   // 64
const ROAD_BACK = ROAD.cz - ROAD.hz;    // -92
function roundedRectShape(hx, hz, r) {
  const s = new THREE.Shape();
  s.moveTo(-hx + r, -hz);
  s.lineTo(hx - r, -hz); s.absarc(hx - r, -hz + r, r, -Math.PI / 2, 0);
  s.lineTo(hx, hz - r); s.absarc(hx - r, hz - r, r, 0, Math.PI / 2);
  s.lineTo(-hx + r, hz); s.absarc(-hx + r, hz - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-hx, -hz + r); s.absarc(-hx + r, -hz + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
function ring(hx, hz, r, inset, mat, y) {
  const shape = roundedRectShape(hx, hz, r);
  shape.holes.push(roundedRectShape(hx - inset, hz - inset, Math.max(r - inset, 2)));
  const m = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), mat);
  m.rotation.x = -Math.PI / 2; m.position.set(0, y, ROAD.cz); m.receiveShadow = true;
  scene.add(m); return m;
}
ring(ROAD.hx + ROAD.w / 2 + 1.8, ROAD.hz + ROAD.w / 2 + 1.8, ROAD.r + ROAD.w / 2 + 1.8, ROAD.w + 3.6, M(0xcfc4ab, { roughness: 1 }), 0.04); // trotoar
ring(ROAD.hx + ROAD.w / 2, ROAD.hz + ROAD.w / 2, ROAD.r + ROAD.w / 2, ROAD.w, M(0x3c4148, { roughness: 0.96 }), 0.09);                    // aspal
ring(ROAD.hx + ROAD.w / 2 - 0.45, ROAD.hz + ROAD.w / 2 - 0.45, ROAD.r + ROAD.w / 2 - 0.45, 0.4, M(0xe8e4d8), 0.12);                        // garis tepi luar
ring(ROAD.hx - ROAD.w / 2 + 0.85, ROAD.hz - ROAD.w / 2 + 0.85, ROAD.r - ROAD.w / 2 + 0.85, 0.4, M(0xe8e4d8), 0.12);                        // garis tepi dalam

// parametrisasi garis tengah jalan (rounded-rect) untuk marka + kendaraan
const SEG = [];
{
  const { hx, hz, r } = ROAD;
  const sx = 2 * (hx - r), sz = 2 * (hz - r), arc = Math.PI * r / 2;
  const cz = ROAD.cz;
  SEG.push(
    { t: 'line', len: sx, from: [-(hx - r), cz + hz], dir: [1, 0] },                 // depan →
    { t: 'arc', len: arc, c: [hx - r, cz + hz - r], a0: Math.PI / 2, dir: -1 },       // pojok tenggara
    { t: 'line', len: sz, from: [hx, cz + hz - r], dir: [0, -1] },                   // timur ↑
    { t: 'arc', len: arc, c: [hx - r, cz - (hz - r)], a0: 0, dir: -1 },
    { t: 'line', len: sx, from: [hx - r, cz - hz], dir: [-1, 0] },                   // belakang ← (pinggir)
    { t: 'arc', len: arc, c: [-(hx - r), cz - (hz - r)], a0: -Math.PI / 2, dir: -1 },
    { t: 'line', len: sz, from: [-hx, cz - (hz - r)], dir: [0, 1] },                 // barat ↓
    { t: 'arc', len: arc, c: [-(hx - r), cz + hz - r], a0: Math.PI, dir: -1 },
  );
}
const ROAD_LEN = SEG.reduce((a, s) => a + s.len, 0);
function roadPoint(s) {
  s = ((s % ROAD_LEN) + ROAD_LEN) % ROAD_LEN;
  for (const seg of SEG) {
    if (s <= seg.len) {
      if (seg.t === 'line') {
        return { x: seg.from[0] + seg.dir[0] * s, z: seg.from[1] + seg.dir[1] * s, tx: seg.dir[0], tz: seg.dir[1] };
      }
      const a = seg.a0 + seg.dir * (s / ROAD.r);
      return {
        x: seg.c[0] + Math.cos(a) * ROAD.r, z: seg.c[1] + Math.sin(a) * ROAD.r,
        tx: -Math.sin(a) * seg.dir, tz: Math.cos(a) * seg.dir,
      };
    }
    s -= seg.len;
  }
  return roadPoint(0);
}
// marka putus-putus garis tengah
const dashMat = M(0xf2e9c8, { roughness: 0.9 });
for (let s = 0; s < ROAD_LEN; s += 7) {
  const p = roadPoint(s);
  const d = box(3.2, 0.05, 0.42, dashMat, p.x, 0.13, p.z);
  d.rotation.y = -Math.atan2(p.tz, p.tx); d.castShadow = false;
}
// zebra cross depan gerbang
for (let i = 0; i < 6; i++) {
  const z = ROAD_FRONT - 4.6 + i * 1.85;
  box(5.6, 0.05, 1.05, M(0xf5f2e8), -8, 0.13, z).castShadow = false;
}

  Object.assign(ctx, { ROAD, ROAD_FRONT, ROAD_BACK, roundedRectShape, ring, SEG, ROAD_LEN, roadPoint, dashMat });
}
