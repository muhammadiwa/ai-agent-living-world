// Audit POV: metrik deterministik mesin POV + interrupt + screenshot
import puppeteer from 'puppeteer';
import { resolve } from 'node:path';
const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1100, height: 700, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
let fail = 0;
await page.goto('file://' + resolve('dist/index.html'));
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await page.evaluate(() => window.__freeze());
const wait = ms => new Promise(r => setTimeout(r, ms));

for (const [a, b] of [['semua', 'l1'], ['l1', 'l3'], ['l4', 'semua'], ['l1', 'l4']]) {
  const m = await page.evaluate((x, y) => window.__povMetrics(x, y), a, b);
  console.log(`${a}->${b}: dur=${m.dur}s len=${m.len} speed p50=${m.speedP50} p95=${m.speedP95} max=${m.speedMax} ` +
    `jerk p95=${m.jerkP95} max=${m.jerkMax} angVel p95=${m.angP95} max=${m.angMax}deg/s eye=${m.eyeMin}..${m.eyeMax}`);
  if (m.angMax > 100) { console.log('  FAIL angVel snap'); fail++; }
}
const plan = await page.evaluate(() => window.__planRoute('l1', 'l3'));
console.log('plan L1->L3 floorsPassed:', JSON.stringify(plan.floorsPassed));
// interrupt mulus di tengah transisi
const intr = await page.evaluate(async () => {
  window.__setAnimSpeed(25);
  window.__setView('l1', true);
  window.__setView('l4');
  await new Promise(r => setTimeout(r, 1500));
  const mid = window.__cam().pos;
  window.__setView('semua');                       // klik saat transisi
  await new Promise(r => setTimeout(r, 5000));
  const after = window.__cam().pos;
  return { mid, after, flying: window.__isFlying() };
});
console.log('interrupt mid:', JSON.stringify(intr.mid.map(n => Math.round(n))),
  'setelah klik Semua:', JSON.stringify(intr.after.map(n => Math.round(n))),
  'bergerak:', Math.hypot(...intr.after.map((v, i) => v - intr.mid[i])).toFixed(1), 'flying:', intr.flying);
// screenshot regresi
await page.evaluate(() => { window.__setAnimSpeed(1); window.__setView('semua', true); });
await wait(700);
await page.screenshot({ path: 'docs/screenshots/20-pov-semua.png' });
await page.evaluate(() => window.__setView('l1', true));
await wait(700);
await page.screenshot({ path: 'docs/screenshots/21-pov-l1.png' });
await page.evaluate(() => {
  document.querySelectorAll('.panel,.agent-panel,.toolbar,.hint,.hud,.rail')
    .forEach(el => { el.style.display = 'none'; });
  window.__flyTo([17.2, 11.2, -11.4], [19.5, 11.6, -27], 60);
});
await wait(700);
await page.screenshot({ path: 'docs/screenshots/22-pov-tangga.png' });
console.log('screenshots 20-22 saved');
await browser.close();
if (JSON.stringify(plan.floorsPassed) !== '[1,2,3]') fail++;
if (intr.flying) fail++;
if (errors.length) fail++;
console.log(fail ? 'AUDIT POV FAIL (' + fail + ')' : 'AUDIT POV PASS');
process.exit(fail ? 1 : 0);
