import type { AgentStatus } from '../../types';
import type { HudAgentView } from '../../state/store';

export type StatusFilter = 'semua' | 'aktif' | 'perhatian' | AgentStatus;

export const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'semua', label: 'Semua status' },
  { value: 'aktif', label: 'Aktif' },
  { value: 'perhatian', label: 'Perlu perhatian' },
  { value: 'working', label: 'Bekerja' },
  { value: 'waiting', label: 'Menunggu' },
  { value: 'review', label: 'Review' },
  { value: 'blocked', label: 'Terblokir' },
  { value: 'failed', label: 'Gagal' },
  { value: 'done', label: 'Selesai' },
  { value: 'idle', label: 'Idle' },
];

export function matchesAgent(
  a: HudAgentView, query: string, filter: StatusFilter,
): boolean {
  if (filter === 'aktif'
    && !['working', 'waiting', 'review'].includes(a.status)) return false;
  if (filter === 'perhatian'
    && !['blocked', 'failed'].includes(a.status)) return false;
  if (filter !== 'semua' && filter !== 'aktif' && filter !== 'perhatian'
    && a.status !== filter) return false;
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [a.name, a.role, a.task, a.note, a.loc, a.statusLabel]
    .join(' ').toLowerCase().includes(q);
}

export function AgentFilter({ idPrefix, query, setQuery, filter, setFilter,
  shown, total }: {
  idPrefix: string;
  query: string;
  setQuery: (v: string) => void;
  filter: StatusFilter;
  setFilter: (v: StatusFilter) => void;
  shown: number;
  total: number;
}) {
  const active = query.trim() !== '' || filter !== 'semua';
  return (
    <div className="agent-filter">
      <input id={`${idPrefix}-search`} type="search" value={query}
        placeholder="Cari nama, peran, tugas…"
        aria-label="Cari agent"
        onChange={(e) => setQuery(e.target.value)} />
      <select value={filter} aria-label="Filter status agent"
        onChange={(e) => setFilter(e.target.value as StatusFilter)}>
        {STATUS_FILTERS.map((f) => (
          <option key={f.value} value={f.value}>{f.label}</option>
        ))}
      </select>
      <span className="filter-count" aria-live="polite">
        {shown} dari {total}
      </span>
      {active && (
        <button type="button" className="filter-reset"
          onClick={() => { setQuery(''); setFilter('semua'); }}>
          Reset
        </button>
      )}
    </div>
  );
}
