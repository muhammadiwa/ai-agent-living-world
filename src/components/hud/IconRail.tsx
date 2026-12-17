import { useEffect, useRef } from 'react';
import { RailIcons } from './icons';

export type RailKey =
  | 'gedung' | 'agent' | 'tugas' | 'pipeline' | 'analitik' | 'aktivitas'
  | 'pengaturan';

const ITEMS: { key: RailKey; title: string; tip: string }[] = [
  { key: 'gedung', title: 'Gedung', tip: 'Gedung' },
  { key: 'agent', title: 'Agent', tip: '10 Agent Clone' },
  { key: 'tugas', title: 'Tugas', tip: 'Tugas Agent' },
  { key: 'pipeline', title: 'Pipeline', tip: 'Pipeline Konten' },
  { key: 'analitik', title: 'Analitik', tip: 'Analitik Status' },
  { key: 'aktivitas', title: 'Aktivitas', tip: 'Aktivitas' },
  { key: 'pengaturan', title: 'Pengaturan', tip: 'Pengaturan' },
];

export function IconRail({ active, onRail }: {
  active: RailKey | null;
  onRail: (key: RailKey) => void;
}) {
  return (
    <nav className="rail pop" aria-label="Panel Living World">
      {ITEMS.map((it) => (
        <button key={it.key} type="button" data-rail={it.key}
          aria-label={it.tip}
          aria-pressed={active === it.key}
          className={active === it.key ? 'active' : ''}
          onClick={() => onRail(it.key)}>
          {RailIcons[it.key]}
          {it.key === 'agent' && <span className="rail-badge" aria-hidden="true">10</span>}
          <span className="tip" aria-hidden="true">
            {it.tip} <kbd>{ITEMS.indexOf(it) + 1}</kbd>
          </span>
        </button>
      ))}
    </nav>
  );
}

export function MobileNav({ active, onRail }: {
  active: RailKey | null;
  onRail: (key: RailKey) => void;
}) {
  const labels: Record<RailKey, string> = {
    gedung: 'Gedung', agent: 'Agent', tugas: 'Tugas', pipeline: 'Pipeline',
    analitik: 'Analitik', aktivitas: 'Aktivitas', pengaturan: 'Atur',
  };
  const navRef = useRef<HTMLElement>(null);
  // 6 item: di layar sangat sempit nav bisa digeser horizontal; item aktif
  // selalu digeser masuk agar tidak tersembunyi di luar tepi.
  useEffect(() => {
    if (!active) return;
    navRef.current
      ?.querySelector<HTMLElement>(`button[data-rail="${active}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);
  return (
    <nav className="mobile-nav" aria-label="Panel Living World" ref={navRef}>
      {ITEMS.map((it) => (
        <button key={it.key} type="button" data-rail={it.key}
          aria-pressed={active === it.key}
          className={active === it.key ? 'active' : ''}
          onClick={() => onRail(it.key)}>
          {RailIcons[it.key]}
          {it.key === 'agent' && <span className="rail-badge" aria-hidden="true">10</span>}
          {labels[it.key]}
        </button>
      ))}
    </nav>
  );
}
