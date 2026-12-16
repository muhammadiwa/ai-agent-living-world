import puppeteer from 'puppeteer';
import { resolve } from 'node:path';
const browser = await puppeteer.launch({ headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.setDefaultNavigationTimeout(120000);
await page.setRequestInterception(true);
page.on('request', r => r.url().includes('fonts.g') ? r.abort() : r.continue());
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.setViewport({ width: 1600, height: 1000 });
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await page.evaluate(() => window.__freeze());
const wait = ms => new Promise(r => setTimeout(r, ms));
async function shot(f) { await wait(700); await page.screenshot({ path: 'docs/screenshots/' + f }); console.log('saved', f); }
await page.evaluate(() => { document.getElementById('demo-status').click(); window.__openSheet('pipeline'); });
await shot('12-ui-pipeline.png');
const hud = await page.evaluate(() => ({
  clock: document.getElementById('hud-clock').textContent,
  counts: document.getElementById('hud-counts').textContent.trim(),
  logItems: document.querySelectorAll('.log-item').length,
  sheet: (() => { const r = document.getElementById('sheet-pipeline').getBoundingClientRect();
    return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; })(),
}));
console.log('hud:', JSON.stringify(hud));
await page.evaluate(() => { window.__openSheet(null); window.__setView('l1', true); });
await shot('05-l1-interior.png');
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.waitForFunction('window.__ready === true', { timeout: 90000 }).catch(() => {});
await page.evaluate(() => window.__setView('l1', true));
await shot('13-mobile.png');
const mobile = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth, innerW: innerWidth,
  scrollH: document.documentElement.scrollHeight, innerH: innerHeight }));
console.log('mobile overflow:', JSON.stringify(mobile));
await browser.close();
const fail = [];
if (!hud.clock) fail.push('hud clock kosong');
if (!hud.counts) fail.push('hud counts kosong');
if (hud.sheet[2] <= 0 || hud.sheet[3] <= 0) fail.push('sheet pipeline tidak tampil');
if (mobile.scrollW > mobile.innerW + 1) fail.push('mobile overflow horizontal');
if (errors.length) fail.push('pageerrors');
console.log(fail.length ? 'FAIL ' + fail.join(', ') : 'AUDIT SLICE5 PASS');
process.exit(fail.length ? 1 : 0);
