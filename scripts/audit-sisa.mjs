// Audit sisa temuan 2026-12-16: OrbitControls mati selama POV/journey,
// sheet NON-modal (fokus ke judul, Tab boleh keluar, rail tetap bisa
// diklik), kontras badge >=4,5:1, target sentuh >=40px, FPS tidak
// me-render HUD, spawn penumpang ditahan saat kamera di titik spawn, dan
// yield merge parkir berkelanjutan. Klik/keyboard asli via puppeteer.
import puppeteer from 'puppeteer';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
mkdirSync('docs/screenshots', { recursive: true });
const browser = await puppeteer.launch({ headless: true, protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const results = [];
function check(name, ok, extra = '') {
  results.push({ name, ok });
  console.log((ok ? 'PASS' : 'FAIL'), name, extra);
}
async function shot(file) { await wait(450); await page.screenshot({ path: 'docs/screenshots/' + file }); console.log('saved', file); }

await page.setViewport({ width: 1100, height: 700 });
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await page.evaluate(() => { window.__freeze(); window.__setTimeMode('siang', true); window.__setView('semua', true); });
await wait(600);

// ---------- 1. OrbitControls mati selama POV/journey ----------
await page.evaluate(() => { window.__setView('l1', true); window.__setAnimSpeed(8); });
await wait(400);
check('controls aktif saat diam', await page.evaluate(() => window.__controlsEnabled() === true));
await page.click('.toolbar button[data-view="l3"]');   // journey lift L1->L3 asli
await wait(300);
const during = await page.evaluate(() => ({ flying: window.__isFlying(), enabled: window.__controlsEnabled() }));
check('controls mati selama journey lift', during.flying && during.enabled === false, JSON.stringify(during));
// drag + scroll di tengah journey tidak boleh melawan kamera POV
await page.mouse.move(550, 350);
await page.mouse.down();
await page.mouse.move(800, 260, { steps: 12 });
await page.mouse.up();
await page.mouse.wheel({ deltaY: -600 });
await wait(300);
const during2 = await page.evaluate(() => ({ flying: window.__isFlying(), enabled: window.__controlsEnabled() }));
check('drag/scroll saat POV tidak mengaktifkan orbit', during2.flying ? during2.enabled === false : during2.enabled === true, JSON.stringify(during2));
await page.waitForFunction('window.__isFlying() === false', { timeout: 90000 });
await wait(400);
check('controls aktif lagi sesudah journey', await page.evaluate(() => window.__controlsEnabled() === true));
const camBefore = await page.evaluate(() => window.__cam());
await page.mouse.move(550, 350);
await page.mouse.down();
await page.mouse.move(700, 300, { steps: 10 });
await page.mouse.up();
await wait(500);
const camAfter = await page.evaluate(() => window.__cam());
const orbitMoved = Math.hypot(camAfter.pos[0] - camBefore.pos[0], camAfter.pos[2] - camBefore.pos[2]) > 0.5;
check('orbit berfungsi lagi sesudah POV (drag memutar)', orbitMoved,
  JSON.stringify({ before: camBefore.pos.map(n => Math.round(n)), after: camAfter.pos.map(n => Math.round(n)) }));
await page.evaluate(() => { window.__setAnimSpeed(1); window.__setView('semua', true); });
await wait(500);

// ---------- 2. Sheet non-modal: fokus judul, tanpa focus-trap ----------
await page.click('.rail button[data-rail="pipeline"]');
await wait(500);
let focusInfo = await page.evaluate(() => ({
  titleId: document.activeElement?.id,
  modal: document.querySelector('.sheet.open')?.getAttribute('aria-modal'),
}));
check('fokus masuk ke judul sheet pipeline saat dibuka',
  focusInfo.titleId === 'sheet-pipeline-title', JSON.stringify(focusInfo));
check('sheet non-modal (aria-modal=false)', focusInfo.modal === 'false', JSON.stringify(focusInfo));
// Tab dari judul -> tombol tutup -> KELUAR sheet (tidak terperangkap)
await page.keyboard.press('Tab');
const tab1 = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
await page.keyboard.press('Tab');
focusInfo = await page.evaluate(() => ({
  inside: !!document.querySelector('.sheet.open')?.contains(document.activeElement),
  open: !!document.querySelector('.sheet.open'),
}));
check('Tab boleh keluar sheet (non-modal, bukan focus-trap)',
  tab1 === 'Tutup pipeline' && !focusInfo.inside && focusInfo.open,
  JSON.stringify({ tab1, ...focusInfo }));
// Escape dari fokus di dalam sheet: tutup + fokus kembali ke rail
await page.evaluate(() => document.querySelector('.sheet.open .sheet-title')?.focus());
await page.keyboard.press('Escape');
await wait(400);
focusInfo = await page.evaluate(() => ({
  closed: !document.querySelector('.sheet.open'),
  backTo: document.activeElement?.dataset?.rail,
}));
check('Escape menutup + fokus kembali ke rail pipeline', focusInfo.closed && focusInfo.backTo === 'pipeline', JSON.stringify(focusInfo));

// rail tetap bisa diklik saat sheet terbuka: pipeline -> pengaturan langsung
await page.click('.rail button[data-rail="pipeline"]');
await wait(500);
await page.click('.rail button[data-rail="pengaturan"]');
await wait(500);
focusInfo = await page.evaluate(() => ({
  openId: document.querySelector('.sheet.open')?.id,
  titleId: document.activeElement?.id,
}));
check('klik rail saat sheet terbuka beralih sheet + fokus ke judul baru',
  focusInfo.openId === 'sheet-pengaturan' && focusInfo.titleId === 'sheet-pengaturan-title',
  JSON.stringify(focusInfo));
// urutan Tab pengaturan: judul -> tutup -> kualitas -> waktu -> reset -> keluar
const seq = [];
for (let i = 0; i < 5; i++) {
  seq.push(await page.evaluate(() => document.activeElement?.id
    || document.activeElement?.getAttribute('aria-label')));
  await page.keyboard.press('Tab');
}
focusInfo = await page.evaluate(() => ({
  inside: !!document.querySelector('.sheet.open')?.contains(document.activeElement),
}));
check('Tab berurutan di sheet pengaturan lalu keluar (non-modal)',
  JSON.stringify(seq) === JSON.stringify(['sheet-pengaturan-title', 'Tutup pengaturan',
    'quality-select', 'time-select', 'settings-reset']) && !focusInfo.inside,
  JSON.stringify({ seq, ...focusInfo }));
await page.click('.sheet.open .sheet-close');
await wait(400);
focusInfo = await page.evaluate(() => ({
  closed: !document.querySelector('.sheet.open'),
  backTo: document.activeElement?.dataset?.rail,
}));
check('tombol X menutup + fokus kembali ke rail pengaturan', focusInfo.closed && focusInfo.backTo === 'pengaturan', JSON.stringify(focusInfo));

// ---------- 4. FPS tidak me-render HUD ----------
await wait(600);
let renders0 = await page.evaluate(() => window.__hudRenderCount);
await wait(2200);
let renders1 = await page.evaluate(() => window.__hudRenderCount);
check('HUD tidak re-render oleh update FPS (sheet tertutup)', renders1 - renders0 <= 1,
  `delta=${renders1 - renders0} dalam 2,2 dtk (FPS update 2x/dtk)`);
await page.click('.rail button[data-rail="pengaturan"]');
await wait(1300);
const fpsText = await page.evaluate(() => document.getElementById('fps-num')?.textContent);
renders0 = await page.evaluate(() => window.__hudRenderCount);
await wait(1700);
renders1 = await page.evaluate(() => window.__hudRenderCount);
const fpsText2 = await page.evaluate(() => document.getElementById('fps-num')?.textContent);
check('angka FPS tampil + update di Pengaturan', /^\d+$/.test(fpsText || '') && /^\d+$/.test(fpsText2 || ''),
  `fps ${fpsText} -> ${fpsText2}`);
check('update FPS hanya render panel pengaturan, bukan App/HUD', renders1 - renders0 <= 1,
  `delta render App=${renders1 - renders0} dalam 1,7 dtk`);
await page.keyboard.press('Escape');
await wait(400);

// ---------- 3. Kontras badge/avatar/ikon >= 4,5:1 ----------
await page.evaluate(() => {
  const sts = ['idle', 'working', 'waiting', 'blocked', 'review', 'done', 'failed', 'working', 'waiting', 'idle'];
  window.livingWorld.setTeamStatus(window.livingWorld.agents.map((a, i) => ({
    key: a.key, status: sts[i], task: '[DEMO] audit kontras',
  })));
});
await page.setViewport({ width: 1280, height: 800 });
await page.click('.rail button[data-rail="agent"]');
await wait(600);
await shot('56-sisa-agent-badge.png');
const contrast = await page.evaluate(() => {
  const lum = (rgb) => {
    const m = rgb.match(/\d+(\.\d+)?/g).map(Number).slice(0, 3).map(v => v / 255)
      .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
  };
  const ratio = (fg, bg) => {
    const a = lum(fg), b = lum(bg);
    return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
  };
  const grab = (sel) => [...document.querySelectorAll(sel)].map(el => {
    const cs = getComputedStyle(el);
    return { text: el.textContent.trim(), ratio: ratio(cs.color, cs.backgroundColor) };
  });
  return {
    agentBadge: grab('.agent-status'),
    avatar: grab('.agent-avatar'),
  };
});
await page.click('.rail button[data-rail="pipeline"]');
await wait(600);
await shot('57-sisa-pipeline-badge.png');
const contrast2 = await page.evaluate(() => {
  const lum = (rgb) => {
    const m = rgb.match(/\d+(\.\d+)?/g).map(Number).slice(0, 3).map(v => v / 255)
      .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
  };
  const ratio = (fg, bg) => {
    const a = lum(fg), b = lum(bg);
    return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
  };
  const grab = (sel) => [...document.querySelectorAll(sel)].map(el => {
    const cs = getComputedStyle(el);
    return { text: el.textContent.trim(), ratio: ratio(cs.color, cs.backgroundColor) };
  });
  return { pipeBadge: grab('.pn-badge'), pipeIcon: grab('.pn-icon') };
});
await page.keyboard.press('Escape');
await wait(350);
await page.evaluate(() => window.livingWorld.setTeamStatus(
  window.livingWorld.agents.map(a => ({ key: a.key, status: 'idle', task: '' }))));
for (const [name, list] of [['badge status panel agent', contrast.agentBadge],
  ['avatar agent', contrast.avatar],
  ['badge pipeline', contrast2.pipeBadge],
  ['ikon pipeline', contrast2.pipeIcon]]) {
  const min = Math.min(...list.map(x => x.ratio));
  check(`kontras ${name} >=4,5:1`, list.length > 0 && min >= 4.5,
    `min=${min} ` + list.map(x => `${x.text}:${x.ratio}`).join(' '));
}

// ---------- 3b. Target sentuh >=40px + menu Taman/L1-L4 terlihat ----------
await page.setViewport({ width: 820, height: 560 });
await page.evaluate(() => window.__setView('semua', true));
await wait(600);
const small = await page.evaluate(() => {
  const rects = (sel) => [...document.querySelectorAll(sel)].map(el => {
    const r = el.getBoundingClientRect();
    return { label: el.textContent.trim() || el.dataset.rail || el.dataset.view,
      w: Math.round(r.width), h: Math.round(r.height),
      fullyIn: r.top >= -2 && r.left >= -2 && r.bottom <= innerHeight + 2 && r.right <= innerWidth + 2 };
  });
  return { rail: rects('.rail button'), toolbar: rects('.toolbar button') };
});
check('panel kecil 820x560: rail >=40px + semua terlihat',
  small.rail.every(b => b.w >= 40 && b.h >= 40 && b.fullyIn), JSON.stringify(small.rail));
check('panel kecil 820x560: toolbar Taman/L1-L4 semua terlihat >=40px',
  small.toolbar.length === 10 && small.toolbar.every(b => b.h >= 40 && b.fullyIn),
  JSON.stringify(small.toolbar));
await shot('58-sisa-panel-kecil.png');

await page.setViewport({ width: 390, height: 844 });
await wait(600);
const mobileTargets = await page.evaluate(() => {
  const rects = (sel) => [...document.querySelectorAll(sel)].map(el => ({
    label: el.textContent.trim().slice(0, 18), w: el.offsetWidth, h: el.offsetHeight }));
  return { nav: rects('.mobile-nav button'), toolbar: rects('.toolbar button') };
});
check('mobile: nav bawah >=40px', mobileTargets.nav.every(b => b.w >= 40 && b.h >= 40),
  JSON.stringify(mobileTargets.nav));
check('mobile: toolbar >=40px tinggi', mobileTargets.toolbar.every(b => b.h >= 40),
  JSON.stringify(mobileTargets.toolbar));
await page.click('.mobile-nav button[data-rail="pengaturan"]');
await wait(500);
const sheetTargets = await page.evaluate(() => {
  const rects = (sel) => [...document.querySelectorAll(sel)].map(el => ({
    label: el.id || el.getAttribute('aria-label'), w: el.offsetWidth, h: el.offsetHeight }));
  return { close: rects('.sheet.open .sheet-close'), selects: rects('.sheet.open select'), primary: rects('.sheet.open .btn-primary') };
});
check('mobile: tombol tutup/select/reset sheet >=40px',
  [...sheetTargets.close, ...sheetTargets.selects, ...sheetTargets.primary].every(b => b.h >= 40)
  && sheetTargets.close.every(b => b.w >= 40), JSON.stringify(sheetTargets));
await page.click('.sheet.open .sheet-close');
await wait(350);
await page.click('.mobile-nav button[data-rail="agent"]');
await wait(500);
if (await page.evaluate(() => getComputedStyle(document.querySelector('.agent-panel')).display === 'none')) {
  await page.click('.mobile-nav button[data-rail="agent"]');
  await wait(500);
}
const agentTargets = await page.evaluate(() => {
  const rects = (sel) => [...document.querySelectorAll(sel)].map(el => ({
    label: el.id || el.dataset.agent, w: el.offsetWidth, h: el.offsetHeight }));
  return { toggle: rects('#panel-toggle'), rows: rects('.agent-row'), actions: rects('.agent-actions button') };
});
check('mobile: toggle/baris/aksi panel agent >=40px',
  agentTargets.toggle.every(b => b.w >= 40 && b.h >= 40)
  && agentTargets.rows.every(b => b.h >= 40)
  && agentTargets.actions.every(b => b.h >= 40), JSON.stringify(agentTargets));
await shot('59-sisa-mobile.png');
await page.click('.mobile-nav button[data-rail="agent"]');
await wait(350);
await page.setViewport({ width: 1100, height: 700 });
await page.evaluate(() => window.__setView('semua', true));
await wait(500);

// ---------- 5. Spawn penumpang ditahan saat kamera di titik spawn ----------
const spawnTest = await page.evaluate(() => {
  // kamera persis di lobi, menghadap titik spawn penumpang datang (-8,-8)
  window.__flyTo([-8, 2.85, -2], [-8, 1.5, -10], 60);
  let held = null;
  for (let t = 0; t < 120 && !held; t += 5) {
    window.__stepSim(5);
    held = window.__peopleAudit().positions.find(p => p.state === 'arriving' && p.spawnHold) || null;
  }
  if (!held) return { found: false };
  const before = { ...held };
  window.__stepSim(10);   // 10 dtk sim lagi: tetap tak terlihat & tidak bergerak
  const still = window.__peopleAudit().positions.find(p => p.id === before.id);
  // kamera menjauh: penumpang muncul dan jalan keluar mengisi antrian
  window.__setView('semua', true);
  let released = null;
  for (let t = 0; t < 40 && !released; t += 2) {
    window.__stepSim(2);
    const p = window.__peopleAudit().positions.find(x => x.id === before.id);
    if (!p) released = { gone: true };
    else if (p.visible && !p.spawnHold && Math.hypot(p.x - before.x, p.z - before.z) > 3) released = p;
  }
  const people = window.__peopleAudit();
  return { found: true, before, still, released,
    nearGate: people.events.filter(e => Math.hypot(e.x + 8, e.z - 25) < 12).length };
});
check('spawn arriving ditahan tak terlihat saat kamera di lobi',
  spawnTest.found && spawnTest.before.visible === false && spawnTest.before.spawnHold === true,
  JSON.stringify(spawnTest.before));
check('spawn tertahan tidak bergerak/pop selama kamera mengawasi',
  !!spawnTest.still && spawnTest.still.visible === false
  && spawnTest.still.x === spawnTest.before.x && spawnTest.still.z === spawnTest.before.z,
  JSON.stringify(spawnTest.still));
check('spawn dilepas + jalan setelah kamera menjauh',
  !!spawnTest.released && (spawnTest.released.gone || spawnTest.released.visible === true),
  JSON.stringify(spawnTest.released));
check('tidak ada spawn/despawn dekat gerbang', spawnTest.nearGate === 0, 'nearGate=' + spawnTest.nearGate);

// ---------- 6. Yield merge parkir berkelanjutan ----------
const park = await page.evaluate(() => {
  let minGap = Infinity, maxYield = 0, sawYielding = false, phases = new Set();
  let exitDone0 = window.__parkingAudit().events.filter(e => e.type === 'park-exit-done').length;
  for (let i = 0; i < 1400; i++) {   // 700 dtk sim
    window.__stepSim(0.5);
    const pk = window.__parkingAudit();
    phases.add(pk.phase);
    if (pk.yielding) sawYielding = true;
    if (pk.yieldTime > maxYield) maxYield = pk.yieldTime;
    if (pk.minMergeGap != null && pk.minMergeGap < minGap) minGap = pk.minMergeGap;
  }
  const pk = window.__parkingAudit();
  return { minMergeGap: Math.round(minGap * 10) / 10, maxYieldTime: maxYield, sawYielding,
    phases: [...phases],
    exitDone: pk.events.filter(e => e.type === 'park-exit-done').length - exitDone0,
    enterStart: pk.events.filter(e => e.type === 'park-enter-start').length };
});
check('siklus parkir keluar selesai (merge kembali ke ring)', park.exitDone >= 1, JSON.stringify(park));
check('gap minimum mobil merge ke kendaraan lain > 4,2', park.minMergeGap > 4.2,
  `minMergeGap=${park.minMergeGap} yieldTerlama=${park.maxYieldTime}s sawYielding=${park.sawYielding}`);
// Skenario paksa deterministik: kendaraan ring ditaruh 55 di belakang titik
// merge tepat saat mobil mulai keluar slot (lolos cek awal <42, tapi tiba di
// merge selama manuver) -> mobil WAJIB yield di mulut entrance.
const forced = await page.evaluate(() => {
  let pk = window.__parkingAudit();
  for (let i = 0; i < 900 && pk.phase !== 'parked'; i++) { window.__stepSim(0.5); pk = window.__parkingAudit(); }
  if (pk.phase !== 'parked') return { ok: false, phase: pk.phase };
  const mergeP = pk.mergeP;
  const other = window.__trafficRef.find(v => v.dir > 0 && v.id !== pk.car && !v.parkPhase);
  const exit0 = pk.events.filter(e => e.type === 'park-exit-done').length;
  for (let i = 0; i < 400 && pk.phase === 'parked'; i++) {
    other.p = mergeP - 55; other.speed = 13.5; other.state = 'cruise'; other.halte = null;
    window.__stepSim(0.5); pk = window.__parkingAudit();
  }
  let maxYield = 0, sawYielding = false, minGap = Infinity;
  for (let i = 0; i < 300; i++) {
    window.__stepSim(0.5); pk = window.__parkingAudit();
    if (pk.yielding) sawYielding = true;
    maxYield = Math.max(maxYield, pk.yieldTime);
    if (pk.minMergeGap != null) minGap = Math.min(minGap, pk.minMergeGap);
    if (pk.events.filter(e => e.type === 'park-exit-done').length > exit0) break;
  }
  return { ok: true, sawYielding, maxYield, minGap: Math.round(minGap * 10) / 10,
    exitDone: pk.events.filter(e => e.type === 'park-exit-done').length - exit0, phase: pk.phase };
});
check('yield merge terpicu pada skenario paksa kendaraan tiba di tengah manuver',
  forced.ok && forced.sawYielding && forced.maxYield > 0.3, JSON.stringify(forced));
check('merge paksa selesai aman (gap > 4,2)', forced.exitDone >= 1 && forced.minGap > 4.2,
  JSON.stringify(forced));

console.log('pageerrors', errors);
await browser.close();
const fail = results.filter(r => !r.ok);
console.log(fail.length ? 'FAIL ' + fail.map(f => f.name).join(' | ') : 'AUDIT SISA PASS (' + results.length + ' checks)');
process.exit(fail.length || errors.length ? 1 : 0);
