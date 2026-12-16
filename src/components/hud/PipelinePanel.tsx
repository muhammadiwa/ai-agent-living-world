import { useLayoutEffect, useRef, useState } from 'react';
import { PIPE_COLS } from '../../agents/pipelineData';
import { useHud } from '../../state/store';
import { STATUS_BADGE_BG, readablePair } from './contrast';

const LAYOUT = PIPE_COLS.map((col, i) => col.map((n, j) => ({
  ...n,
  x: 78 + i * 122,
  y: col.length === 1 ? 220 : (j === 0 ? 128 : 312),
})));

const W = 1240, H = 440, nodeW = 118;

export function PipelinePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { agents } = useHud();
  const byKey = new Map(agents.map((a) => [a.key, a]));
  // Scale-to-fit: kanvas 1240px diperkecil utuh mengikuti lebar sheet agar
  // seluruh alur (termasuk gerbang Human Approval) terlihat tanpa geser
  // horizontal. Di mobile kanvas diganti daftar vertikal (CSS).
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const avail = el.clientWidth - 40; // padding kiri+kanan .pipe-scroll
      if (avail > 0) setScale(Math.min(1, avail / W));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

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

  const nodeBadge = (n: (typeof LAYOUT)[number][number]) => {
    const a = n.key ? byKey.get(n.key) : undefined;
    return {
      agent: a,
      badge: a ? a.statusLabel.toUpperCase()
        : (n.label === 'Human' ? 'GERBANG' : 'BRIEF'),
      col: a ? a.colorHex : (n.label === 'Human' ? '#e8a13c' : '#98a2b3'),
      // badge teks kecil: bg versi gelap sekeluarga hue (>=4,5:1 teks putih)
      badgeBg: a ? (STATUS_BADGE_BG[a.status] ?? a.statusColorHex)
        : (n.label === 'Human' ? STATUS_BADGE_BG.working : STATUS_BADGE_BG.idle),
    };
  };

  return (
    <section className={`sheet dark${open ? ' open' : ''}`} id="sheet-pipeline"
      role="dialog" aria-modal="false" aria-labelledby="sheet-pipeline-title">
      <div className="sheet-head">
        <div>
          <h2 className="sheet-title" id="sheet-pipeline-title" tabIndex={-1}>
            Pipeline Konten
          </h2>
          <div className="sheet-sub">Satu sumber status dengan papan dinding L1 + panel agent</div>
        </div>
        <button className="sheet-close" type="button" data-close
          aria-label="Tutup pipeline" onClick={onClose}>✕</button>
      </div>
      <div className="pipe-banner">★ Human Approval — konten berhenti di gerbang ini sampai disetujui manusia, baru Bima menerbitkan.</div>
      <div className="pipe-scroll" ref={scrollRef}>
        <div className="pipe-fit" style={{ height: H * scale }}>
          <div className="pipe-canvas" id="pipe-canvas"
            style={{ transform: `scale(${scale})` }}>
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
              {edges}
              <path d={`M ${qa.x} ${qa.y + 52} C ${qa.x} 408, ${dewi.x} 408, ${dewi.x} ${dewi.y + 58}`}
                fill="none" stroke="rgba(240,163,94,.65)" strokeWidth="2.5" strokeDasharray="7 6" />
              <path d={`M ${dewi.x} ${dewi.y + 50} l -6 11 h 12 z`} fill="rgba(240,163,94,.9)" />
            </svg>
            {LAYOUT.flat().map((n) => {
              const { agent: a, badge, col, badgeBg } = nodeBadge(n);
              return (
                <div key={n.label}
                  className={`pipe-node${n.label === 'Human' ? ' gate' : ''}`}
                  style={{
                    left: n.x, top: n.y,
                    borderColor: a && a.status !== 'idle'
                      ? a.statusColorHex : undefined,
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
      </div>
      {/* Daftar vertikal mobile: urutan alur sama, gerbang Human Approval
          selalu tercapai dengan scroll vertikal biasa. */}
      <div className="pipe-list-wrap">
        <ol className="pipe-list">
          {PIPE_COLS.flatMap((col) => col.map((n) => ({ n, parallel: col.length > 1 })))
            .map(({ n, parallel }) => {
              const flat = LAYOUT.flat().find((m) => m.label === n.label)!;
              const { agent: a, badge, col, badgeBg } = nodeBadge(flat);
              return (
                <li key={n.label}
                  className={`pipe-list-item${n.label === 'Human' ? ' gate' : ''}`}>
                  <span className="pn-icon" style={readablePair(col)}
                    aria-hidden="true">{n.icon}</span>
                  <span className="pipe-list-main">
                    <span className="pipe-list-name">
                      {n.label === 'Human' ? 'Human Approval' : n.label}
                      <span className="pipe-list-sub"> · {n.sub}</span>
                      {parallel && (
                        <span className="pipe-list-par"> · paralel</span>
                      )}
                    </span>
                    {a?.task && (
                      <span className="pipe-list-task">{a.task}</span>
                    )}
                    {n.label === 'Human' && (
                      <span className="pipe-list-task">
                        Gerbang wajib: berhenti sampai disetujui manusia
                      </span>
                    )}
                  </span>
                  <span className="pn-badge" style={{ background: badgeBg }}>
                    {badge}
                  </span>
                </li>
              );
            })}
        </ol>
        <div className="pipe-list-loop">↩ Revisi QA kembali ke Dewi (Scriptwriter)</div>
      </div>
    </section>
  );
}
