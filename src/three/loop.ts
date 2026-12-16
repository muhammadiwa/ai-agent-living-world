import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 4243-4357), perilaku dipertahankan. */
export function initLoop(ctx: WorldContext) {
  const { renderer, scene, camera, controls, FH, animatedDoors, updateTraffic, HALTES, updateGarden, timeState, updateTimeMode, AGENTS, agentState, updateOutdoor, setInteriorFloor, insideRoom, updateJourney, resize } = ctx;
const clock = new THREE.Clock();
ctx.camRoll = 0;
ctx.frames = 0;
ctx.fpsFrames = 0; ctx.fpsTime = 0;
// kualitas adaptif: pixel ratio turun saat frame berat, naik lagi saat ringan
// (pilihan manual di Pengaturan mematikan adaptasi ini)
ctx.adaptiveQuality = true;
ctx.frameEma = 16; ctx.qualityCooldown = 0;
const PR_STEPS = [1, 1.25, 1.5, 1.75, 2];
function adaptQuality(rawDt) {
  if (!ctx.adaptiveQuality) return;
  ctx.frameEma = ctx.frameEma * 0.95 + Math.min(rawDt * 1000, 100) * 0.05;
  if (--ctx.qualityCooldown > 0) return;
  const cur = renderer.getPixelRatio();
  const cap = Math.min(devicePixelRatio || 1, 2);
  let next = cur;
  if (ctx.frameEma > 26) next = [...PR_STEPS].reverse().find(s => s < cur - 0.01) ?? cur;
  else if (ctx.frameEma < 12.5) next = PR_STEPS.find(s => s > cur + 0.01 && s <= cap) ?? cur;
  if (next !== cur) {
    renderer.setPixelRatio(next);
    resize();
    ctx.qualityCooldown = 180;   // beri waktu stabil sebelum ubah lagi
  }
}
const _tgt = new THREE.Vector3(), _want = new THREE.Vector3(), _wp = new THREE.Vector3();
function tick() {
  requestAnimationFrame(tick);
  const rawDt = clock.getDelta();
  adaptQuality(rawDt);
  // shadow terjadwal: tiap 2 frame (tiap frame saat matahari bergerak/blend waktu)
  if (ctx.frames % 2 === 0 || timeState.blend) renderer.shadowMap.needsUpdate = true;
  const dt = Math.min(rawDt, 0.05);
  if (!ctx.frozen) { updateTraffic(dt); updateGarden(dt); updateOutdoor(dt); }
  updateTimeMode(Math.min(rawDt, 0.25));
  updateJourney(rawDt);
  if (ctx.camAnim) {
    ctx.camAnim.t += Math.min(rawDt, 0.1) * ctx.animSpeed;
    const anim = ctx.camAnim;
    const info = anim.sample(Math.min(anim.t, anim.dur), camera.position, _tgt);
    ctx.camRoll = info.roll || 0;
    // smoothing arah pandang + cap kecepatan sudut (anti snap)
    const want = _want.copy(_tgt).sub(camera.position);
    const dist = Math.max(4, want.length());
    want.normalize();
    const ang = anim.dir.angleTo(want);
    const maxStep = THREE.MathUtils.degToRad(70) * Math.min(rawDt, 0.1) * ctx.animSpeed;
    const k = 1 - Math.exp(-Math.min(rawDt, 0.1) * ctx.animSpeed * 2.1);
    let step = Math.min(ang * k, maxStep);
    if (ang > 1e-5) anim.dir.lerp(want, Math.min(1, step / ang)).normalize();
    controls.target.copy(camera.position).addScaledVector(anim.dir, dist);
    const ft = Math.min(1, anim.t / anim.dur);
    const fe = ft * ft * (3 - 2 * ft);                    // FOV gradual terease
    // FOV manusiawi: basis tujuan (68 jalan / 50 fokus agent / 46 eksterior)
    // + sedikit melebar saat badan bergerak, menyempit lagi saat berhenti
    camera.fov = anim.fromF + (anim.toF - anim.fromF) * fe + (info.walk || 0) * 3.5;
    camera.near = (info.walk || 0) > 0.05 ? 0.08 : (ctx.interiorFloor !== null ? 0.1 : 0.5);
    camera.updateProjectionMatrix();
    if ((window as any).__routeLog) (window as any).__routeLog.push(
      camera.position.toArray().map(n => Math.round(n * 10) / 10));
    const roomFloor = insideRoom()
      ? Math.max(0, Math.min(3, Math.floor(camera.position.y / FH))) : null;
    if (roomFloor !== ctx.interiorFloor) setInteriorFloor(roomFloor);
    if (anim.t >= anim.dur) {
      anim.sample(anim.dur, camera.position, _tgt);
      controls.target.copy(anim.destTgt);
      const done = anim.onDone; ctx.camAnim = null;
      if (done) done();
      // POV selesai dan tidak lanjut journey: orbit aktif lagi
      if (!ctx.camAnim && !ctx.journey) controls.enabled = true;
    }
  }
  // pintu geser otomatis: terbuka saat kamera POV mendekat, menutup setelah lewat
  for (const door of animatedDoors) {
    // pintu utama juga terbuka untuk agent idle yang keluar/masuk gedung
    const agentNear = AGENTS.some(a => {
      const o = agentState[a.key].out;
      return o && o.state !== 'desk' && o.rig.position.distanceTo(door.center) < 8;
    });
    // penumpang bus yang jalan masuk/keluar gedung juga membuka pintu utama
    const paxNear = HALTES[0].passengers.some(p =>
      !p.spawnHold && p.obj.position.distanceTo(door.center) < 8);
    const near = camera.position.distanceTo(door.center) < 14 || agentNear || paxNear;
    door.amount += ((near ? 1 : 0) - door.amount) * Math.min(1, rawDt * 4.6);
    const k = door.amount * door.amount * (3 - 2 * door.amount);
    for (const leaf of door.leaves)
      leaf.m.position[leaf.axis] = leaf.closed + (leaf.open - leaf.closed) * k;
  }
  // Selama POV/journey: JANGAN controls.update() — update tetap menerapkan
  // sisa damping/pan/zoom + clamp polar/jarak walau enabled=false, itu yang
  // melawan animasi (jitter). Cukup lookAt target yang diatur POV/journey.
  if (ctx.camAnim || ctx.journey) {
    controls.enabled = false;
    camera.lookAt(controls.target);
  } else {
    controls.update();
  }
  if (!ctx.camAnim) ctx.camRoll *= Math.max(0, 1 - rawDt * 5);  // roll reda saat diam
  if (Math.abs(ctx.camRoll) > 1e-5) camera.rotateZ(ctx.camRoll);   // miring badan mengikuti sway
  if (ctx.interiorFloor !== null && !ctx.camAnim) {
    // jaga kamera + target orbit tetap di dalam ruangan lantai yang dimasuki
    const y0 = ctx.interiorFloor * FH;
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, -30.5, 14.5);
    camera.position.y = THREE.MathUtils.clamp(camera.position.y, y0 + 0.7, y0 + 6.45);
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, -32.5, -6.7);
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -29, 13);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, y0 + 0.6, y0 + 5.8);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -32, -8);
  }
  for (const key in agentState) {
    const st = agentState[key];
    if (!st.sprite) continue;
    st.sprite.getWorldPosition(_wp);
    const d = camera.position.distanceTo(_wp);
    st.sprite.material.opacity = d < 7 ? 0.25 : d > 55 ? Math.max(0, 0.95 - (d - 55) / 45) : 0.95;
  }
  renderer.render(scene, camera);
  if (++ctx.frames === 5) (window as any).__ready = true;
  ctx.fpsFrames++; ctx.fpsTime += rawDt;
  if (ctx.fpsTime >= 0.5) {
    ctx.ui.setFps(Math.round(ctx.fpsFrames / ctx.fpsTime));
    ctx.fpsFrames = 0; ctx.fpsTime = 0;
  }
}
ctx.startLoop = tick;
(window as any).__controlsEnabled = () => controls.enabled;

  Object.assign(ctx, { clock, PR_STEPS, adaptQuality, _tgt, _want, _wp, tick });
}
