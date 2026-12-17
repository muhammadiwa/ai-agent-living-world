// Audit sopir kendaraan: 4 mobil + 4 bus masing-masing tepat 1 wajah sopir
// (pool peopleFaceMesh mood driving), kepala di dalam kabin, setir ada,
// screenshot close-up sopir mobil + bus dan eksterior normal.
// PREFIX=before- untuk shot sebelum perubahan (cek tidak ada yang hilang).
import puppeteer from 'puppeteer';
import { resolve } from 'node:path';
const PREFIX = process.env.PREFIX || '';
const browser = await puppeteer.launch({ headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1100, height: 800, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.setDefaultNavigationTimeout(120000);
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.evaluate(() => { window.__setTimeMode('siang', true); window.__freeze(); });
await wait(600);

const info = await page.evaluate(() => {
  const out = [];
  for (const v of window.__trafficRef) {
    let faces = 0, meshes = 0;
    v.obj.traverse(o => { if (o.isMesh) meshes++; if (o.userData && o.userData.isFace) faces++; });
    const d = v.obj.userData.driver || null;
    out.push({ id: v.id, bus: v.isBus, faces, meshes,
      head: d ? d.head : null, wheel: d ? d.wheel : null, side: d ? d.side : null,
      pos: v.obj.position.toArray().map(n => Math.round(n * 10) / 10) });
  }
  return out;
});
console.log('vehicles', JSON.stringify(info));

// kamera relatif lokal kendaraan: titik lokal -> dunia via matrixWorld
const shotLocal = async (name, busWanted, camLocal, tgtLocal, fov = 38) => {
  const pts = await page.evaluate((busWanted, camLocal, tgtLocal) => {
    const v = window.__trafficRef.find(t => t.isBus === busWanted);
    v.obj.updateMatrixWorld(true);
    const toWorld = a => v.obj.localToWorld(v.obj.position.clone().set(a[0], a[1], a[2])).toArray();
    return { cam: toWorld(camLocal), tgt: toWorld(tgtLocal) };
  }, busWanted, camLocal, tgtLocal);
  await page.evaluate((c, t, f) => window.__camTo(c, t, f), pts.cam, pts.tgt, fov);
  await wait(900);
  await page.screenshot({ path: `docs/screenshots/65-driver-${PREFIX}${name}.png` });
  console.log('shot', name);
};
// sopir mobil: kepala lokal ~(0,25; 1,92; 0,48) sisi kanan (+z)
await shotLocal('mobil', false, [3.9, 2.6, 4.7], [0.22, 1.82, 0.48]);
// sopir bus: kepala lokal ~(4,55; 3,3; 0,85)
await shotLocal('bus', true, [12.5, 4.6, 4.2], [4.35, 3.1, 0.78]);
await shotLocal('bus-samping', true, [4.6, 3.7, 10.5], [3.6, 2.9, 0.4], 42);
// eksterior normal: tidak ada elemen hilang/berubah
await page.evaluate(() => window.__setView('semua', true));
await wait(1500);
await page.screenshot({ path: `docs/screenshots/65-driver-${PREFIX}eksterior.png` });
console.log('shot eksterior');
const perf = await page.evaluate(() => window.__perfStats());
console.log('perf', JSON.stringify(perf));
await browser.close();

const fail = [];
if (info.length !== 8) fail.push('kendaraan ' + info.length);
for (const v of info) {
  if (v.faces !== 1) fail.push(`kendaraan ${v.id} wajah ${v.faces}`);
  if (!v.head || !v.wheel) fail.push(`kendaraan ${v.id} tanpa sopir/setir`);
  if (v.side !== 'kanan') fail.push(`kendaraan ${v.id} sisi ${v.side}`);
  // kepala tidak menembus atap/kaca: mobil y<2,25 & |z|<0,98; bus y<3,72
  if (v.head && !v.bus && (v.head[1] > 2.25 || Math.abs(v.head[2]) > 0.98)) fail.push(`kepala mobil ${v.id} ${v.head}`);
  if (v.head && v.bus && v.head[1] > 3.72) fail.push(`kepala bus ${v.id} ${v.head}`);
}
if (errors.length) fail.push('pageerrors');
console.log(fail.length ? 'AUDIT DRIVER FAIL ' + fail.join(', ') : 'AUDIT DRIVER PASS');
process.exit(fail.length ? 1 : 0);
