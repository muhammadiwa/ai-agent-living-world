import puppeteer from 'puppeteer';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

mkdirSync('docs/screenshots', { recursive: true });
const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
page.on('console', m => console.log('[console]', m.type(), m.text()));
page.on('pageerror', e => console.log('[pageerror]', e.message));
page.setDefaultNavigationTimeout(120000);
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', { timeout: 90000 });
await page.evaluate(() => { window.__freeze(); window.__setTimeMode('siang', true); });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function shot(file) {
  await wait(800);
  await page.screenshot({ path: 'docs/screenshots/' + file });
  console.log('saved', file);
}
// regresi eksterior slice 1
for (const [view, file] of [
  ['semua', '01-semua.png'],
  ['gedung', '02-gedung.png'],
  ['cafe', '03-cafe.png'],
  ['futsal', '04-futsal.png'],
]) {
  await page.evaluate(v => window.__setView(v, true), view);
  await shot(file);
}
// slice 2: interior L1 (default idle jujur)
await page.evaluate(() => window.__setView('l1', true));
await shot('05-l1-interior.png');
// dekat papan pipeline dinding belakang
await page.evaluate(() => {
  document.querySelectorAll('.hud-title,.hud-status,.rail,.agent-panel,.toolbar,.hint,.mobile-nav')
    .forEach(el => { el.style.display = 'none'; });
  window.__flyTo([-10, 3.9, -10], [-9, 2.7, -33.2], 57);
});
await shot('06-pipeline.png');
// API status + fokus agent: contoh demo terlabel, fokus ke Dewi
await page.evaluate(() => {
  document.querySelectorAll('.hud-title,.hud-status,.rail,.agent-panel,.toolbar,.hint,.mobile-nav')
    .forEach(el => { el.style.display = ''; });
  document.getElementById('demo-status').click();
  window.__focusAgent('scriptwriter');
});
await wait(6500);   // renderer audit lambat: beri waktu transisi fokus selesai
await shot('07-agent-demo.png');
// slice 3: bukti rute POV L1 -> L3 wajib melewati L2 (rencana + sampel nyata)
const plan = await page.evaluate(() => window.__planRoute('l1', 'l3'));
console.log('plan L1->L3 floorsPassed:', JSON.stringify(plan.floorsPassed),
  'waypoints:', plan.waypoints.length);
const planDown = await page.evaluate(() => window.__planRoute('l4', 'l1'));
console.log('plan L4->L1 floorsPassed:', JSON.stringify(planDown.floorsPassed));
const planIn = await page.evaluate(() => window.__planRoute('semua', 'l4'));
console.log('plan Semua->L4 floorsPassed:', JSON.stringify(planIn.floorsPassed));
await page.evaluate(() => {
  window.livingWorld.setTeamStatus(window.livingWorld.agents.map(a => ({ key: a.key, status: 'idle', task: '' })));
  window.__setAnimSpeed(8);
  window.__setView('l1', true);
  window.__setView('l3');
});
const samples = [];
for (let i = 0; i < 240; i++) {
  const st = await page.evaluate(() => ({ flying: window.__isFlying(), cam: window.__cam() }));
  samples.push(st.cam.pos);
  if (!st.flying && i > 2) break;
  await wait(200);
}
const inTower = samples.filter(p => p[0] > 15);
const atL2Height = inTower.filter(p => p[1] > 7 && p[1] < 14.5);
console.log('route L1->L3 sampled:', samples.length, 'samples,',
  inTower.length, 'in stair tower,', atL2Height.length, 'at L2 height in tower,',
  'final cam:', JSON.stringify(samples[samples.length - 1].map(n => Math.round(n * 10) / 10)));
await page.evaluate(() => window.__setAnimSpeed(1));
// tangga dari bordes selatan L2 memandang flight + bordes utara
await page.evaluate(() => {
  document.querySelectorAll('.hud-title,.hud-status,.rail,.agent-panel,.toolbar,.hint,.mobile-nav')
    .forEach(el => { el.style.display = 'none'; });
  window.__flyTo([17.2, 11.6, -11.4], [19.5, 12.2, -27], 60);
});
await shot('08-tangga.png');
// interior L4
await page.evaluate(() => {
  document.querySelectorAll('.hud-title,.hud-status,.rail,.agent-panel,.toolbar,.hint,.mobile-nav')
    .forEach(el => { el.style.display = ''; });
  window.__setView('l4', true);
});
await shot('09-l4-interior.png');
// kembali eksterior: regresi fasad utuh setelah keluar
await page.evaluate(() => window.__setView('semua', true));
await shot('10-semua-akhir.png');
// slice 4: bus berhenti di halte gerbang, penumpang naik/turun, mobil antri
await page.evaluate(() => {
  window.__stepSim(7.4);
  window.__setView('halte', true);
});
await shot('11-halte-bus.png');
const traffic = await page.evaluate(() => {
  let minGap = 999, carQueued = false;
  for (let i = 0; i < 240; i++) {
    const a = window.__stepSim(0.5);
    for (const v of a.vehicles) {
      if (v.gap != null && v.gap < minGap) minGap = v.gap;
      if (!v.bus && v.speed < 0.5 && v.gap != null && v.gap < 12 &&
          a.vehicles.some(b => b.bus && b.state === 'dwell' && b.dir === v.dir))
        carQueued = true;
    }
  }
  const a = window.__trafficAudit();
  return { simTime: a.simTime, minGap: Math.round(minGap * 10) / 10, carQueued,
           events: a.events.filter(e => e.type !== 'alighting-done').slice(0, 14),
           haltes: a.haltes };
});
console.log('traffic timing:', JSON.stringify(traffic));
// slice 5: panel pipeline gelap ala n8n dengan status demo terlabel
await page.evaluate(() => {
  window.__setView('semua', true);
  document.getElementById('demo-status').click();
  window.__openSheet('pipeline');
});
await shot('12-ui-pipeline.png');
const hud = await page.evaluate(() => ({
  clock: document.getElementById('hud-clock').textContent,
  counts: document.getElementById('hud-counts').textContent.trim(),
  logItems: document.querySelectorAll('.log-item').length,
}));
console.log('hud:', JSON.stringify(hud));
await page.evaluate(() => window.__openSheet(null));
// slice 5 mobile: nav bawah berlabel + panel agent bottom-sheet, tanpa overflow
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.evaluate(() => {
  window.__setView('l1', true);
});
await shot('13-mobile.png');
const overflow = await page.evaluate(() => ({
  scrollW: document.documentElement.scrollWidth, innerW: innerWidth,
  scrollH: document.documentElement.scrollHeight, innerH: innerHeight,
}));
console.log('mobile overflow check:', JSON.stringify(overflow));
const team = await page.evaluate(() => window.livingWorld.getTeamStatus());
console.log('team status:', JSON.stringify(team.map(t => [t.key, t.status])));
// slice 6: taman belakang siang + semua malam (01-semua = Semua siang, 05 = L1 regresi)
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
await page.evaluate(() => {
  window.livingWorld.setTeamStatus(window.livingWorld.agents.map(a => ({ key: a.key, status: 'idle', task: '' })));
  window.__setTimeMode('siang', true);
  window.__setView('taman', true);
});
await shot('14-taman.png');
await page.evaluate(() => {
  window.__setTimeMode('malam', true);
  window.__setView('semua', true);
});
await shot('15-semua-malam.png');
const timeCheck = await page.evaluate(() => {
  const auto = window.__setTimeMode('auto', true);
  return { auto, state: window.__timeMode(), select: document.getElementById('time-select').value };
});
console.log('time mode:', JSON.stringify(timeCheck));
// slice 7: agent idle di luar (gelombang pertama CAFE+gazebo+futsal)
await page.evaluate(() => {
  window.livingWorld.setTeamStatus(window.livingWorld.agents.map(a => ({ key: a.key, status: 'idle', task: '' })));
  window.__setTimeMode('siang', true);
  window.__stepOutdoor(48);
  window.__setView('semua', true);
});
await shot('16-semua-agent-luar.png');
const outdoor = await page.evaluate(() => window.__outdoorAudit());
console.log('outdoor:', JSON.stringify(outdoor.agents.filter(a => a.state !== 'desk')
  .map(a => [a.name, a.activity, a.state, a.pose])), 'ball:', JSON.stringify(outdoor.ball),
  'violations:', outdoor.violations);
await page.evaluate(() => {
  document.querySelectorAll('.hud-title,.hud-status,.rail,.agent-panel,.toolbar,.hint,.mobile-nav')
    .forEach(el => { el.style.display = 'none'; });
  window.__camTo([-38, 7, 26], [-53, 2, 15], 50);
});
await shot('17-cafe-agent.png');
await page.evaluate(() => window.__camTo([25, 6.5, -36], [11, 2, -49], 50));
await shot('18-taman-agent.png');
await page.evaluate(() => {
  document.querySelectorAll('.hud-title,.hud-status,.rail,.agent-panel,.toolbar,.hint,.mobile-nav')
    .forEach(el => { el.style.display = ''; });
  window.__setView('l1', true);
});
await shot('19-l1-agent-luar.png');
await browser.close();
