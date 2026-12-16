import { useEffect, useState } from 'react';
import { useHud } from '../../state/store';

function clockNow() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const h = now.getHours();
  const phase = h < 6 ? 'Malam' : h < 11 ? 'Pagi' : h < 16.5 ? 'Siang' : h < 19 ? 'Senja' : 'Malam';   // selaras autoTimeName scene
  return { clock: `${hh}:${mm}`, phase };
}

export function ClockPill() {
  const { agents } = useHud();
  const [{ clock, phase }, setClock] = useState(clockNow);
  useEffect(() => {
    const id = setInterval(() => setClock(clockNow()), 15000);
    return () => clearInterval(id);
  }, []);
  const aktif = agents.filter((a) => ['working', 'waiting', 'review'].includes(a.status)).length;
  const bekerja = agents.filter((a) => a.status === 'working').length;
  const perhatian = agents.filter((a) => ['blocked', 'failed'].includes(a.status)).length;
  return (
    <div className="hud-status pop" aria-label="Jam dan ringkasan status agent">
      <span className="hud-clock">{clock}</span>
      <span className="hud-phase">{phase}</span>
      <span className="hud-sep" />
      <span className="hud-counts">
        <b>{aktif}</b> aktif · <b>{bekerja}</b> bekerja ·{' '}
        <span className={perhatian ? 'warn' : ''}><b>{perhatian}</b> perhatian</span>
      </span>
    </div>
  );
}
