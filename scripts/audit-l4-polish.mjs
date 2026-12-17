// Screenshot L4 dari sudut tetap untuk perbandingan sebelum/sesudah poles.
// Pakai: node scripts/audit-l4-polish.mjs <prefix>   (mis. 71-l4-before)
import puppeteer from 'puppeteer';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const prefix = process.argv[2] || '71-l4-after';
mkdirSync('docs/screenshots', { recursive: true });
const browser = await puppeteer.launch({
  headless: true, protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
page.setDefaultNavigationTimeout(120000);
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', { timeout: 300000 });
await page.evaluate(() => { window.__freeze(); window.__setTimeMode('siang', true); });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function shot(file) {
  await wait(900);
  await page.screenshot({ path: 'docs/screenshots/' + file });
  console.log('saved', file);
}
// sudut utama sama seperti 70-lantai-l4.png (preset L4)
await page.evaluate(() => window.__setView('l4', true));
await shot(prefix + '.png');
const perf = await page.evaluate(() => window.__perfStats());
console.log('perf L4:', JSON.stringify(perf));
// sudut ruang CEO dari dalam boardroom (lewat kaca, pintu CEO di z=-1)
await page.evaluate(() => {
  document.querySelectorAll('.hud-title,.hud-status,.rail,.agent-panel,.toolbar,.hint,.mobile-nav')
    .forEach(el => { el.style.display = 'none'; });
  window.__flyTo([-2, 24.6, 4], [-14, 23.0, -6], 58);
});
await shot(prefix + '-ceo.png');
// sudut lounge + lemari trofi dari barat
await page.evaluate(() => window.__camTo([2, 24.8, 6], [19, 22.4, -4], 55));
await shot(prefix + '-lounge.png');
// regresi L1 tetap utuh
await page.evaluate(() => {
  document.querySelectorAll('.hud-title,.hud-status,.rail,.agent-panel,.toolbar,.hint,.mobile-nav')
    .forEach(el => { el.style.display = ''; });
  window.__setView('l1', true);
});
await shot(prefix + '-l1-regresi.png');
await browser.close();
