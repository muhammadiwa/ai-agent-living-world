import { PIPE_COLS } from '../../agents/pipelineData';
import { useHud } from '../../state/store';
import { STATUS_BADGE_BG, readablePair } from './contrast';

const LAYOUT = PIPE_COLS.map((col, i) => col.map((n, j) => ({
  ...n,
  x: 78 + i * 122,
  y: col.length === 1 ? 220 : (j === 0 ? 128 : 312),
})));

export function PipelinePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { agents } = useHud();
  const byKey = new Map(agents.map((a) => [a.key, a]));
  const W = 1240, H = 440, nodeW = 118;
  const edges: React.ReactNode[] = [];
  for (let i = 0; i < LAYOUT.length - 1; i++)
    for (const a of LAYOUT[i]) for (const b of LAYOUT[i + 1]) {
      const x1 = a.x + nodeW / 2, x2 = b.x - nodeW / 2;
      edges.push(
        <g key={`${i}-${a.label}-${b.label}`}>
          <path d={`M ${x1} ${a.y} C ${x1 + 34} ${a.y}, ${x2 - 34} ${b.y}, ${x2 - 7} ${b.y}`}
            fill="none" stroke="rgba(240,163,94,.75)" strokeWidth="2.5" />
          <path d={`M ${x2} ${b.y} l -10 -5 v 10 z`} fill="rgba(240,163,94,.9)" />
          <circle cx={x1} cy={a.y} r="4" fill="#f0a35e" />
          <circle cx={x2} cy={b.y} r="4" fill="#f0a35e" />
        </g>,
      );
    }
  const qa = LAYOUT[6][0], dewi = LAYOUT[3][0];
  return (
    <section className={`sheet dark${open ? ' open' : ''}`} id="sheet-pipeline"
      role="dialog" aria-modal="true" aria-label="Pipeline konten">
      <div className="sheet-head">
        <div>
          <h2>Pipeline Konten</h2>
          <div className="sheet-sub">Satu sumber status dengan papan dinding L1 + panel agent</div>
        </div>
        <button className="sheet-close" type="button" data-close
          aria-label="Tutup pipeline" onClick={onClose}>✕</button>
      </div>
      <div className="pipe-banner">★ Human Approval — konten berhenti di gerbang ini sampai disetujui manusia, baru Bima menerbitkan.</div>
      <div className="pipe-scroll">
        <div className="pipe-canvas" id="pipe-canvas">
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
            {edges}
            <path d={`M ${qa.x} ${qa.y + 52} C ${qa.x} 408, ${dewi.x} 408, ${dewi.x} ${dewi.y + 58}`}
              fill="none" stroke="rgba(240,163,94,.65)" strokeWidth="2.5" strokeDasharray="7 6" />
            <path d={`M ${dewi.x} ${dewi.y + 50} l -6 11 h 12 z`} fill="rgba(240,163,94,.9)" />
          </svg>
          {LAYOUT.flat().map((n) => {
            const a = n.key ? byKey.get(n.key) : undefined;
            const stHex = a ? a.statusColorHex : '#e8a13c';
            const badge = a ? a.statusLabel.toUpperCase()
              : (n.label === 'Human' ? 'GERBANG' : 'BRIEF');
            const col = a ? a.colorHex : (n.label === 'Human' ? '#e8a13c' : '#98a2b3');
            // badge teks 9px: bg versi gelap sekeluarga hue (>=4,5:1 teks putih)
            const badgeBg = a ? (STATUS_BADGE_BG[a.status] ?? stHex)
              : (n.label === 'Human' ? STATUS_BADGE_BG.working : STATUS_BADGE_BG.idle);
            return (
              <div key={n.label}
                className={`pipe-node${n.label === 'Human' ? ' gate' : ''}`}
                style={{
                  left: n.x, top: n.y,
                  borderColor: a && a.status !== 'idle' ? stHex : undefined,
                }}>
                <div className="pn-top">
                  <span className="pn-icon" style={readablePair(col)}>{n.icon}</span>
                  <span className="pn-name">{n.label}</span>
                </div>
                <div className="pn-sub">{n.sub}</div>
                <span className="pn-badge" style={{ background: badgeBg }}>{badge}</span>
              </div>
            );
          })}
          <div className="pipe-loop-label" style={{ left: (qa.x + dewi.x) / 2, top: 408 }}>
            REVISI QA
          </div>
        </div>
      </div>
    </section>
  );
}
