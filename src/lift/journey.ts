import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 3553-3844), perilaku dipertahankan. */
export function initJourney(ctx: WorldContext) {
  const { camera, controls, FH, LIFT, liftState, applyLift, EYE, W, floorEyeY, VIEWS, setInteriorFloor, V3, REDUCED_MOTION, buildPovAnim, flyKeys, flyTo, insideRoom, enterBuildingPoints, exitBuildingPoints, buildRoute, pointsToKeys, routeDuration, frontDetourPoints } = ctx;
// ---------- ctx.journey lift berfase (pintu, kabin, ride smooth) ----------
ctx.journey = null;
const cabinWorld = f => W(LIFT.x, floorEyeY(f), LIFT.z);
const lobbyWorld = f => W(18.2, floorEyeY(f), LIFT.z);
const eastView = f => new THREE.Vector3(48, floorEyeY(f) - 0.4, LIFT.z - 20);
function startJourney(steps, onDone) {
  ctx.liftIdleT = 0;
  // orbit mati selama seluruh journey lift (termasuk fase tunggu/ride yang
  // tidak memakai camAnim); diaktifkan lagi di advanceJourney saat selesai
  controls.enabled = false;
  ctx.journey = { steps, i: 0, t: 0, phase: null, fromY: 0, toY: 0, dur: 0, onDone };
  advanceJourney();
}
function advanceJourney() {
  if (!ctx.journey) return;
  const step = ctx.journey.steps[ctx.journey.i];
  if (!step) {
    const done = ctx.journey.onDone; ctx.journey = null;
    if (!ctx.camAnim) controls.enabled = true;
    if (done) done();
    return;
  }
  ctx.journey.t = 0; ctx.journey.phase = null;
  if (step.type === 'walk') {
    const pts = [camera.position.clone(), ...step.pts];
    flyKeys(pointsToKeys(pts, step.tgt), step.fov || 68, false, 1.7, () => {
      if (ctx.journey) { ctx.journey.i++; advanceJourney(); }
    });
  }
  // langkah lift (call/ride) dijalankan updateJourney per frame
}
function liftDoorStep(dt, target) {
  const d = THREE.MathUtils.clamp(target - liftState.door, -dt / 0.85, dt / 0.85);
  liftState.door += d;
  applyLift();
  return Math.abs(liftState.door - target) < 0.01;
}
function liftRideStep(dt, withCamera) {
  const j = ctx.journey;
  j.t += dt;
  const u = Math.min(1, j.t / j.dur);
  const e = u * u * u * (u * (u * 6 - 15) + 10);          // smootherstep kabin
  liftState.y = j.fromY + (j.toY - j.fromY) * e;
  liftState.moving = u < 1;
  liftState.dir = Math.sign(j.toY - j.fromY) || 0;
  applyLift();
  if (withCamera) {
    // di kabin: bob langkah berhenti, hanya ayunan kabin sangat halus
    const swayK = REDUCED_MOTION ? 0 : 1;
    camera.position.set(
      LIFT.x - 8 + Math.sin(j.t * 0.9) * 0.016 * swayK,
      EYE + liftState.y + Math.sin(j.t * 1.7) * 0.008 * swayK,
      LIFT.z - 20 + Math.cos(j.t * 0.7) * 0.013 * swayK);
    // target pandangan diatur updateJourney (indikator -> pintu kabin)
  }
  if (u >= 1) {
    liftState.floor = Math.round(liftState.y / FH);
    liftState.moving = false; liftState.dir = 0;
    applyLift();
    return true;
  }
  return false;
}
function updateJourney(rawDt) {
  if (!ctx.journey) {
    // pintu lift auto-close: sesudah journey selesai pintu tidak terbuka
    // selamanya — jeda 2,2 dtk (penumpang keluar) lalu menutup sendiri,
    // journey aktif adalah satu-satunya guard (kamera masih di ambang
    // pintu selama walk keluar); POV lain tidak menahan pintu terbuka
    const dt = Math.min(rawDt, 0.1) * ctx.animSpeed;
    if (liftState.door > 0.01) {
      ctx.liftIdleT = (ctx.liftIdleT || 0) + dt;
      if (ctx.liftIdleT > 2.2) liftDoorStep(dt, 0);
    } else if (liftState.door <= 0.01) ctx.liftIdleT = 0;
    return;
  }
  const step = ctx.journey.steps[ctx.journey.i];
  if (!step || step.type === 'walk') return;              // walk via ctx.camAnim
  const dt = Math.min(rawDt, 0.1) * ctx.animSpeed;
  if (step.type === 'call') {
    // menunggu di lobi seperti orang: napas halus, mata ke indikator
    // lalu turun ke pintu saat membuka, jeda mikro sebelum melangkah masuk
    if (!ctx.journey.basePos) {
      ctx.journey.basePos = camera.position.clone();
      ctx.journey.waitT = 0;
      ctx.journey.lookTgt = controls.target.clone();
    }
    ctx.journey.waitT += dt;
    if (!REDUCED_MOTION) {
      camera.position.set(
        ctx.journey.basePos.x + Math.sin(ctx.journey.waitT * 0.55) * 0.02,
        ctx.journey.basePos.y + Math.sin(ctx.journey.waitT * 1.35) * 0.022,   // napas
        ctx.journey.basePos.z + Math.cos(ctx.journey.waitT * 0.45) * 0.016);
    }
    const indY = step.floor * FH + 5.55;
    const wantLook = new THREE.Vector3(16.5,
      THREE.MathUtils.lerp(indY, step.floor * FH + 2.5, liftState.door), -13.1);
    ctx.journey.lookTgt.lerp(wantLook, 1 - Math.exp(-dt * 2.2));
    controls.target.copy(ctx.journey.lookTgt);
    // panggil kabin ke lantai step.floor lalu buka pintu
    if (!ctx.journey.phase) {
      ctx.journey.phase = Math.abs(liftState.y - step.floor * FH) < 0.06
        ? 'door-open' : 'door-close';
    }
    if (ctx.journey.phase === 'door-close') {
      if (liftDoorStep(dt, 0)) {
        ctx.journey.phase = 'ride-empty'; ctx.journey.t = 0;
        ctx.journey.fromY = liftState.y; ctx.journey.toY = step.floor * FH;
        ctx.journey.dur = Math.abs(ctx.journey.toY - ctx.journey.fromY) / 5.2 + 0.9;
      }
    } else if (ctx.journey.phase === 'ride-empty') {
      if (liftRideStep(dt, false)) ctx.journey.phase = 'door-open';
    } else if (ctx.journey.phase === 'settle') {
      ctx.journey.t += dt;
      if (ctx.journey.t > 0.32) { ctx.journey.i++; advanceJourney(); }
    } else if (liftDoorStep(dt, 1)) {
      ctx.journey.phase = 'settle'; ctx.journey.t = 0;   // jeda natural sebelum masuk
    }
  } else if (step.type === 'ride') {
    // kamera di kabin: berbalik menghadap pintu (seperti penumpang) sambil
    // pintu menutup -> naik/turun -> pintu membuka di depan mata
    if (!ctx.journey.phase) {
      ctx.journey.phase = 'door-close';
      const d = controls.target.clone().sub(camera.position);
      ctx.journey.lookAngle = Math.atan2(d.z, d.x);
    }
    {
      // putar pandangan ke arah pintu (barat, sudut PI) maks ~66°/detik
      let diff = Math.PI - ctx.journey.lookAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const stepA = THREE.MathUtils.clamp(diff, -1.15 * dt, 1.15 * dt);
      ctx.journey.lookAngle += stepA;
      const eyeY = EYE + liftState.y;
      // mata penumpang: ke indikator saat pintu menutup/awal naik,
      // turun ke pintu saat tiba dan pintu membuka
      const toIndicator = ctx.journey.phase === 'door-close'
        || (ctx.journey.phase === 'ride-cam' && ctx.journey.t / Math.max(0.1, ctx.journey.dur) < 0.3);
      const wantPitch = toIndicator ? 2.35 : -0.3;
      ctx.journey.lookPitch = (ctx.journey.lookPitch ?? -0.3)
        + (wantPitch - (ctx.journey.lookPitch ?? -0.3)) * (1 - Math.exp(-dt * 2.0));
      controls.target.set(
        camera.position.x + Math.cos(ctx.journey.lookAngle) * 12,
        eyeY + ctx.journey.lookPitch,
        camera.position.z + Math.sin(ctx.journey.lookAngle) * 12);
    }
    if (ctx.journey.phase === 'door-close') {
      if (liftDoorStep(dt, 0)) {
        ctx.journey.phase = 'ride-cam'; ctx.journey.t = 0;
        ctx.journey.fromY = liftState.y; ctx.journey.toY = step.floor * FH;
        ctx.journey.dur = Math.abs(ctx.journey.toY - ctx.journey.fromY) / 3.9 + 1.15;
      }
    } else if (ctx.journey.phase === 'ride-cam') {
      if (liftRideStep(dt, true)) ctx.journey.phase = 'door-open';
    } else if (ctx.journey.phase === 'settle') {
      ctx.journey.t += dt;
      if (ctx.journey.t > 0.28) { ctx.journey.i++; advanceJourney(); }
    } else if (liftDoorStep(dt, 1)) {
      ctx.journey.phase = 'settle'; ctx.journey.t = 0;   // jeda mikro sebelum keluar
    }
  }
}
function buildLiftJourney(fromFloor, toFloor, destPos, destTgt, fov, inCabin) {
  // mengembalikan langkah ctx.journey; toFloor null = tujuan eksterior
  const steps = [];
  const targetFloor = toFloor === null ? 0 : toFloor;
  if (inCabin) {
    steps.push({ type: 'ride', floor: targetFloor });
  } else {
    const startFloor = fromFloor === null ? 0 : fromFloor;
    if (fromFloor === null) {
      // dari taman/belakang gedung: waypoint depan gedung dulu, jangan
      // memotong gedung menuju pintu utama
      steps.push({ type: 'walk',
                   pts: [...frontDetourPoints(camera.position,
                            new THREE.Vector3(-8, 3.8, 7)),
                         ...enterBuildingPoints()],
                   tgt: new THREE.Vector3(24, EYE, LIFT.z - 20), fov: 68 });
    } else {
      steps.push({ type: 'walk', pts: [lobbyWorld(fromFloor)],
                   tgt: new THREE.Vector3(24, floorEyeY(fromFloor), LIFT.z - 20), fov: 68 });
    }
    steps.push({ type: 'call', floor: startFloor });
    steps.push({ type: 'walk', pts: [cabinWorld(startFloor)], tgt: eastView(startFloor), fov: 68 });
    steps.push({ type: 'ride', floor: targetFloor });
  }
  if (toFloor === null) {
    const exitPts = exitBuildingPoints();
    steps.push({ type: 'walk',
      pts: [lobbyWorld(0), ...exitPts,
            ...frontDetourPoints(exitPts[exitPts.length - 1], destPos),
            destPos.clone()],
      tgt: destTgt, fov });
  } else {
    const exitPts = [lobbyWorld(toFloor)];
    if (toFloor === 0) exitPts.push(W(13, EYE, 7.8));
    exitPts.push(destPos.clone());
    steps.push({ type: 'walk', pts: exitPts, tgt: destTgt, fov });
  }
  return steps;
}

function setView(name, instant = false) {
  const v = VIEWS[name]; if (!v) return;
  let inCabin = false;
  if ((ctx.camAnim || ctx.journey) && !instant) {
    // interrupt mulus: asal rute diturunkan dari posisi kamera saat ini
    const p = camera.position;
    inCabin = p.x > 15 && p.x < 25 && p.z > -20 && p.z < -6;
    ctx.currentFloor = insideRoom() ? Math.max(0, Math.min(3, Math.floor(p.y / FH)))
      : inCabin ? Math.max(0, Math.min(3, Math.round((p.y - EYE) / FH))) : null;
    ctx.camAnim = null; ctx.journey = null; liftState.moving = false;
  }
  if (instant) {   // teleport audit: reset moving/dir juga, jangan indikator jalan palsu
    ctx.camAnim = null; ctx.journey = null;
    liftState.moving = false; liftState.dir = 0; ctx.liftIdleT = 0;
  }
  ctx.ui.setActiveView(name);
  const destPos = V3(v.pos), destTgt = V3(v.tgt);
  const toFloor = v.floor !== undefined ? v.floor : null;
  if (instant) {
    ctx.currentFloor = toFloor;
    setInteriorFloor(toFloor);
    flyKeys([{ p: destPos, t: destTgt }], v.fov, true);
    return;
  }
  const pts = buildRoute(ctx.currentFloor, toFloor, camera.position, destPos);
  // bukti rute untuk audit: lantai yang dilewati kabin lift
  (window as any).__lastRoute = {
    from: ctx.currentFloor, to: toFloor,
    waypoints: pts.map(p => p.toArray().map(n => Math.round(n * 10) / 10)),
    floorsPassed: [...new Set(pts
      .filter(p => p.x > 15 && p.x < 24)                  // di kabin lift
      .map(p => Math.round((p.y - EYE) / FH) + 1))].sort(),
  };
  const needsLift = inCabin || (ctx.currentFloor !== toFloor
    && !(ctx.currentFloor === 0 && toFloor === null)
    && !(ctx.currentFloor === null && toFloor === 0));
  if (needsLift) {
    const steps = buildLiftJourney(ctx.currentFloor, toFloor, destPos, destTgt, v.fov, inCabin);
    startJourney(steps, () => {
      ctx.currentFloor = toFloor;
      setInteriorFloor(toFloor);
    });
  } else {
    flyKeys(pointsToKeys(pts, destTgt), v.fov, false, routeDuration(pts), () => {
      ctx.currentFloor = toFloor;
      setInteriorFloor(toFloor);
    });
  }
  ctx.currentFloor = toFloor;
}
// klik toolbar ditangani React (Toolbar) lewat bridge
(window as any).__setView = setView;
(window as any).__cam = () => ({ pos: camera.position.toArray(), tgt: controls.target.toArray(), fov: camera.fov });
(window as any).__isFlying = () => ctx.camAnim !== null || ctx.journey !== null;
(window as any).__setAnimSpeed = s => { ctx.animSpeed = s; };
(window as any).__povMetrics = (fromName, toName) => {
  const from = VIEWS[fromName], to = VIEWS[toName];
  const savedPos = camera.position.clone(), savedTgt = controls.target.clone();
  camera.position.copy(V3(from.pos)); controls.target.copy(V3(from.tgt));
  const pts = buildRoute(from.floor !== undefined ? from.floor : null,
    to.floor !== undefined ? to.floor : null, V3(from.pos), V3(to.pos));
  const anim = buildPovAnim(pointsToKeys(pts, V3(to.tgt)), to.fov, null);
  const dt = 1 / 60, N = Math.round(anim.dur / dt);
  const pos = [], dirs = [], infos = [];
  const dir = V3(from.tgt).sub(V3(from.pos)).normalize();
  for (let i = 0; i <= N; i++) {
    const p = new THREE.Vector3(), g = new THREE.Vector3();
    infos.push(anim.sample(Math.min(anim.dur, i * dt), p, g));
    const want = g.clone().sub(p).normalize();
    const ang = dir.angleTo(want);
    const step = Math.min(ang * (1 - Math.exp(-dt * 2.1)), THREE.MathUtils.degToRad(70) * dt);
    if (ang > 1e-5) dir.lerp(want, Math.min(1, step / ang)).normalize();
    pos.push(p); dirs.push(dir.clone());
  }
  const vel = [], acc = [], jerk = [], angV = [];
  for (let i = 1; i < pos.length; i++) vel.push(pos[i].clone().sub(pos[i - 1]).divideScalar(dt));
  for (let i = 1; i < vel.length; i++) acc.push(vel[i].clone().sub(vel[i - 1]).divideScalar(dt));
  for (let i = 1; i < acc.length; i++) jerk.push(acc[i].clone().sub(acc[i - 1]).length() / dt);
  for (let i = 1; i < dirs.length; i++) angV.push(dirs[i].angleTo(dirs[i - 1]) * 180 / Math.PI / dt);
  const sp = vel.map(v => v.length());
  const q = (a, f) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))];
  const eyes = pos.filter(p => p.x > -32 && p.x < 24 && p.z > -34 && p.z < -6 && p.y < 28)
    .map(p => ((p.y % FH) + FH) % FH);
  camera.position.copy(savedPos); controls.target.copy(savedTgt);
  return { dur: +anim.dur.toFixed(1), len: Math.round(anim.len),
    speedP50: +q(sp, .5).toFixed(1), speedP95: +q(sp, .95).toFixed(1), speedMax: +Math.max(...sp).toFixed(1),
    jerkP95: Math.round(q(jerk, .95)), jerkMax: Math.round(Math.max(...jerk)),
    angP95: Math.round(q(angV, .95)), angMax: Math.round(Math.max(...angV)),
    eyeMin: eyes.length ? +Math.min(...eyes).toFixed(2) : null,
    eyeMax: eyes.length ? +Math.max(...eyes).toFixed(2) : null,
    bobP2P: +(Math.max(...infos.map(x => x.bob)) - Math.min(...infos.map(x => x.bob))).toFixed(3),
    swayP2P: +(Math.max(...infos.map(x => x.sway)) - Math.min(...infos.map(x => x.sway))).toFixed(3),
    rollMaxDeg: +(Math.max(...infos.map(x => Math.abs(x.roll))) * 180 / Math.PI).toFixed(2),
    walkFrac: +(infos.filter(x => x.walk > 0.5).length / infos.length).toFixed(2) };
};
(window as any).__planRoute = (fromName, toName) => {
  const from = VIEWS[fromName], to = VIEWS[toName];
  const pts = buildRoute(from.floor !== undefined ? from.floor : null,
    to.floor !== undefined ? to.floor : null, V3(from.pos), V3(to.pos));
  return {
    waypoints: pts.map(p => p.toArray().map(n => Math.round(n * 10) / 10)),
    floorsPassed: [...new Set(pts.filter(p => p.x > 15 && p.x < 24)
      .map(p => Math.round((p.y - EYE) / FH) + 1))].sort(),
  };
};
(window as any).__camTo = (p, t, f = 50) => {   // kamera eksterior bebas untuk audit dekat
  setInteriorFloor(null); ctx.currentFloor = null;
  flyTo(new THREE.Vector3(...p), new THREE.Vector3(...t), f, true);
};
(window as any).__flyTo = (p, t, f = 55) => {
  const fl = Math.max(0, Math.min(3, Math.floor(p[1] / FH)));
  setInteriorFloor(p[0] < 16 ? fl : null);
  ctx.currentFloor = fl;
  flyTo(new THREE.Vector3(...p), new THREE.Vector3(...t), f, true);
};

  Object.assign(ctx, { cabinWorld, lobbyWorld, eastView, startJourney, advanceJourney, liftDoorStep, liftRideStep, updateJourney, buildLiftJourney, setView });
}
