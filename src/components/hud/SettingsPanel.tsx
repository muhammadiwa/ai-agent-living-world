import { setHud, useFps, useHud } from '../../state/store';

export function SettingsPanel({ open, onClose, onQuality, onTimeMode, onReset }: {
  open: boolean;
  onClose: () => void;
  onQuality: (value: string) => void;
  onTimeMode: (mode: string) => void;
  onReset: () => void;
}) {
  const { quality, timeMode } = useHud();
  const fps = useFps();   // store terpisah: update FPS tidak me-render HUD lain
  return (
    <section className={`sheet${open ? ' open' : ''}`} id="sheet-pengaturan"
      role="dialog" aria-modal="true" aria-label="Pengaturan">
      <div className="sheet-head">
        <div>
          <h2>Pengaturan</h2>
          <div className="sheet-sub">Hanya yang benar berfungsi di rebuild ini</div>
        </div>
        <button className="sheet-close" type="button" data-close
          aria-label="Tutup pengaturan" onClick={onClose}>✕</button>
      </div>
      <div className="sheet-body">
        <div className="set-row">
          <div>
            <div className="set-label">Kualitas render</div>
            <div className="set-desc">Resolusi piksel canvas 3D. Turunkan bila perangkat terasa berat.</div>
          </div>
          <div className="set-ctl">
            <select id="quality-select" aria-label="Kualitas render" value={quality}
              onChange={(e) => { setHud({ quality: e.target.value }); onQuality(e.target.value); }}>
              <option value="1">Rendah · 1×</option>
              <option value="1.5">Sedang · 1,5×</option>
              <option value="2">Tinggi · 2×</option>
              <option value="auto">Otomatis · adaptif</option>
            </select>
          </div>
        </div>
        <div className="set-row">
          <div>
            <div className="set-label">Mode waktu</div>
            <div className="set-desc">Siang cerah, senja, atau malam berlampu. Otomatis mengikuti jam nyata perangkat ini.</div>
          </div>
          <div className="set-ctl">
            <select id="time-select" aria-label="Mode waktu" value={timeMode}
              onChange={(e) => { setHud({ timeMode: e.target.value }); onTimeMode(e.target.value); }}>
              <option value="auto">Otomatis · jam nyata</option>
              <option value="siang">Siang</option>
              <option value="senja">Senja</option>
              <option value="malam">Malam</option>
            </select>
          </div>
        </div>
        <div className="set-row">
          <div>
            <div className="set-label">Kecepatan render</div>
            <div className="set-desc">Frame per detik terukur di perangkat ini.</div>
          </div>
          <div className="set-ctl">
            <span className="fps-num" id="fps-num">{fps ?? '–'}</span>{' '}
            <span style={{ color: 'var(--dim)', fontWeight: 700 }}>FPS</span>
          </div>
        </div>
        <div className="set-row">
          <div>
            <div className="set-label">Reset status agent</div>
            <div className="set-desc">Kembalikan 10 agent clone ke idle dan kosongkan tugasnya.</div>
          </div>
          <div className="set-ctl">
            <button className="btn-primary" id="settings-reset" type="button"
              onClick={onReset}>Reset ke idle</button>
          </div>
        </div>
        <div className="integ-note">
          <b>Integrasi Diperlukan:</b> rebuild VM ini belum terhubung ke akun sosial,
          backend status, atau metrik asli. Status agent berubah lewat API{' '}
          <code>window.livingWorld.setAgentStatus(...)</code>; contoh demo selalu terlabel [DEMO].
        </div>
      </div>
    </section>
  );
}
