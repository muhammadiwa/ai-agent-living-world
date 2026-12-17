import { useState } from 'react';
import type { AgentStatus } from '../../types';
import { AgentFilter, matchesAgent, type StatusFilter } from './AgentFilter';
import { useHud, type HudAgentView } from '../../state/store';
import { readablePair, STATUS_BADGE_BG } from './contrast';

/**
 * Panel Tugas: papan READ-ONLY status nyata per agent (satu sumber dengan
 * panel agent, papan pipeline L1, dan API livingWorld). Form brief belum
 * terhubung ke backend/runner mana pun, jadi dinonaktifkan dan dilabeli
 * Integrasi Diperlukan — tidak berpura-pura mengirim/menjalankan brief.
 */
const GROUPS: { status: AgentStatus; label: string }[] = [
  { status: 'working', label: 'Bekerja' },
  { status: 'review', label: 'Review' },
  { status: 'waiting', label: 'Menunggu' },
  { status: 'blocked', label: 'Terblokir' },
  { status: 'failed', label: 'Gagal' },
  { status: 'done', label: 'Selesai' },
  { status: 'idle', label: 'Idle' },
];

function formatUpdated(iso: string | null): string {
  if (!iso) return 'belum pernah diubah';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return d.toLocaleString('id-ID', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  } catch {
    return iso;
  }
}

function TaskRow({ agent, onFocus }: {
  agent: HudAgentView;
  onFocus: (key: string) => void;
}) {
  return (
    <button type="button" className={`task-row st-${agent.status}`}
      data-agent={agent.key}
      title={`Fokus kamera ke ${agent.name}`}
      onClick={() => onFocus(agent.key)}>
      <span className="agent-avatar" style={readablePair(agent.colorHex)}
        aria-hidden="true">
        {agent.name[0]}
      </span>
      <span className="task-main">
        <span className="task-line">
          <span className="task-name">{agent.name}</span>
          <span className="task-role">{agent.role}</span>
          <span className="task-badge"
            style={{ background: STATUS_BADGE_BG[agent.status] }}>
            {agent.statusLabel}
          </span>
        </span>
        <span className={`task-text${agent.task ? '' : ' empty'}`}>
          {agent.task || 'Tidak ada tugas'}
          {agent.loc && <span className="agent-loc"> · {agent.loc}</span>}
        </span>
        {agent.note && (
          <span className="task-note">Catatan: {agent.note}</span>
        )}
        <span className="task-updated" title={agent.updatedAt ?? undefined}>
          Diperbarui: {formatUpdated(agent.updatedAt)}
        </span>
      </span>
    </button>
  );
}

export function TasksPanel({ open, onClose, onFocus }: {
  open: boolean;
  onClose: () => void;
  onFocus: (key: string) => void;
}) {
  const { agents } = useHud();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('semua');
  const shown = agents.filter((a) => matchesAgent(a, query, filter));
  const demo = agents.some((a) => a.task.startsWith('[DEMO]'));
  return (
    <section className={`sheet${open ? ' open' : ''}`} id="sheet-tugas"
      role="dialog" aria-modal="false" aria-labelledby="sheet-tugas-title">
      <div className="sheet-head">
        <div>
          <h2 className="sheet-title" id="sheet-tugas-title" tabIndex={-1}>
            Tugas Agent
          </h2>
          <div className="sheet-sub">
            Papan status nyata 10 agent clone · klik agent untuk fokus kamera
          </div>
        </div>
        <button className="sheet-close" type="button" data-close
          aria-label="Tutup tugas" onClick={onClose}>✕</button>
      </div>
      <div className="sheet-body">
        {demo && (
          <div className="demo-banner" role="note">
            <b>Status contoh [DEMO] aktif</b> — tugas bertanda [DEMO] bukan
            pekerjaan nyata. Reset ke idle lewat panel Agent atau Pengaturan.
          </div>
        )}
        <AgentFilter idPrefix="tugas" query={query} setQuery={setQuery}
          filter={filter} setFilter={setFilter}
          shown={shown.length} total={agents.length} />
        {shown.length === 0 && agents.length > 0 && (
          <div className="filter-empty">
            Tidak ada agent cocok dengan pencarian/filter ini.{' '}
            <button type="button"
              onClick={() => { setQuery(''); setFilter('semua'); }}>
              Reset filter</button>
          </div>
        )}
        <div className="task-groups">
          {GROUPS.map((g) => {
            const members = shown.filter((a) => a.status === g.status);
            if (members.length === 0) return null;
            return (
              <section key={g.status} className={`task-group task-group-${g.status}`}
                aria-label={`Agent ${g.label}: ${members.length}`}>
                <h3 className="task-group-head">
                  <span className="task-group-dot"
                    style={{ background: STATUS_BADGE_BG[g.status] }}
                    aria-hidden="true" />
                  {g.label}
                  <span className="task-group-count">{members.length}</span>
                </h3>
                {members.map((a) => (
                  <TaskRow key={a.key} agent={a} onFocus={onFocus} />
                ))}
              </section>
            );
          })}
        </div>
        {(() => {
          const empty = GROUPS.filter((g) =>
            shown.every((a) => a.status !== g.status));
          return empty.length && shown.length ? (
            <p className="task-empty-summary">
              Status kosong: {empty.map((g) => g.label).join(', ')}.
            </p>
          ) : null;
        })()}
        <form className="brief-form" aria-describedby="brief-integ-note"
          onSubmit={(e) => e.preventDefault()}>
          <label className="brief-label" htmlFor="brief-input">
            Brief baru untuk tim agent
          </label>
          <textarea id="brief-input" rows={3} disabled
            placeholder="Tulis brief untuk Orka (Orchestrator)…" />
          <div className="brief-row">
            <p className="integ-note brief-note" id="brief-integ-note">
              <b>Integrasi Diperlukan:</b> belum ada backend/agent runner yang
              menerima brief dari halaman ini, jadi form dinonaktifkan dan
              tidak ada brief yang dikirim atau disimpan. Status di papan ini
              berubah lewat API{' '}
              <code>window.livingWorld.setAgentStatus(...)</code> /{' '}
              <code>setTeamStatus(...)</code>.
            </p>
            <button type="submit" className="btn-primary" disabled>
              Kirim brief
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
