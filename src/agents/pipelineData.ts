/** Satu sumber layout pipeline: papan dinding 3D + panel React. */
export interface PipeNode {
  label: string;
  sub: string;
  icon: string;
  key: string | null;
}

export const PIPE_COLS: PipeNode[][] = [
  [{ label: 'Brief', sub: 'User', icon: '✎', key: null }],
  [{ label: 'Orka', sub: 'Orchestrator', icon: '⬢', key: 'orchestrator' }],
  [
    { label: 'Nara', sub: 'Research', icon: '◎', key: 'research' },
    { label: 'Kira', sub: 'Ideation', icon: '✦', key: 'ideation' },
  ],
  [{ label: 'Dewi', sub: 'Scriptwriter', icon: '✒', key: 'scriptwriter' }],
  [
    { label: 'Sinta', sub: 'Visual', icon: '▣', key: 'visual' },
    { label: 'Raka', sub: 'Video', icon: '▶', key: 'video' },
  ],
  [{ label: 'Laras', sub: 'Optimizer', icon: '⇄', key: 'optimizer' }],
  [{ label: 'Galih', sub: 'QA', icon: '✓', key: 'qa' }],
  [{ label: 'Human', sub: 'Approval', icon: '★', key: null }],
  [{ label: 'Bima', sub: 'Publisher', icon: '➤', key: 'publisher' }],
  [{ label: 'Fajar', sub: 'Analytics', icon: '↗', key: 'analytics' }],
];
