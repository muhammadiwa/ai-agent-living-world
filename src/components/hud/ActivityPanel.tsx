import { useState } from 'react';
import { useHud } from '../../state/store';

const CAT_CLASS: Record<string, string> = {
  Status: 'cat-status',
  Tugas: 'cat-tugas',
  Catatan: 'cat-catatan',
  'Luar ruangan': 'cat-luar',
  Aktivitas: 'cat-aktivitas',
};

const CATEGORIES = ['Semua', 'Status', 'Tugas', 'Catatan', 'Luar ruangan', 'Aktivitas'];

export function ActivityPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { activity } = useHud();
  const [cat, setCat] = useState('Semua');
  const shown = cat === 'Semua' ? activity
    : activity.filter((e) => e.category === cat);
  return (
    <section className={`sheet${open ? ' open' : ''}`} id="sheet-aktivitas"
      role="dialog" aria-modal="false" aria-labelledby="sheet-aktivitas-title">
      <div className="sheet-head">
        <div>
          <h2 className="sheet-title" id="sheet-aktivitas-title" tabIndex={-1}>
            Aktivitas
          </h2>
          <div className="sheet-sub">
            Log perubahan status, tugas, catatan, dan aktivitas luar ruangan
            agent clone
          </div>
        </div>
        <button className="sheet-close" type="button" data-close
          aria-label="Tutup aktivitas" onClick={onClose}>✕</button>
      </div>
      <div className="sheet-body">
        <div className="cat-chips" role="group" aria-label="Filter kategori aktivitas">
          {CATEGORIES.map((c) => {
            const n = c === 'Semua' ? activity.length
              : activity.filter((e) => e.category === c).length;
            return (
              <button key={c} type="button" aria-pressed={cat === c}
                className={cat === c ? 'active' : ''}
                onClick={() => setCat(c)}>{c} · {n}</button>
            );
          })}
        </div>
        <div className="log-list" id="log-list">
          {shown.length ? shown.map((e, i) => (
            <div className="log-item" key={`${e.time}-${i}`}>
              <span className="log-time">{e.time}</span>
              <span className={`log-cat ${CAT_CLASS[e.category] ?? 'cat-aktivitas'}`}>
                {e.category}
              </span>
              <span className="log-text">{e.text}</span>
            </div>
          )) : (
            <div className="log-empty">
              {activity.length
                ? `Tidak ada entri kategori ${cat} di log sesi ini.`
                : 'Belum ada perubahan status. Semua agent idle — status berubah lewat API livingWorld atau tombol contoh demo terlabel.'}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
