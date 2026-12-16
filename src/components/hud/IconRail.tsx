import { RailIcons } from './icons';

export type RailKey = 'gedung' | 'agent' | 'pipeline' | 'aktivitas' | 'pengaturan';

const ITEMS: { key: RailKey; title: string; tip: string }[] = [
  { key: 'gedung', title: 'Gedung', tip: 'Gedung' },
  { key: 'agent', title: 'Agent', tip: '10 Agent Clone' },
  { key: 'pipeline', title: 'Pipeline', tip: 'Pipeline Konten' },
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
        <button key={it.key} type="button" data-rail={it.key} title={it.title}
          aria-pressed={active === it.key}
          className={active === it.key ? 'active' : ''}
          onClick={() => onRail(it.key)}>
          {RailIcons[it.key]}
          {it.key === 'agent' && <span className="rail-badge">10</span>}
          <span className="tip">{it.tip}</span>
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
    gedung: 'Gedung', agent: 'Agent', pipeline: 'Pipeline',
    aktivitas: 'Aktivitas', pengaturan: 'Atur',
  };
  return (
    <nav className="mobile-nav" aria-label="Panel Living World">
      {ITEMS.map((it) => (
        <button key={it.key} type="button" data-rail={it.key}
          aria-pressed={active === it.key}
          className={active === it.key ? 'active' : ''}
          onClick={() => onRail(it.key)}>
          {RailIcons[it.key]}
          {it.key === 'agent' && <span className="rail-badge">10</span>}
          {labels[it.key]}
        </button>
      ))}
    </nav>
  );
}
