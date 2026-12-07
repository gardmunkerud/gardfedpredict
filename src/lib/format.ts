const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${+d} ${MONTHS[+m - 1]} ${y}`;
};
export const fmtMonth = (iso: string) => {
  const [y, m] = iso.split('-');
  return `${MONTHS[+m - 1]} ${y}`;
};
export const pct = (v: number | null | undefined, d = 2) => (v == null ? '–' : `${v.toFixed(d)}%`);
export const bps = (v: number) => `${v > 0 ? '+' : ''}${v} bp`;

/** Target range as text, e.g. "3.75–4.00%". */
export const range = (lo: number | null, hi: number | null) =>
  lo == null || hi == null ? '–' : lo === hi ? `${lo.toFixed(2)}%` : `${lo.toFixed(2)}–${hi.toFixed(2)}%`;

export function toneLabel(t: number | null) {
  if (t == null) return 'n/a';
  if (t >= 0.45) return 'Very hawkish';
  if (t >= 0.15) return 'Hawkish';
  if (t > -0.15) return 'Neutral';
  if (t > -0.45) return 'Dovish';
  return 'Very dovish';
}
export const toneColor = (t: number | null) => (t == null ? 'var(--muted)' : t >= 0.15 ? 'var(--hawk)' : t <= -0.15 ? 'var(--dove)' : 'var(--muted)');
export const actionColor = (a: string) => (a === 'hike' ? 'var(--hawk)' : a === 'cut' ? 'var(--dove)' : 'var(--muted)');
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
