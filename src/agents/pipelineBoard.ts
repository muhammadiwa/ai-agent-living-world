import * as THREE from 'three';
import type { WorldContext } from '../types';
import { PIPE_COLS } from './pipelineData';

/** Modul hasil migrasi dari main.js (baris 3141-3237), perilaku dipertahankan. */
export function buildPipelineBoard(ctx: WorldContext) {
  const { canvas, M, box, mullMat, interior, STATUS_COLORS, agentState } = ctx;
// ---------- papan pipeline dinding belakang (gaya n8n) ----------
const pipeCanvas = document.createElement('canvas');
pipeCanvas.width = 2048; pipeCanvas.height = 280;
const pipeTex = new THREE.CanvasTexture(pipeCanvas);
pipeTex.colorSpace = THREE.SRGBColorSpace; pipeTex.anisotropy = 8;
function drawPipeline() {
  const g = pipeCanvas.getContext('2d')!;
  const W = 2048, H = 280;
  g.fillStyle = '#1b2430'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(245,239,226,.16)';
  for (let x = 16; x < W; x += 32) for (let y = 48; y < H; y += 32) {
    g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill();
  }
  // header editor
  g.fillStyle = '#141c26'; g.fillRect(0, 0, W, 40);
  g.fillStyle = '#f0c98a'; g.font = '700 24px "Segoe UI", system-ui, sans-serif';
  g.textAlign = 'left'; g.fillText('Content Production Pipeline', 22, 29);
  g.fillStyle = 'rgba(245,239,226,.6)'; g.font = '500 21px "Segoe UI", system-ui, sans-serif';
  g.fillText('QA = tahap wajib ✓ · Human Approval dulu!', 560, 29);
  g.fillStyle = '#3cb86a'; g.beginPath(); g.arc(W - 150, 20, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(245,239,226,.85)'; g.font = '600 21px "Segoe UI", system-ui, sans-serif';
  g.fillText('Active', W - 132, 28);
  const colX = PIPE_COLS.map((_, i) => 118 + i * 202);
  const nodeW = 172;
  const centers = PIPE_COLS.map((col, i) => col.map((n, j) => ({
    ...n, x: colX[i],
    y: col.length === 1 ? 162 : (j === 0 ? 104 : 220),
    h: col.length === 1 ? 118 : 92,
  })));
  // konektor melengkung antar kolom (split/merge untuk cabang paralel)
  g.lineWidth = 5;
  for (let i = 0; i < centers.length - 1; i++) {
    for (const a of centers[i]) for (const b of centers[i + 1]) {
      const x1 = a.x + nodeW / 2, x2 = b.x - nodeW / 2;
      g.strokeStyle = 'rgba(240,201,138,.75)';
      g.beginPath(); g.moveTo(x1, a.y);
      g.bezierCurveTo(x1 + 42, a.y, x2 - 42, b.y, x2 - 8, b.y); g.stroke();
      g.fillStyle = 'rgba(240,201,138,.9)';
      g.beginPath(); g.moveTo(x2, b.y); g.lineTo(x2 - 13, b.y - 7); g.lineTo(x2 - 13, b.y + 7);
      g.closePath(); g.fill();
      // port
      g.fillStyle = '#f0c98a';
      g.beginPath(); g.arc(x1, a.y, 6, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x2, b.y, 6, 0, Math.PI * 2); g.fill();
    }
  }
  // node
  for (const col of centers) for (const n of col) {
    const st = n.key ? agentState[n.key].status : null;
    const stColor = st ? '#' + STATUS_COLORS[st].toString(16).padStart(6, '0')
      : (n.label === 'Human' ? '#e8a13c' : '#8a97a5');
    g.fillStyle = '#26313d';
    g.beginPath(); g.roundRect(n.x - nodeW / 2, n.y - n.h / 2, nodeW, n.h, 16); g.fill();
    g.strokeStyle = stColor; g.lineWidth = st && st !== 'idle' ? 5 : 3; g.stroke();
    // ikon
    g.fillStyle = 'rgba(240,201,138,.16)';
    g.beginPath(); g.arc(n.x - nodeW / 2 + 34, n.y - n.h / 2 + 34, 21, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f0c98a'; g.font = '700 27px "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'center'; g.fillText(n.icon, n.x - nodeW / 2 + 34, n.y - n.h / 2 + 44);
    // badge status
    g.fillStyle = stColor;
    g.beginPath(); g.arc(n.x + nodeW / 2 - 20, n.y - n.h / 2 + 20, 10, 0, Math.PI * 2); g.fill();
    g.textAlign = 'left';
    g.fillStyle = '#f5efe2'; g.font = '700 31px "Segoe UI", system-ui, sans-serif';
    g.fillText(n.label, n.x - nodeW / 2 + 16, n.y + 12);
    g.fillStyle = 'rgba(245,239,226,.68)'; g.font = '500 23px "Segoe UI", system-ui, sans-serif';
    g.fillText(n.sub, n.x - nodeW / 2 + 16, n.y + 42);
  }
  pipeTex.needsUpdate = true;
}
drawPipeline();
{
  const frame = box(24.6, 5.5, 0.22, mullMat, 2.5, 3.95, -13.22, interior); // board 19x4,28 di space, diskalakan ke dinding rebuild
  frame.castShadow = false;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(24, 5.14),
    new THREE.MeshStandardMaterial({ map: pipeTex, emissive: 0xffffff, emissiveMap: pipeTex, emissiveIntensity: 0.38, roughness: 0.6 }));
  board.position.set(2.5, 3.95, -13.09); interior.add(board);
  const strip = box(24.6, 0.22, 0.14,
    M(0xff6d5a, { emissive: 0xff6d5a, emissiveIntensity: 1.1 }), 2.5, 1.08, -13.15, interior); // strip coral di bawah board seperti space
  strip.castShadow = false;
}

  Object.assign(ctx, { PIPE_COLS, pipeCanvas, pipeTex, drawPipeline });
}
