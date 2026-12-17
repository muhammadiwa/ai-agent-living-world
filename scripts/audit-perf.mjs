// Audit performa: draw call, segitiga, mesh, lampu per view.
// Baseline sebelum optimasi (2026-12-15): 4.373 mesh, 6.749 call, 890.558 tri, 17 lampu.
import puppeteer from 'puppeteer';
import { resolve } from 'node:path';
const browser = await puppeteer.launch({ headless: true, protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.setDefaultNavigationTimeout(120000);
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', { timeout: 300000 });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.evaluate(() => window.__setTimeMode('siang', true));
const stats = {};
for (const view of ['semua', 'l1', 'l3', 'taman']) {
  await page.evaluate(v => window.__setView(v, true), view);
  await wait(1500);
  stats[view] = await page.evaluate(() => window.__perfStats());
  console.log(view, JSON.stringify(stats[view]));
}
await browser.close();
// Batas regresi census 2026-12-16 malam (sopir+interior, awan/burung
// dinamis, segmen capsule/blob/rambut diturunkan): 1.338 mesh,
// 1.559 call view semua, 582.924 tri, 9 lampu.
const fail = [];
// batas mesh 1380: detail poles L4 (2026-12-17) menambah bucket material;
// draw call & segitiga tetap di bawah batas lama
if (stats.semua.meshes > 1380) fail.push('meshes ' + stats.semua.meshes);
if (stats.semua.calls > 1700) fail.push('calls ' + stats.semua.calls);
if (stats.semua.triangles > 650000) fail.push('triangles ' + stats.semua.triangles);
if (stats.semua.lights > 12) fail.push('lights ' + stats.semua.lights);
if (errors.length) fail.push('pageerrors');
console.log(fail.length ? 'FAIL ' + fail.join(', ') : 'AUDIT PERF PASS');
process.exit(fail.length ? 1 : 0);
