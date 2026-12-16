// Audit slice 8: taman belakang lebar, akses parkir+palang, lift kaca.
// Jalankan setelah `npm run build`.
import puppeteer from 'puppeteer';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
mkdirSync('docs/screenshots', { recursive: true });
const browser = await puppeteer.launch({ headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000 });
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
const plans = {};
await page.goto('file://' + resolve('dist/index.html'));
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await page.evaluate(() => { window.__freeze(); window.__setTimeMode('siang', true); });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function shot(file) { await wait(900); await page.screenshot({ path: 'docs/screenshots/' + file }); console.log('saved', file); }

// rencana rute lift melewati lantai antara
for (const [a, b] of [['l1', 'l3'], ['l4', 'l1'], ['semua', 'l4']]) {
  const plan = await page.evaluate(([x, y]) => window.__planRoute(x, y), [a, b]);
  plans[a + '->' + b] = plan;
  console.log(`plan ${a}->${b} floorsPassed:`, JSON.stringify(plan.floorsPassed));
}
// traffic + parkir 320 detik simulasi
const m = await page.evaluate(() => {
  let minGap = 999, stoppedOutside = 0, barrierMax = 0, phases = new Set();
  for (let i = 0; i < 640; i++) {
    const a = window.__stepSim(0.5);
    const pk = window.__parkingAudit();
    phases.add(pk.phase); barrierMax = Math.max(barrierMax, pk.barrier);
    for (const v of a.vehicles) {
      if (v.gap != null && v.gap < minGap) minGap = v.gap;
      if (v.bus && v.state === 'dwell') {
        const stopP = v.dir > 0 ? 38 : 240.25;
        if (Math.abs(v.p - stopP) > 0.2) stoppedOutside++;
      }
    }
  }
  const a = window.__trafficAudit();
  return { minGap: Math.round(minGap * 10) / 10, stoppedOutside, barrierMax,
           phases: [...phases], haltes: a.haltes,
           parkEvents: window.__parkingAudit().events,
           busArrivals: a.events.filter(e => e.type === 'bus-arrive').length,
           boarding: a.events.filter(e => e.type === 'boarding-complete').length };
});
console.log('traffic+parking:', JSON.stringify(m, null, 1));
// screenshot: semua, taman lebar, parkiran+palang, lift luar, lift dalam
await page.evaluate(() => window.__setView('semua', true));
await shot('01-semua.png');
await page.evaluate(() => window.__setView('taman', true));
await shot('14-taman.png');
await page.evaluate(() => {
  document.querySelectorAll('.hud-title,.hud-status,.rail,.agent-panel,.toolbar,.hint,.mobile-nav')
    .forEach(el => { el.style.display = 'none'; });
  window.__camTo([96, 20, 52], [62, 1, 25], 50);
});
await shot('23-parkiran-palang.png');
await page.evaluate(() => window.__camTo([52, 16, 14], [18, 12, -13], 50));
await shot('24-lift-luar.png');
await page.evaluate(() => {
  window.__liftSet(1, 1);
  window.__flyTo([19.5, 9.85, -13.1], [48, 9.4, -13.1], 62);
});
await shot('25-lift-dalam.png');
// journey lift nyata L1 -> L3 disampel (animSpeed dipercepat untuk audit)
await page.evaluate(() => {
  document.querySelectorAll('.hud-title,.hud-status,.rail,.agent-panel,.toolbar,.hint,.mobile-nav')
    .forEach(el => { el.style.display = ''; });
  window.__liftSet(0, 0);
  window.__setAnimSpeed(30);
  window.__setView('l1', true);
  window.__setView('l3');
});
const samples = [];
for (let i = 0; i < 600; i++) {
  const st = await page.evaluate(() => ({ flying: window.__isFlying(), cam: window.__cam(), lift: window.__liftAudit() }));
  samples.push(st);
  if (!st.flying && i > 2) break;
  await wait(150);
}
const inCabin = samples.filter(x => x.cam.pos[0] > 15);
const atL2 = inCabin.filter(x => x.cam.pos[1] > 7 && x.cam.pos[1] < 14.5);
console.log('journey L1->L3 samples:', samples.length, 'inCabin:', inCabin.length,
  'atL2HeightInCabin:', atL2.length,
  'finalLift:', JSON.stringify(samples[samples.length - 1].lift),
  'finalCam:', JSON.stringify(samples[samples.length - 1].cam.pos.map(n => Math.round(n * 10) / 10)));
const pov = await page.evaluate(() => ({
  l1l3: window.__povMetrics('l1', 'l3'), semuaL1: window.__povMetrics('semua', 'l1') }));
console.log('pov metrics:', JSON.stringify(pov));
await browser.close();
const fail = [];
if (JSON.stringify(plans['l1->l3'].floorsPassed) !== '[1,2,3]') fail.push('plan l1->l3');
if (JSON.stringify(plans['l4->l1'].floorsPassed) !== '[1,2,3,4]') fail.push('plan l4->l1');
if (!(m.minGap > 0)) fail.push('minGap ' + m.minGap);
if (m.stoppedOutside !== 0) fail.push('bus berhenti di luar halte ' + m.stoppedOutside);
if (!(m.barrierMax > 0.9)) fail.push('palang tidak membuka penuh ' + m.barrierMax);
if (!(m.busArrivals > 0)) fail.push('tidak ada bus tiba');
if (!(m.boarding > 0)) fail.push('tidak ada boarding selesai');
if (!inCabin.length) fail.push('kamera tidak pernah di kabin');
if (!atL2.length) fail.push('kabin tidak melewati ketinggian L2');
if (pov.l1l3.angMax > 100 || pov.semuaL1.angMax > 100) fail.push('pov angMax');
if (errors.length) fail.push('pageerrors');
console.log(fail.length ? 'FAIL ' + fail.join(', ') : 'AUDIT SLICE8 PASS');
process.exit(fail.length ? 1 : 0);
