import type { ViewName } from '../../types';

const VIEWS: { key: ViewName; label: string }[] = [
  { key: 'semua', label: 'Semua' },
  { key: 'gedung', label: 'Gedung' },
  { key: 'cafe', label: 'CAFE' },
  { key: 'futsal', label: 'Futsal' },
  { key: 'halte', label: 'Halte' },
  { key: 'taman', label: 'Taman' },
  { key: 'l1', label: 'L1' },
  { key: 'l2', label: 'L2' },
  { key: 'l3', label: 'L3' },
  { key: 'l4', label: 'L4' },
];

export function Toolbar({ view, onView }: {
  view: ViewName | null;
  onView: (view: ViewName) => void;
}) {
  return (
    <nav className="toolbar pop" aria-label="Preset kamera">
      {VIEWS.map((v) => (
        <button key={v.key} data-view={v.key} aria-pressed={view === v.key}
          className={view === v.key ? 'active' : ''}
          onClick={() => onView(v.key)}>
          {v.label}
        </button>
      ))}
    </nav>
  );
}
