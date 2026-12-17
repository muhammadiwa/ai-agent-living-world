import * as THREE from 'three';

/**
 * Wajah agent: tekstur canvas (mata+highlight, alis, hidung, mulut, blush)
 * pada patch bola melengkung mengikuti permukaan kepala. Satu canvas per
 * agent dipakai bersama avatar meja + rig outdoor (1 mesh per avatar,
 * tanpa draw call berlebih), dan ekspresi digambar ulang saat status
 * berubah: working fokus, waiting netral, blocked khawatir, review mikir,
 * done senyum, idle ramah. Karakter khas per agent: warna iris, bentuk
 * mata/alis, bulu mata, freckles, tahi lalat, lip tint, kumis (Bima).
 */
export type FaceStatus = 'idle' | 'working' | 'waiting' | 'blocked' | 'review' | 'done' | 'failed';
/** Ekspresi orang non-agent: penumpang menunggu / pengunjung CAFE santai /
 *  sopir fokus menyetir (tatapan ke depan, alis sedikit turun). */
export type PeopleMood = 'calm' | 'relaxed' | 'driving';
type FaceMood = FaceStatus | PeopleMood;

interface FaceTraits {
  iris: string; brow: string; browW: number; eyeW: number; eyeH: number;
  lash: boolean; lip: string; blush: number; freckles?: boolean;
  mole?: boolean; mustache?: boolean; sleepy?: boolean; sharpBrow?: boolean;
}

const TRAITS: Record<string, FaceTraits> = {
  // Orka: pemimpin tenang, alis tebal lurus
  orchestrator: { iris: '#4a2f1d', brow: '#2e2620', browW: 17, eyeW: 96, eyeH: 66, lash: false, lip: '#9c5a4a', blush: 0.10 },
  // Nara: mata almond, iris cokelat-hijau, freckles halus
  research:     { iris: '#5a6b35', brow: '#1d1a17', browW: 13,  eyeW: 102, eyeH: 60, lash: true,  lip: '#a85f52', blush: 0.16, freckles: true },
  // Kira: mata bulat besar, iris amber, freckles, playful
  ideation:     { iris: '#b06a1e', brow: '#5a3a22', browW: 13,  eyeW: 104, eyeH: 78, lash: true,  lip: '#b0624f', blush: 0.22, freckles: true },
  // Dewi: bulu mata lentik, lip tint rose
  scriptwriter: { iris: '#5a3420', brow: '#241c16', browW: 14, eyeW: 100, eyeH: 68, lash: true,  lip: '#b44a5e', blush: 0.20 },
  // Sinta: iris violet kreatif, tahi lalat bawah mata, blush lebih terasa
  visual:       { iris: '#6d4aa0', brow: '#3a2418', browW: 14, eyeW: 102, eyeH: 72, lash: true,  lip: '#c05a72', blush: 0.26, mole: true },
  // Raka: alis tajam, tatapan percaya diri
  video:        { iris: '#33241a', brow: '#1d1a17', browW: 16, eyeW: 96, eyeH: 62, lash: false, lip: '#8f5240', blush: 0.08, sharpBrow: true },
  // Laras: mata lembut, iris hazel, lip tint coral
  optimizer:    { iris: '#7a5a2e', brow: '#2e2620', browW: 13,  eyeW: 100, eyeH: 68, lash: true,  lip: '#c06a52', blush: 0.20 },
  // Bima: alis tebal + kumis menyambung jenggot
  publisher:    { iris: '#3d281a', brow: '#241c16', browW: 18, eyeW: 96, eyeH: 64, lash: false, lip: '#8f5240', blush: 0.08, mustache: true },
  // Fajar: santai, kelopak agak turun, iris hijau
  analytics:    { iris: '#3f6b3a', brow: '#1d1a17', browW: 14, eyeW: 98, eyeH: 64, lash: false, lip: '#9c5a4a', blush: 0.12, sleepy: true },
  // Galih: alis abu rapi (di balik kacamata), iris biru-abu, presisi
  qa:           { iris: '#4a5f74', brow: '#4a4a4a', browW: 14, eyeW: 98, eyeH: 66, lash: false, lip: '#96604e', blush: 0.10 },
};

const W = 512, H = 384;
// posisi fitur di canvas patch (lihat geometri di makeFaceMesh)
const EYE_Y = 172, EYE_DX = 118, BROW_Y = 108, NOSE_Y = 234, MOUTH_Y = 306;

function drawFace(g: CanvasRenderingContext2D, t: FaceTraits, status: FaceMood) {
  g.clearRect(0, 0, W, H);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const cx = W / 2;

  // --- parameter ekspresi per status ---
  const ex = {
    browLift: 0, browTilt: 0, browRaiseOne: 0,   // tilt: + ujung dalam turun (fokus), - ujung dalam naik (khawatir)
    lid: t.sleepy ? 0.28 : 0.08,                 // seberapa tertutup kelopak atas
    gazeX: 0, gazeY: 0, wide: 1,
    mouth: 'smile' as 'smile' | 'flat' | 'frown' | 'grin' | 'purse' | 'wave' | 'small',
    blushBoost: 1, sweat: false, happyEyes: false,
  };
  if (status === 'working') { ex.browTilt = 10; ex.browLift = 6; ex.lid = 0.30; ex.gazeY = 5; ex.mouth = 'flat'; }
  if (status === 'waiting') { ex.gazeX = 9; ex.mouth = 'small'; ex.lid = 0.16; }
  if (status === 'blocked' || status === 'failed') {
    ex.browTilt = -13; ex.browLift = -8; ex.wide = 1.18; ex.lid = 0.0;
    ex.mouth = status === 'blocked' ? 'wave' : 'frown'; ex.sweat = status === 'blocked'; ex.blushBoost = 0.6;
  }
  if (status === 'review') { ex.browRaiseOne = -16; ex.lid = 0.34; ex.gazeX = -8; ex.gazeY = -6; ex.mouth = 'purse'; }
  if (status === 'done') { ex.happyEyes = true; ex.mouth = 'grin'; ex.blushBoost = 1.7; ex.browLift = -4; }
  if (status === 'idle') { ex.mouth = 'smile'; }
  if (status === 'calm') { ex.gazeX = 6; ex.lid = 0.14; ex.mouth = 'smile'; }
  if (status === 'relaxed') { ex.gazeY = 2; ex.lid = 0.24; ex.mouth = 'smile'; ex.blushBoost = 1.25; }
  if (status === 'driving') { ex.browTilt = 7; ex.browLift = 3; ex.lid = 0.24; ex.gazeY = 3; ex.mouth = 'flat'; }

  // --- blush pipi halus ---
  for (const sx of [-1, 1]) {
    const bx = cx + sx * 152, by = 248;
    const grad = g.createRadialGradient(bx, by, 4, bx, by, 44);
    grad.addColorStop(0, `rgba(232,120,110,${Math.min(0.62, t.blush * 1.5 * ex.blushBoost)})`);
    grad.addColorStop(1, 'rgba(232,120,110,0)');
    g.fillStyle = grad;
    g.beginPath(); g.ellipse(bx, by, 46, 30, 0, 0, Math.PI * 2); g.fill();
  }

  // --- freckles melintasi hidung/pipi ---
  if (t.freckles) {
    g.fillStyle = 'rgba(146,90,52,.55)';
    const dots: Array<[number, number, number]> = [
      [-58, 232, 4], [-38, 240, 3.4], [-18, 234, 3], [0, 238, 3.2], [20, 233, 3],
      [40, 241, 3.4], [60, 231, 4], [-84, 244, 3], [86, 243, 3], [-30, 250, 2.6], [32, 251, 2.6],
    ];
    for (const [dx, dy, r] of dots) { g.beginPath(); g.arc(cx + dx, dy, r, 0, Math.PI * 2); g.fill(); }
  }

  // --- mata ---
  for (const sx of [-1, 1]) {
    const exx = cx + sx * EYE_DX, eyy = EYE_Y;
    const ew = t.eyeW, eh = t.eyeH * ex.wide;
    if (ex.happyEyes) {
      // mata senyum melengkung (done)
      g.strokeStyle = '#2b1d16'; g.lineWidth = 14;
      g.beginPath(); g.arc(exx, eyy + 12, ew * 0.42, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
    } else {
      // putih mata almond
      g.fillStyle = '#fffdf8';
      g.beginPath();
      g.moveTo(exx - ew / 2, eyy);
      g.quadraticCurveTo(exx, eyy - eh * 0.95, exx + ew / 2, eyy);
      g.quadraticCurveTo(exx, eyy + eh * 0.72, exx - ew / 2, eyy);
      g.closePath(); g.fill();
      // iris + pupil + highlight, terpotong bentuk mata
      g.save(); g.clip();
      const ix = exx + ex.gazeX, iy = eyy + 2 + ex.gazeY;
      g.fillStyle = t.iris;
      g.beginPath(); g.arc(ix, iy, eh * 0.52, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1c120c';
      g.beginPath(); g.arc(ix, iy, eh * 0.27, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.95)';
      g.beginPath(); g.arc(ix - eh * 0.18, iy - eh * 0.2, eh * 0.15, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(ix + eh * 0.16, iy + eh * 0.18, eh * 0.08, 0, Math.PI * 2); g.fill();
      // kelopak atas menutup sebagian (fokus/santai/mikir)
      if (ex.lid > 0.02) {
        g.fillStyle = 'rgba(120,72,44,.20)';
        g.fillRect(exx - ew / 2 - 4, eyy - eh, ew + 8, eh * (0.55 + ex.lid));
      }
      g.restore();
      // garis kelopak atas + bulu mata
      g.strokeStyle = '#2b1d16'; g.lineWidth = t.lash ? 12 : 10;
      g.beginPath();
      g.moveTo(exx - ew / 2, eyy - 1);
      g.quadraticCurveTo(exx, eyy - eh * (0.98 - ex.lid * 0.55), exx + ew / 2, eyy - 1);
      g.stroke();
      if (t.lash) {
        const ox = exx + sx * ew / 2;
        g.lineWidth = 10;
        g.beginPath(); g.moveTo(ox, eyy - 2);
        g.quadraticCurveTo(ox + sx * 14, eyy - 10, ox + sx * 20, eyy - 20); g.stroke();
      }
      // garis bawah mata halus
      g.strokeStyle = 'rgba(90,55,35,.5)'; g.lineWidth = 5.5;
      g.beginPath();
      g.moveTo(exx - ew * 0.34, eyy + eh * 0.42);
      g.quadraticCurveTo(exx, eyy + eh * 0.62, exx + ew * 0.34, eyy + eh * 0.42);
      g.stroke();
    }
    // --- alis ---
    const lift = ex.browLift + (sx < 0 ? ex.browRaiseOne : 0);
    const innerY = BROW_Y + lift + ex.browTilt;
    const outerY = BROW_Y + lift - ex.browTilt * 0.35 + (t.sharpBrow ? 4 : 0);
    const xIn = exx - sx * ew * 0.46, xOut = exx + sx * ew * 0.52;
    g.strokeStyle = t.brow; g.lineWidth = t.browW;
    g.beginPath();
    g.moveTo(xIn, innerY);
    g.quadraticCurveTo(exx, Math.min(innerY, outerY) - 13, xOut, outerY);
    g.stroke();
  }

  // tahi lalat bawah mata (Sinta)
  if (t.mole) {
    g.fillStyle = 'rgba(70,42,26,.9)';
    g.beginPath(); g.arc(cx - EYE_DX - 34, EYE_Y + 46, 5, 0, Math.PI * 2); g.fill();
  }

  // --- hidung halus: bayangan jembatan + lengkung ujung/nostril ---
  g.strokeStyle = 'rgba(140,82,46,.62)'; g.lineWidth = 8;
  g.beginPath(); g.moveTo(cx + 7, 196); g.quadraticCurveTo(cx + 13, 216, cx + 8, NOSE_Y - 4); g.stroke();
  g.strokeStyle = 'rgba(112,62,34,.78)'; g.lineWidth = 9;
  g.beginPath();
  g.moveTo(cx - 15, NOSE_Y + 2);
  g.quadraticCurveTo(cx, NOSE_Y + 13, cx + 15, NOSE_Y + 2);
  g.stroke();
  g.fillStyle = 'rgba(120,70,40,.55)';
  for (const sx of [-1, 1]) { g.beginPath(); g.arc(cx + sx * 13, NOSE_Y + 3, 3.6, 0, Math.PI * 2); g.fill(); }

  // --- kumis (Bima) di atas mulut, menyambung jenggot geometri ---
  if (t.mustache) {
    g.fillStyle = t.brow;
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx, MOUTH_Y - 30);
      g.quadraticCurveTo(cx + sx * 44, MOUTH_Y - 42, cx + sx * 62, MOUTH_Y - 18);
      g.quadraticCurveTo(cx + sx * 34, MOUTH_Y - 12, cx, MOUTH_Y - 16);
      g.closePath(); g.fill();
    }
  }

  // --- mulut per ekspresi ---
  g.strokeStyle = t.lip; g.fillStyle = t.lip; g.lineWidth = 12;
  const my = MOUTH_Y + (t.mustache ? 6 : 0);
  if (ex.mouth === 'smile') {
    g.beginPath(); g.arc(cx, my - 20, 44, Math.PI * 0.18, Math.PI * 0.82); g.stroke();
  } else if (ex.mouth === 'grin') {
    g.beginPath();
    g.moveTo(cx - 52, my - 16);
    g.quadraticCurveTo(cx, my + 52, cx + 52, my - 16);
    g.quadraticCurveTo(cx, my + 2, cx - 52, my - 16);
    g.closePath(); g.fill();
    g.fillStyle = '#fff8ee'; // gigi atas
    g.beginPath();
    g.moveTo(cx - 45, my - 14);
    g.quadraticCurveTo(cx, my + 4, cx + 45, my - 14);
    g.quadraticCurveTo(cx, my + 18, cx - 45, my - 14);
    g.closePath(); g.fill();
  } else if (ex.mouth === 'flat') {
    g.beginPath(); g.moveTo(cx - 34, my); g.quadraticCurveTo(cx, my + 6, cx + 34, my); g.stroke();
  } else if (ex.mouth === 'small') {
    g.beginPath(); g.arc(cx, my + 2, 14, 0, Math.PI * 2); g.stroke();
  } else if (ex.mouth === 'purse') {
    g.beginPath(); g.moveTo(cx - 6, my + 2); g.quadraticCurveTo(cx + 14, my - 6, cx + 34, my + 2); g.stroke();
  } else if (ex.mouth === 'wave') {
    g.beginPath();
    g.moveTo(cx - 38, my + 6);
    g.quadraticCurveTo(cx - 19, my - 10, cx, my + 5);
    g.quadraticCurveTo(cx + 19, my + 18, cx + 38, my + 4);
    g.stroke();
  } else { // frown
    g.beginPath(); g.arc(cx, my + 40, 40, Math.PI * 1.22, Math.PI * 1.78); g.stroke();
  }

  // tetes keringat khawatir (blocked)
  if (ex.sweat) {
    g.fillStyle = 'rgba(96,178,232,.92)';
    const sxp = cx + 196, syp = 128;
    g.beginPath();
    g.moveTo(sxp, syp - 26);
    g.quadraticCurveTo(sxp + 17, syp + 6, sxp + 13, syp + 18);
    g.quadraticCurveTo(sxp + 8, syp + 30, sxp, syp + 30);
    g.quadraticCurveTo(sxp - 8, syp + 30, sxp - 13, syp + 18);
    g.quadraticCurveTo(sxp - 17, syp + 6, sxp, syp - 26);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.beginPath(); g.arc(sxp - 5, syp + 12, 4, 0, Math.PI * 2); g.fill();
  }
}

export interface AgentFace {
  /** mesh patch wajah menghadap +z; putar Y PI untuk avatar menghadap -z.
   *  scale < 1 untuk kepala lebih kecil (penumpang/pengunjung r=0,35 -> 0,67) */
  makeMesh: (scale?: number) => THREE.Mesh;
  setExpression: (status: FaceStatus) => void;
}

const faceGeo = new THREE.SphereGeometry(1, 20, 14, Math.PI / 2 - 0.85, 1.7, 0.92, 1.35);
const faceMatCache = new WeakMap<THREE.CanvasTexture, THREE.MeshStandardMaterial>();
function faceMesh(tex: THREE.CanvasTexture, scale = 1): THREE.Mesh {
  let mat = faceMatCache.get(tex);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      map: tex, transparent: true, roughness: 0.75, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2,
    });
    faceMatCache.set(tex, mat);
  }
  const m = new THREE.Mesh(faceGeo, mat);
  // sedikit di atas permukaan kepala ellipsoid agent (0.52/0.58/0.54)
  m.scale.set(0.532 * scale, 0.592 * scale, 0.552 * scale);
  m.renderOrder = 3;
  m.castShadow = false; m.receiveShadow = false;
  m.userData.sharedGeometry = true;   // geometri pool: jangan dispose per orang
  m.userData.isFace = true;
  return m;
}

export function createAgentFace(key: string): AgentFace {
  const traits = TRAITS[key] ?? TRAITS.orchestrator;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  let current: FaceStatus | null = null;
  const setExpression = (status: FaceStatus) => {
    if (status === current) return;
    current = status;
    drawFace(g, traits, status);
    tex.needsUpdate = true;
  };
  setExpression('idle');
  return { makeMesh: (scale = 1) => faceMesh(tex, scale), setExpression };
}

// ---------- wajah orang non-agent (penumpang, pengunjung CAFE, server) ----------
// Pool terbatas: 8 varian ciri x 2 mood, canvas/material dibuat sekali lalu
// dipakai bersama semua figur (1 mesh wajah per orang, tanpa tekstur baru
// per spawn). Varian 3 berkacamata & 5 berkumis diselaraskan dengan
// aksesoris geometri di passengers.ts/cafe.ts (i % 8).
const PEOPLE_TRAITS: FaceTraits[] = [
  { iris: '#4a2f1d', brow: '#2e2620', browW: 15, eyeW: 98,  eyeH: 66, lash: false, lip: '#9c5a4a', blush: 0.10 },
  { iris: '#5a3420', brow: '#1d1a17', browW: 13, eyeW: 102, eyeH: 64, lash: true,  lip: '#b44a5e', blush: 0.20, freckles: true },
  { iris: '#3f6b3a', brow: '#5a3a22', browW: 14, eyeW: 100, eyeH: 72, lash: true,  lip: '#c06a52', blush: 0.22 },
  { iris: '#4a5f74', brow: '#4a4a4a', browW: 13, eyeW: 98,  eyeH: 64, lash: false, lip: '#96604e', blush: 0.10 },
  { iris: '#7a5a2e', brow: '#241c16', browW: 14, eyeW: 100, eyeH: 68, lash: true,  lip: '#b0624f', blush: 0.24, mole: true },
  { iris: '#33241a', brow: '#241c16', browW: 17, eyeW: 96,  eyeH: 62, lash: false, lip: '#8f5240', blush: 0.08, mustache: true },
  { iris: '#b06a1e', brow: '#3a2418', browW: 13, eyeW: 104, eyeH: 76, lash: true,  lip: '#c05a72', blush: 0.26, freckles: true },
  { iris: '#5a6b35', brow: '#1d1a17', browW: 15, eyeW: 98,  eyeH: 62, lash: false, lip: '#9c5a4a', blush: 0.12, sleepy: true, sharpBrow: true },
];
const peopleFaceCache = new Map<string, THREE.CanvasTexture>();
export function peopleFaceMesh(variant: number, mood: PeopleMood, scale = 0.67): THREE.Mesh {
  const v = ((variant % PEOPLE_TRAITS.length) + PEOPLE_TRAITS.length) % PEOPLE_TRAITS.length;
  const key = `${v}-${mood}`;
  let tex = peopleFaceCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    drawFace(canvas.getContext('2d')!, PEOPLE_TRAITS[v], mood);
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    peopleFaceCache.set(key, tex);
  }
  return faceMesh(tex, scale);
}
