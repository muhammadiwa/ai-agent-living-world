// Audit viewport ekstrem: menu tidak boleh hilang di panel kecil/sempit/
// pendek. Rect + hit-test SEMUA tombol menu (title, clock, rail 7,
// toolbar Semua..L4, mobile nav 7) di banyak ukuran, termasuk yang dulu
// gagal: toolbar L1-L4 tersembunyi scroll horizontal (<=560px), rail
// keluar layar (tinggi <=346), nav Pengaturan terpotong (<=360px).
import puppeteer from 'puppeteer';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
mkdirSync('docs/screenshots', { recursive: true });
const browser = await puppeteer.launch({ headless: true, protocolTimeout: 600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const results = [];
function check(name, ok, extra = '') {
  results.push({ name, ok });
  console.log((ok ? 'PASS' : 'FAIL'), name, extra);
}

await page.setViewport({ width: 1600, height: 1000 });
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await page.evaluate(() => { window.__freeze(); window.__setTimeMode('siang', true); window.__setView('semua', true); });
await wait(400);
// hentikan render loop WebGL (frame terakhir tetap tampil): audit ini
// soal layout HUD, screenshot SwiftShader tanpa ini ~30 dtk/ukuran
await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
await wait(300);

const SIZES = [
  [1600, 1000], [1024, 768], [820, 560], [768, 500], [844, 390],
  [844, 320], [761, 320], [640, 480], [640, 360], [560, 420],
  [480, 360], [390, 844], [360, 640], [320, 568], [390, 320],
];
const SHOTS = new Set(['820x560', '844x390', '844x320', '640x480',
  '560x420', '390x844', '360x640', '320x568']);

for (const [w, h] of SIZES) {
  await page.setViewport({ width: w, height: h });
  await wait(300);
  const d = await page.evaluate(() => {
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom,
        disp: getComputedStyle(el).display };
    };
    const fully = (x) => x && x.disp !== 'none' && x.l >= -1 && x.t >= -1
      && x.r <= innerWidth + 1 && x.b <= innerHeight + 1;
    const btns = (sel) => [...document.querySelectorAll(sel)].map((el) => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const top = (cx >= 0 && cy >= 0 && cx < innerWidth && cy < innerHeight)
        ? document.elementFromPoint(cx, cy) : null;
      return { k: el.dataset.rail || el.dataset.view,
        fully: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1
          && r.bottom <= innerHeight + 1 && r.width > 0,
        hit: !!(top && (top === el || el.contains(top))) };
    });
    const overlap = (a, b) => a && b && a.disp !== 'none' && b.disp !== 'none'
      && a.l < b.r - 2 && b.l < a.r - 2 && a.t < b.b - 2 && b.t < a.b - 2;
    const title = rect(document.querySelector('.hud-title'));
    const clock = rect(document.querySelector('.hud-status'));
    const rail = rect(document.querySelector('.rail'));
    const toolbar = rect(document.querySelector('.toolbar'));
    const nav = rect(document.querySelector('.mobile-nav'));
    const tb = document.querySelector('.toolbar');
    const mn = document.querySelector('.mobile-nav');
    return {
      mobile: innerWidth <= 760,
      titleOk: fully(title), clockOk: fully(clock),
      titleClockOverlap: overlap(title, clock),
      railOk: fully(rail), toolbarOk: fully(toolbar), navOk: fully(nav),
      railTitleOverlap: overlap(rail, title),
      railToolbarOverlap: overlap(rail, toolbar),
      toolbarNavOverlap: overlap(toolbar, nav),
      toolbarScroll: tb.scrollWidth - tb.clientWidth,
      navScroll: mn.scrollWidth - mn.clientWidth,
      railBtns: btns('.rail button'),
      toolbarBtns: btns('.toolbar button'),
      navBtns: btns('.mobile-nav button'),
    };
  });
  const tag = `${w}x${h}`;
  const panelBtns = d.mobile ? d.navBtns : d.railBtns;
  const badPanel = panelBtns.filter(b => !b.fully || !b.hit).map(b => b.k);
  const badToolbar = d.toolbarBtns.filter(b => !b.fully || !b.hit).map(b => b.k);
  check(`${tag} title+clock utuh tanpa tabrakan`,
    d.titleOk && d.clockOk && !d.titleClockOverlap,
    JSON.stringify({ t: d.titleOk, c: d.clockOk, o: d.titleClockOverlap }));
  check(`${tag} ${d.mobile ? 'mobile-nav' : 'rail'} 7 tombol terlihat+terklik`,
    panelBtns.length === 7 && badPanel.length === 0
      && (d.mobile ? d.navOk : d.railOk),
    badPanel.join(','));
  check(`${tag} toolbar 10 preset terlihat+terklik tanpa scroll tersembunyi`,
    d.toolbarBtns.length === 10 && badToolbar.length === 0 && d.toolbarOk
      && d.toolbarScroll <= 1 && d.navScroll <= 1,
    badToolbar.join(',') + ` scroll tb=${d.toolbarScroll} nav=${d.navScroll}`);
  check(`${tag} menu tidak saling menutupi`,
    !d.railTitleOverlap && !d.railToolbarOverlap && !d.toolbarNavOverlap,
    JSON.stringify({ rt: d.railTitleOverlap, rb: d.railToolbarOverlap, tn: d.toolbarNavOverlap }));
  if (SHOTS.has(tag)) {
    await page.screenshot({ path: `docs/screenshots/69-viewport-${tag}.png` });
    console.log('saved', `69-viewport-${tag}.png`);
  }
}

// klik asli di ukuran ekstrem: L4 + Pengaturan harus bisa diklik
await page.setViewport({ width: 390, height: 844 });
await wait(300);
await page.click('.toolbar button[data-view="l4"]');
await wait(300);
check('390x844 klik L4 aktif',
  await page.evaluate(() => document.querySelector('.toolbar button.active')?.dataset.view) === 'l4');
await page.setViewport({ width: 360, height: 640 });
await wait(300);
await page.click('.mobile-nav button[data-rail="pengaturan"]');
await wait(400);
check('360x640 klik nav Pengaturan membuka sheet',
  await page.evaluate(() => !!document.querySelector('#sheet-pengaturan.open')));
await page.click('#sheet-pengaturan .sheet-close');
await wait(300);
await page.setViewport({ width: 844, height: 320 });
await wait(300);
await page.click('.rail button[data-rail="pengaturan"]');
await wait(400);
check('844x320 klik rail Pengaturan membuka sheet',
  await page.evaluate(() => !!document.querySelector('#sheet-pengaturan.open')));
await page.screenshot({ path: 'docs/screenshots/69-viewport-844x320-sheet.png' });
console.log('saved 69-viewport-844x320-sheet.png');

console.log('pageerrors', errors);
await browser.close();
const fail = results.filter(r => !r.ok);
console.log(fail.length ? 'FAIL ' + fail.map(f => f.name).join(' | ')
  : 'AUDIT VIEWPORT PASS (' + results.length + ' checks)');
process.exit(fail.length || errors.length ? 1 : 0);
