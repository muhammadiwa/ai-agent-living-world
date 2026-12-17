import * as THREE from 'three';
import type { WorldContext } from '../types';

/** Modul hasil migrasi dari main.js (baris 1719-1818), perilaku dipertahankan. */
export function initTimeMode(ctx: WorldContext) {
  const { renderer, scene, sky, hemi, fill, litMat, floodMat, headlampMat, lampGlow, poolGlowMat, stringBulbMat, sun } = ctx;
// ---------- mode waktu: Siang / Senja / Malam (+ otomatis jam nyata) ----------
// Palet di-lerp halus di tick(); malam menyalakan string lights CAFE/gazebo/
// amphitheater, lampu kolam/taman/jalan, jendela kantor hangat, lampu kendaraan.
// Environment lighting/IBL: PMREM dari gradien langit yang sama dengan sky
// dome (+ cakram matahari/bulan + tanah di bawah horizon), digenerate SEKALI
// per palet saat init (3 tekstur cubemap 256) lalu ditukar di tengah blend.
// Tanpa ini material metalik (kaca fasad) tidak punya apa-apa untuk
// dipantulkan dan tampak navy pekat; hemisphere saja tidak memberi refleksi.
// Biaya per frame: nol draw call/triangle tambahan, hanya sampling envmap
// di shader material standar yang sudah ada. Intensitas env per palet
// (envI) dan hemi diturunkan sebagai kompensasi agar tidak washed-out.
const TIME_PALETTES = {
  siang: {
    skyTop: 0x5fb2e8, skyMid: 0xa8d8f0, skyBot: 0xe6f3f7, fog: 0xcfe4ee,
    sun: 0xfff3e0, sunI: 2.9, sunPos: [-110, 165, 95],
    hemiSky: 0xcfe8f7, hemiGround: 0x8fa37a, hemiI: 0.6,
    fillI: 0.4, exposure: 1.08, envI: 0.55,
    // pane menyala siang = kaca kebiruan pucat, nyaris tanpa emissive
    lit: 0.05, litColor: 0x86aec2, litEmissive: 0x33566b,
    lamp: 0.12, string: 0.05, pool: 0.15, head: 0.25, flood: 0.08,
  },
  senja: {
    skyTop: 0x8fc0e4, skyMid: 0xf7d9ae, skyBot: 0xfdeed3, fog: 0xf0dcbe,
    sun: 0xffd9a8, sunI: 2.6, sunPos: [-150, 95, 85],
    hemiSky: 0xbfd9ee, hemiGround: 0x8a7a5c, hemiI: 0.55,
    fillI: 0.35, exposure: 1.12, envI: 0.42,
    lit: 0.95, litColor: 0xffc978, litEmissive: 0xffa63d,
    lamp: 1.8, string: 1.1, pool: 0.7, head: 1.6, flood: 0.55,
  },
  malam: {
    skyTop: 0x081630, skyMid: 0x16304f, skyBot: 0x27435f, fog: 0x16283d,
    sun: 0xaac4e8, sunI: 0.38, sunPos: [120, 150, -70],
    hemiSky: 0x35507a, hemiGround: 0x1e2a33, hemiI: 0.3,
    fillI: 0.1, exposure: 1.0, envI: 0.16,
    lit: 1.75, litColor: 0xffd9a0, litEmissive: 0xffa63d,
    lamp: 2.3, string: 2.5, pool: 1.9, head: 2.4, flood: 1.6,
  },
};
type PaletteName = keyof typeof TIME_PALETTES;
// PMREM per palet dari scene langit mini: gradien sama seperti sky dome,
// di bawah horizon memudar ke warna tanah (pantulan ke bawah tidak pucat),
// plus bola terang searah matahari agar kaca punya highlight refleksi.
function makeEnvTextures(): Record<PaletteName, THREE.Texture> {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const out = {} as Record<PaletteName, THREE.Texture>;
  for (const name of Object.keys(TIME_PALETTES) as PaletteName[]) {
    const p = TIME_PALETTES[name];
    const envScene = new THREE.Scene();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(50, 32, 18),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: {
          top: { value: new THREE.Color(p.skyTop) },
          mid: { value: new THREE.Color(p.skyMid) },
          bot: { value: new THREE.Color(p.skyBot) },
          ground: { value: new THREE.Color(p.hemiGround) },
        },
        vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 ground;
          void main(){ float h = normalize(vP).y;
            vec3 c = h > 0.04 ? mix(mid, top, smoothstep(0.04, 0.42, h))
                     : h > -0.06 ? mix(bot, mid, smoothstep(-0.06, 0.04, h))
                                 : mix(ground, bot, smoothstep(-0.45, -0.06, h));
            gl_FragColor = vec4(c, 1.0); }`,
      })
    );
    envScene.add(dome);
    // cakram matahari (siang/senja) / bulan redup (malam), warna >1 agar
    // refleksinya terasa sebagai sumber cahaya, bukan sekadar titik pucat
    const sunDir = new THREE.Vector3(p.sunPos[0], p.sunPos[1], p.sunPos[2]).normalize();
    const discColor = new THREE.Color(p.sun);
    const discGain = name === 'malam' ? 1.6 : 7;
    discColor.multiplyScalar(discGain);
    const disc = new THREE.Mesh(
      new THREE.SphereGeometry(name === 'malam' ? 2.2 : 3.4, 16, 12),
      new THREE.MeshBasicMaterial({ color: discColor, fog: false })
    );
    disc.position.copy(sunDir.multiplyScalar(44));
    envScene.add(disc);
    const tex = pmrem.fromScene(envScene, 0.05).texture;
    tex.name = 'env-' + name;
    out[name] = tex;
    dome.geometry.dispose(); (dome.material as THREE.Material).dispose();
    disc.geometry.dispose(); (disc.material as THREE.Material).dispose();
  }
  pmrem.dispose();
  return out;
}
const envTextures = makeEnvTextures();
function paletteState(name: PaletteName) {
  const p = TIME_PALETTES[name];
  return {
    skyTop: new THREE.Color(p.skyTop), skyMid: new THREE.Color(p.skyMid),
    skyBot: new THREE.Color(p.skyBot), fog: new THREE.Color(p.fog),
    sun: new THREE.Color(p.sun), sunI: p.sunI,
    sunPos: new THREE.Vector3(p.sunPos[0], p.sunPos[1], p.sunPos[2]),
    hemiSky: new THREE.Color(p.hemiSky), hemiGround: new THREE.Color(p.hemiGround),
    hemiI: p.hemiI, fillI: p.fillI, exposure: p.exposure, envI: p.envI,
    lit: p.lit, litColor: new THREE.Color(p.litColor),
    litEmissive: new THREE.Color(p.litEmissive),
    lamp: p.lamp, string: p.string, pool: p.pool, head: p.head, flood: p.flood,
  };
}
type PaletteState = ReturnType<typeof paletteState>;
const COLOR_KEYS = ['skyTop', 'skyMid', 'skyBot', 'fog', 'sun', 'hemiSky', 'hemiGround', 'litColor', 'litEmissive'] as const;
const NUM_KEYS = ['sunI', 'hemiI', 'fillI', 'exposure', 'envI', 'lit', 'lamp', 'string', 'pool', 'head', 'flood'] as const;
const timeState: {
  mode: string;
  current: PaletteName;
  blend: { from: PaletteState; to: PaletteState; t: number; target: PaletteName; envSwitched: boolean } | null;
} = { mode: 'auto', current: 'senja', blend: null };
// Scratch dipakai ulang selama blend: dulu paletteState() mengalokasi
// 8 Color + 1 Vector3 + array kunci tiap frame selama transisi 2,6 detik.
const blendScratch = paletteState('senja');
const blendFrom = paletteState('senja');
function copyPalette(dst: PaletteState, src: PaletteState) {
  for (const key of COLOR_KEYS) dst[key].copy(src[key]);
  dst.sunPos.copy(src.sunPos);
  for (const key of NUM_KEYS) dst[key] = src[key];
}
ctx.timeCur = paletteState('senja');
function applyTimePalette(s: PaletteState) {
  sky.material.uniforms.top.value.copy(s.skyTop);
  sky.material.uniforms.mid.value.copy(s.skyMid);
  sky.material.uniforms.bot.value.copy(s.skyBot);
  if (scene.fog) scene.fog.color.copy(s.fog);
  sun.color.copy(s.sun); sun.intensity = s.sunI; sun.position.copy(s.sunPos);
  hemi.color.copy(s.hemiSky); hemi.groundColor.copy(s.hemiGround); hemi.intensity = s.hemiI;
  fill.intensity = s.fillI;
  renderer.toneMappingExposure = s.exposure;
  scene.environmentIntensity = s.envI;       // IBL langit, di-lerp bersama palet
  litMat.color.copy(s.litColor);             // siang kaca kebiruan, senja/malam hangat
  litMat.emissive.copy(s.litEmissive);
  litMat.emissiveIntensity = s.lit;          // sebagian jendela kantor menyala hangat
  lampGlow.emissiveIntensity = s.lamp;       // lampu taman/jalan
  stringBulbMat.emissiveIntensity = s.string;
  poolGlowMat.emissiveIntensity = s.pool;
  headlampMat.emissiveIntensity = s.head;    // lampu kendaraan
  floodMat.emissiveIntensity = s.flood;
}
function autoTimeName(date = new Date()): PaletteName {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 6 && h < 16.5) return 'siang';
  if (h >= 16.5 && h < 19) return 'senja';
  return 'malam';
}
function setTimeMode(mode: string, instant = false) {
  if (!['auto', 'siang', 'senja', 'malam'].includes(mode)) return timeState.current;
  timeState.mode = mode;
  const target: PaletteName = mode === 'auto' ? autoTimeName() : mode as PaletteName;
  timeState.current = target;
  ctx.ui.setTimeModeValue(mode);
  if (instant) {
    ctx.timeCur = paletteState(target);
    timeState.blend = null;
    scene.environment = envTextures[target];
    applyTimePalette(ctx.timeCur);
  } else {
    // snapshot nilai saat ini ke blendFrom (bukan alias ctx.timeCur yang
    // selama blend menunjuk blendScratch dan terus berubah)
    copyPalette(blendFrom, ctx.timeCur);
    timeState.blend = { from: blendFrom, to: paletteState(target), t: 0, target, envSwitched: false };
  }
  return target;
}
function updateTimeMode(dt: number) {
  if (timeState.mode === 'auto') {
    const name = autoTimeName();
    if (name !== timeState.current) setTimeMode('auto');
  }
  const b = timeState.blend;
  if (!b) return;
  b.t = Math.min(1, b.t + dt / 2.6);                    // transisi halus ±2,6 detik
  const k = b.t * b.t * (3 - 2 * b.t);
  // envmap tidak bisa di-crossfade murah: tukar tekstur di titik tengah
  // blend saat langit+intensitas sudah setengah jalan, pop-nya minimal
  if (!b.envSwitched && k >= 0.5) {
    scene.environment = envTextures[b.target];
    b.envSwitched = true;
  }
  const s = blendScratch;
  for (const key of COLOR_KEYS)
    s[key].copy(b.from[key]).lerp(b.to[key], k);
  s.sunPos.copy(b.from.sunPos).lerp(b.to.sunPos, k);
  for (const key of NUM_KEYS)
    s[key] = b.from[key] + (b.to[key] - b.from[key]) * k;
  ctx.timeCur = s;
  applyTimePalette(s);
  if (b.t >= 1) timeState.blend = null;
}
setTimeMode('auto', true);                              // default: mengikuti jam nyata
(window as any).__setTimeMode = setTimeMode;
(window as any).__timeMode = () => ({ mode: timeState.mode, current: timeState.current });
(window as any).__envInfo = () => ({
  hasEnv: !!scene.environment,
  envName: scene.environment ? scene.environment.name : null,
  envIntensity: scene.environmentIntensity,
  litColor: { r: +litMat.color.r.toFixed(3), g: +litMat.color.g.toFixed(3), b: +litMat.color.b.toFixed(3) },
  litEmissiveIntensity: litMat.emissiveIntensity,
  hemiI: hemi.intensity,
});

  Object.assign(ctx, { TIME_PALETTES, timeState, paletteState, applyTimePalette, autoTimeName, setTimeMode, updateTimeMode, envTextures });
}
