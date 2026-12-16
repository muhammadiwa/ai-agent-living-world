// Audit pintu lift: POV tidak menembus dinding, pintu terlihat & sejajar.
// Jalankan setelah `npm run build`.
import puppeteer from 'puppeteer';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
mkdirSync('docs/screenshots', { recursive: true });
const browser = await puppeteer.launch({ headless: true,
  protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000 });
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.goto('file://' + resolve('dist/index.html'),
  { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.evaluate(() => {
  window.__freeze(); window.__setTimeMode('siang', true);
  document.querySelectorAll('.hud-title,.hud-status,.rail,.agent-panel,.toolbar,.hint,.mobile-nav')
    .forEach(el => { el.style.display = 'none'; });
});
async function shot(file) {
  await wait(900);
  await page.screenshot({ path: 'docs/screenshots/' + file });
  console.log('saved', file);
}
// 1) dari lobi menghadap pintu tertutup (frame + indikator + tombol panggil)
await page.evaluate(() => {
  window.__liftSet(0, 0);
  window.__flyTo([10.2, 2.85, -13.1], [24, 2.7, -13.1], 58);
});
await shot('29-lift-pintu-tertutup.png');
// 2) pintu shaft+kabin membuka
await page.evaluate(() => window.__liftSet(0, 0.55));
await shot('30-lift-pintu-membuka.png');
// 3) di dalam kabin L3 menghadap pintu keluar yang terbuka
await page.evaluate(() => {
  window.__liftSet(2, 1);
  window.__flyTo([19.5, 16.85, -13.1], [8, 16.55, -13.1], 58);
});
await shot('31-lift-dalam-kabin.png');
// 4) baru keluar di L3, menoleh ke pintu lift terbuka
await page.evaluate(() => window.__flyTo([10.2, 16.85, -13.1], [24, 16.55, -13.1], 58));
await shot('32-lift-keluar-l3.png');

// Verifikasi geometris journey nyata L1 -> L3: sampel posisi kamera +
// bukaan pintu; saat kamera di bidang dinding/pintu (x dunia 15.2..16.8)
// ia harus di tengah bukaan (|z+13.1| <= 1.3, kusen dalam di 1.37) dan
// pintu harus terbuka penuh (>0.95).
await page.evaluate(() => {
  window.__liftSet(0, 0);
  window.__setView('l1', true);
  window.__setAnimSpeed(6);
  window.__rec = [];
  window.__recIv = setInterval(() => {
    const c = window.__cam().pos, l = window.__liftAudit();
    window.__rec.push({ x: c[0], y: c[1], z: c[2], door: l.door, journey: l.journey });
  }, 40);
  window.__setView('l3');
});
for (let i = 0; i < 240; i++) {
  await wait(2000);
  const flying = await page.evaluate(() => window.__isFlying());
  if (!flying) break;
}
const geo = await page.evaluate(() => {
  clearInterval(window.__recIv);
  window.__setAnimSpeed(1);
  const rec = window.__rec;
  const inPlane = rec.filter(p => p.x > 15.2 && p.x < 16.8);
  const maxDz = inPlane.length ? Math.max(...inPlane.map(p => Math.abs(p.z + 13.1))) : null;
  const minDoorInPlane = inPlane.length ? Math.min(...inPlane.map(p => p.door)) : null;
  const crossings = [];
  for (let i = 1; i < rec.length; i++) {
    const a = rec[i - 1], b = rec[i];
    if ((a.x - 15.4) * (b.x - 15.4) < 0) {
      const k = (15.4 - a.x) / (b.x - a.x);
      crossings.push({ z: +(a.z + (b.z - a.z) * k).toFixed(2),
                       y: +(a.y + (b.y - a.y) * k).toFixed(2),
                       door: +(a.door + (b.door - a.door) * k).toFixed(2) });
    }
  }
  return { samples: rec.length, inPlane: inPlane.length,
           maxDzInPlane: maxDz && +maxDz.toFixed(2),
           clearanceToJamb: maxDz && +(1.37 - maxDz).toFixed(2),
           minDoorInPlane: minDoorInPlane && +minDoorInPlane.toFixed(2),
           crossings,
           endCam: window.__cam().pos.map(n => +n.toFixed(1)),
           lift: window.__liftAudit() };
});
console.log('lift-door geometry:', JSON.stringify(geo, null, 1));
await browser.close();
const fail = [];
if (!geo.inPlane) fail.push('tidak ada sampel di bidang pintu');
if (geo.maxDzInPlane == null || geo.maxDzInPlane > 1.3) fail.push('maxDzInPlane ' + geo.maxDzInPlane);
if (geo.minDoorInPlane == null || geo.minDoorInPlane <= 0.95) fail.push('minDoorInPlane ' + geo.minDoorInPlane);
if (!geo.crossings.length) fail.push('tidak ada crossing bidang pintu');
for (const c of geo.crossings) {
  if (Math.abs(c.z + 13.1) > 1.3) fail.push('crossing z ' + c.z);
  if (c.door <= 0.95) fail.push('crossing door ' + c.door);
}
if (errors.length) fail.push('pageerrors');
console.log(fail.length ? 'FAIL ' + fail.join(', ') : 'AUDIT LIFT-DOOR PASS');
process.exit(fail.length ? 1 : 0);
