import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 4140-4242), perilaku dipertahankan. */
export function initMerge(ctx: WorldContext) {
  const { renderer, scene, camera, sky, FH, FLOORS, frontGroups, animatedDoors, traffic, HALTES, gardenAnim, interior, agentState, futsalBall, cafeMug, interiorZoneMeshes, setInteriorFloor } = ctx;
ctx.frozen = false;
(window as any).__freeze = () => { ctx.frozen = true; };
// ---------- loop & resize ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- optimasi: gabung geometri statis per material ----------
// Audit 2026-12-15: 4.373 mesh -> 6.749 draw call/frame (termasuk shadow pass),
// 890rb segitiga, 2.836 caster. Semua mesh statis digabung per material+flag
// bayangan; objek bergerak/ber-toggle dikecualikan. Fasad tiap lantai digabung
// terpisah di grupnya agar setInteriorFloor tetap bisa menyembunyikannya.
function mergeStatic() {
  const dynamic = new Set();
  const mark = o => { if (o) dynamic.add(o); };
  mark(sky); mark(futsalBall); mark(cafeMug); mark(ctx.parkBarrier); mark(ctx.liftCabin);
  for (const v of traffic) {
    mark(v.obj);
    for (const w of v.obj.userData.wheels || []) mark(w);
    for (const leaves of v.obj.userData.busDoors || []) for (const leaf of leaves) mark(leaf.m);
  }
  for (const h of HALTES) for (const p of h.passengers) mark(p.obj);
  for (const key in agentState) {
    const s = agentState[key];
    mark(s.avatar); mark(s.sprite); if (s.out) mark(s.out.rig);
  }
  for (const d of animatedDoors) for (const leaf of d.leaves) mark(leaf.m);
  for (const leaves of ctx.liftShaftDoors) for (const leaf of leaves) mark(leaf.m);
  for (const d of gardenAnim.droplets) mark(d);
  for (const r of gardenAnim.ripples) mark(r);
  const isDynamic = (o, root) => {
    for (let n = o; n && n !== root; n = n.parent) if (dynamic.has(n)) return true;
    return false;
  };
  scene.updateMatrixWorld(true);
  let mergedMeshes = 0, mergedGroups = 0;
  const mergeInto = (root, excludeFront) => {
    const buckets = new Map();
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const found = [];
    root.traverse(o => { if (o.isMesh) found.push(o); });
    for (const o of found) {
      if (isDynamic(o, root) || Array.isArray(o.material) || o.isSkinnedMesh) continue;
      if (excludeFront && frontGroups.some(g => { for (let n = o; n; n = n.parent) if (n === g) return true; return false; })) continue;
      const geo = o.geometry;
      if (!geo.attributes.position || !geo.attributes.normal) continue;
      // benda sangat kecil tidak perlu cast shadow (hemat shadow pass)
      geo.computeBoundingSphere();
      const r = geo.boundingSphere.radius *
        Math.max(o.matrixWorld.elements[0], o.matrixWorld.elements[5], o.matrixWorld.elements[10]);
      const cast = o.castShadow && Math.abs(r) > 0.32;
      const sig = Object.keys(geo.attributes).sort().join(',') + (geo.index ? '|i' : '|n');
      // zona lantai interior: saat POV di dalam satu lantai, interior lantai
      // lain disembunyikan (tertutup slab) — hemat segitiga/draw call
      let zone = '';
      if (root === scene) {
        geo.computeBoundingBox();
        const bb = geo.boundingBox.clone().applyMatrix4(o.matrixWorld);
        const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
        if (cx > -32 && cx < 16 && cz > -34 && cz < -6 && bb.max.y - bb.min.y < FH * 0.92) {
          const f = Math.floor(((bb.min.y + bb.max.y) / 2) / FH);
          if (f >= 0 && f < FLOORS && bb.min.y >= f * FH - 0.6 && bb.max.y <= (f + 1) * FH + 0.6)
            zone = 'L' + f;
        }
      }
      const key = `${zone}|${o.material.uuid}|${cast ? 1 : 0}${o.receiveShadow ? 1 : 0}|${sig}`;
      if (!buckets.has(key)) buckets.set(key, { mat: o.material, cast, recv: o.receiveShadow, zone, geos: [], src: [] });
      const b = buckets.get(key);
      const g = geo.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      b.geos.push(g); b.src.push(o);
    }
    for (const b of buckets.values()) {
      if (b.geos.length < 2) {
        if (b.zone && b.src[0]) { b.src[0].userData.zone = b.zone; interiorZoneMeshes.push(b.src[0]); }
        continue;
      }
      const merged = mergeGeometries(b.geos, false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, b.mat);
      if (b.zone) { mesh.userData.zone = b.zone; interiorZoneMeshes.push(mesh); }
      mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
      mesh.frustumCulled = false;   // bounding mencakup area luas; 1 call saja
      root.add(mesh);
      for (const o of b.src) { o.parent.remove(o); mergedMeshes++; }
      mergedGroups++;
    }
  };
  mergeInto(scene, true);
  for (const g of frontGroups) mergeInto(g, false);
  for (const v of traffic) mergeInto(v.obj, false);   // badan kendaraan, roda/pintu tetap
  return { mergedMeshes, mergedGroups };
}
const mergeStats = mergeStatic();
(window as any).__perfStats = () => {
  let meshes = 0, casters = 0, lights = 0;
  scene.traverse(o => { if (o.isMesh) { meshes++; if (o.castShadow) casters++; } if (o.isLight) lights++; });
  return { meshes, casters, lights, ...mergeStats,
    calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    pixelRatio: renderer.getPixelRatio() };
};

ctx.setQuality = (value) => {
  if (value === 'auto') { ctx.adaptiveQuality = true; return; }
  const pr = parseFloat(value);
  if (!Number.isFinite(pr) || pr <= 0) return;
  ctx.adaptiveQuality = false;
  renderer.setPixelRatio(Math.min(pr, devicePixelRatio || 1));
  resize();
};

  Object.assign(ctx, { resize, mergeStatic, mergeStats });
}
