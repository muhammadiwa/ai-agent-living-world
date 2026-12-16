// Audit wajah agent: close-up 10 agent di meja (ekspresi per status),
// 1 agent outdoor, dan L1 jarak normal. Pakai: node scripts/audit-face.mjs [prefix]
// prefix default "63-face"; foto "sebelum" pakai prefix lain, mis. "63-face-before".
import puppeteer from 'puppeteer';
import { resolve } from 'node:path';
const prefix = process.argv[2] || '63-face';
const AGENTS = [
  { key: 'orchestrator', name: 'Orka', x: -17.5, z: -8.2, status: 'working' },
  { key: 'research', name: 'Nara', x: -8.4, z: -5.2, status: 'working' },
  { key: 'ideation', name: 'Kira', x: -2.8, z: -5.2, status: 'done' },
  { key: 'scriptwriter', name: 'Dewi', x: 2.8, z: -5.2, status: 'waiting' },
  { key: 'visual', name: 'Sinta', x: 8.4, z: -5.2, status: 'review' },
  { key: 'video', name: 'Raka', x: 14.0, z: -5.2, status: 'working' },
  { key: 'optimizer', name: 'Laras', x: -8.4, z: 1.6, status: 'done' },
  { key: 'publisher', name: 'Bima', x: -2.8, z: 1.6, status: 'blocked' },
  { key: 'analytics', name: 'Fajar', x: 2.8, z: 1.6, status: 'idle' },
  { key: 'qa', name: 'Galih', x: 8.4, z: 1.6, status: 'review' },
];
const browser = await puppeteer.launch({ headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 700, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.setDefaultNavigationTimeout(120000);
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
const wait = ms => new Promise(r => setTimeout(r, ms));
await page.evaluate(() => { window.__setTimeMode('siang', true); window.__freeze(); });
// ekspresi mengikuti status: set status beragam sebelum close-up
await page.evaluate(list => {
  for (const a of list) window.livingWorld.setAgentStatus(a.key, a.status, '[AUDIT] wajah');
}, AGENTS);
for (const a of AGENTS) {
  // kepala dunia: office(-8,0,-20) + grup(x,0.24,z) + avatar z+2.1, kepala y3.2 z-0.02
  const head = [a.x - 8, 3.44, a.z - 17.92];
  // kamera diagonal depan (wajah menghadap -z), menyamping agar monitor tak menutupi
  await page.evaluate((h) => window.__flyTo([h[0] + 3.1, h[1] + 0.75, h[2] - 3.9], h, 38), head);
  await wait(900);
  await page.screenshot({ path: `docs/screenshots/${prefix}-${a.name.toLowerCase()}.png` });
  console.log('shot', a.name, a.status);
}
// outdoor: paksa satu agent idle ke CAFE, langkah simulasi sampai tiba, close-up
await page.evaluate(() => {
  window.livingWorld.setAgentStatus('analytics', 'idle', '');
  window.__assignOutdoor('analytics', 'cafe');
  window.__stepOutdoor(38);   // cukup sampai tiba & duduk, belum pulang rotasi
});
await wait(600);
const out = await page.evaluate(() => window.__outdoorAudit());
const fajar = out.agents.find(a => a.key === 'analytics');
console.log('outdoor', JSON.stringify(fajar));
if (fajar && fajar.outdoorVisible) {
  const [px, py, pz] = fajar.pos;
  const h = fajar.heading || 0;
  // kamera di depan wajah (arah hadap rig), sedikit menyamping
  const cam = [px + Math.sin(h) * 4.6 + Math.cos(h) * 2.2, py + 3.9, pz + Math.cos(h) * 4.6 - Math.sin(h) * 2.2];
  await page.evaluate((c, t) => window.__camTo(c, t, 38), cam, [px, py + 3.3, pz]);
  await wait(900);
  await page.screenshot({ path: `docs/screenshots/${prefix}-outdoor-fajar.png` });
}
// L1 jarak normal
await page.evaluate(() => { window.livingWorld.setAgentStatus('analytics', 'idle', ''); window.__setView('l1', true); });
await wait(1500);
await page.screenshot({ path: `docs/screenshots/${prefix}-l1-normal.png` });
const perf = await page.evaluate(() => window.__perfStats());
console.log('perf', JSON.stringify(perf));
await browser.close();
console.log(errors.length ? 'FAIL pageerrors' : 'AUDIT FACE SHOTS OK');
process.exit(errors.length ? 1 : 0);
