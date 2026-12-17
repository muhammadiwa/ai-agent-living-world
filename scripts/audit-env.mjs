// Audit environment lighting/IBL + kaca fasad (slice 2026-12-17):
// siang eksterior + fasad dekat (checkerboard kuning harus hilang),
// senja/malam fasad (jendela hangat harus tetap ada), census perf,
// dan info env (PMREM terpasang, intensitas per mode, warna litMat).
// Pakai: node scripts/audit-env.mjs [prefix]  (default 68-env)
import puppeteer from 'puppeteer';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const prefix = process.argv[2] || '68-env';
mkdirSync('docs/screenshots', { recursive: true });
const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.setDefaultNavigationTimeout(120000);
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.evaluate(() => {
  window.__freeze();
  document.querySelectorAll('.hud-title,.hud-status,.rail,.agent-panel,.toolbar,.hint,.mobile-nav')
    .forEach(el => { el.style.display = 'none'; });
});
async function shot(mode, file, cam) {
  await page.evaluate(([m, c]) => {
    window.__setTimeMode(m, true);
    if (c) window.__camTo(c[0], c[1], c[2]);
    else window.__setView('semua', true);
  }, [mode, cam || null]);
  await wait(900);
  await page.screenshot({ path: `docs/screenshots/${prefix}-${file}.png` });
  console.log('saved', `${prefix}-${file}.png`);
  return page.evaluate(() => (window.__envInfo ? window.__envInfo() : null));
}
// fasad depan gedung: office (-8,0,-20), muka kaca z=-5,9, lebar 48
const facadeCam = [[-8, 17, 42], [-8, 15, -6], 46];
const info = {};
info.siangSemua = await shot('siang', 'siang-semua');
const perf = await page.evaluate(() => window.__perfStats());
console.log('perf siang semua:', JSON.stringify(perf));
info.siangFasad = await shot('siang', 'siang-fasad', facadeCam);
info.senjaFasad = await shot('senja', 'senja-fasad', facadeCam);
info.malamFasad = await shot('malam', 'malam-fasad', facadeCam);
console.log('env info:', JSON.stringify(info, null, 1));
await browser.close();

const fail = [];
if (errors.length) fail.push('pageerrors');
if (!info.siangSemua || !info.siangSemua.hasEnv) fail.push('scene.environment kosong');
else {
  if (!(info.siangSemua.envIntensity > 0.2)) fail.push('envIntensity siang ' + info.siangSemua.envIntensity);
  if (!(info.malamFasad.envIntensity < info.siangSemua.envIntensity)) fail.push('env malam tidak lebih redup');
  // siang: pane lit harus kebiruan seperti kaca (bukan kuning checkerboard);
  // senja/malam: kembali hangat.
  const siang = info.siangFasad.litColor, senja = info.senjaFasad.litColor;
  if (!(siang.b > siang.r)) fail.push('litColor siang masih kuning ' + JSON.stringify(siang));
  if (!(senja.r > senja.b)) fail.push('litColor senja tidak hangat ' + JSON.stringify(senja));
  if (info.siangSemua.envName === info.malamFasad.envName) fail.push('env siang=malam (tidak ganti per mode)');
}
if (perf.calls > 1700) fail.push('calls ' + perf.calls);
if (perf.triangles > 650000) fail.push('triangles ' + perf.triangles);
console.log(fail.length ? 'FAIL ' + fail.join(', ') : 'AUDIT ENV PASS');
process.exit(fail.length ? 1 : 0);
