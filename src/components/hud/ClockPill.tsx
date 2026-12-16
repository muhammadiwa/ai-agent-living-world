import { useEffect, useState } from 'react';
import { useHud } from '../../state/store';

function clockNow() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return { clock: `${hh}:${mm}`, hour: now.getHours() + now.getMinutes() / 60 };
}

/**
 * Fase harus sinkron dengan scene (three/timeMode.ts): mode manual
 * siang/senja/malam menang atas jam; mode auto memakai batas yang sama
 * dengan autoTimeName scene (siang 06.00–16.30, senja 16.30–19.00,
 * selebihnya malam) — bukan label jam terpisah.
 */
function scenePhase(timeMode: string, hour: number): string {
  if (timeMode === 'siang') return 'Siang';
  if (timeMode === 'senja') return 'Senja';
  if (timeMode === 'malam') return 'Malam';
  if (hour >= 6 && hour < 16.5) return 'Siang';
  if (hour >= 16.5 && hour < 19) return 'Senja';
  return 'Malam';
}

export function ClockPill() {
  const { agents, timeMode } = useHud();
  const [{ clock, hour }, setClock] = useState(clockNow);
  useEffect(() => {
    const id = setInterval(() => {
      setClock((prev) => {
        const next = clockNow();
        return prev.clock === next.clock && prev.hour === next.hour
          ? prev : next;
      });
    }, 10000);
    return () => clearInterval(id);
  }, []);
  const phase = scenePhase(timeMode, hour);
  const manual = timeMode !== 'auto';
  const demo = agents.some((a) => a.task.startsWith('[DEMO]'));
  const aktif = agents.filter((a) => ['working', 'waiting', 'review'].includes(a.status)).length;
  const bekerja = agents.filter((a) => a.status === 'working').length;
  const perhatian = agents.filter((a) => ['blocked', 'failed'].includes(a.status)).length;
  return (
    <div className="hud-status pop" aria-label="Jam dan ringkasan status agent">
      <span className="hud-clock">{clock}</span>
      <span className="hud-phase">
        {phase}
        {manual && <span className="hud-phase-manual"> · manual</span>}
      </span>
      {demo && (
        <span className="demo-badge" title="Status contoh [DEMO] aktif — bukan pekerjaan nyata"
          aria-label="Status contoh demo aktif">
          DEMO
        </span>
      )}
      <span className="hud-sep" aria-hidden="true" />
      <span className="hud-counts" role="status"
        aria-label={`${aktif} agent aktif, ${bekerja} bekerja, ${perhatian} perlu perhatian${demo ? ', status contoh demo aktif' : ''}`}>
        <b>{aktif}</b> aktif · <b>{bekerja}</b> bekerja ·{' '}
        <span className={perhatian ? 'warn' : ''}><b>{perhatian}</b> perhatian</span>
      </span>
    </div>
  );
}
