// Audit POV jalan manusiawi: gait bob/sway/roll, angular cap, rute lift
// tetap lewat pintu, FOV jalan, screenshot plaza/masuk gedung/lobi lift.
import puppeteer from 'puppeteer';
import { resolve } from 'node:path';
const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 560, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.goto('file://' + resolve('dist/index.html'));
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
const wait = ms => new Promise(r => setTimeout(r, ms));
let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); if (!ok) fail++; };

// metrik deterministik rute jalan di dalam gedung + masuk dari luar
for (const [a, b] of [['semua', 'l1'], ['l1', 'l3'], ['l4', 'semua']]) {
  const m = await page.evaluate((x, y) => window.__povMetrics(x, y), a, b);
  console.log(`${a}->${b}: dur=${m.dur}s angMax=${m.angMax}deg/s jerkP95=${m.jerkP95} ` +
    `bobP2P=${m.bobP2P} swayP2P=${m.swayP2P} rollMax=${m.rollMaxDeg}deg walkFrac=${m.walkFrac} eye=${m.eyeMin}..${m.eyeMax}`);
  check(`${a}->${b} angular cap`, m.angMax <= 75, `(${m.angMax})`);
}
const walk = await page.evaluate(() => window.__povMetrics('l1', 'l3'));
check('gait bob terasa tapi halus', walk.bobP2P > 0.05 && walk.bobP2P < 0.25, `(${walk.bobP2P})`);
check('gait sway ada', walk.swayP2P > 0.04 && walk.swayP2P < 0.2, `(${walk.swayP2P})`);
check('roll kecil anti-mual', walk.rollMaxDeg > 0.2 && walk.rollMaxDeg < 1.5, `(${walk.rollMaxDeg})`);

// journey lift nyata L1->L3 disampel: lewat bidang pintu x=16 di z~-13.1,
// FOV jalan ~68-72, berakhir di L3
const journey = await page.evaluate(async () => {
  window.__setAnimSpeed(16);
  window.__setView('l1', true);
  window.__setView('l3');
  const samples = [];
  const t0 = performance.now();
  while (window.__isFlying() && performance.now() - t0 < 150000) {
    const c = window.__cam();
    samples.push({ p: c.pos, fov: c.fov });
    await new Promise(r => setTimeout(r, 60));
  }
  window.__setAnimSpeed(1);
  return { samples, end: window.__cam() };
});
const cross = journey.samples.filter(s => Math.abs(s.p[0] - 16) < 1.2 && Math.abs(s.p[2] + 13.1) < 2.2);
const fovs = journey.samples.map(s => s.fov);
console.log(`journey samples=${journey.samples.length} doorCrossSamples=${cross.length} ` +
  `fov=${Math.min(...fovs).toFixed(0)}..${Math.max(...fovs).toFixed(0)} end=${JSON.stringify(journey.end.pos.map(n => +n.toFixed(1)))}`);
check('journey lewat pintu lift', cross.length >= 2);
check('berakhir di L3', Math.abs(journey.end.pos[1] - (14 + 2.85)) < 1.5);
check('FOV jalan manusiawi', Math.max(...fovs) >= 68 && Math.max(...fovs) <= 74, `(${Math.max(...fovs).toFixed(1)})`);

// screenshot POV setinggi mata orang jalan (FOV 68)
await page.evaluate(() => {
  document.querySelectorAll('.panel,.agent-panel,.toolbar,.hint,.hud,.rail,.mobile-nav')
    .forEach(el => { el.style.display = 'none'; });
  window.__camTo([-8, 2.85, 16], [-8, 3.4, -10], 68);       // jalan di plaza ke pintu
});
await wait(800);
await page.screenshot({ path: 'docs/screenshots/33-pov-jalan-plaza.png' });
await page.evaluate(() => window.__flyTo([-2, 2.85, -9], [-14, 2.4, -30], 68));  // baru masuk gedung
await wait(800);
await page.screenshot({ path: 'docs/screenshots/34-pov-masuk-gedung.png' });
await page.evaluate(() => window.__flyTo([10.2, 2.85, -13.1], [20, 3.6, -13.1], 68)); // lobi lift
await wait(800);
await page.screenshot({ path: 'docs/screenshots/35-pov-lobi-lift.png' });
console.log('screenshots 33-35 saved, fail =', fail);
await browser.close();
if (errors.length) console.log('FAIL pageerrors', errors);
process.exit(fail || errors.length ? 1 : 0);
