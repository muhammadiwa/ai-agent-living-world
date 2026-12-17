// Audit menu: klik ASLI semua rel ikon/toolbar/panel desktop+mobile,
// screenshot tiap panel terbuka. Bukan lewat hook __openSheet.
import puppeteer from 'puppeteer';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
mkdirSync('docs/screenshots', { recursive: true });
const browser = await puppeteer.launch({ headless: true, protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
// abaikan gagal muat font eksternal di headless (fallback sistem terbukti rapi)
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const results = [];
function check(name, ok, extra = '') {
  results.push({ name, ok, extra });
  console.log((ok ? 'PASS' : 'FAIL'), name, extra);
}
async function visible(sel) {
  return page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return { found: false };
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const top = document.elementFromPoint(cx, cy);
    return {
      found: true, display: cs.display, visibility: cs.visibility, opacity: cs.opacity,
      rect: [r.left, r.top, r.width, r.height].map(Math.round),
      inViewport: r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth,
      fullyIn: r.top >= -2 && r.left >= -2 && r.bottom <= innerHeight + 2 && r.right <= innerWidth + 2,
      topIsSelf: !!(top && (top === el || el.contains(top))),
      topTag: top ? top.tagName + '.' + top.className : null,
    };
  }, sel);
}
async function shot(file) { await wait(450); await page.screenshot({ path: 'docs/screenshots/' + file }); console.log('saved', file); }

await page.setViewport({ width: 1600, height: 1000 });
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await page.evaluate(() => { window.__freeze(); window.__setTimeMode('siang', true); window.__setView('semua', true); });
await wait(600);
// hentikan render loop WebGL (frame terakhir tetap tampil): audit ini
// soal klik + layout HUD; tanpa ini screenshot SwiftShader ~60 dtk/panel
// dan audit timeout sebelum selesai. Scene dicakup audit-migration.
await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
await wait(300);

// HUD dasar terlihat
for (const [name, sel] of [['title', '.hud-title'], ['clock', '.hud-status'], ['rail', '.rail'], ['toolbar', '.toolbar'], ['hint', '.hint']]) {
  const v = await visible(sel);
  check('desktop ' + name + ' visible', v.found && v.display !== 'none' && v.fullyIn && v.topIsSelf, JSON.stringify(v));
}
await shot('45-menu-desktop.png');

// klik rel: pipeline / aktivitas / pengaturan / agent / gedung
for (const [key, sel, file] of [
  ['tugas', '.sheet.open .task-row', '46b-menu-tugas.png'],
  ['pipeline', '.sheet.dark.open', '46-menu-pipeline.png'],
  ['analitik', '.sheet.open .analytics-tiles', '66-menu-analitik.png'],
  ['aktivitas', '.sheet.open .log-list, .sheet.open .log-empty', '47-menu-aktivitas.png'],
  ['pengaturan', '.sheet.open select', '48-menu-pengaturan.png'],
]) {
  await page.click(`.rail button[data-rail="${key}"]`);
  await wait(500);
  const v = await visible(sel.split(',')[0].trim());
  check('rail ' + key + ' opens', v.found && v.display !== 'none' && v.inViewport, JSON.stringify(v));
  await shot(file);
  // tutup via tombol X
  await page.click('.sheet.open .sheet-close');
  await wait(350);
  const closed = await page.evaluate(() => !document.querySelector('.sheet.open'));
  check('rail ' + key + ' closes via X', closed);
}
// panel Tugas: 10 baris agent + form brief disabled (Integrasi Diperlukan)
await page.click('.rail button[data-rail="tugas"]'); await wait(500);
const tugas = await page.evaluate(() => ({
  rows: document.querySelectorAll('.sheet.open .task-row').length,
  briefDisabled: document.querySelector('#brief-input')?.disabled === true,
  note: document.querySelector('#brief-integ-note')?.textContent.includes('Integrasi Diperlukan'),
}));
check('tugas 10 baris + brief disabled berlabel integrasi',
  tugas.rows === 10 && tugas.briefDisabled && tugas.note, JSON.stringify(tugas));
// filter pencarian Tugas: cari nara -> 1 baris; reset -> 10 lagi
await page.type('#tugas-search', 'nara'); await wait(350);
const filtered = await page.evaluate(() =>
  document.querySelectorAll('.sheet.open .task-row').length);
check('filter tugas nara = 1 baris', filtered === 1, 'rows=' + filtered);
await page.evaluate(() => {
  const i = document.querySelector('#tugas-search');
  i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true }));
});
await page.click('.sheet.open .filter-reset'); await wait(350);
const unfiltered = await page.evaluate(() =>
  document.querySelectorAll('.sheet.open .task-row').length);
check('filter tugas reset = 10 baris', unfiltered === 10, 'rows=' + unfiltered);
await page.keyboard.press('Escape'); await wait(350);
// shortcut: 5 = Analitik, angka konsisten dgn status API, / fokus cari
await page.keyboard.press('5'); await wait(450);
const analytics = await page.evaluate(() => {
  window.livingWorld.setAgentStatus('qa', 'blocked', 'audit analitik');
  window.livingWorld.setAgentStatus('research', 'working', 'audit analitik');
  return new Promise((res) => setTimeout(() => res({
    open: !!document.querySelector('#sheet-analitik.open'),
    tiles: [...document.querySelectorAll('.analytics-num')]
      .map((e) => e.textContent),
    queue: document.querySelectorAll('#sheet-analitik .task-row').length,
    integ: document.querySelectorAll('.analytics-integ').length,
  }), 350));
});
check('shortcut 5 analitik + tile/queue konsisten',
  analytics.open && analytics.tiles[1] === '1' && analytics.tiles[2] === '1'
  && analytics.queue === 1 && analytics.integ === 6,
  JSON.stringify(analytics));
await page.evaluate(() => {
  window.livingWorld.setAgentStatus('qa', 'idle', '');
  window.livingWorld.setAgentStatus('research', 'idle', '');
});
await page.keyboard.press('/'); await wait(450);
const slash = await page.evaluate(() => ({
  tugas: !!document.querySelector('#sheet-tugas.open'),
  focused: document.activeElement?.id === 'tugas-search',
}));
check('shortcut / buka tugas + fokus cari', slash.tugas && slash.focused,
  JSON.stringify(slash));
await page.keyboard.press('Escape'); await wait(350);
// pengaturan: ubah kualitas + waktu lewat select asli
await page.click('.rail button[data-rail="pengaturan"]'); await wait(400);
const selects = await page.$$('.sheet.open select');
check('settings 2 select', selects.length === 2, 'n=' + selects.length);
if (selects.length === 2) {
  await selects[0].select('1'); await wait(300);
  await selects[1].select('malam'); await wait(600);
  const tm = await page.evaluate(() => document.querySelectorAll('.sheet.open select')[1].value);
  check('settings time mode malam', tm === 'malam', tm);
  await selects[1].select('siang'); await wait(400);
  await selects[0].select('auto'); await wait(300);
}
await page.keyboard.press('Escape'); await wait(350);
check('escape closes sheet', await page.evaluate(() => !document.querySelector('.sheet.open')));

// agent panel buka/tutup/lipat/demo/reset/klik nama
await page.click('.rail button[data-rail="agent"]'); await wait(500);
let v = await visible('.agent-panel');
const rows = await page.evaluate(() => document.querySelectorAll('.agent-row').length);
check('agent panel opens 10 rows', v.display !== 'none' && rows === 10, JSON.stringify(v) + ' rows=' + rows);
await shot('49-menu-agent.png');
await page.click('#demo-status'); await wait(500);
const demo = await page.evaluate(() => [...document.querySelectorAll('.agent-task')].some(e => e.textContent.includes('[DEMO]')));
check('demo status labelled', demo);
await page.click('#reset-status'); await wait(500);
const reset = await page.evaluate(() => [...document.querySelectorAll('.agent-status')].every(e => e.textContent === 'Idle'));
check('reset idle', reset);
await page.click('#panel-toggle'); await wait(350);
check('panel collapse', await page.evaluate(() => document.querySelector('.agent-panel').classList.contains('collapsed')));
await page.click('#panel-toggle'); await wait(350);
check('panel expand', await page.evaluate(() => !document.querySelector('.agent-panel').classList.contains('collapsed')));
await page.click('.rail button[data-rail="agent"]'); await wait(400);
check('agent panel closes', (await visible('.agent-panel')).display === 'none');

// toolbar preset: klik beberapa (freeze agar tidak jalan lama), cek active
for (const view of ['gedung', 'cafe', 'futsal', 'halte', 'taman', 'l1', 'l2', 'l3', 'l4', 'semua']) {
  await page.evaluate(() => window.__freeze());
  await page.click(`.toolbar button[data-view="${view}"]`);
  await wait(250);
  const active = await page.evaluate(() => document.querySelector('.toolbar button.active')?.dataset.view);
  check('toolbar ' + view + ' active', active === view, 'active=' + active);
}
// di L1 panel agent otomatis tampil; klik nama fokus
await page.evaluate(() => { window.__freeze(); window.__setView('l1', true); });
await wait(600);
v = await visible('.agent-panel');
check('L1 agent panel auto', v.display !== 'none', JSON.stringify(v));
await page.click('.agent-row[data-agent="scriptwriter"]'); await wait(400);
check('click agent name no error', errors.length === 0, errors.join(';'));
// rail gedung
await page.click('.rail button[data-rail="gedung"]'); await wait(300);
check('rail gedung view', await page.evaluate(() => document.querySelector('.toolbar button.active')?.dataset.view) === 'gedung');

// viewport kecil panel artifact
await page.setViewport({ width: 820, height: 560 });
await page.evaluate(() => { window.__freeze(); window.__setView('semua', true); });
await wait(600);
for (const [name, sel] of [['title', '.hud-title'], ['rail', '.rail'], ['toolbar', '.toolbar']]) {
  const vv = await visible(sel);
  check('small ' + name + ' visible', vv.display !== 'none' && vv.fullyIn && vv.topIsSelf, JSON.stringify(vv));
}
await shot('50-menu-small.png');

// mobile
await page.setViewport({ width: 390, height: 844 });
await page.evaluate(() => { window.__freeze(); window.__setView('semua', true); });
await wait(600);
v = await visible('.mobile-nav');
check('mobile nav visible', v.display !== 'none' && v.fullyIn, JSON.stringify(v));
check('mobile rail hidden', (await visible('.rail')).display === 'none');
await shot('51-menu-mobile.png');
for (const [key, sel, file] of [
  ['tugas', '.sheet.open', '52b-menu-mobile-tugas.png'],
  ['pipeline', '.sheet.dark.open', '52-menu-mobile-pipeline.png'],
  ['analitik', '.sheet.open', '66-menu-mobile-analitik.png'],
  ['aktivitas', '.sheet.open', '53-menu-mobile-aktivitas.png'],
  ['pengaturan', '.sheet.open', '54-menu-mobile-pengaturan.png'],
  ['agent', '.agent-panel', '55-menu-mobile-agent.png'],
]) {
  await page.click(`.mobile-nav button[data-rail="${key}"]`);
  await wait(500);
  const vv = await visible(sel);
  check('mobile ' + key + ' opens', vv.found && vv.display !== 'none' && vv.inViewport, JSON.stringify(vv));
  await shot(file);
  if (key === 'agent') { await page.click('.mobile-nav button[data-rail="agent"]'); }
  else { await page.click('.sheet.open .sheet-close'); }
  await wait(350);
}
await page.click('.mobile-nav button[data-rail="gedung"]'); await wait(300);
check('mobile gedung', await page.evaluate(() => document.querySelector('.toolbar button.active')?.dataset.view) === 'gedung');

console.log('pageerrors', errors);
await browser.close();
const fail = results.filter(r => !r.ok);
console.log(fail.length ? 'FAIL ' + fail.map(f => f.name).join(' | ') : 'AUDIT MENU PASS (' + results.length + ' checks)');
process.exit(fail.length || errors.length ? 1 : 0);
