import { useSyncExternalStore } from 'react';
import type {
  ActivityEntry, AgentDef, AgentStatus, AgentView, SheetName, UiBridge,
  ViewName, WorldContext,
} from '../types';

/**
 * Store HUD eksternal (tanpa library): engine Three menulis lewat UiBridge,
 * React membaca lewat useSyncExternalStore. Update hanya saat perubahan
 * nyata / ter-throttle, tidak ada re-render per frame.
 *
 * Tipe lokal di bawah memperluas types.ts (di luar domain UI/HUD) tanpa
 * mengubahnya: sheet 'tugas', note/updatedAt per agent, kategori aktivitas.
 */
export type HudSheetName = SheetName | 'tugas' | 'analitik';

export interface HudAgentView extends AgentView {
  note: string;
  updatedAt: string | null;
}

export type ActivityCategory =
  | 'Status' | 'Tugas' | 'Catatan' | 'Luar ruangan' | 'Aktivitas';

export interface HudActivityEntry extends ActivityEntry {
  category: ActivityCategory;
}

export interface HudState {
  agents: HudAgentView[];
  activity: HudActivityEntry[];
  view: ViewName | null;
  sheet: HudSheetName | null;
  agentOpen: boolean;
  agentHidden: boolean;
  interiorMode: boolean;
  panelCollapsed: boolean;
  quality: string;
  timeMode: string;
}

/** Preferensi HUD yang dipersist di localStorage perangkat ini. */
const PREF_KEYS = {
  quality: 'living-world.quality',
  timeMode: 'living-world.timeMode',
  panelCollapsed: 'living-world.panelCollapsed',
} as const;
const QUALITY_VALUES = ['1', '1.5', '2', 'auto'];
const TIME_VALUES = ['auto', 'siang', 'senja', 'malam'];

function readPref(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // mode privat / storage diblokir: pakai default, jangan crash
  }
}

function writePref(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* preferensi hanya kenyamanan; gagal simpan tidak boleh mengganggu HUD */
  }
}

export function persistQuality(value: string) {
  if (QUALITY_VALUES.includes(value)) writePref(PREF_KEYS.quality, value);
}
export function persistTimeMode(value: string) {
  if (TIME_VALUES.includes(value)) writePref(PREF_KEYS.timeMode, value);
}
export function persistPanelCollapsed(value: boolean) {
  writePref(PREF_KEYS.panelCollapsed, value ? '1' : '0');
}

const storedQuality = readPref(PREF_KEYS.quality);
const storedTimeMode = readPref(PREF_KEYS.timeMode);

let state: HudState = {
  agents: [],
  activity: [],
  view: 'semua',
  sheet: null,
  agentOpen: false,
  agentHidden: false,
  interiorMode: false,
  panelCollapsed: readPref(PREF_KEYS.panelCollapsed) === '1',
  quality: storedQuality && QUALITY_VALUES.includes(storedQuality)
    ? storedQuality : 'auto',
  timeMode: storedTimeMode && TIME_VALUES.includes(storedTimeMode)
    ? storedTimeMode : 'auto',
};

const listeners = new Set<() => void>();

export function setHud(patch: Partial<HudState>) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

export function getHud(): HudState {
  return state;
}

export function useHud(): HudState {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
  );
}

/**
 * FPS di store TERPISAH: update 2x/detik hanya me-render komponen yang
 * berlangganan FPS (angka di Pengaturan), bukan seluruh HUD. Bridge juga
 * hanya meneruskan nilai saat sheet Pengaturan terbuka — di luar itu tidak
 * ada yang menampilkan FPS, jadi tidak ada render sama sekali.
 */
let fpsValue: number | null = null;
const fpsListeners = new Set<() => void>();

export function useFps(): number | null {
  return useSyncExternalStore(
    (fn) => {
      fpsListeners.add(fn);
      return () => fpsListeners.delete(fn);
    },
    () => fpsValue,
  );
}

function setFpsValue(fps: number) {
  if (state.sheet !== 'pengaturan') return;
  if (fpsValue === fps) return;
  fpsValue = fps;
  fpsListeners.forEach((fn) => fn());
}

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

/** Koersi teks status yang sama dengan agents/status.ts (maks 280 char). */
const cleanText = (v: unknown): string =>
  (v == null ? '' : String(v)).slice(0, 280);

const nowTime = () => {
  const now = new Date();
  return [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((n) => String(n).padStart(2, '0')).join(':');
};

function pushActivity(category: ActivityCategory, text: string) {
  const entry: HudActivityEntry = { time: nowTime(), text, category };
  setHud({ activity: [entry, ...state.activity].slice(0, 80) });
}

/** Buat UiBridge yang menulis ke store; getCtx memberi akses registry engine. */
export function createUiBridge(getCtx: () => WorldContext | null): UiBridge {
  const refreshAgents = () => {
    const ctx = getCtx();
    if (!ctx?.AGENTS || !ctx?.agentState) return;
    const agents: HudAgentView[] = ctx.AGENTS.map((a: AgentDef) => {
      const s = ctx.agentState[a.key];
      return {
        key: a.key,
        name: a.name,
        role: a.role,
        colorHex: hex(a.color),
        status: s.status,
        statusLabel: ctx.STATUS_LABEL[s.status],
        statusColorHex: hex(ctx.STATUS_COLORS[s.status]),
        task: cleanText(s.task),
        note: cleanText(s.note),
        updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : null,
        loc: ctx.outdoorLocLabel ? ctx.outdoorLocLabel(s) || '' : '',
      };
    });
    setHud({ agents });
  };

  return {
    setActiveView: (view) => setHud({ view }),
    // masuk L1: panel agent tampil otomatis lagi walau sebelumnya disembunyikan
    setInteriorMode: (on) => setHud(on
      ? { interiorMode: true, agentHidden: false }
      : { interiorMode: false }),
    setTimeModeValue: (mode) => {
      if (state.timeMode !== mode) setHud({ timeMode: mode });
    },
    setFps: setFpsValue,
    refreshAgents,
    // Argumen ekstra (prevTask/note/prevNote) dikirim status.ts agar
    // perubahan tugas/catatan ikut ter-log walau status tidak berubah;
    // tanda tangan UiBridge di types.ts tidak memuatnya.
    onAgentStatus: (agent, from, to, task, prevTask?: unknown, note?: unknown, prevNote?: unknown) => {
      refreshAgents();
      const ctx = getCtx();
      const label = (s: AgentStatus) => ctx?.STATUS_LABEL?.[s] ?? s;
      const who = `${agent.name} (${agent.role})`;
      const cleanTask = cleanText(task);
      if (from !== to) {
        pushActivity('Status',
          `${who}: ${label(from)} → ${label(to)}` +
          (cleanTask ? ` — ${cleanTask}` : ''));
        return;
      }
      // status sama: log perubahan tugas/catatan saja (bukan refresh biasa)
      if (prevTask !== undefined && cleanText(prevTask) !== cleanTask) {
        pushActivity('Tugas', cleanTask
          ? `${who}: tugas → “${cleanTask}”`
          : `${who}: tugas dikosongkan`);
      } else if (prevNote !== undefined
        && cleanText(prevNote) !== cleanText(note)) {
        const cleanNote = cleanText(note);
        pushActivity('Catatan', cleanNote
          ? `${who}: catatan → “${cleanNote}”`
          : `${who}: catatan dikosongkan`);
      }
    },
    logActivity: (agent, text) => {
      // outdoor.ts (di luar domain ini) mengirim teks bebas; kategori
      // diturunkan dari teks sumbernya agar label log tetap jujur.
      const category: ActivityCategory =
        text.startsWith('Idle di luar')
        || text.includes('dipanggil kembali ke meja')
          ? 'Luar ruangan' : 'Aktivitas';
      pushActivity(category, `${agent.name} (${agent.role}): ${text}`);
    },
  };
}
