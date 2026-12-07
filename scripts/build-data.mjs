// Builds the site's data files in src/data from the raw cache (data/raw), Claude analyses
// (data/analysis) and market data (src/data/market.json).  Usage: node scripts/build-data.mjs
import fs from 'node:fs';
import path from 'node:path';
import { diffWords } from 'diff';
import { RAW, OUT, ROOT, readJson, writeJson } from './lib.mjs';
import { lexiconTone } from './tone.mjs';

const ANALYSIS = path.join(ROOT, 'data', 'analysis');
const load = (k) => {
  const d = path.join(RAW, k);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => ({ id: f.replace('.json', ''), ...readJson(path.join(d, f)) }));
};
const claude = (kind, id) => readJson(path.join(ANALYSIS, kind, id + '.json'), null);

// ---------- Rate decision parsing ----------
const frac = (s) => {
  // "3-3/4" -> 3.75, "1/4" -> 0.25, "4" -> 4
  const m = s.trim().match(/^(\d+)?(?:-?(\d)\/(\d))?$/);
  if (!m) return null;
  return (m[1] ? +m[1] : 0) + (m[2] ? +m[2] / +m[3] : 0);
};
function decision(raw) {
  const text = raw.replace(/[‐-–−]/g, '-');
  const t = text.replace(/\s+/g, ' ');
  let lo = null, hi = null;
  const range = t.match(/target range for the federal funds rate (?:by [\d\-/]+ percentage points?,? |[\d\-/]+ percentage points?,? )?(?:at|to|of) ([\d\-/]+) to ([\d\-/]+) percent/i);
  if (range) { lo = frac(range[1]); hi = frac(range[2]); }
  else {
    const single = t.match(/target for the federal funds rate (?:\d+ basis points )?(?:at|to) ([\d\-/]+) percent/i);
    if (single) lo = hi = frac(single[1]);
  }
  const action = /decided (?:today )?to (?:raise|increase)|raise the target range|raised the target/i.test(t) ? 'hike'
    : /decided (?:today )?to (?:lower|reduce|cut)|lower the target range|lower its target|establish a target range for the federal funds rate of 0 to 1\/4/i.test(t) ? 'cut'
    : 'hold';
  const vote = t.match(/(\d+)\s*[–-]\s*(\d+) vote/);
  const against = text.split('\n').map((p) => p.match(/Voting against (?:the|this) [\w\s]*?action (?:was|were):?\s*(.+)$/i)?.[1]?.trim()).filter(Boolean);
  return { lo, hi, action, vote: vote ? `${vote[1]}–${vote[2]}` : null, dissent: against.join(' ') || null };
}

// Paragraphs that are part of the policy statement proper (drop the voting roll call).
const policyText = (text) => text.split('\n').filter((p) => !/^(Voting for|Voting against|The Federal Open Market Committee approved the following statement|Implementation Note|For release at|Federal Reserve issues|FOMC statement|[A-Z][a-z]+ \d{1,2}, \d{4}$)/i.test(p)).join('\n');

function diffSegments(a, b) {
  return diffWords(a, b).map((p) => [p.added ? 1 : p.removed ? -1 : 0, p.value]);
}

// ---------- Meetings ----------
const calendar = readJson(path.join(RAW, 'calendar.json'), []);
const statements = load('statements').sort((a, b) => a.date.localeCompare(b.date));
const minutes = Object.fromEntries(load('minutes').map((m) => [m.date, m]));
const seps = load('sep').sort((a, b) => a.date.localeCompare(b.date));

const meetings = [];
let prev = { id: null, lo: 4.25, hi: 4.25, text: null }; // target before the first 2008 decision (Dec 2007)
for (const s of statements) {
  const body = policyText(s.text);
  const dec = decision(s.text);
  if (dec.lo == null && prev) { dec.lo = prev.lo; dec.hi = prev.hi; }
  const change = prev && dec.hi != null && prev.hi != null ? Math.round((dec.hi - prev.hi) * 100) : 0;
  if (change > 0) dec.action = 'hike'; else if (change < 0) dec.action = 'cut'; else if (prev) dec.action = 'hold';
  const lex = lexiconTone(body);
  const ai = claude('statements', s.id);
  const mins = minutes[s.date];
  const aiMin = mins ? claude('minutes', s.id) : null;
  const m = {
    id: s.id, date: s.date, url: s.url,
    ...dec, changeBps: change,
    tone: ai?.tone ?? lex.score, toneSource: ai ? 'claude' : 'lexicon', lexicon: lex,
    summary: ai?.summary ?? null, keyChanges: ai?.key_changes ?? null, marketImplications: ai?.market_implications ?? null, signals: ai?.forward_signals ?? null,
    text: body,
    diff: prev.text ? diffSegments(prev.text, body) : null, prevId: prev.id,
    minutes: mins ? { url: mins.url, words: mins.text.split(/\s+/).length, tone: aiMin?.tone ?? lexiconTone(mins.text).score, toneSource: aiMin ? 'claude' : 'lexicon', summary: aiMin?.summary ?? null, keyPoints: aiMin?.key_points ?? null } : null,
    sep: seps.find((p) => p.date === s.date) ? true : false,
  };
  meetings.push(m);
  prev = { ...m, text: body };
}

// Index (without heavy text) + one file per meeting for the detail pages.
for (const m of meetings) writeJson(path.join(OUT, 'meetings', m.id + '.json'), m);
const index = meetings.map(({ text, diff, lexicon, ...rest }) => ({ ...rest, keyChanges: undefined, marketImplications: undefined, signals: undefined, minutes: rest.minutes ? { tone: rest.minutes.tone, toneSource: rest.minutes.toneSource } : null }));
writeJson(path.join(OUT, 'meetings.json'), index);

// ---------- Projections ----------
writeJson(path.join(OUT, 'sep.json'), seps.map(({ id, ...p }) => p));

// ---------- Speeches & testimony ----------
const MONETARY = /inflation|monetary policy|interest rate|federal funds|labor market|economic outlook|the economy|price stability|policy rate|balance sheet/i;
const talks = [...load('speeches').map((x) => ({ ...x, kind: 'speech' })), ...load('testimony').map((x) => ({ ...x, kind: 'testimony' }))]
  .sort((a, b) => b.date.localeCompare(a.date))
  .map((x) => {
    const policyHits = (x.text.match(new RegExp(MONETARY.source, 'gi')) || []).length;
    const relevant = policyHits >= 8 || MONETARY.test(x.title);
    const ai = claude(x.kind === 'speech' ? 'speeches' : 'testimony', x.id);
    const lex = lexiconTone(x.text);
    return {
      id: x.id, kind: x.kind, date: x.date, title: x.title, speaker: x.speaker.replace(/^(Chair|Vice Chair for Supervision|Vice Chair|Governor|Chairman)\s+/, ''),
      role: (x.speaker.match(/^(Chair|Vice Chair for Supervision|Vice Chair|Governor|Chairman)/) || [])[1] || '', venue: x.venue, url: x.url,
      relevant, tone: relevant ? ai?.tone ?? lex.score : null, toneSource: ai ? 'claude' : 'lexicon', summary: ai?.summary ?? null,
    };
  });
writeJson(path.join(OUT, 'talks.json'), talks);

// ---------- Rate-odds model ----------
const market = readJson(path.join(OUT, 'market.json'), null);
const today = new Date().toISOString().slice(0, 10);
const upcoming = calendar.filter((m) => m.date > (meetings.at(-1)?.date ?? today)).slice(0, 8);
let odds = null;
if (market) {
  const L = market.latest;
  const mid = (L.lo + L.hi) / 2;
  // Bills trade at a fairly stable spread to the policy rate when no move is expected.
  // Baseline spread = median (bill - EFFR) over the past three years.
  const cutoff = new Date(Date.parse(L.date) - 3 * 365 * 864e5).toISOString().slice(0, 10);
  const hist = market.weekly.filter((w) => w.date >= cutoff && w.effr != null);
  const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const spread = { t3m: median(hist.map((w) => w.t3m - w.effr)), t6m: median(hist.map((w) => w.t6m - w.effr)), t1y: median(hist.map((w) => w.t1y - w.effr)) };
  const horizons = [['t3m', 91], ['t6m', 182], ['t1y', 365]];
  // Implied average policy rate over each horizon, relative to today's EFFR.
  const implied = horizons.map(([k, days]) => ({ horizon: k, days, avgRate: +(L[k] - spread[k]).toFixed(3), vsToday: Math.round((L[k] - spread[k] - L.effr) * 100) }));
  // Assume the same change x at every meeting inside the 3-month window. A change made d days
  // from now lifts the 3-month average rate by x × (91 − d) / 91, so x = implied change / Σ weights.
  const next = upcoming[0];
  const daysTo = next ? Math.max(1, (Date.parse(next.date) - Date.parse(L.date)) / 864e5) : 45;
  const inWindow = upcoming.map((u) => (Date.parse(u.date) - Date.parse(L.date)) / 864e5).filter((d) => d > 0 && d < 91);
  const weight = inWindow.reduce((s, d) => s + (91 - d) / 91, 0) || 0.5;
  const perMeeting = implied[0].vsToday / weight;
  const lastTone = meetings.slice(-3).reduce((s, m) => s + m.tone, 0) / Math.min(3, meetings.length);
  const toneTilt = Math.round(lastTone * 6); // bps; small, documented nudge
  const expected = Math.max(-75, Math.min(75, perMeeting + toneTilt));
  const steps = [-50, -25, 0, 25, 50];
  // Spread probability between the two 25 bp steps around the expected change.
  const p = Object.fromEntries(steps.map((s) => [s, 0]));
  const lowStep = Math.max(-50, Math.min(25, Math.floor(expected / 25) * 25));
  const w = Math.min(1, Math.max(0, (expected - lowStep) / 25));
  p[lowStep] += 1 - w; p[Math.min(50, lowStep + 25)] += w;
  odds = {
    asOf: L.date, nextMeeting: next?.date ?? null, daysToNext: Math.round(daysTo),
    currentRange: [L.lo, L.hi], effr: L.effr, mid,
    baselineSpreads: Object.fromEntries(Object.entries(spread).map(([k, v]) => [k, +v.toFixed(3)])),
    implied, meetingsInWindow: inWindow.length, perMeetingBps: Math.round(perMeeting), toneAvg3: +lastTone.toFixed(3), toneTiltBps: toneTilt, expectedChangeBps: Math.round(expected),
    probabilities: steps.map((s) => ({ changeBps: s, p: +p[s].toFixed(3) })),
  };
}
writeJson(path.join(OUT, 'summary.json'), {
  built: today,
  counts: { meetings: meetings.length, minutes: Object.keys(minutes).length, sep: seps.length, speeches: talks.filter((t) => t.kind === 'speech').length, testimony: talks.filter((t) => t.kind === 'testimony').length, claudeAnalysed: meetings.filter((m) => m.toneSource === 'claude').length },
  upcoming, odds,
});
console.log(`meetings ${meetings.length}, talks ${talks.length}, sep ${seps.length}; odds:`, odds && odds.probabilities.map((x) => `${x.changeBps}:${x.p}`).join(' '));
