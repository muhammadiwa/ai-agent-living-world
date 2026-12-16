import puppeteer from 'puppeteer';
import { resolve } from 'node:path';

// Audit programatis slice 7: rotasi idle di luar + idle-only mutlak.
// Jalankan setelah `npm run build`: node scripts/audit-slice7.mjs
const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
await page.setRequestInterception(true);
page.on('request', req => {
  if (req.url().startsWith('http')) req.abort().catch(() => {});
  else req.continue().catch(() => {});
});
const errors = [];
page.on('pageerror', e => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.goto('file://' + resolve('dist/index.html'), { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', { timeout: 120000 });

const results = await page.evaluate(() => {
  const checks = [];
  const ok = (name, cond, extra = '') =>
    checks.push({ name, pass: !!cond, extra: String(extra) });
  const slim = a => a.agents.filter(x => x.state !== 'desk')
    .map(x => `${x.name}:${x.activity}/${x.state}/${x.pose}`).join(' ');
  window.__freeze();
  window.__setTimeMode('siang', true);

  // 1) gelombang pertama: maks 4 idle di luar, CAFE + gazebo + futsal berpasangan
  let a = window.__stepOutdoor(48);
  const acts = a.agents.filter(x => x.state === 'activity').map(x => x.activity).sort();
  ok('maks 4 di luar', a.outside === 4, `outside=${a.outside} ${slim(a)}`);
  ok('aktivitas awal cafe+gazebo+futsal x2',
    JSON.stringify(acts) === JSON.stringify(['cafe', 'futsal', 'futsal', 'gazebo']), acts);
  ok('pose duduk CAFE/gazebo, futsal siap',
    a.agents.some(x => x.pose === 'sit-cafe') &&
    a.agents.some(x => x.pose === 'sit') &&
    a.agents.filter(x => x.pose === 'futsal').length === 2, slim(a));
  ok('bola futsal terlihat', a.ball.visible, JSON.stringify(a.ball));
  ok('tanpa pelanggaran idle-only', a.violations.length === 0, a.violations);

  // 2) bola benar-benar dipassing antar pemain
  const holders = new Set();
  let sawFlight = false;
  for (let i = 0; i < 16; i++) {
    a = window.__stepOutdoor(0.5);
    if (a.ball.holder) holders.add(a.ball.holder);
    if (a.ball.target) sawFlight = true;
  }
  ok('bola dipassing (2 pemegang bergantian + meluncur)',
    holders.size >= 2 && sawFlight, [...holders].join(','));

  // 3) recall pemain futsal: partner ikut pulang, bola hilang, keduanya ke meja
  const player = a.agents.find(x => x.activity === 'futsal' && x.state === 'activity');
  window.livingWorld.setAgentStatus(player.key, 'working', 'audit recall');
  a = window.__stepOutdoor(2);
  const futsalStates = a.agents.filter(x => x.activity === 'futsal').map(x => x.state);
  ok('recall futsal: keduanya returning, bola hilang',
    futsalStates.length === 2 && futsalStates.every(s => s === 'returning') && !a.ball.visible,
    futsalStates);
  a = window.__stepOutdoor(70);
  ok('pemain futsal kembali ke meja',
    a.agents.find(x => x.key === player.key).state === 'desk' &&
    !a.agents.some(x => x.activity === 'futsal'), slim(a));

  // 4) semua working -> tidak ada satu pun di luar
  window.livingWorld.setTeamStatus(
    window.livingWorld.agents.map(x => ({ key: x.key, status: 'working', task: 'audit' })));
  a = window.__stepOutdoor(110);
  ok('semua working -> 0 di luar', a.outside === 0 && a.violations.length === 0, slim(a));

  // 5) tiap aktivitas bisa dicapai + pose/posisi akhir benar (paksa satu-satu)
  const spots = {
    cafe: { pose: 'sit-cafe', pos: [-52.6, 15.6] },
    gazebo: { pose: 'sit', pos: [12, -51.3] },
    garden: { pose: 'sit', pos: [-13.5, -45] },
    amphi: { pose: 'sit', pos: [43.6, -44] },
    security: { pose: 'security', pos: [-3.8, 23.2] },
  };
  const keys = window.livingWorld.agents.map(x => x.key);
  let ki = 0;
  for (const [activity, spot] of Object.entries(spots)) {
    const key = keys[ki++ % keys.length];
    window.livingWorld.setAgentStatus(key, 'idle', '');
    const assigned = window.__assignOutdoor(key, activity);
    a = window.__stepOutdoor(55);
    const me = a.agents.find(x => x.key === key);
    ok(`aktivitas ${activity} tercapai + pose ${spot.pose}`,
      assigned && me.state === 'activity' && me.pose === spot.pose &&
      Math.hypot(me.pos[0] - spot.pos[0], me.pos[2] - spot.pos[1]) < 1.2,
      `${me.name} ${me.state}/${me.pose} @${me.pos}`);
    window.livingWorld.setAgentStatus(key, 'working', 'audit selesai');
    a = window.__stepOutdoor(70);
    ok(`recall dari ${activity} kembali ke meja`,
      a.agents.find(x => x.key === key).state === 'desk', slim(a));
  }
  // futsal paksa berpasangan
  const k1 = keys[ki++ % keys.length], k2 = keys[ki++ % keys.length];
  window.livingWorld.setAgentStatus(k1, 'idle', '');
  window.livingWorld.setAgentStatus(k2, 'idle', '');
  const assignedFutsal = window.__assignOutdoor(k1, 'futsal');
  a = window.__stepOutdoor(45);
  ok('futsal paksa: 2 pemain + bola',
    assignedFutsal &&
    a.agents.filter(x => x.activity === 'futsal' && x.state === 'activity').length === 2 &&
    a.ball.visible, slim(a));

  // 6) rotasi panjang: cap tidak pernah dilanggar, giliran menyebar
  window.livingWorld.setTeamStatus(
    window.livingWorld.agents.map(x => ({ key: x.key, status: 'idle', task: '' })));
  const seenAgents = new Set(), seenActs = new Set();
  let capOk = true, violOk = true;
  for (let i = 0; i < 48; i++) {
    a = window.__stepOutdoor(5);
    if (a.outside > 4) capOk = false;
    if (a.violations.length) violOk = false;
    for (const x of a.agents) if (x.state !== 'desk') {
      seenAgents.add(x.key); if (x.activity) seenActs.add(x.activity);
    }
  }
  ok('rotasi 240 dtk: cap 4 + idle-only selalu', capOk && violOk,
    `outside=${a.outside} ${slim(a)}`);
  ok('rotasi menyebar ke >=8 agent + >=5 aktivitas',
    seenAgents.size >= 8 && seenActs.size >= 5,
    `${seenAgents.size} agent, aktivitas: ${[...seenActs].join(',')}`);
  ok('label lokasi tampil di panel agent',
    document.querySelectorAll('.agent-loc').length >= 1,
    [...document.querySelectorAll('.agent-loc')].map(e => e.textContent).join(' | '));

  // 7) demo terlabel: agent non-idle demo pulang ke meja, idle demo boleh di luar
  document.getElementById('demo-status').click();
  a = window.__stepOutdoor(110);
  ok('demo: non-idle semua di meja, tanpa pelanggaran',
    a.violations.length === 0 &&
    a.agents.every(x => x.status === 'idle' || x.state === 'desk'), slim(a));

  // 8) regresi slice 3/4/6: tangga, lalu lintas, mode waktu
  const plan = window.__planRoute('l1', 'l3');
  ok('rute tangga L1->L3 melewati L2',
    JSON.stringify(plan.floorsPassed) === JSON.stringify([1, 2, 3]), plan.floorsPassed);
  let minGap = 999;
  for (let i = 0; i < 120; i++) {
    const t = window.__stepSim(0.5);
    for (const v of t.vehicles) if (v.gap != null && v.gap < minGap) minGap = v.gap;
  }
  ok('lalu lintas bus tidak tabrakan (gap > 0)', minGap > 0, `minGap=${minGap.toFixed(1)}`);
  const auto = window.__setTimeMode('auto', true);
  ok('mode waktu otomatis berfungsi', ['siang', 'senja', 'malam'].includes(auto), auto);
  return checks;
});

let failed = 0;
for (const c of results) {
  console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.name}${c.extra ? '  [' + c.extra + ']' : ''}`);
  if (!c.pass) failed++;
}
console.log(`slice7 audit: ${results.length - failed}/${results.length} PASS`);
await browser.close();
if (errors.length) console.log('FAIL pageerrors', errors);
process.exit(failed || errors.length ? 1 : 0);
