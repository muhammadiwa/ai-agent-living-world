import { persistPanelCollapsed, setHud, useHud } from '../../state/store';
import { readablePair } from './contrast';

export function AgentPanel({ onFocus, onDemo, onReset }: {
  onFocus: (key: string) => void;
  onDemo: () => void;
  onReset: () => void;
}) {
  const { agents, panelCollapsed } = useHud();
  return (
    <aside className={`agent-panel pop${panelCollapsed ? ' collapsed' : ''}`}
      aria-label="Status 10 agent clone">
      <div className="agent-panel-head">
        <h2>10 Agent Clone · L1</h2>
        <button id="panel-toggle" type="button"
          aria-label={panelCollapsed ? 'Buka panel agent' : 'Lipat panel agent'}
          aria-expanded={!panelCollapsed}
          aria-controls="agent-list"
          title="Lipat / buka panel"
          onClick={() => {
            persistPanelCollapsed(!panelCollapsed);
            setHud({ panelCollapsed: !panelCollapsed });
          }}>
          {panelCollapsed ? '+' : '–'}
        </button>
      </div>
      <div className="sub">Status clone, default idle. Klik nama untuk fokus kamera ke agent-nya.</div>
      <div id="agent-list">
        {agents.map((a) => (
          <button key={a.key} className={`agent-row st-${a.status}`} data-agent={a.key}
            title={`Fokus ke ${a.name}`} onClick={() => onFocus(a.key)}>
            <span className="agent-avatar" style={readablePair(a.colorHex)}>{a.name[0]}</span>
            <span className="agent-main">
              <span className="agent-line">
                <span className="agent-name">{a.name}</span>
                <span className="agent-role">{a.role}</span>
              </span>
              {(a.task || a.loc) && (
                <span className="agent-task">
                  {a.task}{a.task && a.loc ? ' · ' : ''}
                  {a.loc && <span className="agent-loc">{a.loc}</span>}
                </span>
              )}
            </span>
            <span className="agent-status">{a.statusLabel}</span>
          </button>
        ))}
      </div>
      <div className="agent-actions">
        <button id="demo-status" type="button" onClick={onDemo}>Contoh status (demo)</button>
        <button id="reset-status" type="button" onClick={onReset}>Reset ke idle</button>
      </div>
    </aside>
  );
}
