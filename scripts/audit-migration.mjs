// Audit parity migrasi React+TS: metrik POV, rute lift, traffic/penumpang,
// idle-only, status API, perf census, screenshot kunci. Setelah build.
import puppeteer from 'puppeteer';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
mkdirSync('docs/screenshots', { recursive: true });
const browser = await puppeteer.launch({ headless: true, protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000 });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('file://' + resolve('dist/index.html'),
  { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function shot(file) { await wait(700); await page.screenshot({ path: 'docs/screenshots/' + file }); console.log('saved', file); }

const checks = await page.evaluate(() => {
  const out = {};
  out.planL1L3 = window.__planRoute('l1', 'l3').floorsPassed;
  out.planL4L1 = window.__planRoute('l4', 'l1').floorsPassed;
  out.pov = window.__povMetrics('l1', 'l3');
  out.perf = window.__perfStats();
  // status API + demo label
  window.livingWorld.setAgentStatus('research', 'working', '[DEMO] parity');
  out.team = window.livingWorld.getTeamStatus().find(a => a.key === 'research');
  window.livingWorld.setTeamStatus(window.livingWorld.agents.map(a => ({ key: a.key, status: 'idle', task: '' })));
  return out;
});
console.log('plan L1->L3', checks.planL1L3, 'L4->L1', checks.planL4L1);
console.log('pov', JSON.stringify(checks.pov));
console.log('perf', JSON.stringify(checks.perf));
console.log('status research', JSON.stringify(checks.team));

// traffic + penumpang: majukan simulasi deterministik
const traffic = await page.evaluate(() => window.__stepSim(180));
console.log('traffic vehicles', traffic.vehicles.length,
  'haltes', JSON.stringify(traffic.haltes.map(h => ({ q: h.queue, p: h.passengers }))));
const people = await page.evaluate(() => window.__peopleAudit());
const nearGate = people.events.filter(e => Math.hypot(e.x + 8, e.z - 25) < 12).length;
console.log('people events', people.events.length, 'spawn/despawn dekat gerbang', nearGate);

// idle-only: majukan outdoor, lalu paksa semua working -> tidak ada di luar
await page.evaluate(() => window.__stepOutdoor(120));
const outdoor = await page.evaluate(() => window.__outdoorAudit());
console.log('outdoor outside', outdoor.outside, 'violations', outdoor.violations);
await page.evaluate(() => {
  window.livingWorld.setTeamStatus(window.livingWorld.agents.map(a => ({ key: a.key, status: 'working', task: '[DEMO] recall' })));
  window.__stepOutdoor(30);
});
const recalled = await page.evaluate(() => window.__outdoorAudit());
console.log('setelah semua working outside', recalled.outside, 'violations', recalled.violations);
await page.evaluate(() => window.livingWorld.setTeamStatus(
  window.livingWorld.agents.map(a => ({ key: a.key, status: 'idle', task: '' }))));

// screenshot kunci: taman, malam, pipeline panel, mobile
await page.evaluate(() => { window.__freeze(); window.__setTimeMode('siang', true); window.__setView('taman', true); });
await shot('37-migrasi-taman.png');
await page.evaluate(() => { window.__setTimeMode('malam', true); window.__setView('semua', true); });
await shot('38-migrasi-malam.png');
await page.evaluate(() => { window.__setTimeMode('siang', true); window.__openSheet('pipeline'); });
await shot('39-migrasi-pipeline.png');
await page.evaluate(() => window.__openSheet(null));
await page.setViewport({ width: 390, height: 844 });
await page.evaluate(() => window.__setView('semua', true));
await shot('40-migrasi-mobile.png');

console.log('pageerrors', errors);
await browser.close();
const fail = [];
if (JSON.stringify(checks.planL1L3) !== '[1,2,3]') fail.push('planL1L3');
if (checks.pov.angMax > 70) fail.push('pov angMax');
if (checks.perf.meshes > 1400) fail.push('perf meshes');
if (nearGate > 0) fail.push('gate spawn');
if (outdoor.violations.length) fail.push('outdoor violations');
if (recalled.outside !== 0) fail.push('recall');
if (errors.length) fail.push('pageerrors');
console.log(fail.length ? 'FAIL ' + fail.join(',') : 'AUDIT MIGRASI PASS');
process.exit(fail.length ? 1 : 0);
