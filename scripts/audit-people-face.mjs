// Audit wajah orang non-agent: antrian halte (depan+belakang), pengunjung
// CAFE duduk + server, security gerbang (agent idle). Semua penumpang aktif
// harus punya tepat 1 mesh wajah; spawn/despawn dekat gerbang harus kosong.
import puppeteer from 'puppeteer';
import { resolve } from 'node:path';
const browser = await puppeteer.launch({ headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1000, height: 750, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.setDefaultNavigationTimeout(120000);
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.evaluate(() => { window.__setTimeMode('siang', true); window.__freeze(); });
const shot = async (name, cam, tgt, fov = 40) => {
  await page.evaluate((c, t, f) => window.__camTo(c, t, f), cam, tgt, fov);
  await wait(900);
  await page.screenshot({ path: `docs/screenshots/64-people-${name}.png` });
  console.log('shot', name);
};
// antrian halte gerbang menghadap jalan (-z): kamera dari sisi jalan
await shot('halte-gerbang', [-11.5, 3.6, 65.5], [-14.4, 2.3, 71.7], 38);
// antrian halte taman belakang
await shot('halte-belakang', [-0.3, 3.8, -90], [-2.2, 2.4, -84.3], 38);
// teras CAFE: 4 pengunjung duduk + server, meja tengah bebas
await shot('cafe-teras', [-45, 8, 32], [-56, 1.8, 14], 42);
// server dekat pintu menghadap teras
await shot('cafe-server', [-50.2, 3.8, 16.8], [-53.3, 2.3, 11.1], 38);
// pengunjung meja barat menghadap meja
await shot('cafe-pengunjung', [-54.5, 4.6, 26.5], [-60.7, 1.9, 17.2], 40);
// security gerbang: agent idle bertugas (sudah berwajah, verifikasi konteks)
await page.evaluate(() => {
  window.__assignOutdoor('qa', 'security');
  window.__stepOutdoor(30);
});
const out = await page.evaluate(() => window.__outdoorAudit());
const qa = out.agents.find(a => a.key === 'qa');
console.log('security', JSON.stringify(qa));
await shot('gerbang-security', [-6.2, 3.9, 29.5], [-3.8, 2.7, 23.2], 38);
// majukan lalu lintas: penumpang naik/turun/datang tetap berwajah tepat 1
await page.evaluate(() => window.__stepSim(150));
const people = await page.evaluate(() => window.__peopleAudit());
console.log('people', JSON.stringify(people.positions));
const badFaces = people.positions.filter(p => p.faces !== 1);
const perf = await page.evaluate(() => window.__perfStats());
console.log('perf', JSON.stringify(perf));
await browser.close();
const ok = !errors.length && !badFaces.length && !people.nearGate.length
  && qa && qa.activity === 'security' && qa.outdoorVisible && !out.violations.length;
console.log(ok ? 'AUDIT PEOPLE FACE PASS' : 'AUDIT PEOPLE FACE FAIL');
process.exit(ok ? 0 : 1);
