// Audit performa: draw call, segitiga, mesh, lampu per view.
// Baseline sebelum optimasi (2026-12-15): 4.373 mesh, 6.749 call, 890.558 tri, 17 lampu.
import puppeteer from 'puppeteer';
import { resolve } from 'node:path';
const browser = await puppeteer.launch({ headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
page.setDefaultNavigationTimeout(120000);
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.evaluate(() => window.__setTimeMode('siang', true));
for (const view of ['semua', 'l1', 'l3', 'taman']) {
  await page.evaluate(v => window.__setView(v, true), view);
  await wait(1500);
  console.log(view, JSON.stringify(await page.evaluate(() => window.__perfStats())));
}
await browser.close();
