// Audit terarah slice 3: rute L1->L3 + screenshot tangga & L4 saja
import puppeteer from 'puppeteer';
import { resolve } from 'node:path';
const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
const plans = {};
await page.goto('file://' + resolve('dist/index.html'));
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await page.evaluate(() => window.__freeze());
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const [a, b] of [['l1', 'l3'], ['l4', 'l1'], ['semua', 'l4'], ['l2', 'l4']]) {
  const plan = await page.evaluate((x, y) => window.__planRoute(x, y), a, b);
  plans[a + '->' + b] = plan;
  console.log(`plan ${a}->${b} floorsPassed:`, JSON.stringify(plan.floorsPassed),
    'waypoints:', plan.waypoints.length);
}
await page.evaluate(() => {
  window.__setAnimSpeed(8);
  window.__setView('l1', true);
  window.__setView('l3');
});
const samples = [];
for (let i = 0; i < 160; i++) {
  const st = await page.evaluate(() => ({ flying: window.__isFlying(), cam: window.__cam() }));
  samples.push(st.cam.pos);
  if (!st.flying && i > 2) break;
  await wait(250);
}
const inTower = samples.filter(p => p[0] > 15 && p[0] < 24);
const atL2 = inTower.filter(p => p[1] > 7 && p[1] < 14.5);
console.log('route L1->L3 sampled:', samples.length, 'samples,', inTower.length,
  'in stair tower,', atL2.length, 'at L2 height in tower, final cam:',
  JSON.stringify(samples[samples.length - 1].map(n => Math.round(n * 10) / 10)));
await page.evaluate(() => {
  window.__setAnimSpeed(1);
  document.querySelectorAll('.panel,.agent-panel,.toolbar,.hint')
    .forEach(el => { el.style.display = 'none'; });
  window.__flyTo([17.2, 11.6, -11.4], [19.5, 12.2, -27], 60);
});
await wait(900);
await page.screenshot({ path: 'docs/screenshots/08-tangga.png' });
console.log('saved 08-tangga.png');
await page.evaluate(() => {
  document.querySelectorAll('.panel,.agent-panel,.toolbar,.hint')
    .forEach(el => { el.style.display = ''; });
  window.__setView('l4', true);
});
await wait(900);
await page.screenshot({ path: 'docs/screenshots/09-l4-interior.png' });
console.log('saved 09-l4-interior.png');
await browser.close();
const fail = [];
if (JSON.stringify(plans['l1->l3'].floorsPassed) !== '[1,2,3]') fail.push('plan l1->l3');
if (JSON.stringify(plans['l4->l1'].floorsPassed) !== '[1,2,3,4]') fail.push('plan l4->l1');
for (const [k, plan] of Object.entries(plans))
  if (!plan.waypoints.length) fail.push('waypoints kosong ' + k);
if (samples.length < 3) fail.push('sampel perjalanan terlalu sedikit');
if (errors.length) fail.push('pageerrors');
console.log(fail.length ? 'FAIL ' + fail.join(', ') : 'AUDIT SLICE3 PASS');
process.exit(fail.length ? 1 : 0);
