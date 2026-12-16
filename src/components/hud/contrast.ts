/**
 * Warna badge status untuk teks kecil (9-9,5px): versi lebih gelap dari
 * STATUS_COLORS 3D (hue sama) agar teks putih mencapai kontras >= 4,5:1.
 * Warna 3D aslinya tetap dipakai ring/label/papan pipeline.
 * idle 4,95 · working 4,81 · waiting 4,75 · blocked 4,78 · review 4,63 ·
 * done 4,82 · failed 6,47 (terhitung WCAG, diaudit scripts/audit-sisa.mjs).
 * Kelas .st-* di styles.css memakai nilai yang sama — jaga tetap sinkron.
 */
export const STATUS_BADGE_BG: Record<string, string> = {
  idle: '#68717c',
  working: '#976927',
  waiting: '#247ba1',
  blocked: '#cb4242',
  review: '#8457ea',
  done: '#0b825a',
  failed: '#b91c1c',
};

function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Pasangan bg/teks terbaca untuk lingkaran avatar/ikon berwarna agent:
 * pilih teks putih atau tinta gelap yang kontrasnya lebih tinggi; bila
 * keduanya < 4,5:1, bg digelapkan bertahap sampai teks putih lolos.
 */
export function readablePair(bgHex: string): { background: string; color: string } {
  const ink = '#22303a';
  const white = '#ffffff';
  const rWhite = contrastRatio(bgHex, white);
  const rInk = contrastRatio(bgHex, ink);
  if (Math.max(rWhite, rInk) >= 4.5) {
    return { background: bgHex, color: rWhite >= rInk ? white : ink };
  }
  const h = bgHex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  for (let f = 0.92; f >= 0.5; f -= 0.04) {
    const dark = '#' + rgb.map((v) => Math.round(v * f).toString(16).padStart(2, '0')).join('');
    if (contrastRatio(dark, white) >= 4.5) return { background: dark, color: white };
  }
  return { background: bgHex, color: white };
}
