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
// font online tidak boleh menggantung audit headless: fallback sistem terbukti rapi
await page.setRequestInterception(true);
page.on('request', req => {
  if (req.url().startsWith('http')) req.abort().catch(() => {});
  else req.continue().catch(() => {});
});
page.on('console', m => console.log('[console]', m.type(), m.text()));
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.setDefaultNavigationTimeout(120000);
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', { timeout: 120000 });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function shot(file) {
  await wait(900);
  await page.screenshot({ path: 'docs/screenshots/' + file });
  console.log('saved', file);
}
// Semua siang (eksterior + taman belakang terlihat dari atas)
await page.evaluate(() => {
  window.__freeze();
  window.__setTimeMode('siang', true);
  window.__setView('semua', true);
});
await shot('01-semua.png');
// Taman belakang dari utara: kolam, gazebo, amphitheater, halte
await page.evaluate(() => window.__setView('taman', true));
await shot('14-taman.png');
// Semua malam: string lights, lampu kolam/jalan, jendela menyala
await page.evaluate(() => {
  window.__setTimeMode('malam', true);
  window.__setView('semua', true);
});
await shot('15-semua-malam.png');
// L1 regresi interior + panel agent (siang)
await page.evaluate(() => {
  window.__setTimeMode('siang', true);
  window.__setView('l1', true);
});
await shot('05-l1-interior.png');
// cek mode waktu + rute tangga + lalu lintas tidak regress
const checks = await page.evaluate(() => {
  const auto = window.__setTimeMode('auto', true);
  const plan = window.__planRoute('l1', 'l3');
  let minGap = 999;
  for (let i = 0; i < 120; i++) {
    const a = window.__stepSim(0.5);
    for (const v of a.vehicles) if (v.gap != null && v.gap < minGap) minGap = v.gap;
  }
  return {
    auto, state: window.__timeMode(),
    select: document.getElementById('time-select').value,
    toolbarTaman: !!document.querySelector('[data-view="taman"]'),
    floorsPassed: plan.floorsPassed,
    minGap: Math.round(minGap * 10) / 10,
    team: window.livingWorld.getTeamStatus().map(t => t.status),
  };
});
console.log('slice6 checks:', JSON.stringify(checks));
await browser.close();
const fail = [];
if (!['siang', 'senja', 'malam'].includes(checks.auto)) fail.push('auto ' + checks.auto);
if (checks.state.mode !== 'auto') fail.push('mode ' + checks.state.mode);
if (!checks.toolbarTaman) fail.push('toolbar taman tidak ada');
if (JSON.stringify(checks.floorsPassed) !== '[1,2,3]') fail.push('floorsPassed');
if (!(checks.minGap > 0)) fail.push('minGap ' + checks.minGap);
if (checks.team.length !== 10) fail.push('team ' + checks.team.length);
if (errors.length) fail.push('pageerrors');
console.log(fail.length ? 'FAIL ' + fail.join(', ') : 'AUDIT SLICE6 PASS');
process.exit(fail.length ? 1 : 0);
