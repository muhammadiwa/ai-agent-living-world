import type * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export type AgentStatus =
  | 'idle' | 'working' | 'waiting' | 'blocked' | 'review' | 'done' | 'failed';

export interface AgentDef {
  key: string;
  name: string;
  role: string;
  color: number;
  [extra: string]: unknown;
}

/** Snapshot agent untuk React HUD (bukan objek Three). */
export interface AgentView {
  key: string;
  name: string;
  role: string;
  colorHex: string;
  status: AgentStatus;
  statusLabel: string;
  statusColorHex: string;
  task: string;
  loc: string;
}

export interface ActivityEntry {
  time: string;
  text: string;
}

export type SheetName = 'pipeline' | 'aktivitas' | 'pengaturan';
export type ViewName =
  | 'semua' | 'gedung' | 'cafe' | 'futsal' | 'halte' | 'taman'
  | 'l1' | 'l2' | 'l3' | 'l4';

/**
 * Jembatan engine Three -> React. Engine memanggil ini hanya saat ada
 * perubahan nyata (status, view, fps 2x/detik), tidak pernah per frame.
 */
export interface UiBridge {
  setActiveView(view: ViewName | null): void;
  setInteriorMode(on: boolean): void;
  setTimeModeValue(mode: string): void;
  setFps(fps: number): void;
  refreshAgents(): void;
  onAgentStatus(agent: AgentDef, from: AgentStatus, to: AgentStatus, task: string): void;
  logActivity(agent: AgentDef, text: string): void;
}

/** API publik engine yang dipanggil React HUD. */
export interface EngineApi {
  setView(view: ViewName): void;
  focusAgent(key: string): boolean;
  demoStatus(): void;
  resetStatus(): void;
  setQuality(value: string): void;
  setTimeMode(mode: string): void;
  setAgentStatus(key: string, status: AgentStatus, task?: string, note?: string): boolean;
}

/**
 * Konteks bersama antar-modul dunia. Field inti terketik; sisanya registry
 * modul (hasil migrasi bertahap dari main.js) yang diisi tiap modul lewat
 * Object.assign(ctx, {...}) di akhir fungsi init-nya. State mutable yang
 * diubah lintas modul selalu lewat ctx.<nama> agar tidak ada salinan basi.
 */
export interface WorldContext {
  canvas: HTMLCanvasElement;
  ui: UiBridge;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  [key: string]: any;
}
