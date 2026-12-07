import Link from 'next/link';
import { meetings, summary, market, seps, talks, getMeeting } from '@/lib/data';
import { fmtDate, fmtMonth, range, pct, daysBetween } from '@/lib/format';
import { Card, ToneChip, ActionTag, Stat, SourceNote, TextLink } from '@/components/ui';
import { ToneBars, RateChart, OddsBars, PathChart, Spark, C } from '@/components/charts';

export default async function Dashboard() {
  const odds = summary.odds!;
  const last = meetings[meetings.length - 1];
  const lastDetail = await getMeeting(last.id);
  const nextMeeting = summary.upcoming[0];
  const top = [...odds.probabilities].sort((a, b) => b.p - a.p)[0];
  const moveText = (b: number) => (b === 0 ? 'no change' : `a ${Math.abs(b)} bp ${b > 0 ? 'hike' : 'cut'}`);

  // Charts
  const toneData = meetings.map((m) => ({ date: m.date, tone: m.tone, action: m.action, changeBps: m.changeBps }));
  const rateData = market.weekly.filter((_, i, a) => i % 2 === 0 || i === a.length - 1).map((w) => ({ date: w.date, hi: w.hi, t2y: w.t2y }));
  const t0 = Date.parse(odds.asOf);
  const marketPath = [
    { x: t0, label: `Effective fed funds rate today (${fmtDate(odds.asOf)})`, rate: odds.effr },
    ...odds.implied.map((p) => ({ x: t0 + (p.days / 2) * 864e5, label: `Implied average policy rate, next ${p.horizon === 't3m' ? '3 months' : p.horizon === 't6m' ? '6 months' : '12 months'}`, rate: p.avgRate })),
  ];
  const sep = seps[seps.length - 1];
  const fedPath = (sep?.median.fedFunds ?? [])
    .map((r, i) => ({ year: sep.years[i], r }))
    .filter((p) => /^\d{4}$/.test(p.year) && p.r != null && Date.parse(`${p.year}-12-31`) > t0)
    .map((p) => ({ x: Date.parse(`${p.year}-12-31`), label: `Fed median projection, end-${p.year} (SEP ${fmtMonth(sep.date)})`, rate: p.r as number }));

  const macro = market.macro.slice(-36);
  const lastVal = (k: 'cpiYoy' | 'coreCpiYoy' | 'unemployment') => [...market.macro].reverse().find((m) => m[k] != null);
  const cpi = lastVal('cpiYoy'), core = lastVal('coreCpiYoy'), un = lastVal('unemployment');
  const yields = market.weekly.slice(-104);
  const recentTalks = talks.filter((t) => t.relevant).slice(0, 8);
  const changed = lastDetail?.diff?.filter((d) => d[0] !== 0) ?? [];
  const added = changed.filter((d) => d[0] === 1).reduce((s, d) => s + d[1].split(/\s+/).filter(Boolean).length, 0);
  const removed = changed.filter((d) => d[0] === -1).reduce((s, d) => s + d[1].split(/\s+/).filter(Boolean).length, 0);
  // Group the word diff into sentences and keep the sentences that changed.
  const changedSentences: [number, string][][] = [];
  let cur: [number, string][] = [];
  for (const [t, txt] of lastDetail?.diff ?? []) {
    const parts = txt.split(/(?<=\.)\s+/);
    parts.forEach((part, k) => {
      if (part) cur.push([t, part + (k < parts.length - 1 ? ' ' : '')]);
      if (k < parts.length - 1 && t !== -1) { if (cur.some((c) => c[0] !== 0)) changedSentences.push(cur); cur = []; }
    });
  }
  if (cur.some((c) => c[0] !== 0)) changedSentences.push(cur);

  return (
    <div className="space-y-5">
      {/* Headline answer */}
      <section className="card overflow-hidden">
        <div className="grid gap-0 lg:grid-cols-[1.2fr_1fr]">
          <div className="p-5">
            <div className="label">Next FOMC decision · {nextMeeting ? fmtDate(nextMeeting.date) : 'tbc'}{nextMeeting ? ` · in ${daysBetween(summary.built, nextMeeting.date)} days` : ''}</div>
            <h1 className="mt-2 text-2xl font-semibold leading-tight sm:text-3xl">
              FedPredict sees a <span className="text-amber num">{Math.round(top.p * 100)}%</span> chance of {moveText(top.changeBps)}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
              Treasury bills price the policy rate about <b className="num text-text">{odds.implied[0].vsToday > 0 ? '+' : ''}{odds.implied[0].vsToday} bp</b> higher on average over the next three months than today&apos;s {odds.effr.toFixed(2)}% –
              roughly <b className="num text-text">{odds.perMeetingBps > 0 ? '+' : ''}{odds.perMeetingBps} bp</b> per meeting across the {odds.meetingsInWindow} meetings in that window. The recent statements&apos; tone ({odds.toneAvg3 > 0 ? '+' : ''}{odds.toneAvg3.toFixed(2)}) adds {odds.toneTiltBps > 0 ? '+' : ''}{odds.toneTiltBps} bp. <TextLink href="/method">How the model works</TextLink>
            </p>
            <div className="mt-5 grid grid-cols-3 gap-4 border-t border-line pt-4">
              <Stat label="Target range" value={range(odds.currentRange[0], odds.currentRange[1])} />
              <Stat label="Expected move" value={`${odds.expectedChangeBps > 0 ? '+' : ''}${odds.expectedChangeBps} bp`} />
              <Stat label="Last decision" value={<ActionTag action={last.action} changeBps={last.changeBps} />} sub={fmtDate(last.date)} />
            </div>
          </div>
          <div className="border-t border-line bg-panel-2/40 p-5 lg:border-l lg:border-t-0">
            <div className="label mb-2">Probability of each outcome</div>
            <OddsBars data={odds.probabilities} />
            <SourceNote>Model estimate from U.S. Treasury bill yields and the Fed&apos;s own language, as of {fmtDate(odds.asOf)}. Not a market quote and not investment advice.</SourceNote>
          </div>
        </div>
      </section>

      {/* Latest statement + tone */}
      <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <Card title={`Latest statement · ${fmtDate(last.date)}`} right={<Link href={`/meetings/${last.id}`} className="text-amber hover:underline">Full analysis →</Link>}>
          <div className="flex flex-wrap items-center gap-2">
            <ActionTag action={last.action} changeBps={last.changeBps} />
            <span className="num text-sm">{range(last.lo, last.hi)}</span>
            <ToneChip tone={last.tone} source={last.toneSource} />
            {last.vote && <span className="num text-xs text-muted">Vote {last.vote}</span>}
          </div>
          {last.summary ? <p className="mt-3 text-sm leading-relaxed">{last.summary}</p> : null}
          {last.dissent && <p className="mt-3 text-sm leading-relaxed"><span className="label mr-2">Dissent</span>{last.dissent}</p>}
          {lastDetail?.keyChanges?.length ? (
            <ul className="mt-3 space-y-2 text-sm">
              {lastDetail.keyChanges.slice(0, 3).map((k, i) => <li key={i}><b>{k.change}</b> <span className="text-muted">– {k.interpretation}</span></li>)}
            </ul>
          ) : (
            <div className="mt-3 text-sm leading-relaxed">
              <div className="label mb-1.5">What changed since {last.prevId ? fmtDate(meetings[meetings.length - 2].date) : 'last time'}</div>
              <p className="text-muted"><span className="num text-up">+{added}</span> words added, <span className="num text-down">−{removed}</span> removed.</p>
              <div className="mt-2 space-y-2 text-[13px] leading-6">
                {changedSentences.slice(0, 3).map((s, i) => (
                  <p key={i}>{s.map(([t, txt], j) => (t === 0 ? <span key={j}>{txt}</span> : <span key={j} className={t === 1 ? 'diff-add' : 'diff-del'}>{txt}</span>))}</p>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card title="Hawk/dove tone of every FOMC statement since 2008" right={<span><span style={{ color: C.hawk }}>■</span> hawkish <span style={{ color: C.dove }}>■</span> dovish</span>}>
          <ToneBars data={toneData} />
          <div className="label mb-1 mt-3">Policy rate and 2-year yield, %</div>
          <RateChart data={rateData} />
          <SourceNote>Tone: −1 very dovish to +1 very hawkish, scored by {summary.counts.claudeAnalysed ? 'Claude' : 'the FedPredict word list'} for each statement. Rates: Federal Reserve Bank of New York, U.S. Treasury.</SourceNote>
        </Card>
      </div>

      {/* Path vs projections + macro */}
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Where markets and the Fed see rates going">
          <PathChart market={marketPath} fed={fedPath} today={t0} />
          <SourceNote>
            Market path: average policy rate implied by 3-, 6- and 12-month Treasury bills after removing their usual spread to the fed funds rate (plotted at the middle of each period).
            Fed path: median of FOMC participants&apos; year-end projections, Summary of Economic Projections, {sep ? fmtMonth(sep.date) : ''}.
          </SourceNote>
        </Card>
        <Card title="The Fed's dual mandate">
          <div className="grid grid-cols-2 gap-4">
            <div><Stat label="CPI inflation" value={pct(cpi?.cpiYoy ?? null, 1)} sub={cpi && `y/y, ${fmtMonth(cpi.month)}`} /><Spark data={macro} k="cpiYoy" color={C.hawk} /></div>
            <div><Stat label="Core CPI" value={pct(core?.coreCpiYoy ?? null, 1)} sub={core && `y/y, ${fmtMonth(core.month)}`} /><Spark data={macro} k="coreCpiYoy" color={C.hawk} /></div>
            <div><Stat label="Unemployment" value={pct(un?.unemployment ?? null, 1)} sub={un && fmtMonth(un.month)} /><Spark data={macro} k="unemployment" color={C.dove} /></div>
            <div><Stat label="10-year yield" value={pct(market.latest.t10y ?? null)} sub="last two years" /><Spark data={yields} k="t10y" color={C.amber} /></div>
          </div>
          <SourceNote>U.S. Bureau of Labor Statistics; U.S. Treasury. The Fed targets 2% inflation (PCE measure) and maximum employment.</SourceNote>
        </Card>
      </div>

      {/* Speeches */}
      <Card title="Latest Fed speeches and testimony on policy" right={<Link href="/speeches" className="text-amber hover:underline">All {summary.counts.speeches + summary.counts.testimony} →</Link>}>
        <ul className="divide-y divide-line">
          {recentTalks.map((t) => (
            <li key={t.id} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:gap-4">
              <span className="num w-24 shrink-0 text-xs text-muted">{fmtDate(t.date)}</span>
              <span className="w-44 shrink-0 text-sm">{t.speaker}<span className="text-muted"> · {t.role || (t.kind === 'testimony' ? 'Testimony' : '')}</span></span>
              <a href={t.url} target="_blank" rel="noreferrer" className="flex-1 text-sm hover:text-amber">{t.title}</a>
              <ToneChip tone={t.tone} source={t.toneSource} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
