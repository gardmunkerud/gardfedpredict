// Transparent rule-based hawk/dove scoring. Used for every document, and as the fallback
// when no Claude analysis exists. Score runs from -1 (very dovish) to +1 (very hawkish).
export const HAWKISH = [
  'raise the target range', 'increase the target range', 'additional policy firming', 'further policy firming', 'some further firming',
  'ongoing increases', 'inflation remains elevated', 'inflation has remained elevated', 'elevated inflation', 'upside risks to inflation',
  'inflation risks', 'highly attentive to inflation risks', 'strongly committed to returning inflation', 'restrictive', 'tighten', 'tightening',
  'reduce its holdings', 'reducing its holdings', 'balance sheet reduction', 'robust', 'strong pace', 'solid pace', 'tight labor market',
  'labor market remains tight', 'wage growth', 'overheating', 'firming', 'hike', 'higher for longer', 'not yet',
  'premature', 'vigilant', 'unacceptably high', 'persistent inflation', 'inflation expectations could', 'raise rates',
];
export const DOVISH = [
  'lower the target range', 'reduce the target range', 'cut', 'easing', 'accommodative', 'accommodation', 'support the economy',
  'downside risks', 'risks to employment', 'labor market has softened', 'softening', 'job gains have slowed', 'unemployment rate has moved up',
  'weak', 'weakened', 'slowed', 'slowdown', 'subdued', 'below its 2 percent', 'running below', 'patient', 'exceptionally low',
  'asset purchases', 'increase its holdings', 'purchases of treasury', 'quantitative easing', 'extended period', 'financial conditions have tightened', 'moderated', 'disinflation', 'inflation has eased', 'made progress',
  'greater confidence', 'lower rates', ];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rx = (list) => new RegExp(`\\b(${list.map(esc).sort((a, b) => b.length - a.length).join('|')})\\b`, 'gi');
const RH = rx(HAWKISH);
const RD = rx(DOVISH);

export function lexiconTone(text) {
  const t = text.toLowerCase();
  const hits = { hawkish: {}, dovish: {} };
  let h = 0, d = 0;
  for (const m of t.matchAll(RH)) { h++; hits.hawkish[m[1]] = (hits.hawkish[m[1]] || 0) + 1; }
  for (const m of t.matchAll(RD)) { d++; hits.dovish[m[1]] = (hits.dovish[m[1]] || 0) + 1; }
  // Shrink towards zero when there are few hits.
  const score = (h - d) / (h + d + 4);
  const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => k);
  return { score: +score.toFixed(3), hawkish: h, dovish: d, topHawkish: top(hits.hawkish), topDovish: top(hits.dovish) };
}
