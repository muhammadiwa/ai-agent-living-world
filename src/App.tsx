import { useEffect, useRef } from 'react';
import type { EngineApi, SheetName, WorldContext } from './types';
import { createUiBridge, getHud, setHud, useHud } from './state/store';
import { createWorld } from './three/createWorld';
import { TitleCard } from './components/hud/TitleCard';
import { ClockPill } from './components/hud/ClockPill';
import { IconRail, MobileNav, type RailKey } from './components/hud/IconRail';
import { Toolbar } from './components/hud/Toolbar';
import { AgentPanel } from './components/hud/AgentPanel';
import { PipelinePanel } from './components/hud/PipelinePanel';
import { ActivityPanel } from './components/hud/ActivityPanel';
import { SettingsPanel } from './components/hud/SettingsPanel';

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const apiRef = useRef<EngineApi | null>(null);
  const hud = useHud();
  // hook audit: hitung render App/HUD (bukti update FPS tidak me-render HUD)
  (window as any).__hudRenderCount = ((window as any).__hudRenderCount ?? 0) + 1;

  useEffect(() => {
    if (!canvasRef.current || apiRef.current) return;
    let ctx: WorldContext | null = null;
    const ui = createUiBridge(() => ctx);
    apiRef.current = createWorld(canvasRef.current, ui, (c) => { ctx = c; });
    // hook audit lama dipertahankan
    (window as any).__openSheet = (name: SheetName | null) => setHud({ sheet: name });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHud({ sheet: null });
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  // Focus-trap sheet dialog (aria-modal): fokus masuk ke sheet saat dibuka,
  // Tab/Shift+Tab berputar di dalam sheet saja, dan fokus kembali ke tombol
  // pembuka saat sheet ditutup (Escape, tombol X, klik backdrop, rail).
  useEffect(() => {
    if (!hud.sheet) return;
    const opener = document.activeElement instanceof HTMLElement
      ? document.activeElement : null;
    const sheetEl = document.querySelector<HTMLElement>('.sheet.open');
    if (!sheetEl) return;
    const focusables = () => [...sheetEl.querySelectorAll<HTMLElement>(
      'button:not([disabled]), select:not([disabled]), input:not([disabled]), '
      + 'textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    )].filter((el) => el.getClientRects().length > 0);
    // fokus awal ke elemen pertama (tombol tutup) agar Tab berikutnya logis
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) { e.preventDefault(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !sheetEl.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !sheetEl.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    addEventListener('keydown', onKey, true);
    return () => {
      removeEventListener('keydown', onKey, true);
      // kembalikan fokus ke pembuka (bila masih ada di dokumen)
      if (opener && document.contains(opener)) opener.focus();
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

  const agentVisible = (hud.interiorMode || hud.agentOpen) && !hud.agentHidden;
  const railActive: RailKey | null = hud.sheet ?? (agentVisible ? 'agent' : null);

  const appClass = 'app'
    + (hud.interiorMode ? ' interior-mode' : '')
    + (hud.agentOpen ? ' agent-open' : '')
    + (hud.agentHidden ? ' agent-hidden' : '');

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
      <div className={`sheet-backdrop${hud.sheet ? ' open' : ''}`} id="sheet-backdrop"
        onClick={() => setHud({ sheet: null })} />
      <PipelinePanel open={hud.sheet === 'pipeline'}
        onClose={() => setHud({ sheet: null })} />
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
