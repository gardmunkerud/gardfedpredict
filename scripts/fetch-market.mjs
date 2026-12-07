// Market and macro data from free, keyless official sources:
//  - New York Fed: effective fed funds rate (EFFR) with target range, SOFR
//  - US Treasury: daily par yield curve (1m, 3m, 6m, 1y, 2y, 10y)
//  - BLS (public API v1): CPI, core CPI, unemployment rate
// Writes src/data/market.json (daily rates thinned to one point per week, macro monthly).
import path from 'node:path';
import { OUT, get, writeJson, sleep } from './lib.mjs';

const START = 2008;
const NOW = new Date();
const today = NOW.toISOString().slice(0, 10);

async function nyfed(kind, type) {
  const rows = [];
  for (let y = START; y <= NOW.getFullYear(); y += 4) {
    const end = Math.min(y + 3, NOW.getFullYear());
    const j = JSON.parse(await get(`https://markets.newyorkfed.org/api/rates/${kind}/${type}/search.json?startDate=${y}-01-01&endDate=${end}-12-31`));
    rows.push(...j.refRates);
    await sleep(300);
  }
  return rows;
}

async function treasury() {
  const out = {};
  for (let y = START; y <= NOW.getFullYear(); y++) {
    const csv = await get(`https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${y}/all?type=daily_treasury_yield_curve&field_tdr_date_value=${y}&page&_format=csv`);
    const [head, ...lines] = csv.trim().split(/\r?\n/);
    const cols = head.split(',').map((c) => c.replace(/"/g, ''));
    const ix = (n) => cols.indexOf(n);
    for (const l of lines) {
      const c = l.split(',');
      const [m, d, yy] = c[0].split('/');
      const num = (n) => (ix(n) >= 0 && c[ix(n)] !== '' ? +c[ix(n)] : null);
      out[`${yy}-${m}-${d}`] = { t1m: num('1 Mo'), t3m: num('3 Mo'), t6m: num('6 Mo'), t1y: num('1 Yr'), t2y: num('2 Yr'), t10y: num('10 Yr') };
    }
    await sleep(300);
  }
  return out;
}

async function bls() {
  const ids = { CUUR0000SA0: 'cpi', CUUR0000SA0L1E: 'coreCpi', LNS14000000: 'unemployment' };
  const raw = {};
  for (let y = START - 1; y <= NOW.getFullYear(); y += 10) {
    const r = await fetch('https://api.bls.gov/publicAPI/v1/timeseries/data/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seriesid: Object.keys(ids), startyear: String(y), endyear: String(Math.min(y + 9, NOW.getFullYear())) }),
    });
    const j = await r.json();
    if (j.status !== 'REQUEST_SUCCEEDED') throw new Error('BLS: ' + j.message);
    for (const s of j.Results.series) for (const p of s.data) {
      if (!/^M(0[1-9]|1[0-2])$/.test(p.period)) continue;
      const k = `${p.year}-${p.period.slice(1)}`;
      (raw[k] ||= {})[ids[s.seriesID]] = +p.value;
    }
    await sleep(500);
  }
  const keys = Object.keys(raw).sort();
  return keys
    .filter((k) => +k.slice(0, 4) >= START)
    .map((k) => {
      const prev = raw[`${+k.slice(0, 4) - 1}${k.slice(4)}`] || {};
      const yoy = (f) => (raw[k][f] && prev[f] ? +((raw[k][f] / prev[f] - 1) * 100).toFixed(2) : null);
      return { month: k, cpiYoy: yoy('cpi'), coreCpiYoy: yoy('coreCpi'), unemployment: raw[k].unemployment ?? null };
    });
}

(async () => {
  const [effr, sofr, tsy, macro] = [await nyfed('unsecured', 'effr'), await nyfed('secured', 'sofr'), await treasury(), await bls()];
  const day = {};
  for (const r of effr) day[r.effectiveDate] = { ...(day[r.effectiveDate] || {}), effr: r.percentRate, lo: r.targetRateFrom ?? null, hi: r.targetRateTo ?? r.targetRateFrom ?? null };
  for (const r of sofr) (day[r.effectiveDate] ||= {}).sofr = r.percentRate;
  for (const [d, v] of Object.entries(tsy)) day[d] = { ...(day[d] || {}), ...v };
  const dates = Object.keys(day).sort();
  // Carry the last known value forward so each weekly point is complete.
  const last = {};
  const daily = dates.map((d) => { Object.assign(last, Object.fromEntries(Object.entries(day[d]).filter(([, v]) => v != null))); return { date: d, ...last }; });
  // One point per ISO week (the last trading day), plus the latest day.
  const weekKey = (d) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10); };
  const weekly = [];
  daily.forEach((r, i) => { if (i === daily.length - 1 || weekKey(daily[i + 1].date) !== weekKey(r.date)) weekly.push(r); });
  writeJson(path.join(OUT, 'market.json'), { updated: today, sources: { rates: 'Federal Reserve Bank of New York (EFFR, SOFR)', yields: 'U.S. Department of the Treasury, daily par yield curve', macro: 'U.S. Bureau of Labor Statistics (CPI-U, core CPI-U, unemployment rate)' }, latest: daily[daily.length - 1], weekly, macro });
  console.log(`market.json: ${weekly.length} weekly points to ${daily[daily.length - 1].date}; ${macro.length} macro months to ${macro[macro.length - 1].month}`);
})();
