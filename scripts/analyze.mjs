// Claude analysis of Fed documents: tone (-1 dovish … +1 hawkish), plain-English summary,
// key changes and market implications. Each document is analysed once and cached in data/analysis.
//
// Usage (needs ANTHROPIC_API_KEY in .env.local or the environment):
//   node scripts/analyze.mjs plan              – list what is missing and estimate the cost
//   node scripts/analyze.mjs sync [--limit 20] – analyse missing documents now (good for a few new releases)
//   node scripts/analyze.mjs submit            – send all missing documents as one Message Batch (50 % cheaper)
//   node scripts/analyze.mjs collect           – fetch results of submitted batches
// Options: --talks-since 2020 (speeches/testimony older than this are skipped)
import fs from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { RAW, ROOT, readJson, writeJson } from './lib.mjs';

// Load .env.local without extra dependencies.
for (const f of ['.env.local', '.env']) {
  const p = path.join(ROOT, f);
  if (fs.existsSync(p)) for (const l of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const MODEL = 'claude-opus-5-5';
const OUT = path.join(ROOT, 'data', 'analysis');
const BATCHES = path.join(OUT, 'batches.json');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const TALKS_SINCE = arg('--talks-since', '2020');
const cmd = process.argv[2] || 'plan';

// ---------- Schemas ----------
const Statement = z.object({
  tone: z.number().describe('Policy stance from -1 (very dovish) to +1 (very hawkish); 0 is neutral.'),
  summary: z.string().describe('2–3 plain-English sentences: what the Fed decided and why it matters.'),
  key_changes: z.array(z.object({ change: z.string(), interpretation: z.string() })).describe('Most important wording changes versus the previous statement, max 5.'),
  forward_signals: z.array(z.string()).describe('What the statement signals about future policy, max 3.'),
  market_implications: z.string().describe('1–2 sentences on likely implications for rates, the dollar and equities.'),
});
const Minutes = z.object({
  tone: z.number().describe('Stance from -1 (very dovish) to +1 (very hawkish).'),
  summary: z.string().describe('3–4 plain-English sentences on the main debate and conclusions.'),
  key_points: z.array(z.string()).describe('Most market-relevant points, max 5.'),
});
const Talk = z.object({
  tone: z.number().describe('Monetary-policy stance from -1 (very dovish) to +1 (very hawkish); 0 if neutral or not about policy.'),
  summary: z.string().describe('2 plain-English sentences on the speaker\'s policy message.'),
});

const SYSTEM = `You are a senior Federal Reserve analyst writing for investors. Analyse the document you are given.
Judge tone relative to the policy and economic context at the time of the document, not today's.
Hawkish means leaning towards tighter policy (higher rates, smaller balance sheet, concern about inflation);
dovish means leaning towards easier policy (lower rates, asset purchases, concern about growth or employment).
Be specific and factual, quote short phrases where useful, and never invent facts that are not in the document.`;

// ---------- Documents that need analysis ----------
const files = (k) => (fs.existsSync(path.join(RAW, k)) ? fs.readdirSync(path.join(RAW, k)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort() : []);
const done = (k, id) => fs.existsSync(path.join(OUT, k, id + '.json'));
const MONETARY = /inflation|monetary policy|interest rate|federal funds|labor market|economic outlook|the economy|price stability|policy rate|balance sheet/gi;

function pending() {
  const jobs = [];
  const st = files('statements');
  st.forEach((id, i) => {
    if (done('statements', id)) return;
    const cur = readJson(path.join(RAW, 'statements', id + '.json'));
    const prev = i > 0 ? readJson(path.join(RAW, 'statements', st[i - 1] + '.json')) : null;
    jobs.push({ kind: 'statements', id, schema: Statement, prompt: `FOMC statement of ${cur.date}:\n<statement>\n${cur.text}\n</statement>\n\n` + (prev ? `Previous statement (${prev.date}), for comparison:\n<previous>\n${prev.text}\n</previous>` : 'There is no previous statement in this dataset.') });
  });
  for (const id of files('minutes')) {
    if (done('minutes', id)) continue;
    const m = readJson(path.join(RAW, 'minutes', id + '.json'));
    jobs.push({ kind: 'minutes', id, schema: Minutes, prompt: `Minutes of the FOMC meeting ending ${m.date}:\n<minutes>\n${m.text}\n</minutes>` });
  }
  for (const k of ['speeches', 'testimony']) for (const id of files(k)) {
    if (done(k, id)) continue;
    const t = readJson(path.join(RAW, k, id + '.json'));
    if (t.date < TALKS_SINCE || (t.text.match(MONETARY) || []).length < 8) continue;
    jobs.push({ kind: k, id, schema: Talk, prompt: `${k === 'speeches' ? 'Speech' : 'Congressional testimony'} by ${t.speaker} on ${t.date}, "${t.title}":\n<document>\n${t.text}\n</document>` });
  }
  return jobs;
}

const params = (j) => ({
  model: MODEL,
  max_tokens: 4000,
  output_config: { effort: 'low', format: zodOutputFormat(j.schema) },
  system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
  messages: [{ role: 'user', content: j.prompt }],
});

function save(kind, id, data, usage) {
  const tone = Math.max(-1, Math.min(1, +data.tone || 0));
  writeJson(path.join(OUT, kind, id + '.json'), { ...data, tone: +tone.toFixed(2), model: MODEL, analysed: new Date().toISOString().slice(0, 10), usage });
}

// ---------- Commands ----------
const client = cmd === 'plan' ? null : new Anthropic();
(async () => {
  const jobs = pending();
  if (cmd === 'plan') {
    const by = jobs.reduce((o, j) => ({ ...o, [j.kind]: (o[j.kind] || 0) + 1 }), {});
    const chars = jobs.reduce((s, j) => s + j.prompt.length, 0);
    const inTok = chars / 4, outTok = jobs.length * 600;
    const cost = (inTok * 4 + outTok * 20) / 1e6; // claude-opus-5-5: $4 / $20 per million tokens
    console.log('Missing:', by);
    console.log(`≈${(inTok / 1e6).toFixed(1)}M input tokens. Estimated cost: $${cost.toFixed(2)} with sync, $${(cost / 2).toFixed(2)} as a batch.`);
    return;
  }
  if (cmd === 'sync') {
    const limit = +arg('--limit', 25);
    for (const j of jobs.slice(0, limit)) {
      try {
        const r = await client.messages.parse(params(j));
        if (r.stop_reason === 'refusal' || !r.parsed_output) { console.log('  skipped', j.kind, j.id, r.stop_reason); continue; }
        save(j.kind, j.id, r.parsed_output, r.usage);
        console.log('  analysed', j.kind, j.id, 'tone', r.parsed_output.tone);
      } catch (e) {
        if (e instanceof Anthropic.RateLimitError) { console.log('Rate limited – try again later'); break; }
        if (e instanceof Anthropic.AuthenticationError) { console.log('Invalid or missing ANTHROPIC_API_KEY'); break; }
        console.log('  error', j.kind, j.id, e.message);
      }
    }
    console.log(`${Math.min(limit, jobs.length)} of ${jobs.length} done. Run "node scripts/build-data.mjs" to update the site data.`);
    return;
  }
  if (cmd === 'submit') {
    if (!jobs.length) return console.log('Nothing to analyse.');
    const b = await client.messages.batches.create({ requests: jobs.map((j) => ({ custom_id: `${j.kind}__${j.id}`, params: params(j) })) });
    const list = readJson(BATCHES, []);
    list.push({ id: b.id, created: new Date().toISOString(), count: jobs.length, collected: false });
    writeJson(BATCHES, list);
    console.log(`Submitted batch ${b.id} with ${jobs.length} documents. Run "node scripts/analyze.mjs collect" later (usually within an hour).`);
    return;
  }
  if (cmd === 'collect') {
    const list = readJson(BATCHES, []);
    const schemas = { statements: Statement, minutes: Minutes, speeches: Talk, testimony: Talk };
    for (const b of list.filter((x) => !x.collected)) {
      const info = await client.messages.batches.retrieve(b.id);
      if (info.processing_status !== 'ended') { console.log(`${b.id}: ${info.processing_status} (${info.request_counts.processing} still processing)`); continue; }
      let ok = 0, bad = 0;
      for await (const r of await client.messages.batches.results(b.id)) {
        const [kind, id] = r.custom_id.split('__');
        if (r.result.type !== 'succeeded' || r.result.message.stop_reason === 'refusal') { bad++; continue; }
        const text = r.result.message.content.filter((c) => c.type === 'text').map((c) => c.text).join('');
        const parsed = schemas[kind].safeParse(JSON.parse(text));
        if (parsed.success) { save(kind, id, parsed.data, r.result.message.usage); ok++; } else bad++;
      }
      b.collected = true;
      console.log(`${b.id}: saved ${ok}, failed ${bad}`);
    }
    writeJson(BATCHES, list);
    console.log('Run "node scripts/build-data.mjs" to update the site data.');
  }
})();
