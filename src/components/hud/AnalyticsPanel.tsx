import type { AgentStatus } from '../../types';
import { useHud } from '../../state/store';
import { readablePair, STATUS_BADGE_BG } from './contrast';

/**
 * Panel Analitik: HANYA angka yang benar-benar ada di sesi ini — distribusi
 * status nyata 10 agent + hitungan kategori dari log aktivitas tersimpan
 * (maks 80 entri, reload mengosongkan). Metrik eksternal (reach, penjualan,
 * publikasi, QA pass rate, durasi historis, biaya) tidak dikarang: kartu
 * Integrasi Diperlukan bertanda "—", bukan 0.
 */
const STATUSES: { status: AgentStatus; label: string }[] = [
  { status: 'working', label: 'Bekerja' },
  { status: 'waiting', label: 'Menunggu' },
  { status: 'review', label: 'Review' },
  { status: 'blocked', label: 'Terblokir' },
  { status: 'failed', label: 'Gagal' },
  { status: 'done', label: 'Selesai' },
  { status: 'idle', label: 'Idle' },
];
const CATEGORIES = ['Status', 'Tugas', 'Catatan', 'Luar ruangan', 'Aktivitas'];
const INTEGRATIONS: { title: string; need: string }[] = [
  { title: 'Reach & engagement sosial', need: 'akun Instagram/Threads/Facebook/YouTube/TikTok terhubung + API metriknya' },
  { title: 'Penjualan Tokopedia', need: 'akses data toko Kalong Night Store' },
  { title: 'Publikasi terbit / terjadwal', need: 'akun sosial terhubung ke Publisher' },
  { title: 'QA pass rate & riwayat revisi', need: 'backend riwayat pipeline persisten' },
  { title: 'Durasi tugas historis', need: 'backend status persisten (sesi ini tidak menyimpan riwayat)' },
  { title: 'Biaya / token model', need: 'backend agent runner dengan pencatatan pemakaian' },
];

function formatUpdated(iso: string | null): string {
  if (!iso) return 'belum pernah diubah';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return d.toLocaleString('id-ID', {
      day: 'numeric', month: 'short', hour: '2-digit',
      minute: '2-digit', second: '2-digit',
    });
  } catch { return iso; }
}

export function AnalyticsPanel({ open, onClose, onFocus }: {
  open: boolean;
  onClose: () => void;
  onFocus: (key: string) => void;
}) {
  const { agents, activity } = useHud();
  const total = agents.length;
  const count = (s: AgentStatus) => agents.filter((a) => a.status === s).length;
  const aktif = count('working') + count('waiting') + count('review');
  const perhatian = count('blocked') + count('failed');
  const demoAgents = agents.filter((a) => a.task.startsWith('[DEMO]'));
  const queue = agents.filter((a) =>
    ['blocked', 'failed', 'waiting', 'review'].includes(a.status));
  const neverChanged = agents.filter((a) => !a.updatedAt).length;
  const lastUpdated = [...agents]
    .filter((a) => a.updatedAt)
    .sort((x, y) => String(y.updatedAt).localeCompare(String(x.updatedAt)))[0];

  return (
    <section className={`sheet${open ? ' open' : ''}`} id="sheet-analitik"
      role="dialog" aria-modal="false" aria-labelledby="sheet-analitik-title">
      <div className="sheet-head">
        <div>
          <h2 className="sheet-title" id="sheet-analitik-title" tabIndex={-1}>
            Analitik Status
          </h2>
          <div className="sheet-sub">
            Angka nyata sesi ini dari status 10 agent clone — bukan metrik
            eksternal
          </div>
        </div>
        <button className="sheet-close" type="button" data-close
          aria-label="Tutup analitik" onClick={onClose}>✕</button>
      </div>
      <div className="sheet-body">
        {total === 0 ? (
          <div className="log-empty">Memuat status agent…</div>
        ) : (
          <>
            {demoAgents.length > 0 && (
              <div className="demo-banner" role="note">
                <b>Status contoh [DEMO] aktif</b> pada {demoAgents.length} agent
                ({demoAgents.map((a) => a.name).join(', ')}) — angka di bawah
                ikut menghitung contoh itu, bukan pekerjaan nyata.
              </div>
            )}
            <div className="analytics-tiles">
              <div className="analytics-tile">
                <span className="analytics-num">{aktif}<small>/{total}</small></span>
                <span className="analytics-label">Aktif</span>
              </div>
              <div className="analytics-tile">
                <span className="analytics-num">{count('working')}</span>
                <span className="analytics-label">Bekerja</span>
              </div>
              <div className={`analytics-tile${perhatian ? ' warn' : ''}`}>
                <span className="analytics-num">{perhatian}</span>
                <span className="analytics-label">Perlu perhatian</span>
              </div>
              <div className="analytics-tile">
                <span className="analytics-num">{count('idle')}</span>
                <span className="analytics-label">Idle</span>
              </div>
            </div>

            <h3 className="analytics-head">Distribusi status</h3>
            <div className="analytics-bar" role="img"
              aria-label={STATUSES.map((s) => `${s.label} ${count(s.status)}`).join(', ')}>
              {STATUSES.filter((s) => count(s.status) > 0).map((s) => (
                <span key={s.status} className="analytics-seg"
                  style={{
                    width: `${(count(s.status) / total) * 100}%`,
                    background: STATUS_BADGE_BG[s.status],
                  }} />
              ))}
            </div>
            <ul className="analytics-legend">
              {STATUSES.map((s) => (
                <li key={s.status}>
                  <span className="task-group-dot"
                    style={{ background: STATUS_BADGE_BG[s.status] }}
                    aria-hidden="true" />
                  {s.label} <b>{count(s.status)}</b>
                </li>
              ))}
            </ul>

            <h3 className="analytics-head">Perlu perhatian & antrean</h3>
            {queue.length ? queue.map((a) => (
              <button key={a.key} type="button"
                className={`task-row st-${a.status}`} data-agent={a.key}
                aria-label={`Fokus kamera ke ${a.name}, status ${a.statusLabel}`}
                onClick={() => onFocus(a.key)}>
                <span className="agent-avatar" style={readablePair(a.colorHex)}
                  aria-hidden="true">{a.name[0]}</span>
                <span className="task-main">
                  <span className="task-line">
                    <span className="task-name">{a.name}</span>
                    <span className="task-role">{a.role}</span>
                    <span className="task-badge"
                      style={{ background: STATUS_BADGE_BG[a.status] }}>
                      {a.statusLabel}
                    </span>
                  </span>
                  <span className={`task-text${a.task ? '' : ' empty'}`}>
                    {a.task || 'Tidak ada tugas'}
                  </span>
                  <span className="task-updated">
                    Diperbarui: {formatUpdated(a.updatedAt)}
                  </span>
                </span>
              </button>
            )) : (
              <div className="log-empty">
                Tidak ada agent terblokir, gagal, menunggu, atau review.
              </div>
            )}

            <h3 className="analytics-head">Aktivitas sesi ini</h3>
            <p className="analytics-scope">
              Dari {activity.length} entri log terakhir yang tersimpan
              (maks 80; reload halaman mengosongkan log dan status).
              {lastUpdated
                ? ` Terakhir diperbarui: ${lastUpdated.name} · ${formatUpdated(lastUpdated.updatedAt)}.`
                : ' Belum ada agent yang diubah.'}
              {neverChanged > 0
                && ` ${neverChanged} agent belum pernah diubah.`}
            </p>
            <ul className="analytics-legend">
              {CATEGORIES.map((c) => (
                <li key={c}>{c} <b>
                  {activity.filter((e) => e.category === c).length}
                </b></li>
              ))}
            </ul>

            <h3 className="analytics-head">Belum terhubung</h3>
            <div className="analytics-integrations">
              {INTEGRATIONS.map((it) => (
                <div key={it.title} className="analytics-integ">
                  <span className="analytics-integ-num" aria-hidden="true">—</span>
                  <span>
                    <b>{it.title}</b>
                    <span className="analytics-integ-need">
                      Integrasi Diperlukan: {it.need}.
                    </span>
                  </span>
                </div>
              ))}
            </div>
            <p className="analytics-scope">
              Sumber status: API{' '}
              <code>window.livingWorld.setAgentStatus(...)</code> /{' '}
              <code>setTeamStatus(...)</code> — satu sumber dengan panel
              Agent, Tugas, Pipeline, dan papan L1.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
