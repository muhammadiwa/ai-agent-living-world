// Audit terarah slice 4: timing bus berhenti/penumpang + screenshot halte,
// regresi Semua & L1. Jalankan setelah `npm run build`.
import puppeteer from 'puppeteer';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

mkdirSync('docs/screenshots', { recursive: true });
const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
page.on('console', m => console.log('[console]', m.type(), m.text()));
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.goto('file://' + resolve('dist/index.html'));
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await page.evaluate(() => window.__freeze());
const wait = ms => new Promise(r => setTimeout(r, ms));
async function shot(file) {
  await wait(900);
  await page.screenshot({ path: 'docs/screenshots/' + file });
  console.log('saved', file);
}
// momen bus berhenti di halte gerbang: tiba ~5.1 dtk, potret di tengah dwell
// (pintu terbuka, penumpang naik/turun, mobil mengantri di belakang)
await page.evaluate(() => {
  window.__stepSim(7.4);
  window.__setView('halte', true);
});
await shot('11-halte-bus.png');
const moment = await page.evaluate(() => window.__trafficAudit());
console.log('momen halte t=' + moment.simTime,
  JSON.stringify(moment.vehicles.map(v => [v.bus ? 'B' : 'C', v.dir, v.p, v.speed, v.state, v.door])),
  JSON.stringify(moment.haltes));
// regresi eksterior + interior L1
await page.evaluate(() => window.__setView('semua', true));
await shot('01-semua.png');
await page.evaluate(() => window.__setView('l1', true));
await shot('05-l1-interior.png');
// timing 150 detik simulasi, disampel tiap 0.5 dtk di dalam halaman
const m = await page.evaluate(() => {
  let minGap = 999, stoppedOutside = 0, carQueued = false;
  for (let i = 0; i < 300; i++) {
    const a = window.__stepSim(0.5);
    for (const v of a.vehicles) {
      if (v.gap != null && v.gap < minGap) minGap = v.gap;
      if (v.bus && v.state === 'dwell') {
        const stopP = v.dir > 0 ? 38 : 240.25;
        if (Math.abs(v.p - stopP) > 0.2) stoppedOutside++;
      }
      if (!v.bus && v.speed < 0.5 && v.gap != null && v.gap < 12 &&
          a.vehicles.some(b => b.bus && b.state === 'dwell' && b.dir === v.dir))
        carQueued = true;
    }
  }
  window.__stepSim(15);   // beri waktu antrian terakhir terisi penuh
  const a = window.__trafficAudit();
  // pasangkan event per halte: arrive -> boarding/alighting-clear/refill/depart
  const rows = [];
  for (const h of ['HALTE GERBANG UTAMA', 'HALTE TAMAN BELAKANG']) {
    const ev = a.events.filter(e => e.halte === h);
    for (let i = 0; i < ev.length; i++) {
      if (ev[i].type !== 'bus-arrive') continue;
      const t0 = ev[i].t;
      const find = type => {
        const e = ev.slice(i + 1).find(x => x.type === type && x.t > t0 && x.t < t0 + 40);
        return e ? Math.round((e.t - t0) * 100) / 100 : null;
      };
      const nextArrive = ev.slice(i + 1).find(x => x.type === 'bus-arrive');
      rows.push({
        halte: h, arrive: t0, boarding: find('boarding-complete'),
        clearRoad: find('alighting-clear-road'), depart: find('bus-depart'),
        refill: find('queue-refilled'),
        nextArriveIn: nextArrive ? Math.round((nextArrive.t - t0) * 100) / 100 : null,
      });
    }
  }
  return { simTime: a.simTime, minGap: Math.round(minGap * 10) / 10,
           stoppedOutside, carQueued, rows, haltes: a.haltes };
});
console.log('simTime', m.simTime, 'minGap', m.minGap,
  'stoppedOutsideHalte', m.stoppedOutside, 'carQueuedBehindBus', m.carQueued);
for (const r of m.rows.slice(0, 8)) console.log(JSON.stringify(r));
const full = m.rows.filter(r => r.depart != null && r.nextArriveIn != null);
const checks = [
  ['dwell 4-6 dtk', full.every(r => r.depart >= 4 && r.depart <= 6.05)],
  ['boarding selesai sebelum pintu menutup (5.0)', full.every(r => r.boarding != null && r.boarding < 5.0)],
  ['penumpang turun keluar jalan sebelum bus berangkat', full.every(r => r.clearRoad != null && r.clearRoad <= r.depart)],
  ['antrian terisi lagi sebelum bus berikutnya', full.every(r => r.refill != null && r.refill < r.nextArriveIn)],
  ['bus hanya berhenti di halte', m.stoppedOutside === 0],
  ['tidak ada kendaraan menembus (minGap>1.5)', m.minGap > 1.5],
  ['mobil mengantri di belakang bus berhenti', m.carQueued],
  ['antrian akhir 2 per halte', m.haltes.every(h => h.queue === 2)],
];
let ok = true;
for (const [name, pass] of checks) { console.log(pass ? 'PASS' : 'FAIL', name); ok = ok && pass; }
console.log('haltes akhir:', JSON.stringify(m.haltes));
await browser.close();
if (errors.length) { console.log('FAIL pageerrors', errors); ok = false; }
process.exit(ok ? 0 : 1);
