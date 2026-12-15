import puppeteer from 'puppeteer';
import { resolve } from 'node:path';
const browser = await puppeteer.launch({ headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.setDefaultNavigationTimeout(120000);
await page.setRequestInterception(true);
page.on('request', r => r.url().includes('fonts.g') ? r.abort() : r.continue());
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.setViewport({ width: 1600, height: 1000 });
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await page.evaluate(() => window.__freeze());
const wait = ms => new Promise(r => setTimeout(r, ms));
async function shot(f) { await wait(700); await page.screenshot({ path: 'docs/screenshots/' + f }); console.log('saved', f); }
await page.evaluate(() => { document.getElementById('demo-status').click(); window.__openSheet('pipeline'); });
await shot('12-ui-pipeline.png');
console.log('hud:', JSON.stringify(await page.evaluate(() => ({
  clock: document.getElementById('hud-clock').textContent,
  counts: document.getElementById('hud-counts').textContent.trim(),
  logItems: document.querySelectorAll('.log-item').length,
  sheet: (() => { const r = document.getElementById('sheet-pipeline').getBoundingClientRect();
    return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; })(),
}))));
await page.evaluate(() => { window.__openSheet(null); window.__setView('l1', true); });
await shot('05-l1-interior.png');
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.waitForFunction('window.__ready === true', { timeout: 90000 }).catch(() => {});
await page.evaluate(() => window.__setView('l1', true));
await shot('13-mobile.png');
console.log('mobile overflow:', JSON.stringify(await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth, innerW: innerWidth,
  scrollH: document.documentElement.scrollHeight, innerH: innerHeight }))));
await browser.close();
