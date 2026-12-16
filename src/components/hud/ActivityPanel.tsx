import { useHud } from '../../state/store';

export function ActivityPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { activity } = useHud();
  return (
    <section className={`sheet${open ? ' open' : ''}`} id="sheet-aktivitas"
      role="dialog" aria-modal="true" aria-label="Aktivitas agent">
      <div className="sheet-head">
        <div>
          <h2>Aktivitas</h2>
          <div className="sheet-sub">Log perubahan status nyata agent clone</div>
        </div>
        <button className="sheet-close" type="button" data-close
          aria-label="Tutup aktivitas" onClick={onClose}>✕</button>
      </div>
      <div className="sheet-body">
        <div className="log-list" id="log-list">
          {activity.length ? activity.map((e, i) => (
            <div className="log-item" key={`${e.time}-${i}`}>
              <span className="log-time">{e.time}</span>
              <span>{e.text}</span>
            </div>
          )) : (
            <div className="log-empty">
              Belum ada perubahan status. Semua agent idle — status berubah lewat
              API livingWorld atau tombol contoh demo terlabel.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
