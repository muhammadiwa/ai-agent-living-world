import { useSyncExternalStore } from 'react';
import type {
  ActivityEntry, AgentDef, AgentStatus, AgentView, SheetName, UiBridge,
  ViewName, WorldContext,
} from '../types';

/**
 * Store HUD eksternal (tanpa library): engine Three menulis lewat UiBridge,
 * React membaca lewat useSyncExternalStore. Update hanya saat perubahan
 * nyata / ter-throttle, tidak ada re-render per frame.
 */
export interface HudState {
  agents: AgentView[];
  activity: ActivityEntry[];
  view: ViewName | null;
  sheet: SheetName | null;
  agentOpen: boolean;
  agentHidden: boolean;
  interiorMode: boolean;
  panelCollapsed: boolean;
  quality: string;
  timeMode: string;
}

let state: HudState = {
  agents: [],
  activity: [],
  view: 'semua',
  sheet: null,
  agentOpen: false,
  agentHidden: false,
  interiorMode: false,
  panelCollapsed: false,
  quality: 'auto',
  timeMode: 'auto',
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

/** Buat UiBridge yang menulis ke store; getCtx memberi akses registry engine. */
export function createUiBridge(getCtx: () => WorldContext | null): UiBridge {
  const refreshAgents = () => {
    const ctx = getCtx();
    if (!ctx?.AGENTS || !ctx?.agentState) return;
    const agents: AgentView[] = ctx.AGENTS.map((a: AgentDef) => {
      const s = ctx.agentState[a.key];
      return {
        key: a.key,
        name: a.name,
        role: a.role,
        colorHex: hex(a.color),
        status: s.status,
        statusLabel: ctx.STATUS_LABEL[s.status],
        statusColorHex: hex(ctx.STATUS_COLORS[s.status]),
        task: s.task || '',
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
    onAgentStatus: (agent, from, to, task) => {
      refreshAgents();
      if (from === to) return;
      const ctx = getCtx();
      const now = new Date();
      const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
        .map((n) => String(n).padStart(2, '0')).join(':');
      const label = (s: AgentStatus) => ctx?.STATUS_LABEL?.[s] ?? s;
      const entry: ActivityEntry = {
        time,
        text: `${agent.name} (${agent.role}): ${label(from)} → ${label(to)}` +
          (task ? ` — ${task}` : ''),
      };
      setHud({ activity: [entry, ...state.activity].slice(0, 80) });
    },
    logActivity: (agent, text) => {
      const now = new Date();
      const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
        .map((n) => String(n).padStart(2, '0')).join(':');
      const entry: ActivityEntry = {
        time,
        text: `${agent.name} (${agent.role}): ${text}`,
      };
      setHud({ activity: [entry, ...state.activity].slice(0, 80) });
    },
  };
}
