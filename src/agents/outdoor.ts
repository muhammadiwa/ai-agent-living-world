import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 2263-2800), perilaku dipertahankan. */
export function initOutdoor(ctx: WorldContext) {
  const { scene, camera, M, box, cyl, mullMat, AGENTS, STATUS_COLORS, STATUS_LABEL, blob, capsule, nameSprite, agentState, faces } = ctx;
// ---------- slice 7: agent idle beraktivitas di luar (rotasi, maks 4) ----------
// HANYA agent berstatus idle yang boleh keluar; background life ini tidak
// mengubah status nyata (tetap Idle di panel/pipeline/HUD, label lokasi di
// panel agent). Satu avatar terlihat pada satu waktu: avatar duduk di meja
// disembunyikan saat rig luar berjalan, dan sebaliknya saat kembali.
// Jalur selalu lewat pintu utama -> plaza -> jalur pejalan kaki; tidak ada
// aktivitas yang menyeberang jalan (security berjaga di dalam gerbang),
// jadi tidak ada penyeberangan di luar zebra cross.
const OUT_MAX = 4;
const OUT_ORDER = ['cafe', 'gazebo', 'futsal', 'amphi', 'security', 'garden'];
const OUT_ACT = {
  cafe:     { label: 'CAFE',        loc: 'di CAFE',          going: 'jalan ke CAFE',        capacity: 1 },
  gazebo:   { label: 'Gazebo',      loc: 'di gazebo taman',  going: 'jalan ke gazebo',      capacity: 1 },
  futsal:   { label: 'Futsal',      loc: 'main futsal',      going: 'jalan ke futsal',      capacity: 2 },
  amphi:    { label: 'Amphitheater', loc: 'di amphitheater', going: 'jalan ke amphitheater', capacity: 1 },
  security: { label: 'Gerbang',     loc: 'jaga gerbang',     going: 'jalan ke gerbang',     capacity: 1 },
  garden:   { label: 'Taman',       loc: 'di bangku taman',  going: 'jalan ke taman',       capacity: 1 },
};
const outClock = { t: 0, nextDepart: 1.5, orderIdx: 0, assignSeq: 0 };
const P = (x, y, z, pose = 'walk', heading = null) => ({ x, y, z, pose, heading });

// rig avatar luar artikulasi (menghadap +z), skala sama dengan avatar duduk
function buildOutdoorAvatar(agent) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const skin = M(agent.skin, { roughness: 0.75 });
  const shirt = M(agent.color, { roughness: 0.9 });
  const pants = M(0x3a4450, { roughness: 0.95 });
  const hairMat = M(agent.hair, { roughness: 0.95 });
  const accent = M(agent.color, { roughness: 0.6 });
  const joints: Record<string, any> = {};
  for (const sx of [-1, 1]) {
    const side = sx < 0 ? 'L' : 'R';
    const leg = new THREE.Group(); leg.position.set(sx * 0.34, 1.8, 0); body.add(leg);
    capsule(0.26, 0.5, pants, 0, -0.42, 0, leg);
    const knee = new THREE.Group(); knee.position.y = -0.84; leg.add(knee);
    capsule(0.19, 0.46, pants, 0, -0.38, 0, knee);
    const shoe = capsule(0.16, 0.4, M(0xf0ece2, { roughness: 0.8 }), 0, -0.8, 0.13, knee);
    shoe.rotation.x = Math.PI / 2; shoe.scale.z = 0.72;
    joints['leg' + side] = leg; joints['knee' + side] = knee;
    const arm = new THREE.Group(); arm.position.set(sx * 0.68, 2.94, 0); body.add(arm);
    blob(0.26, 0.26, 0.26, shirt, 0, 0, 0, arm);
    capsule(0.2, 0.42, shirt, 0, -0.38, 0, arm);
    const elbow = new THREE.Group(); elbow.position.y = -0.74; arm.add(elbow);
    capsule(0.145, 0.4, skin, 0, -0.34, 0, elbow);
    blob(0.16, 0.2, 0.16, skin, 0, -0.72, 0, elbow);
    joints['arm' + side] = arm; joints['elbow' + side] = elbow;
  }
  blob(0.6, 0.36, 0.48, pants, 0, 1.84, 0, body);                       // panggul
  const torso = capsule(0.6, 0.85, shirt, 0, 2.44, 0, body);
  torso.scale.set(1.14, 1, 0.88);
  blob(0.72, 0.34, 0.5, shirt, 0, 2.98, 0, body);                       // bahu
  cyl(0.2, 0.24, 0.42, skin, 0, 3.1, 0, body);                          // leher
  const head = new THREE.Group(); head.position.y = 3.44; body.add(head);
  blob(0.52, 0.58, 0.54, skin, 0, 0, 0, head);
  for (const sx of [-1, 1]) blob(0.1, 0.14, 0.08, skin, sx * 0.52, -0.02, 0, head);
  // wajah sama dengan avatar meja (canvas bersama, ekspresi per status)
  head.add(faces[agent.key].makeMesh());
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.595, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairCap.position.set(0, 0.08, -0.09); hairCap.rotation.x = -0.38;
  hairCap.castShadow = true; head.add(hairCap);
  if (agent.style === 'long' || agent.style === 'bob') {
    const len = agent.style === 'long' ? 1.55 : 0.8;
    const fall = capsule(0.42, len, hairMat, 0, -0.15 - len / 2, -0.42, head);
    fall.scale.set(1.18, 1, 0.55);
    for (const sx of [-1, 1]) {
      const side = capsule(0.17, len * 0.72, hairMat, sx * 0.5, -0.25 - len / 2, -0.12, head);
      side.scale.z = 0.7;
    }
  }
  if (agent.style === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), hairMat);
    bun.position.set(0, 0.58, -0.34); bun.castShadow = true; head.add(bun);
  }
  if (agent.style === 'cap') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), accent);
    cap.position.set(0, 0.1, 0); head.add(cap);
    blob(0.38, 0.05, 0.32, accent, 0, 0.3, 0.56, head).rotation.x = -0.14;
  }
  if (agent.style === 'beard') {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 12), hairMat);
    beard.scale.set(0.92, 0.78, 0.62); beard.position.set(0, -0.48, 0.22); head.add(beard);
  }
  if (agent.style === 'glasses') {
    for (const dx of [-0.24, 0.24]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 20), mullMat);
      lens.position.set(dx, 0.04, 0.55); head.add(lens);
      const temple = box(0.05, 0.05, 0.54, mullMat, Math.sign(dx) * 0.47, 0.08, 0.27, head);
      temple.rotation.y = Math.sign(dx) * 0.18;
    }
    box(0.2, 0.05, 0.05, mullMat, 0, 0.08, 0.55, head);
  }
  joints.head = head;
  // rompi hi-vis security (hanya tampil saat bertugas di gerbang)
  const vest = new THREE.Group(); vest.visible = false; body.add(vest);
  const vestMat = M(0xd8e64a, { roughness: 0.7, emissive: 0x8a9420, emissiveIntensity: 0.25 });
  for (const sz of [-1, 1]) {
    box(1.02, 1.2, 0.13, vestMat, 0, 2.46, sz * 0.53, vest);
    box(1.04, 0.18, 0.14, M(0xdfe6ea, { roughness: 0.35, metalness: 0.4 }), 0, 2.28, sz * 0.53, vest);
  }
  for (const sx of [-1, 1]) box(0.13, 1.2, 0.9, vestMat, sx * 0.66, 2.46, 0, vest);
  // cincin status mengikuti avatar luar + label nama kecil dengan dot status
  const ringMat = new THREE.MeshStandardMaterial({
    color: STATUS_COLORS.idle, emissive: STATUS_COLORS.idle,
    emissiveIntensity: 0.55, roughness: 0.5,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.07, 10, 40), ringMat);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.07; root.add(ring);
  const { sprite, redraw } = nameSprite(agent);
  sprite.scale.set(2.15, 0.54, 1);
  sprite.position.y = 4.55; root.add(sprite);
  root.visible = false;
  scene.add(root);
  return { root, body, joints, ring, ringMat, sprite, redrawLabel: redraw, vest };
}
for (const agent of AGENTS) {
  const rig = buildOutdoorAvatar(agent);
  agentState[agent.key].out = {
    state: 'desk', activity: null, partner: null, path: [], seg: 0,
    outbound: [], speed: 4.3, phase: 0, heading: 0, pose: 'stand',
    timer: 0, cooldownUntil: 0, lastOutStart: AGENTS.indexOf(agent) - AGENTS.length,
    rig: rig.root, body: rig.body, joints: rig.joints, ring: rig.ring,
    ringMat: rig.ringMat, sprite: rig.sprite, redrawLabel: rig.redrawLabel, vest: rig.vest, kick: 0,
  };
}
// bola futsal: dipassing antar 2 agent idle yang main; mug di meja CAFE
const futsalBall = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f5f2e8'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#26313d';
  for (let i = 0; i < 14; i++) {
    g.beginPath();
    g.arc((i * 67) % 256, 18 + (i * 41) % 92, 13, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 16),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, transparent: true }));
  ball.castShadow = true;
  ball.position.set(50, 0.66, -8); ball.visible = false;
  scene.add(ball);
  return ball;
})();
const ballState = { holder: null, target: null, t: 0, dur: 1, wait: 0, fade: 0,
  from: new THREE.Vector3(), to: new THREE.Vector3() };
const cafeMug = (() => {
  const mug = new THREE.Group();
  cyl(0.17, 0.14, 0.42, M(0xe87a3c, { roughness: 0.5 }), 0, 0.21, 0, mug);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 16),
    M(0xe87a3c, { roughness: 0.5 }));
  handle.position.set(0.2, 0.21, 0); mug.add(handle);
  mug.position.set(-53.55, 1.53, 15.65);   // tepi meja teras menghadap kursi agent
  mug.visible = false;
  scene.add(mug);
  return mug;
})();
function outdoorLocLabel(s) {
  const o = s.out;
  if (!o || o.state === 'desk' || !o.activity) return '';
  if (o.state === 'leaving') return OUT_ACT[o.activity].going;
  if (o.state === 'returning') return 'kembali ke meja';
  return OUT_ACT[o.activity].loc;
}
function logOutdoor(agent, text) { ctx.ui.logActivity(agent, text); }
function refreshOutdoorUi() {
  ctx.ui.refreshAgents();
}

// --- jalur keluar: meja -> celah antar-meja -> koridor -> pintu -> plaza ---
const ROW1_GAP = { research: -5.6, ideation: 0, scriptwriter: 5.6, visual: 11.2, video: 11.2 };
function insideRoute(agent) {
  const stand = P(agent.x - 8, 0.24, agent.z + 4.1 - 20);       // berdiri di belakang kursi
  const pts = [stand];
  let laneX = agent.x;
  if (agent.key === 'orchestrator') {
    // keluar ruang kaca lewat bukaan pintunya (lokal x -19,6..-16,2, z=-3,4)
    pts.push(P(-18 - 8, 0.24, -2.2 - 20));
    laneX = -5.6;
    pts.push(P(laneX - 8, 0.24, -2.2 - 20));
  } else if (agent.z < 0) { laneX = ROW1_GAP[agent.key]; pts.push(P(laneX - 8, 0.24, stand.z)); }
  pts.push(P(laneX - 8, 0.24, -13.8));                            // koridor L1 (lokal z=6,2)
  pts.push(P(-4.6, 0.24, -13.8));                                 // lajur timur resepsionis
  pts.push(P(-4.6, 0.24, -8.5));                                  // lobi
  pts.push(P(-8, 0.1, -5.2));                                     // lewat pintu geser
  pts.push(P(-8, 0.22, -1));                                      // plaza
  pts.push(P(-8, 0.22, 12));                                      // hub plaza
  return pts;
}
function exteriorRoute(activity, slotIdx = 0) {
  const hub = [P(-20, 0.22, 12)];
  const east = [P(14, 0.22, 12), P(20, 0.18, 10), P(26.5, 0.18, 4),
    P(26.5, 0.18, -20), P(26.5, 0.18, -36.8)];
  switch (activity) {
    case 'cafe': return [...hub, P(-36, 0.18, 13.5), P(-46, 0.18, 17),
      P(-52, 0.18, 19), P(-50.6, 0.2, 16.8), P(-52.6, 0.2, 13.7),
      P(-52.57, -0.6, 15.64, 'sit-cafe', -Math.PI / 2)];   // kursi teras, menghadap meja
    case 'security': return [P(-8, 0.22, 20), P(-3.8, 0.22, 23.2, 'security', 0)];
    case 'futsal': {
      const base = [P(14, 0.22, 12), P(20, 0.18, 10), P(30, 0.1, 0), P(35, 0.24, -2.5)];
      return slotIdx === 0
        ? [...base, P(42, 0.24, -8, 'futsal', Math.PI / 2)]
        : [...base, P(50, 0.24, -2.5), P(58, 0.24, -8, 'futsal', -Math.PI / 2)];
    }
    case 'gazebo': return [...east, P(14, 0.18, -36.8), P(14, 0.05, -52),
      P(7, 0.05, -57), P(8.8, 0.69, -62), P(12.5, 0.69, -63.8), P(14, 0.69, -64.8),
      P(14, -0.15, -66.35, 'sit', 0)];                      // bangku utara gazebo, menghadap tengah
    case 'garden': return [...east, P(-4, 0.18, -36.8), P(-4, 0.05, -54),
      P(-9.6, 0.05, -57), P(-9.6, 0.05, -60),
      P(-11.2, -0.76, -60, 'sit', -Math.PI / 2)];           // bangku taman menghadap kolam
    case 'amphi': return [...east, P(37, 0.18, -37.5), P(36.8, 0.05, -60),
      P(38, 2.41, -60), P(40.5, 1.79, -60), P(43.5, 1.17, -60),
      P(46.5, 0.55, -60), P(49.1, 0.55, -59.4),
      P(47.55, -0.29, -58.98, 'sit', 1.67)];                // kursi baris depan, menghadap panggung
    default: return [];
  }
}
function outCount() {
  return AGENTS.filter(a => agentState[a.key].out.state !== 'desk').length;
}
function activityOccupied(activity) {
  return AGENTS.some(a => {
    const o = agentState[a.key].out;
    return o.activity === activity && (o.state === 'leaving' || o.state === 'activity');
  });
}
function eligibleAgents() {
  return AGENTS
    .filter(a => {
      const s = agentState[a.key];
      return s.status === 'idle' && s.out.state === 'desk' &&
        s.out.cooldownUntil <= outClock.t;
    })
    .sort((a, b) => agentState[a.key].out.lastOutStart - agentState[b.key].out.lastOutStart);
}
function assignOutdoor(agent, activity, slotIdx = 0, partnerKey = null) {
  const s = agentState[agent.key], o = s.out;
  if (s.status !== 'idle' || o.state !== 'desk') return false;
  const route = [...insideRoute(agent), ...exteriorRoute(activity, slotIdx)];
  o.state = 'leaving'; o.activity = activity; o.partner = partnerKey;
  o.outbound = route; o.path = route.slice(1); o.seg = 0;
  o.speed = 4.3; o.pose = 'walk'; o.heading = 0; o.phase = 0;
  o.lastOutStart = outClock.t;
  o.timer = 45 + ((outClock.assignSeq++ * 13) % 25);   // durasi aktivitas 45-69 dtk
  o.rig.position.set(route[0].x, route[0].y, route[0].z);
  o.rig.rotation.y = 0;
  o.rig.visible = true;
  o.vest.visible = activity === 'security';
  s.avatar.visible = false;                            // satu avatar terlihat
  s.sprite.visible = false;
  refreshOutdoorUi();
  return true;
}
function startReturn(agent, speed = 5.2, capSec = 0) {
  const o = agentState[agent.key].out;
  if (o.state === 'desk' || o.state === 'returning') return false;
  // pulang menyusuri jalur yang sama terbalik (dari posisi saat ini)
  const visited = o.state === 'activity'
    ? o.outbound.slice(0, -1).reverse()
    : o.outbound.slice(0, o.seg + 1).reverse();
  o.path = visited.map(p => P(p.x, p.y, p.z));
  o.seg = 0; o.state = 'returning'; o.pose = 'walk';
  // cap durasi recall: agent yang dipanggil kerja tidak boleh 25+ dtk
  // masih di taman — kecepatan diskalakan dari panjang rute pulang agar
  // tiba dalam capSec (maks sprint 13,5), bukan kecepatan tetap
  let routeLen = 0, px = o.rig.position.x, pz = o.rig.position.z;
  for (const pt of o.path) { routeLen += Math.hypot(pt.x - px, pt.z - pz); px = pt.x; pz = pt.z; }
  o.returnRouteLen = Math.round(routeLen);
  o.speed = capSec > 0
    ? Math.min(13.5, Math.max(speed, routeLen / capSec))
    : speed;
  refreshOutdoorUi();
  return true;
}
function arriveDesk(agent) {
  const s = agentState[agent.key], o = s.out;
  o.state = 'desk'; o.activity = null; o.partner = null; o.path = [];
  o.cooldownUntil = outClock.t + 18;                   // giliran agent lain dulu
  o.rig.visible = false;
  o.vest.visible = false;
  s.avatar.visible = true;
  s.sprite.visible = true;
  refreshOutdoorUi();
}
function scheduleOutdoor() {
  if (outClock.t < outClock.nextDepart || outCount() >= OUT_MAX) return;
  for (let tries = 0; tries < OUT_ORDER.length; tries++) {
    const activity = OUT_ORDER[outClock.orderIdx % OUT_ORDER.length];
    if (activityOccupied(activity)) { outClock.orderIdx++; continue; }
    const need = OUT_ACT[activity].capacity;
    if (outCount() + need > OUT_MAX) {
      // futsal butuh 2 slot: tunggu slot kedua kosong, jangan diisi aktivitas lain
      if (activity === 'futsal') return;
      outClock.orderIdx++; continue;
    }
    const pool = eligibleAgents();
    if (pool.length < need) { outClock.orderIdx++; continue; }   // coba aktivitas kapasitas-1 berikutnya
    outClock.orderIdx++;
    outClock.nextDepart = outClock.t + 5.5;            // berangkat bergantian
    if (need === 2) {
      assignOutdoor(pool[0], activity, 0, pool[1].key);
      assignOutdoor(pool[1], activity, 1, pool[0].key);
      logOutdoor(pool[0], `Idle di luar — ${OUT_ACT[activity].going} bersama ${pool[1].name}`);
    } else {
      assignOutdoor(pool[0], activity);
      logOutdoor(pool[0], `Idle di luar — ${OUT_ACT[activity].going}`);
    }
    return;
  }
}
const dampAngle = (a, b, k) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};
function poseOutdoor(o, dt) {
  const j = o.joints, t = outClock.t;
  const want = { legL: 0, legR: 0, kneeL: 0.04, kneeR: 0.04, armL: 0.06, armR: -0.06,
    elbowL: -0.18, elbowR: -0.18, headY: 0, lean: 0, bob: 0, armZL: 0.08, armZR: -0.08,
    legZL: 0, legZR: 0 };
  if (o.pose === 'walk') {
    const sw = Math.sin(o.phase);
    want.legL = sw * 0.55; want.legR = -sw * 0.55;
    want.kneeL = Math.max(0, -sw) * 0.75 + 0.05;
    want.kneeR = Math.max(0, sw) * 0.75 + 0.05;
    want.armL = -sw * 0.45; want.armR = sw * 0.45;
    want.elbowL = want.elbowR = -0.3;
    want.lean = 0.07; want.bob = Math.abs(Math.cos(o.phase)) * 0.07;
  } else if (o.pose === 'sit' || o.pose === 'sit-cafe') {
    want.legL = want.legR = -1.42;                     // paha ke depan sejajar dudukan
    want.kneeL = want.kneeR = 1.38;                    // betis turun, kaki menapak
    want.lean = 0.09;
    if (o.pose === 'sit-cafe') {                       // tangan ke meja
      want.armL = want.armR = -0.38;
      want.elbowL = want.elbowR = -1.05;
      want.headY = Math.sin(t * 0.4 + o.phase) * 0.16;
    } else {                                           // tangan di pangkuan, lihat sekeliling
      want.armL = want.armR = -0.18;
      want.elbowL = want.elbowR = -0.8;
      want.headY = Math.sin(t * 0.3 + o.phase) * 0.34;
    }
  } else if (o.pose === 'futsal') {
    want.legL = -0.18; want.legR = 0.18;
    want.kneeL = want.kneeR = 0.28;
    want.legZL = 0.12; want.legZR = -0.12;
    want.armZL = 0.45; want.armZR = -0.45;
    want.elbowL = want.elbowR = -0.4;
    want.lean = 0.12;
    want.bob = Math.abs(Math.sin(t * 3 + o.phase)) * 0.06;
    if (o.kick > 0) {                                  // ayunan kaki menendang bola
      const pr = 1 - o.kick / 0.45;
      want.legR = -1.05 * Math.sin(Math.PI * Math.min(1, pr));
      want.kneeR = 0.15;
      want.armL = -0.5; want.armR = 0.4;
      want.lean = 0.2;
    }
  } else if (o.pose === 'security') {
    want.legZL = 0.1; want.legZR = -0.1;               // kuda-kuda santai di gerbang
    want.armL = want.armR = -0.55;                     // lengan menyilang di dada
    want.armZL = 0.5; want.armZR = -0.5;
    want.elbowL = -1.9; want.elbowR = -1.7;
    want.headY = Math.sin(t * 0.5 + o.phase) * 0.55;   // memantau gerbang/zebra
  } else {  // stand: goyangan halus, tidak kaku
    want.armL = Math.sin(t * 1.1 + o.phase) * 0.06;
    want.armR = -Math.sin(t * 1.1 + o.phase) * 0.06;
    want.headY = Math.sin(t * 0.35 + o.phase) * 0.22;
    want.bob = Math.sin(t * 1.6 + o.phase) * 0.015;
  }
  const k = 1 - Math.exp(-dt * (o.pose === 'walk' ? 16 : 7));
  for (const name of ['legL', 'legR', 'kneeL', 'kneeR', 'armL', 'armR', 'elbowL', 'elbowR'])
    j[name].rotation.x += (want[name] - j[name].rotation.x) * k;
  j.armL.rotation.z += (want.armZL - j.armL.rotation.z) * k;
  j.armR.rotation.z += (want.armZR - j.armR.rotation.z) * k;
  j.legL.rotation.z += (want.legZL - j.legL.rotation.z) * k;
  j.legR.rotation.z += (want.legZR - j.legR.rotation.z) * k;
  o.ring.visible = !o.pose.startsWith('sit');
  j.head.rotation.y += (want.headY - j.head.rotation.y) * k;
  o.body.rotation.x += (want.lean - o.body.rotation.x) * k;
  o.body.position.y += (want.bob - o.body.position.y) * k;
}
function updateOutdoor(dt) {
  outClock.t += dt;
  scheduleOutdoor();
  for (const agent of AGENTS) {
    const o = agentState[agent.key].out;
    if (o.state === 'desk') continue;
    if (o.state === 'activity') {
      o.timer -= dt;
      if (o.kick > 0) o.kick -= dt;
      if (o.timer <= 0) {
        // rotasi: pulang, slot diisi agent idle berikutnya
        if (o.activity === 'futsal' && o.partner)
          startReturn(AGENTS.find(a => a.key === o.partner));
        startReturn(agent);
      }
    } else if (o.seg < o.path.length) {
      const target = o.path[o.seg];
      const pos = o.rig.position;
      const dx = target.x - pos.x, dy = target.y - pos.y, dz = target.z - pos.z;
      const dist = Math.hypot(dx, dz);
      const step = o.speed * dt;
      if (target.pose.startsWith('sit')) {             // mulai duduk di segmen akhir
        o.pose = target.pose;
        if (target.heading !== null) o.heading = target.heading;
      }
      o.phase += dt * o.speed * 2.0;
      if (dist <= step) {
        pos.set(target.x, target.y, target.z);
        o.seg++;
        if (o.seg >= o.path.length) {
          if (o.state === 'leaving') {
            o.state = 'activity';
            o.pose = target.pose === 'walk' ? 'stand' : target.pose;
            if (target.heading !== null) o.heading = target.heading;
            refreshOutdoorUi();
          } else arriveDesk(agent);
        }
      } else {
        pos.x += dx / dist * step; pos.z += dz / dist * step;
        pos.y += dy * (step / dist);
        if (!target.pose.startsWith('sit')) o.heading = Math.atan2(dx, dz);
      }
    }
    o.rig.rotation.y = dampAngle(o.rig.rotation.y, o.heading, 1 - Math.exp(-dt * 7));
    poseOutdoor(o, dt);
    const d = camera.position.distanceTo(o.rig.position);
    o.sprite.material.opacity = d < 7 ? 0.3 : 0.95;   // label tetap terlihat dari preset Semua
  }
  updateFutsalBall(dt);
  cafeMug.visible = AGENTS.some(a => {
    const o = agentState[a.key].out;
    return o.activity === 'cafe' && o.state === 'activity';
  });
}
function updateFutsalBall(dt) {
  const players = AGENTS.filter(a => {
    const o = agentState[a.key].out;
    return o.activity === 'futsal' && (o.state === 'leaving' || o.state === 'activity');
  });
  if (players.length !== 2) {
    // pemain dipanggil pulang: bola DITINGGAL di lapangan dan memudar,
    // bukan hilang seketika (pop) di tengah lapangan
    ballState.holder = null; ballState.target = null;
    if (futsalBall.visible) {
      ballState.fade += dt;
      futsalBall.position.y += (0.66 - futsalBall.position.y) * Math.min(1, dt * 6);
      futsalBall.material.opacity = Math.max(0, 1 - ballState.fade / 1.4);
      if (ballState.fade >= 1.4) {
        futsalBall.visible = false;
        futsalBall.material.opacity = 1;
        ballState.fade = 0;
      }
    }
    return;
  }
  futsalBall.visible = true;
  ballState.fade = 0;
  futsalBall.material.opacity = 1;
  const active = players.filter(a => agentState[a.key].out.state === 'activity');
  if (active.length < 2) {                             // menunggu kedua pemain tiba
    futsalBall.position.set(50, 0.66, -8);
    ballState.holder = null; ballState.target = null;
    return;
  }
  const frontOf = agent => {
    const o = agentState[agent.key].out;
    return new THREE.Vector3(
      o.rig.position.x + Math.sin(o.heading) * 1.15, 0.66,
      o.rig.position.z + Math.cos(o.heading) * 1.15);
  };
  if (ballState.target) {                              // bola meluncur ke partner
    ballState.t += dt / ballState.dur;
    const k = Math.min(1, ballState.t);
    futsalBall.position.lerpVectors(ballState.from, ballState.to, k);
    futsalBall.position.y = 0.66 + Math.sin(k * Math.PI) * 1.1;
    futsalBall.rotation.x += dt * 9;
    if (k >= 1) {
      ballState.holder = ballState.target; ballState.target = null;
      ballState.wait = 0.7 + (outClock.assignSeq % 3) * 0.25;
    }
    return;
  }
  if (!ballState.holder || !active.some(a => a.key === ballState.holder))
    ballState.holder = active[0].key;
  const holder = active.find(a => a.key === ballState.holder);
  const partner = active.find(a => a.key !== ballState.holder);
  futsalBall.position.copy(frontOf(holder));            // bola di kaki pemegang
  ballState.wait -= dt;
  if (ballState.wait <= 0 && partner) {                // passing ke partner
    agentState[holder.key].out.kick = 0.45;
    ballState.from.copy(futsalBall.position);
    ballState.to.copy(frontOf(partner));
    ballState.dur = ballState.from.distanceTo(ballState.to) / 16;
    ballState.t = 0;
    ballState.target = partner.key;
    ballState.holder = null;
  }
}
// hook audit deterministik (pola sama dengan __stepSim lalu lintas)
(window as any).__stepOutdoor = seconds => {
  const steps = Math.round(seconds * 30);
  for (let i = 0; i < steps; i++) updateOutdoor(1 / 30);
  return (window as any).__outdoorAudit();
};
(window as any).__outdoorAudit = () => {
  const agents = AGENTS.map(a => {
    const s = agentState[a.key], o = s.out;
    return {
      key: a.key, name: a.name, status: s.status, state: o.state,
      activity: o.activity, pose: o.pose, speed: Math.round(o.speed * 10) / 10, returnRouteLen: o.returnRouteLen || null,
      pos: o.rig.position.toArray().map(n => Math.round(n * 10) / 10),
      heading: Math.round(o.heading * 100) / 100,
      seatedVisible: s.avatar.visible, outdoorVisible: o.rig.visible,
    };
  });
  const violations = [];
  if (outCount() > OUT_MAX) violations.push(`outside ${outCount()} > ${OUT_MAX}`);
  for (const a of agents) {
    if (a.status !== 'idle' && (a.state === 'leaving' || a.state === 'activity'))
      violations.push(`${a.key} non-idle (${a.status}) masih ${a.state} di ${a.activity}`);
    if (a.seatedVisible === a.outdoorVisible)
      violations.push(`${a.key} avatar duduk/luar tidak eksklusif`);
  }
  const acts: any[] = agents.filter(a => a.state === 'leaving' || a.state === 'activity')
    .map(a => a.activity);
  for (const act of new Set(acts)) {
    const n = acts.filter(x => x === act).length;
    if (n > OUT_ACT[act].capacity) violations.push(`aktivitas ${act} kelebihan ${n}`);
  }
  return {
    t: Math.round(outClock.t * 10) / 10, outside: outCount(),
    agents, violations,
    ball: { visible: futsalBall.visible, opacity: Math.round(futsalBall.material.opacity * 100) / 100, holder: ballState.holder,
      target: ballState.target,
      pos: futsalBall.position.toArray().map(n => Math.round(n * 10) / 10) },
  };
};
function recallAgent(key) {
  const s = agentState[key], o = s.out;
  if (o.state === 'desk') return false;
  if (o.state === 'returning') {
    // sudah pulang (rotasi): percepat sisa rute agar tetap dalam cap recall
    let remain = 0, px = o.rig.position.x, pz = o.rig.position.z;
    for (let i = o.seg; i < o.path.length; i++) {
      remain += Math.hypot(o.path[i].x - px, o.path[i].z - pz);
      px = o.path[i].x; pz = o.path[i].z;
    }
    o.speed = Math.min(13.5, Math.max(o.speed, 6.8, remain / 12));
    return true;
  }
  const actLabel = OUT_ACT[o.activity].label;
  if (o.activity === 'futsal' && o.partner) {
    // pasangan futsal ikut pulang: aktivitas berhenti, bola ditinggal memudar
    const partner = AGENTS.find(a => a.key === o.partner);
    if (partner) startReturn(partner, 5.6, 14);
  }
  startReturn(s.data, 6.8, 12);                        // recall: tiba di meja maks ~12 dtk
  logOutdoor(s.data, `Status ${STATUS_LABEL[s.status]} — dipanggil kembali ke meja dari ${actLabel}`);
  return true;
}
(window as any).__assignOutdoor = (key, activity) => {
  const agent = AGENTS.find(a => a.key === key);
  if (!agent || !OUT_ACT[activity] || activityOccupied(activity)) return false;
  if (OUT_ACT[activity].capacity === 2) {
    const partner = eligibleAgents().find(a => a.key !== key);
    if (!partner) return false;
    return assignOutdoor(agent, activity, 0, partner.key) &&
      assignOutdoor(partner, activity, 1, key);
  }
  return assignOutdoor(agent, activity);
};

  Object.assign(ctx, { OUT_MAX, OUT_ORDER, OUT_ACT, outClock, P, buildOutdoorAvatar, futsalBall, ballState, cafeMug, outdoorLocLabel, logOutdoor, refreshOutdoorUi, ROW1_GAP, insideRoute, exteriorRoute, outCount, activityOccupied, eligibleAgents, assignOutdoor, startReturn, arriveDesk, scheduleOutdoor, dampAngle, poseOutdoor, updateOutdoor, updateFutsalBall, recallAgent });
}
