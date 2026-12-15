// Audit interior L1-L4 sama seperti space: screenshot POV tiap lantai + perf.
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
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.evaluate(() => { window.__freeze(); window.__setTimeMode('siang', true); });
for (const [view, file] of [['l1','41-interior-l1.png'],['l2','42-interior-l2.png'],['l3','43-interior-l3.png'],['l4','44-interior-l4.png'],['semua','45-interior-semua.png']]) {
  await page.evaluate(v => window.__setView(v, true), view);
  await wait(900);
  await page.screenshot({ path: 'docs/screenshots/' + file });
  console.log('saved', file);
}
const perf = await page.evaluate(() => window.__perfStats());
console.log('perf', JSON.stringify(perf));
console.log('pageerrors', errors);
await browser.close();
process.exit(errors.length ? 1 : 0);
