import { useEffect, useRef, useState } from 'react';
import type { EngineApi, WorldContext } from './types';
import {
  createUiBridge, getHud, setHud, useHud, type HudSheetName,
} from './state/store';
import { createWorld } from './three/createWorld';
import { TitleCard } from './components/hud/TitleCard';
import { ClockPill } from './components/hud/ClockPill';
import { IconRail, MobileNav, type RailKey } from './components/hud/IconRail';
import { Toolbar } from './components/hud/Toolbar';
import { AgentPanel } from './components/hud/AgentPanel';
import { TasksPanel } from './components/hud/TasksPanel';
import { PipelinePanel } from './components/hud/PipelinePanel';
import { ActivityPanel } from './components/hud/ActivityPanel';
import { AnalyticsPanel } from './components/hud/AnalyticsPanel';
import { SettingsPanel } from './components/hud/SettingsPanel';
import { ErrorBoundary, HudErrorFallback } from './components/hud/ErrorBoundary';

function AppInner() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const apiRef = useRef<EngineApi | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const hud = useHud();
  // hook audit: hitung render App/HUD (bukti update FPS tidak me-render HUD)
  (window as any).__hudRenderCount = ((window as any).__hudRenderCount ?? 0) + 1;

  useEffect(() => {
    if (!canvasRef.current || apiRef.current) return;
    // preferensi tersimpan dibaca SEBELUM engine dibuat: init engine
    // melaporkan mode waktu default 'auto' ke store dan akan menimpa nilai
    // tersimpan sebelum sempat diterapkan.
    const prefs = getHud();
    let ctx: WorldContext | null = null;
    const ui = createUiBridge(() => ctx);
    try {
      apiRef.current = createWorld(canvasRef.current, ui, (c) => { ctx = c; });
    } catch (err) {
      setBootError(err instanceof Error ? err.message : String(err));
      return;
    }
    if (prefs.quality !== 'auto') apiRef.current.setQuality(prefs.quality);
    if (prefs.timeMode !== 'auto') apiRef.current.setTimeMode(prefs.timeMode);
    // hook audit lama dipertahankan
    (window as any).__openSheet = (name: HudSheetName | null) =>
      setHud({ sheet: name });
  }, []);


  // Sheet NON-modal: rail/nav/toolbar tetap bisa diklik saat sheet terbuka
  // (tidak ada backdrop, tidak ada focus-trap). Fokus masuk ke judul sheet
  // saat dibuka; saat ditutup fokus kembali ke tombol rail sheet itu bila
  // fokus masih di dalam sheet (atau hilang ke body) — bila pengguna sudah
  // mengklik kontrol lain, fokusnya tidak dicuri.
  useEffect(() => {
    if (!hud.sheet) return;
    const sheetKey = hud.sheet;
    const sheetEl = document.querySelector<HTMLElement>('.sheet.open');
    // shortcut '/' memfokuskan pencarian: jangan timpa dengan judul sheet
    if (!document.activeElement?.id.endsWith('-search')) {
      sheetEl?.querySelector<HTMLElement>('.sheet-title')?.focus();
    }
    return () => {
      const active = document.activeElement;
      const focusInside = !!sheetEl && !!active && sheetEl.contains(active);
      if (!focusInside && active && active !== document.body) return;
      const railBtn = [...document.querySelectorAll<HTMLElement>(
        `[data-rail="${sheetKey}"]`,
      )].find((el) => el.getClientRects().length > 0);
      railBtn?.focus();
    };
  }, [hud.sheet]);

  const onRail = (key: RailKey) => {
    const s = getHud();
    if (key === 'gedung') {
      setHud({ sheet: null });
      apiRef.current?.setView('gedung');
    } else if (key === 'agent') {
      setHud({ sheet: null });
      const visible = (s.interiorMode || s.agentOpen) && !s.agentHidden;
      if (visible) setHud({ agentOpen: false, agentHidden: true });
      else setHud({ agentOpen: !s.interiorMode, agentHidden: false });
    } else {
      setHud({ sheet: s.sheet === key ? null : key });
    }
  };

  // Shortcut keyboard: 1-7 urutan rail, / cari agent di Tugas,
  // ? Pengaturan, Escape tutup sheet. Diabaikan saat mengetik di
  // input/textarea/select atau dengan Ctrl/Meta/Alt (shortcut browser).
  useEffect(() => {
    const RAIL_KEYS: RailKey[] = ['gedung', 'agent', 'tugas', 'pipeline',
      'analitik', 'aktivitas', 'pengaturan'];
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setHud({ sheet: null }); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'
        || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (e.key >= '1' && e.key <= '7') {
        onRail(RAIL_KEYS[Number(e.key) - 1]);
      } else if (e.key === '/') {
        e.preventDefault();
        setHud({ sheet: 'tugas' });
        setTimeout(() =>
          document.getElementById('tugas-search')?.focus(), 90);
      } else if (e.key === '?') {
        setHud({ sheet: 'pengaturan' });
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const agentVisible = (hud.interiorMode || hud.agentOpen) && !hud.agentHidden;
  const railActive: RailKey | null = hud.sheet ?? (agentVisible ? 'agent' : null);

  const appClass = 'app'
    + (hud.interiorMode ? ' interior-mode' : '')
    + (hud.agentOpen ? ' agent-open' : '')
    + (hud.agentHidden ? ' agent-hidden' : '');

  if (bootError) return <HudErrorFallback message={bootError} />;

  return (
    <div className={appClass}>
      <canvas id="scene" ref={canvasRef} />
      <TitleCard />
      <ClockPill />
      <IconRail active={railActive} onRail={onRail} />
      <AgentPanel
        onFocus={(key) => apiRef.current?.focusAgent(key)}
        onDemo={() => apiRef.current?.demoStatus()}
        onReset={() => apiRef.current?.resetStatus()}
      />
      <TasksPanel open={hud.sheet === 'tugas'}
        onClose={() => setHud({ sheet: null })}
        onFocus={(key) => {
          setHud({ sheet: null });
          apiRef.current?.focusAgent(key);
        }} />
      <PipelinePanel open={hud.sheet === 'pipeline'}
        onClose={() => setHud({ sheet: null })} />
      <AnalyticsPanel open={hud.sheet === 'analitik'}
        onClose={() => setHud({ sheet: null })}
        onFocus={(key) => {
          setHud({ sheet: null });
          apiRef.current?.focusAgent(key);
        }} />
      <ActivityPanel open={hud.sheet === 'aktivitas'}
        onClose={() => setHud({ sheet: null })} />
      <SettingsPanel open={hud.sheet === 'pengaturan'}
        onClose={() => setHud({ sheet: null })}
        onQuality={(v) => apiRef.current?.setQuality(v)}
        onTimeMode={(m) => apiRef.current?.setTimeMode(m)}
        onReset={() => apiRef.current?.resetStatus()} />
      <Toolbar view={hud.view} onView={(v) => apiRef.current?.setView(v)} />
      <MobileNav active={railActive} onRail={onRail} />
      <div className="hint">Seret untuk memutar · scroll untuk zoom</div>
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  );
}
