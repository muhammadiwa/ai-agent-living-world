import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 1719-1818), perilaku dipertahankan. */
export function initTimeMode(ctx: WorldContext) {
  const { renderer, scene, sky, hemi, fill, litMat, floodMat, headlampMat, lampGlow, poolGlowMat, stringBulbMat, sun } = ctx;
// ---------- mode waktu: Siang / Senja / Malam (+ otomatis jam nyata) ----------
// Palet di-lerp halus di tick(); malam menyalakan string lights CAFE/gazebo/
// amphitheater, lampu kolam/taman/jalan, jendela kantor hangat, lampu kendaraan.
const TIME_PALETTES = {
  siang: {
    skyTop: 0x5fb2e8, skyMid: 0xa8d8f0, skyBot: 0xe6f3f7, fog: 0xcfe4ee,
    sun: 0xfff3e0, sunI: 2.9, sunPos: [-110, 165, 95],
    hemiSky: 0xcfe8f7, hemiGround: 0x8fa37a, hemiI: 0.95,
    fillI: 0.4, exposure: 1.08,
    lit: 0.18, lamp: 0.12, string: 0.05, pool: 0.15, head: 0.25, flood: 0.08,
  },
  senja: {
    skyTop: 0x8fc0e4, skyMid: 0xf7d9ae, skyBot: 0xfdeed3, fog: 0xf0dcbe,
    sun: 0xffd9a8, sunI: 2.6, sunPos: [-150, 95, 85],
    hemiSky: 0xbfd9ee, hemiGround: 0x8a7a5c, hemiI: 0.85,
    fillI: 0.35, exposure: 1.12,
    lit: 0.95, lamp: 1.8, string: 1.1, pool: 0.7, head: 1.6, flood: 0.55,
  },
  malam: {
    skyTop: 0x081630, skyMid: 0x16304f, skyBot: 0x27435f, fog: 0x16283d,
    sun: 0xaac4e8, sunI: 0.38, sunPos: [120, 150, -70],
    hemiSky: 0x35507a, hemiGround: 0x1e2a33, hemiI: 0.42,
    fillI: 0.1, exposure: 1.0,
    lit: 1.75, lamp: 2.3, string: 2.5, pool: 1.9, head: 2.4, flood: 1.6,
  },
};
const timeState = { mode: 'auto', current: 'senja', blend: null };
function paletteState(name) {
  const p = TIME_PALETTES[name];
  return {
    skyTop: new THREE.Color(p.skyTop), skyMid: new THREE.Color(p.skyMid),
    skyBot: new THREE.Color(p.skyBot), fog: new THREE.Color(p.fog),
    sun: new THREE.Color(p.sun), sunI: p.sunI, sunPos: new THREE.Vector3(...p.sunPos),
    hemiSky: new THREE.Color(p.hemiSky), hemiGround: new THREE.Color(p.hemiGround),
    hemiI: p.hemiI, fillI: p.fillI, exposure: p.exposure,
    lit: p.lit, lamp: p.lamp, string: p.string, pool: p.pool, head: p.head, flood: p.flood,
  };
}
ctx.timeCur = paletteState('senja');
function applyTimePalette(s) {
  sky.material.uniforms.top.value.copy(s.skyTop);
  sky.material.uniforms.mid.value.copy(s.skyMid);
  sky.material.uniforms.bot.value.copy(s.skyBot);
  scene.fog.color.copy(s.fog);
  sun.color.copy(s.sun); sun.intensity = s.sunI; sun.position.copy(s.sunPos);
  hemi.color.copy(s.hemiSky); hemi.groundColor.copy(s.hemiGround); hemi.intensity = s.hemiI;
  fill.intensity = s.fillI;
  renderer.toneMappingExposure = s.exposure;
  litMat.emissiveIntensity = s.lit;          // sebagian jendela kantor menyala hangat
  lampGlow.emissiveIntensity = s.lamp;       // lampu taman/jalan
  stringBulbMat.emissiveIntensity = s.string;
  poolGlowMat.emissiveIntensity = s.pool;
  headlampMat.emissiveIntensity = s.head;    // lampu kendaraan
  floodMat.emissiveIntensity = s.flood;
}
function autoTimeName(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 6 && h < 16.5) return 'siang';
  if (h >= 16.5 && h < 19) return 'senja';
  return 'malam';
}
function setTimeMode(mode, instant = false) {
  if (!['auto', 'siang', 'senja', 'malam'].includes(mode)) return timeState.current;
  timeState.mode = mode;
  const target = mode === 'auto' ? autoTimeName() : mode;
  timeState.current = target;
  ctx.ui.setTimeModeValue(mode);
  if (instant) {
    ctx.timeCur = paletteState(target);
    timeState.blend = null;
    applyTimePalette(ctx.timeCur);
  } else {
    timeState.blend = { from: ctx.timeCur, to: paletteState(target), t: 0 };
  }
  return target;
}
function updateTimeMode(dt) {
  if (timeState.mode === 'auto') {
    const name = autoTimeName();
    if (name !== timeState.current) setTimeMode('auto');
  }
  const b = timeState.blend;
  if (!b) return;
  b.t = Math.min(1, b.t + dt / 2.6);                    // transisi halus ±2,6 detik
  const k = b.t * b.t * (3 - 2 * b.t);
  const s = paletteState(timeState.current);
  for (const key of ['skyTop', 'skyMid', 'skyBot', 'fog', 'sun', 'hemiSky', 'hemiGround'])
    s[key].copy(b.from[key]).lerp(b.to[key], k);
  s.sunPos.copy(b.from.sunPos).lerp(b.to.sunPos, k);
  for (const key of ['sunI', 'hemiI', 'fillI', 'exposure', 'lit', 'lamp', 'string', 'pool', 'head', 'flood'])
    s[key] = b.from[key] + (b.to[key] - b.from[key]) * k;
  ctx.timeCur = s;
  applyTimePalette(s);
  if (b.t >= 1) timeState.blend = null;
}
setTimeMode('auto', true);                              // default: mengikuti jam nyata
(window as any).__setTimeMode = setTimeMode;
(window as any).__timeMode = () => ({ mode: timeState.mode, current: timeState.current });

  Object.assign(ctx, { TIME_PALETTES, timeState, paletteState, applyTimePalette, autoTimeName, setTimeMode, updateTimeMode });
}
