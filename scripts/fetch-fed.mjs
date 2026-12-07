// Downloads FOMC statements, minutes, projections (SEP), speeches and testimony from federalreserve.gov.
// Raw text is cached in data/raw so reruns only fetch what is new.  Usage: node scripts/fetch-fed.mjs [--since 2008]
import fs from 'node:fs';
import path from 'node:path';
import { FED, RAW, get, htmlToParas, decode, readJson, writeJson, sleep, iso } from './lib.mjs';

const SINCE = +(process.argv[process.argv.indexOf('--since') + 1] || 2008);
const THIS_YEAR = new Date().getFullYear();
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Unscheduled meetings / intermeeting statements that have no minutes of their own.
const EXTRA = ['20080122', '20081008', '20200303'];

const dir = (k) => { const d = path.join(RAW, k); fs.mkdirSync(d, { recursive: true }); return d; };
const have = (k, id) => fs.existsSync(path.join(RAW, k, id + '.json'));
const save = (k, id, v) => writeJson(path.join(RAW, k, id + '.json'), v);

// ---------- 1. Meeting calendar ----------
async function calendar() {
  const meetings = new Map(); // yyyymmdd (last day) -> { date, sep, scheduled }
  const add = (d, o = {}) => meetings.set(d, { ...(meetings.get(d) || { date: d }), ...o });
  const cur = await get(`${FED}/monetarypolicy/fomccalendars.htm`);
  const heads = [...cur.matchAll(/(\d{4}) FOMC Meetings/g)];
  heads.forEach((h, i) => {
    const year = +h[1];
    const seg = cur.slice(h.index, heads[i + 1]?.index ?? cur.length);
    for (const m of seg.matchAll(/fomc-meeting__month[^>]*>\s*<strong>([^<]+)<\/strong>[\s\S]*?fomc-meeting__date[^>]*>([^<]+)</g)) {
      const month = m[1].split('/').pop().trim();
      const mi = MONTHS.indexOf(month);
      const days = m[2].match(/\d+/g);
      if (mi < 0 || !days || /notation/i.test(m[2])) continue;
      let last = +days[days.length - 1];
      let mo = mi;
      if (m[1].includes('/') && days.length > 1 && last < +days[0]) mo = mi; // e.g. "Apr/May 30-1"
      const d = `${year}${String(mo + 1).padStart(2, '0')}${String(last).padStart(2, '0')}`;
      add(d, { sep: m[2].includes('*'), scheduled: true });
    }
  });
  for (let y = SINCE; y <= THIS_YEAR - 5; y++) {
    const h = await get(`${FED}/monetarypolicy/fomchistorical${y}.htm`);
    if (!h) continue;
    for (const m of h.matchAll(/fomcminutes(\d{8})\.(?:htm|pdf)/g)) add(m[1], { scheduled: true });
    for (const m of h.matchAll(/fomcprojtabl(\d{8})\.htm|FOMC(\d{8})SEP/g)) add(m[1] || m[2], { sep: true });
  }
  EXTRA.forEach((d) => add(d, { scheduled: false }));
  return [...meetings.values()].filter((m) => +m.date.slice(0, 4) >= SINCE).sort((a, b) => a.date.localeCompare(b.date));
}

// Content of the page's main article (falls back to the whole page).
function article(h) {
  const i = h.indexOf('id="article"');
  return i >= 0 ? h.slice(h.indexOf('>', i) + 1) : h;
}

// ---------- 2. Statements ----------
function articleParas(h) {
  const paras = htmlToParas(article(h));
  const start = paras.findIndex((p) => /^(The Federal Open Market Committee|Information received|Recent indicators|Available indicators|The Federal Reserve is committed|The coronavirus|Economic activity|The Committee)/.test(p));
  const end = paras.findIndex((p, k) => k > start && /^(For media inquiries|Implementation Note|Last Update|\d{4} Monetary Policy Releases|Board of Governors of the Federal Reserve)/.test(p));
  return paras.slice(Math.max(start, 0), end > 0 ? end : undefined).filter((p) => !/^(Share|-->)/.test(p));
}

async function statement(d) {
  for (const s of 'abcdef') {
    const h = await get(`${FED}/newsevents/pressreleases/monetary${d}${s}.htm`);
    if (!h) continue;
    const title = decode((h.match(/<title>([^<]*)/) || [])[1] || '');
    const body = articleParas(h).join('\n');
    if (/FOMC statement|Federal Open Market Committee statement/i.test(title) || (/approved the following statement|The Federal Open Market Committee decided today|Committee decided to/i.test(body) && !/projections|minutes/i.test(title))) {
      return { date: iso(d), url: `${FED}/newsevents/pressreleases/monetary${d}${s}.htm`, title, text: body };
    }
  }
  return null;
}

// ---------- 3. Minutes ----------
async function minutes(d) {
  const url = `${FED}/monetarypolicy/fomcminutes${d}.htm`;
  const h = await get(url);
  if (!h) return null;
  const paras = htmlToParas(article(h));
  const end = paras.findIndex((p) => /^(Last Update|Board of Governors of the Federal Reserve System$)/.test(p));
  const text = paras.slice(0, end > 0 ? end : undefined).join('\n');
  return { date: iso(d), url, text };
}

// ---------- 4. SEP: median fed funds, GDP, unemployment, PCE, core PCE ----------
async function sep(d) {
  const url = `${FED}/monetarypolicy/fomcprojtabl${d}.htm`;
  const h = await get(url);
  if (!h) return null;
  const t = h.slice(h.indexOf('<table'), h.indexOf('</table>') + 8);
  const years = [...new Set([...t.matchAll(/<th[^>]*>\s*(\d{4}|Longer run)\s*<\/th>/gi)].map((m) => m[1]))];
  const ncol = years.length;
  const rows = {};
  for (const tr of t.split(/<tr/i).slice(1)) {
    const head = htmlToParas((tr.match(/<th[^>]*>([\s\S]*?)<\/th>/i) || [])[1] || '').join(' ').replace(/\d+$/, '').trim();
    const cells = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => htmlToParas(m[1].replace(/<sup[\s\S]*?<\/sup>/gi, '')).join(' '));
    if (!head || /projection$/i.test(head) || cells.length < ncol) continue;
    const key = /real GDP/i.test(head) ? 'gdp' : /Unemployment/i.test(head) ? 'unemployment' : /Core PCE/i.test(head) ? 'corePce' : /PCE inflation/i.test(head) ? 'pce' : /funds rate/i.test(head) ? 'fedFunds' : null;
    if (key && !rows[key]) rows[key] = cells.slice(0, ncol).map((c) => (/^-?\d+(\.\d+)?$/.test(c) ? +c : null));
  }
  return { date: iso(d), url, years, median: rows };
}

// ---------- 5. Speeches and testimony ----------
async function speechText(rel) {
  const h = await get(FED + rel);
  if (!h) return null;
  const paras = htmlToParas(article(h));
  const end = paras.findIndex((p) => /^(References|1\. |Last Update|Board of Governors of the Federal Reserve System$)/.test(p));
  return paras.slice(0, end > 0 ? end : undefined).join('\n');
}

async function talks(kind, jsonPath) {
  const list = JSON.parse((await get(FED + jsonPath)).replace(/^﻿/, '')).filter((x) => x.l && x.d);
  const items = list
    .map((x) => {
      const [m, d, y] = x.d.split(' ')[0].split('/');
      return { id: path.basename(x.l, '.htm'), date: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`, title: decode(x.t || ''), speaker: decode(x.s || ''), venue: decode(x.lo || ''), url: FED + x.l, rel: x.l };
    })
    .filter((x) => +x.date.slice(0, 4) >= SINCE);
  let n = 0;
  const todo = items.filter((x) => !have(kind, x.id));
  for (let i = 0; i < todo.length; i += 4) {
    await Promise.all(todo.slice(i, i + 4).map(async (x) => {
      const text = await speechText(x.rel).catch(() => null);
      if (text) { const { rel, ...rest } = x; save(kind, x.id, { ...rest, text }); n++; }
    }));
    await sleep(250);
    if (i % 100 === 0) console.log(`  ${kind}: ${i}/${todo.length}`);
  }
  console.log(`${kind}: ${items.length} listed since ${SINCE}, ${n} new`);
}

// ---------- Run ----------
(async () => {
  ['statements', 'minutes', 'sep', 'speeches', 'testimony'].forEach(dir);
  const cal = await calendar();
  writeJson(path.join(RAW, 'calendar.json'), cal.map((m) => ({ ...m, date: iso(m.date) })));
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const past = cal.filter((m) => m.date <= today);
  console.log(`calendar: ${cal.length} meetings since ${SINCE} (${cal.length - past.length} upcoming)`);
  let ns = 0, nm = 0, np = 0;
  for (const m of past) {
    if (!have('statements', m.date)) { const s = await statement(m.date); if (s) { save('statements', m.date, s); ns++; } else console.log('  no statement', m.date); }
    if (m.scheduled !== false && !have('minutes', m.date)) { const x = await minutes(m.date); if (x) { save('minutes', m.date, x); nm++; } }
    if (+m.date.slice(0, 4) >= 2012 && m.sep && !have('sep', m.date)) { const x = await sep(m.date); if (x) { save('sep', m.date, x); np++; } }
    await sleep(150);
  }
  console.log(`statements +${ns}, minutes +${nm}, sep +${np}`);
  await talks('speeches', '/json/ne-speeches.json');
  await talks('testimony', '/json/ne-testimony.json');
})();
