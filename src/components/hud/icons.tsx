const P = {
  fill: 'none', stroke: 'currentColor', strokeWidth: 2,
  strokeLinecap: 'round', strokeLinejoin: 'round',
} as const;

export const RailIcons = {
  gedung: (
    <svg viewBox="0 0 24 24" {...P}><path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" /><path d="M16 9h3a1 1 0 0 1 1 1v11" /><path d="M2 21h20" /><path d="M8 7h2M8 11h2M8 15h2M12 7h0M12 11h0" /></svg>
  ),
  agent: (
    <svg viewBox="0 0 24 24" {...P}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" /><circle cx="17.5" cy="9" r="2.6" /><path d="M16.5 15.2c2.6.3 4.4 1.9 5 4.3" /></svg>
  ),
  tugas: (
    <svg viewBox="0 0 24 24" {...P}><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4.5V3h6v1.5" /><path d="m9 13 2 2 4-4.5" /><path d="M9 18.5h6" /></svg>
  ),
  pipeline: (
    <svg viewBox="0 0 24 24" {...P}><rect x="3" y="4" width="6" height="6" rx="2" /><rect x="15" y="14" width="6" height="6" rx="2" /><path d="M9 7h6a3 3 0 0 1 3 3v4" /><circle cx="18" cy="7" r="1" fill="currentColor" /></svg>
  ),
  analitik: (
    <svg viewBox="0 0 24 24" {...P}><path d="M4 20V10M10 20V4M16 20v-8M22 20H2" /></svg>
  ),
  aktivitas: (
    <svg viewBox="0 0 24 24" {...P}><path d="M3 12h4l2.5-6 4 12L16 12h5" /></svg>
  ),
  pengaturan: (
    <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" /></svg>
  ),
};
