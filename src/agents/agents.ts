import * as THREE from 'three';
import type { WorldContext } from '../types';
import { createAgentFace } from './face';

/** Modul hasil migrasi dari main.js (baris 1995-2262), perilaku dipertahankan. */
export function buildAgents(ctx: WorldContext) {
  const { M, cachedGeo, box, cyl, rnd, mullMat, interior } = ctx;
// ---------- 10 agent clone + meja kerja L1 ----------
const AGENTS = [
  // posisi & warna aksen sama seperti space: Orchestrator di ruang kaca kiri-belakang,
  // baris belakang RESEARCH..VIDEO, baris depan OPTIMIZER..QA
  { key: 'orchestrator', name: 'Orka',  role: 'Orchestrator', color: 0x22303a, skin: 0xe8b48c, hair: 0x2e2620, style: 'short', x: -17.5, z: -8.2 },
  { key: 'research',     name: 'Nara',  role: 'Research',     color: 0x2ea88a, skin: 0xc98a5e, hair: 0x1d1a17, style: 'bob',   x: -8.4,  z: -5.2 },
  { key: 'ideation',     name: 'Kira',  role: 'Ideation',     color: 0x8b5cf6, skin: 0xf0c8a0, hair: 0x5a3a22, style: 'cap',   x: -2.8,  z: -5.2 },
  { key: 'scriptwriter', name: 'Dewi',  role: 'Scriptwriter', color: 0xf2b134, skin: 0xd9a06b, hair: 0x241c16, style: 'long',  x: 2.8,   z: -5.2 },
  { key: 'visual',       name: 'Sinta', role: 'Visual',       color: 0xe85d9e, skin: 0xe8b48c, hair: 0x3a2418, style: 'bun',   x: 8.4,   z: -5.2 },
  { key: 'video',        name: 'Raka',  role: 'Video',        color: 0xef4444, skin: 0xb87a4e, hair: 0x1d1a17, style: 'short', x: 14.0,  z: -5.2 },
  { key: 'optimizer',    name: 'Laras', role: 'Optimizer',    color: 0x0ea5b7, skin: 0xf0c8a0, hair: 0x2e2620, style: 'long',  x: -8.4,  z: 1.6 },
  { key: 'publisher',    name: 'Bima',  role: 'Publisher',    color: 0x2f7fd0, skin: 0xc98a5e, hair: 0x241c16, style: 'beard', x: -2.8,  z: 1.6 },
  { key: 'analytics',    name: 'Fajar', role: 'Analytics',    color: 0x5da85f, skin: 0xd9a06b, hair: 0x1d1a17, style: 'cap',   x: 2.8,   z: 1.6 },
  { key: 'qa',           name: 'Galih', role: 'QA',           color: 0xd64545, skin: 0xe8b48c, hair: 0x4a4a4a, style: 'glasses', x: 8.4, z: 1.6 },
];
// pil status adopsi UI space: idle abu, working amber, waiting sky,
// blocked/failed merah, review violet, done emerald
const STATUS_COLORS = {
  idle: 0x8a97a5, working: 0xe8a13c, waiting: 0x38bdf8, blocked: 0xd64545,
  review: 0x8b5cf6, done: 0x10b981, failed: 0xb91c1c,
};
const STATUS_LABEL = {
  idle: 'Idle', working: 'Working', waiting: 'Waiting', blocked: 'Blocked',
  review: 'Review', done: 'Done', failed: 'Failed',
};
function limb(a, b, r, mat, parent) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.88, len, 10), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = true; parent.add(m); return m;
}
function blob(rx, ry, rz, mat, x, y, z, parent) {
  const m = new THREE.Mesh(cachedGeo('blob', () => new THREE.SphereGeometry(1, 12, 8)), mat);
  m.scale.set(rx, ry, rz); m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function capsule(r, len, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function deskLabelTexture(agent) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 150;
  const g = c.getContext('2d')!;
  g.fillStyle = '#26313d'; g.fillRect(0, 0, 640, 150);
  g.fillStyle = '#' + agent.color.toString(16).padStart(6, '0');
  g.fillRect(0, 0, 18, 150);
  g.textAlign = 'center';
  g.fillStyle = '#f5efe2'; g.font = '700 62px "Segoe UI", system-ui, sans-serif';
  g.fillText(agent.name, 329, 68);
  g.fillStyle = 'rgba(245,239,226,.75)'; g.font = '500 40px "Segoe UI", system-ui, sans-serif';
  g.fillText(agent.role, 329, 122);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function screenTexture(agent) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d')!;
  g.fillStyle = '#16222e'; g.fillRect(0, 0, 512, 320);
  g.fillStyle = '#' + agent.color.toString(16).padStart(6, '0');
  g.fillRect(0, 0, 512, 44);
  g.fillStyle = '#16222e'; g.font = '700 26px "Segoe UI", system-ui, sans-serif';
  g.fillText(agent.name + ' · ' + agent.role, 18, 31);
  const cols = ['#7fd4a8', '#8fc0e4', '#f0c98a', '#d96a7b', '#c9d4de'];
  let y = 78;
  for (let r = 0; r < 8; r++) {
    let x = 22 + (r % 3) * 34;
    while (x < 430) {
      const w = 42 + rnd() * 95;
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.globalAlpha = 0.85; g.fillRect(x, y, Math.min(w, 490 - x), 13);
      x += w + 18;
    }
    y += 29;
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function nameSprite(agent) {
  // label kecil nama saja (peran ada di meja + panel), tidak menutupi papan pipeline
  const c = document.createElement('canvas'); c.width = 384; c.height = 96;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const draw = (status) => {
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 384, 96);
    g.fillStyle = 'rgba(19,28,38,.82)';
    g.beginPath(); g.roundRect(72, 18, 240, 60, 30); g.fill();
    g.strokeStyle = 'rgba(245,239,226,.3)'; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = '#' + STATUS_COLORS[status].toString(16).padStart(6, '0');
    g.beginPath(); g.arc(108, 48, 11, 0, Math.PI * 2); g.fill();
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = '#f5efe2'; g.font = '700 40px "Segoe UI", system-ui, sans-serif';
    g.fillText(agent.name, 132, 50);
    tex.needsUpdate = true;
  };
  draw('idle');
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.95 }));
  sp.scale.set(2.05, 0.51, 1);
  return { sprite: sp, redraw: draw };
}
const agentState = {};   // key -> { data, status, task, note, updatedAt, group, ringMat, redrawLabel }
const faces = {};        // key -> AgentFace (canvas bersama meja + outdoor)
const deskTopMat = M(0xd8c39a, { roughness: 0.62 });
const deskSideMat = M(0x51606e, { roughness: 0.7 });
for (const agent of AGENTS) {
  const g = new THREE.Group();
  g.position.set(agent.x, 0.24, agent.z);
  interior.add(g);
  const accent = M(agent.color, { roughness: 0.6 });
  // meja: daun tepi membulat, kaki ramping miring, strip aksen warna agent
  box(4.4, 0.2, 2.42, deskTopMat, 0, 1.58, -0.04, g);
  const deskEdge = cyl(0.11, 0.11, 4.4, deskTopMat, 0, 1.58, 1.17, g);
  deskEdge.rotation.z = Math.PI / 2;
  for (const dx of [-2.2, 2.2]) blob(0.11, 0.11, 0.11, deskTopMat, dx, 1.58, 1.17, g);
  box(4.15, 0.13, 0.1, accent, 0, 1.4, 1.24, g).castShadow = false;
  for (const dx of [-1.95, 1.95]) for (const dz of [-0.95, 0.95]) {
    const leg = cyl(0.07, 0.09, 1.52, deskSideMat, dx, 0.76, dz, g);
    leg.rotation.z = dx > 0 ? 0.05 : -0.05;
    blob(0.13, 0.06, 0.13, deskSideMat, dx * 1.02, 0.05, dz, g);
  }
  box(3.7, 0.62, 0.12, M(0x71808e, { roughness: 0.8 }), 0, 1.05, -1.08, g); // panel privasi ramping
  // label nama+peran di muka meja (menghadap kamera/plaza)
  const label = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8),
    new THREE.MeshStandardMaterial({ map: deskLabelTexture(agent), roughness: 0.55 }));
  label.position.set(0, 0.95, 1.02); g.add(label);
  // monitor bezel tipis + stand leher/alas oval, keyboard, mouse, mug, buku
  box(2.62, 1.64, 0.07, mullMat, 0, 2.66, -0.64, g);
  const scrTex = screenTexture(agent);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.52),
    new THREE.MeshStandardMaterial({ map: scrTex, emissive: 0xffffff, emissiveMap: scrTex, emissiveIntensity: 0.55, roughness: 0.4 }));
  screen.position.set(0, 2.66, -0.6); g.add(screen);
  const neck = box(0.16, 0.8, 0.12, mullMat, 0, 1.98, -0.78, g); neck.rotation.x = 0.12;
  const base = cyl(0.52, 0.58, 0.09, mullMat, 0, 1.72, -0.66, g); base.scale.z = 0.62;
  const kb = box(2.0, 0.08, 0.7, M(0xe8e2d2, { roughness: 0.6 }), 0, 1.73, 0.42, g);
  kb.rotation.x = -0.05;
  for (let r = 0; r < 3; r++)
    box(1.82, 0.03, 0.13, M(0xb9c2ca, { roughness: 0.7 }), 0, 1.79, 0.24 + r * 0.19, g).castShadow = false;
  blob(0.17, 0.1, 0.26, M(0x33424f, { roughness: 0.5 }), 1.32, 1.76, 0.42, g); // mouse
  cyl(0.17, 0.14, 0.42, accent, 1.68, 1.9, 0.35, g);
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 16), accent);
  mugHandle.position.set(1.87, 1.9, 0.35); g.add(mugHandle);
  box(1.0, 0.12, 1.35, accent, -1.78, 1.75, 0.3, g).rotation.y = 0.22;
  box(0.9, 0.05, 1.2, M(0xf5efe2, { roughness: 0.9 }), -1.78, 1.83, 0.3, g).rotation.y = 0.22;
  if (agent.key === 'visual' || agent.key === 'video') {
    const mon2 = box(1.72, 1.08, 0.06, mullMat, 2.08, 2.42, -0.52, g); mon2.rotation.y = -0.38;
    const scr2 = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.96),
      M(0x9fd4ea, { emissive: 0x7fc4de, emissiveIntensity: 0.6 }));
    scr2.position.set(2.06, 2.42, -0.47); scr2.rotation.y = -0.38; g.add(scr2);
    cyl(0.06, 0.06, 0.62, mullMat, 2.12, 1.98, -0.62, g);
  }
  if (['research', 'ideation', 'qa'].includes(agent.key)) {
    // tanaman meja kecil
    cyl(0.2, 0.15, 0.34, M(0xb4653f, { roughness: 0.9 }), -2.45, 1.86, -0.55, g);
    blob(0.3, 0.36, 0.3, M(0x5da355, { roughness: 1, flatShading: true }), -2.45, 2.3, -0.55, g);
    blob(0.2, 0.26, 0.2, M(0x74b86a, { roughness: 1, flatShading: true }), -2.28, 2.48, -0.48, g);
  }
  if (['scriptwriter', 'analytics', 'orchestrator'].includes(agent.key)) {
    // lampu meja lengan miring + kap menyala
    blob(0.26, 0.07, 0.26, mullMat, 2.5, 1.72, -0.6, g);
    limb(new THREE.Vector3(2.5, 1.76, -0.6), new THREE.Vector3(2.28, 2.75, -0.55), 0.05, mullMat, g);
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.42, 18, 1, true),
      M(0xf0c98a, { emissive: 0xffb45e, emissiveIntensity: 0.9, side: THREE.DoubleSide }));
    lampShade.position.set(2.2, 2.85, -0.5); lampShade.rotation.z = 0.5; g.add(lampShade);
  }
  // kursi kantor menghadap meja (-z): sandaran di belakang agent (+z)
  const chair = new THREE.Group(); chair.position.set(0, 0, 2.15); g.add(chair);
  const chairMat = M(0x4a5a6a, { roughness: 0.92 });
  const chairSoft = M(0x46586a, { roughness: 0.98 });
  blob(0.82, 0.2, 0.78, chairSoft, 0, 1.04, 0, chair);                        // dudukan empuk membulat
  const backLow = blob(0.84, 0.54, 0.17, chairMat, 0, 1.82, 0.72, chair);      // sandaran melengkung 2 segmen
  backLow.rotation.x = 0.16;
  const backUp = blob(0.8, 0.6, 0.16, chairMat, 0, 2.66, 0.88, chair);
  backUp.rotation.x = 0.1;
  blob(0.44, 0.17, 0.14, chairMat, 0, 3.34, 0.98, chair).rotation.x = 0.1;       // headrest aksen
  limb(new THREE.Vector3(0, 1.15, 0.62), new THREE.Vector3(0, 2.2, 0.86), 0.09, mullMat, chair);
  for (const dx of [-0.94, 0.94]) {
    const pad = capsule(0.11, 0.78, chairSoft, dx, 1.66, 0.02, chair);        // bantalan lengan
    pad.rotation.x = Math.PI / 2;
    limb(new THREE.Vector3(dx, 1.08, 0.42), new THREE.Vector3(dx, 1.6, 0.34), 0.06, mullMat, chair);
  }
  cyl(0.1, 0.13, 0.82, mullMat, 0, 0.56, 0, chair);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    limb(new THREE.Vector3(0, 0.22, 0),
      new THREE.Vector3(Math.cos(a) * 0.92, 0.14, Math.sin(a) * 0.92), 0.07, mullMat, chair);
    blob(0.13, 0.13, 0.13, M(0x26313d, { roughness: 0.6 }),
      Math.cos(a) * 0.98, 0.13, Math.sin(a) * 0.98, chair);                   // roda caster
  }
  // cincin status di lantai mengelilingi kursi
  const ringMat = new THREE.MeshStandardMaterial({
    color: STATUS_COLORS.idle, emissive: STATUS_COLORS.idle, emissiveIntensity: 0.55, roughness: 0.5,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.09, 10, 44), ringMat);
  ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.1, 2.15); g.add(ring);
  // avatar duduk menghadap monitor (-z)
  const av = new THREE.Group(); av.position.set(0, 0, 2.1); g.add(av);
  const skin = M(agent.skin, { roughness: 0.75 });
  const shirt = M(agent.color, { roughness: 0.9 });
  const pants = M(0x3a4450, { roughness: 0.95 });
  const torso = capsule(0.6, 0.85, shirt, 0, 2.05, 0.16, av);
  torso.scale.set(1.14, 1, 0.88); torso.rotation.x = 0.13;
  blob(0.72, 0.34, 0.5, shirt, 0, 2.52, 0.1, av);                             // bahu membulat
  cyl(0.2, 0.24, 0.42, skin, 0, 2.82, 0.02, av);                              // leher
  blob(0.6, 0.36, 0.48, pants, 0, 1.3, 0.12, av);                             // panggul membulat
  blob(0.52, 0.58, 0.54, skin, 0, 3.2, -0.02, av);
  for (const sx of [-1, 1]) blob(0.1, 0.14, 0.08, skin, sx * 0.52, 3.18, 0.02, av); // telinga
  // wajah: patch tekstur melengkung (mata/alis/hidung/mulut/blush),
  // ekspresi mengikuti status; menghadap -z seperti avatar duduk
  const face = createAgentFace(agent.key);
  faces[agent.key] = face;
  const faceMesh = face.makeMesh();
  faceMesh.position.set(0, 3.2, -0.02); faceMesh.rotation.y = Math.PI;
  av.add(faceMesh);
  const hairMat = M(agent.hair, { roughness: 0.95 });
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.595, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairCap.position.set(0, 3.28, 0.09); hairCap.rotation.x = 0.38; hairCap.castShadow = true; av.add(hairCap);
  if (agent.style === 'long' || agent.style === 'bob') {
    const len = agent.style === 'long' ? 1.55 : 0.8;
    const fall = capsule(0.42, len, hairMat, 0, 3.05 - len / 2, 0.42, av);
    fall.scale.set(1.18, 1, 0.55);
    for (const sx of [-1, 1]) {
      const side = capsule(0.17, len * 0.72, hairMat, sx * 0.5, 2.95 - len / 2, 0.12, av);
      side.scale.z = 0.7;
    }
  }
  if (agent.style === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), hairMat);
    bun.position.set(0, 3.78, 0.34); bun.castShadow = true; av.add(bun);
  }
  if (agent.style === 'cap') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.6, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), accent);
    cap.position.set(0, 3.3, 0.02); av.add(cap);
    // lidah topi dinaikkan + ujung depan naik agar alis/mata tidak tertutup
    blob(0.38, 0.05, 0.32, accent, 0, 3.5, -0.56, av).rotation.x = 0.14;
  }
  if (agent.style === 'beard') {
    // jenggot di rahang saja: mulut + kumis wajah tetap terlihat di atasnya
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 12), hairMat);
    beard.scale.set(0.92, 0.78, 0.62); beard.position.set(0, 2.72, -0.22); av.add(beard);
  }
  if (agent.style === 'glasses') {
    for (const dx of [-0.24, 0.24]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 20), mullMat);
      lens.position.set(dx, 3.24, -0.55); av.add(lens);
      // tangkai kacamata ke telinga
      limb(new THREE.Vector3(dx + Math.sign(dx) * 0.17, 3.28, -0.53),
        new THREE.Vector3(Math.sign(dx) * 0.52, 3.26, 0.0), 0.03, mullMat, av);
    }
    box(0.2, 0.05, 0.05, mullMat, 0, 3.28, -0.55, av);
  }
  // lengan ke keyboard, kaki duduk (paha ke depan, betis turun, sepatu)
  for (const sx of [-1, 1]) {
    const shoulder = new THREE.Vector3(sx * 0.66, 2.5, 0.02);
    const elbow = new THREE.Vector3(sx * 0.88, 1.85, -0.35);
    const hand = new THREE.Vector3(sx * 0.48, 1.82, -1.28);
    blob(0.26, 0.26, 0.26, shirt, shoulder.x, shoulder.y, shoulder.z, av);    // sendi bahu
    limb(shoulder, elbow, 0.2, shirt, av);
    blob(0.17, 0.17, 0.17, shirt, elbow.x, elbow.y, elbow.z, av);             // siku
    limb(elbow, hand, 0.145, skin, av);
    blob(0.17, 0.09, 0.26, skin, hand.x, hand.y - 0.02, hand.z - 0.1, av);    // telapak di keyboard
    const hip = new THREE.Vector3(sx * 0.36, 1.3, -0.05);
    const knee = new THREE.Vector3(sx * 0.44, 1.12, -1.25);
    const ankle = new THREE.Vector3(sx * 0.46, 0.22, -1.18);
    limb(hip, knee, 0.26, pants, av);
    blob(0.22, 0.22, 0.22, pants, knee.x, knee.y, knee.z, av);                // lutut
    limb(knee, ankle, 0.19, pants, av);
    const shoe = capsule(0.17, 0.42, M(0xf0ece2, { roughness: 0.8 }), sx * 0.46, 0.14, -1.42, av);
    shoe.rotation.x = Math.PI / 2; shoe.scale.y = 1; shoe.scale.z = 0.72;
  }
  // label nama melayang
  const { sprite, redraw } = nameSprite(agent);
  sprite.position.set(0, 4.18, 2.0); g.add(sprite);
  agentState[agent.key] = {
    data: agent, status: 'idle', task: '', note: '', updatedAt: null,
    group: g, ringMat, redrawLabel: redraw, sprite, avatar: av,
    setFace: face.setExpression,
  };
}

  // Micro-motion avatar meja: avatar ter-merge per material, jadi yang
  // dianimasikan grup utuhnya — napas/typing bounce halus mengikuti status
  // nyata (working lebih aktif, blocked merosot, review bergoyang mikir).
  // Amplitudo kecil agar tangan tetap terasa di keyboard, bukan melayang.
  let deskT = 0;
  const reducedMotion = typeof matchMedia !== 'undefined'
    && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function updateDeskLife(dt: number) {
    if (reducedMotion) return;
    deskT += dt;
    AGENTS.forEach((agent, i) => {
      const s = agentState[agent.key];
      const av = s?.avatar;
      if (!av || !av.visible) return;
      const ph = deskT + i * 1.37;
      let bob = Math.sin(ph * 1.6) * 0.012;          // napas idle
      let lean = Math.sin(ph * 0.9) * 0.006;
      let sway = 0;
      if (s.status === 'working') {
        bob = Math.abs(Math.sin(ph * 7)) * 0.02;      // typing bounce
        lean = 0.02 + Math.sin(ph * 3.5) * 0.008;
      } else if (s.status === 'review') {
        sway = Math.sin(ph * 1.1) * 0.02;             // mikir, goyang pelan
        lean = 0.012;
      } else if (s.status === 'blocked' || s.status === 'failed') {
        bob = Math.sin(ph * 1.2) * 0.006;
        lean = 0.045;                                  // merosot
      } else if (s.status === 'done') {
        bob = Math.abs(Math.sin(ph * 3.2)) * 0.03;    // lega
      } else if (s.status === 'waiting') {
        sway = Math.sin(ph * 0.7) * 0.014;
      }
      av.position.y = bob;
      av.rotation.x = lean;
      av.rotation.z = sway;
    });
  }

  Object.assign(ctx, { AGENTS, STATUS_COLORS, STATUS_LABEL, limb, blob, capsule, deskLabelTexture, screenTexture, nameSprite, agentState, faces, deskTopMat, deskSideMat, updateDeskLife });
}
