// Audit slice 9: redesain akses parkiran (entrance 2 lajur, pulau palang).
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
await page.goto('file://' + resolve('dist/index.html'));
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await page.evaluate(() => { window.__freeze(); window.__setTimeMode('siang', true); });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function shot(file) { await wait(900); await page.screenshot({ path: 'docs/screenshots/' + file }); console.log('saved', file); }

// screenshot parkiran 2 sudut: sudut lama (pembanding) + dekat mulut entrance
await page.evaluate(() => {
  document.querySelectorAll('.hud-title,.hud-status,.rail,.agent-panel,.toolbar,.hint,.mobile-nav')
    .forEach(el => { el.style.display = 'none'; });
  window.__camTo([96, 20, 52], [62, 1, 25], 50);
});
await shot('23-parkiran-palang.png');
await page.evaluate(() => window.__camTo([101, 15, 49], [73, 0.8, 25], 46));
await shot('26-parkiran-mulut.png');
await page.evaluate(() => window.__camTo([73, 46, 58], [73, 0, 25], 46));
await shot('27-parkiran-atas.png');
// gerbang: majukan sim sampai ada penumpang melintas dekat gerbang (-8,25)
const gateMoment = await page.evaluate(() => {
  for (let i = 0; i < 800; i++) {
    window.__stepSim(0.25);
    const near = window.__peopleAudit().positions
      .filter(p => Math.hypot(p.x + 8, p.z - 25) < 7);
    if (near.length) return { steps: i, near };
  }
  return null;
});
console.log('gate moment:', JSON.stringify(gateMoment));
await page.evaluate(() => window.__camTo([24, 17, 60], [-8, 2, 20], 48));
await shot('28-gerbang-orang.png');

// traffic + parkir 320 detik simulasi: siklus masuk/palang/keluar harus lengkap
const m = await page.evaluate(() => {
  let minGap = 999, stoppedOutside = 0, barrierMax = 0, phases = new Set();
  let maxJump = 0; const lastPos = new Map();
  for (let i = 0; i < 1280; i++) {
    const a = window.__stepSim(0.25);
    // kontinuitas posisi orang: tidak boleh ada lompatan/teleport
    for (const p of window.__peopleAudit().positions) {
      const prev = lastPos.get(p.id);
      if (prev) maxJump = Math.max(maxJump, Math.hypot(p.x - prev[0], p.z - prev[1]));
      lastPos.set(p.id, [p.x, p.z]);
    }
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
  const people = window.__peopleAudit();
  return { minGap: Math.round(minGap * 10) / 10, stoppedOutside, barrierMax,
           peopleNearGate: people.nearGate, peopleEvents: people.events.length,
           maxPersonJumpPerQuarterSec: Math.round(maxJump * 100) / 100,
           phases: [...phases], haltes: a.haltes,
           parkEvents: window.__parkingAudit().events,
           busArrivals: a.events.filter(e => e.type === 'bus-arrive').length,
           boarding: a.events.filter(e => e.type === 'boarding-complete').length };
});
console.log('traffic+parking:', JSON.stringify(m, null, 1));
await browser.close();
const fail = [];
if (!gateMoment) fail.push('tidak ada penumpang melintas dekat gerbang');
if (!(m.minGap > 0)) fail.push('minGap ' + m.minGap);
if (m.stoppedOutside !== 0) fail.push('bus berhenti di luar halte ' + m.stoppedOutside);
if (!(m.barrierMax > 0.9)) fail.push('palang tidak membuka penuh ' + m.barrierMax);
if (!(m.maxPersonJumpPerQuarterSec <= 3)) fail.push('lompatan orang ' + m.maxPersonJumpPerQuarterSec);
if (m.phases.length < 3) fail.push('fase parkir ' + m.phases.join(','));
if (!(m.busArrivals > 0)) fail.push('tidak ada bus tiba');
if (!(m.boarding > 0)) fail.push('tidak ada boarding selesai');
if (errors.length) fail.push('pageerrors');
console.log(fail.length ? 'FAIL ' + fail.join(', ') : 'AUDIT SLICE9 PASS');
process.exit(fail.length ? 1 : 0);
