import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 3845-3973), perilaku dipertahankan. */
export function initAgentStatus(ctx: WorldContext) {
  const { camera, controls, AGENTS, STATUS_COLORS, agentState, recallAgent, drawPipeline, setInteriorFloor, flyKeys, insideL1, insideRoom, FH, EYE, liftState, buildRoute, pointsToKeys, routeDuration, startJourney, buildLiftJourney } = ctx;
// ---------- status nyata agent: panel UI + API console ----------
// task/note dari API console bisa tipe apa saja: koersi ke String dan
// potong 280 char agar panel/log tidak rusak oleh objek/angka/teks raksasa.
const cleanText = (v) => (v == null ? '' : String(v)).slice(0, 280);
function setAgentStatus(key, status, task = '', note = '', batch = false) {
  if (!Object.prototype.hasOwnProperty.call(agentState, key)) return false;
  if (!Object.prototype.hasOwnProperty.call(STATUS_COLORS, status)) return false;
  const s = agentState[key];
  const prevStatus = s.status;
  const prevTask = s.task, prevNote = s.note;
  s.status = status; s.task = cleanText(task); s.note = cleanText(note);
  s.updatedAt = new Date().toISOString();
  s.ringMat.color.setHex(STATUS_COLORS[status]);
  s.ringMat.emissive.setHex(STATUS_COLORS[status]);
  s.redrawLabel(status);
  if (s.setFace) s.setFace(status);   // ekspresi wajah mengikuti status
  if (s.out) {                                         // label+ring luar satu sumber status
    s.out.redrawLabel(status);
    s.out.ringMat.color.setHex(STATUS_COLORS[status]);
    s.out.ringMat.emissive.setHex(STATUS_COLORS[status]);
    if (status !== 'idle') recallAgent(key);           // HANYA idle boleh di luar
  }
  if (!batch) drawPipeline();
  // argumen ekstra: tugas/catatan sebelumnya, agar log mencatat perubahan
  // tugas walau status tidak berubah (lihat state/store.ts; tanda tangan
  // UiBridge di types.ts belum memuat argumen ekstra ini)
  (ctx.ui.onAgentStatus as (...args: any[]) => void)(
    agentState[key].data, prevStatus, status, s.task,
    prevTask, s.note, prevNote);
  return true;
}
function setTeamStatus(reports = []) {
  if (!Array.isArray(reports)) return 0;
  let ok = 0;
  for (const r of reports) {
    if (!r || typeof r !== 'object') continue;   // entri sampah dilewati
    if (setAgentStatus(r.key, r.status, r.task, r.note, true)) ok++;
  }
  if (ok) drawPipeline();
  return ok;
}
function getTeamStatus() {
  // salinan beku: pemanggil API tidak bisa mengubah state scene lewat hasil
  return Object.freeze(AGENTS.map(a => {
    const s = agentState[a.key];
    return Object.freeze({ key: a.key, name: a.name, role: a.role,
      status: s.status, task: s.task, note: s.note, updatedAt: s.updatedAt });
  }));
}
function focusAgent(key) {
  if (!Object.prototype.hasOwnProperty.call(agentState, key)) return false;
  const s = agentState[key];
  // interrupt journey/camAnim seperti setView: asal rute dari posisi kamera
  // nyata, bukan currentFloor tujuan journey lama (kamera bisa tembus slab)
  let inCabin = false;
  if (ctx.camAnim || ctx.journey) {
    const p = camera.position;
    inCabin = p.x > 15 && p.x < 25 && p.z > -20 && p.z < -6;
    ctx.currentFloor = insideRoom() ? Math.max(0, Math.min(3, Math.floor(p.y / FH)))
      : inCabin ? Math.max(0, Math.min(3, Math.round((p.y - EYE) / FH))) : null;
    ctx.camAnim = null; ctx.journey = null; liftState.moving = false;
  }
  const a = s.data;
  const o = s.out;
  if (o && s.status === 'idle' && (o.state === 'activity' || o.state === 'leaving')) {
    // agent idle di luar: fokus ke posisi luarnya, bukan meja kosong
    const target = o.rig.position.clone().add(new THREE.Vector3(0, 2.2, 0));
    const ang = o.heading + 0.75;
    const pos = o.rig.position.clone().add(
      new THREE.Vector3(Math.sin(ang) * 13, 6.5, Math.cos(ang) * 13));
    ctx.ui.setActiveView(null);
    if (inCabin || (ctx.currentFloor !== null && ctx.currentFloor > 0)) {
      // dari lantai atas/kabin: keluar gedung dulu lewat lift + pintu utama
      // (journey), bukan terbang menembus slab/dinding ke agent di luar
      const from = ctx.currentFloor ?? 0; ctx.currentFloor = null;
      startJourney(buildLiftJourney(from, null, pos, target, 50, inCabin),
        () => setInteriorFloor(null));
    } else if (ctx.currentFloor === 0) {
      // dari L1: jalan keluar lewat pintu utama mengikuti rute eksterior
      const pts = buildRoute(0, null, camera.position, pos);
      ctx.currentFloor = null;
      flyKeys(pointsToKeys(pts, target), 50, false, routeDuration(pts),
        () => setInteriorFloor(null));
    } else {
      setInteriorFloor(null); ctx.currentFloor = null;
      flyKeys([{ p: camera.position.clone(), t: controls.target.clone() },
               { p: pos, t: target }], 50, false, 1.6);
    }
    return true;
  }
  const agentPos = new THREE.Vector3(a.x - 8, 2.6, a.z - 18);      // posisi agent di dunia
  const target = agentPos.clone().add(new THREE.Vector3(1.3, 0.1, 0)); // panel ramping: geser sedikit saja
  // dari lorong antar-meja sisi kanan; clamp di bawah menjaga kamera tetap di dalam ruangan
  const pos = agentPos.clone().add(new THREE.Vector3(7.5, 2.1, 6.2));
  pos.x = THREE.MathUtils.clamp(pos.x, -29.5, 13.5);
  pos.y = THREE.MathUtils.clamp(pos.y, 1.2, 6.2);
  pos.z = THREE.MathUtils.clamp(pos.z, -31.5, -7.2);
  ctx.ui.setActiveView('l1');
  if (insideL1()) {
    setInteriorFloor(0); ctx.currentFloor = 0;
    flyKeys([{ p: camera.position.clone(), t: controls.target.clone() },
             { p: pos, t: target }], 50, false, 1.4);
  } else if (inCabin || (ctx.currentFloor !== null && ctx.currentFloor !== 0)) {
    // dari lantai atas / di kabin: turun pakai lift seperti POV biasa
    const from = ctx.currentFloor ?? 0; ctx.currentFloor = 0;
    startJourney(buildLiftJourney(from, 0, pos, target, 50, inCabin),
      () => setInteriorFloor(0));
  } else {
    const pts = buildRoute(ctx.currentFloor, 0, camera.position, pos);
    ctx.currentFloor = 0;
    flyKeys(pointsToKeys(pts, target), 50, false, routeDuration(pts),
      () => setInteriorFloor(0));
  }
  return true;
}
// agents: salinan beku (key/name/role/color saja) — referensi AGENTS asli
// memuat posisi/warna scene yang tidak boleh diubah dari console/API luar.
const publicAgents = Object.freeze(AGENTS.map(a => Object.freeze(
  { key: a.key, name: a.name, role: a.role, color: a.color })));
(window as any).livingWorld = { setAgentStatus, setTeamStatus, getTeamStatus, focusAgent, agents: publicAgents };
(window as any).__focusAgent = focusAgent;
// contoh status terlabel jelas [DEMO] + reset jujur ke idle (dipanggil React)
function demoStatus() { setTeamStatus([
  { key: 'orchestrator', status: 'working', task: '[DEMO] Menyusun rencana konten' },
  { key: 'research', status: 'working', task: '[DEMO] Riset tren kaos anime' },
  { key: 'ideation', status: 'working', task: '[DEMO] Ide hook carousel' },
  { key: 'scriptwriter', status: 'waiting', task: '[DEMO] Menunggu riset + ide' },
  { key: 'visual', status: 'waiting', task: '[DEMO] Menunggu master konten' },
  { key: 'video', status: 'waiting', task: '[DEMO] Menunggu master konten' },
  { key: 'optimizer', status: 'idle' },
  { key: 'qa', status: 'idle' },
  { key: 'publisher', status: 'blocked', task: '[DEMO] Akun sosial belum ada' },
  { key: 'analytics', status: 'idle' },
]); }
function resetStatus() { setTeamStatus(AGENTS.map(a => ({ key: a.key, status: 'idle', task: '' }))); }
ctx.demoStatus = demoStatus; ctx.resetStatus = resetStatus;
ctx.ui.refreshAgents();

  Object.assign(ctx, { setAgentStatus, setTeamStatus, getTeamStatus, focusAgent });
}
