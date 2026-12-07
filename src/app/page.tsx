import Link from 'next/link';
import { meetings, summary, market, seps, talks, getMeeting } from '@/lib/data';
import { fmtDate, fmtMonth, range, pct, daysBetween } from '@/lib/format';
import { Card, ToneChip, ActionTag, Stat, SourceNote } from '@/components/ui';
import { ToneBars, RateChart, OddsBars, PathChart, Spark } from '@/components/charts';
import { C } from '@/lib/colors';

export default async function Overview() {
  const odds = summary.odds!;
  const last = meetings[meetings.length - 1];
  const lastDetail = await getMeeting(last.id);
  const nextMeeting = summary.upcoming[0];
  const top = [...odds.probabilities].sort((a, b) => b.p - a.p)[0];
  const moveText = (b: number) => (b === 0 ? 'no change in rates' : `a ${Math.abs(b)} bp ${b > 0 ? 'hike' : 'cut'}`);
  const daysTo = nextMeeting ? daysBetween(summary.built, nextMeeting.date) : null;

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

  // Group the word diff of the latest statement into sentences and keep the sentences that changed.
  const changed = lastDetail?.diff?.filter((d) => d[0] !== 0) ?? [];
  const words = (t: number) => changed.filter((d) => d[0] === t).reduce((s, d) => s + d[1].split(/\s+/).filter(Boolean).length, 0);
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
    <div>
      {/* Hero – centred, large, like Feltverdi */}
      <section className="flex flex-col items-center pb-12 pt-4 text-center">
        <span className="eyebrow">Next FOMC decision · {nextMeeting ? fmtDate(nextMeeting.date) : 'tbc'}</span>
        <div className="hero-value my-5">{Math.round(top.p * 100)}%</div>
        <p className="hero-sub max-w-[720px]">
          chance of {moveText(top.changeBps)}, according to FedPredict&apos;s model of Treasury bill yields and the Fed&apos;s own language.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3 text-[15px]">
          <Link href="/method">How the model works ›</Link>
          <Link href={`/meetings/${last.id}`}>Latest statement ›</Link>
        </div>
      </section>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card !p-[22px]"><Stat label="Target range" value={range(odds.currentRange[0], odds.currentRange[1])} sub={`Effective rate ${odds.effr.toFixed(2)}%`} /></div>
        <div className="card !p-[22px]"><Stat label="Expected move" value={`${odds.expectedChangeBps > 0 ? '+' : ''}${odds.expectedChangeBps} bp`} sub="at the next meeting" /></div>
        <div className="card !p-[22px]"><Stat label="Last decision" value={last.action === 'hold' ? 'Hold' : `${last.changeBps > 0 ? '+' : ''}${last.changeBps} bp`} sub={fmtDate(last.date)} /></div>
        <div className="card !p-[22px]"><Stat label="Next meeting" value={daysTo != null ? `${daysTo} days` : '–'} sub={nextMeeting ? `${fmtDate(nextMeeting.date)}${nextMeeting.sep ? ' · projections' : ''}` : ''} /></div>
      </div>

      {/* Odds + latest statement */}
      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_1.15fr]">
        <Card title="Probability of each outcome" right={fmtDate(nextMeeting?.date ?? odds.asOf)}>
          <OddsBars data={odds.probabilities} />
          <p className="mt-4 text-[15px] leading-relaxed text-text-2">
            Treasury bills price the policy rate about <b className="num">{odds.implied[0].vsToday > 0 ? '+' : ''}{odds.implied[0].vsToday} bp</b> higher on average over the next three months –
            roughly <b className="num">{odds.perMeetingBps > 0 ? '+' : ''}{odds.perMeetingBps} bp</b> per meeting across the {odds.meetingsInWindow} meetings in that window. The tone of recent statements adds {odds.toneTiltBps > 0 ? '+' : ''}{odds.toneTiltBps} bp.
          </p>
          <SourceNote>Model estimate as of {fmtDate(odds.asOf)}, not a market quote and not investment advice.</SourceNote>
        </Card>

        <Card title="Latest statement" right={<Link href={`/meetings/${last.id}`}>Full analysis ›</Link>}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[15px] font-semibold">{fmtDate(last.date)}</span>
            <ActionTag action={last.action} changeBps={last.changeBps} />
            <span className="tag num">{range(last.lo, last.hi)}</span>
            <ToneChip tone={last.tone} source={last.toneSource} />
            {last.vote && <span className="tag num">Vote {last.vote}</span>}
          </div>
          {last.summary && <p className="mt-4 text-[15px] leading-relaxed">{last.summary}</p>}
          {last.dissent && <p className="mt-4 text-[15px] leading-relaxed text-text-2"><b className="text-text">Dissent: </b>{last.dissent}</p>}
          {lastDetail?.keyChanges?.length ? (
            <ul className="mt-4 space-y-2 text-[15px]">
              {lastDetail.keyChanges.slice(0, 3).map((k, i) => <li key={i}><b>{k.change}</b> <span className="text-muted">– {k.interpretation}</span></li>)}
            </ul>
          ) : (
            <div className="mt-4">
              <div className="label">What changed since {meetings.length > 1 ? fmtDate(meetings[meetings.length - 2].date) : 'last time'} · <span className="text-pos">+{words(1)}</span> / <span className="text-neg">−{words(-1)}</span> words</div>
              <div className="mt-2 space-y-2 text-[15px] leading-7">
                {changedSentences.slice(0, 3).map((s, i) => (
                  <p key={i}>{s.map(([t, txt], j) => (t === 0 ? <span key={j}>{txt}</span> : <span key={j} className={t === 1 ? 'diff-add' : 'diff-del'}>{txt}</span>))}</p>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Tone history */}
      <Card className="mt-5" title="Hawk or dove? Every FOMC statement since 2008"
        right={<span className="flex gap-4"><span><span className="dot" style={{ background: C.hawk }} />Hawkish</span><span><span className="dot" style={{ background: C.dove }} />Dovish</span></span>}>
        <ToneBars data={toneData} height={210} />
        <div className="label mb-1 mt-5">Policy rate and 2-year Treasury yield, %</div>
        <RateChart data={rateData} />
        <SourceNote>Tone from −1 (very dovish) to +1 (very hawkish), scored by {summary.counts.claudeAnalysed ? 'Claude' : 'the FedPredict word list'} for each statement. Rates: Federal Reserve Bank of New York, U.S. Treasury.</SourceNote>
      </Card>

      {/* Path + mandate */}
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Where markets and the Fed see rates going">
          <PathChart market={marketPath} fed={fedPath} today={t0} />
          <SourceNote>
            Market path: average policy rate implied by 3-, 6- and 12-month Treasury bills after removing their usual spread to the fed funds rate, plotted at the middle of each period.
            Fed path: median of FOMC participants&apos; year-end projections, Summary of Economic Projections, {sep ? fmtMonth(sep.date) : ''}.
          </SourceNote>
        </Card>
        <Card title="The dual mandate">
          <div className="grid grid-cols-2 gap-x-5 gap-y-6">
            <div><Stat label="CPI inflation" value={pct(cpi?.cpiYoy ?? null, 1)} sub={cpi && `y/y, ${fmtMonth(cpi.month)}`} /><Spark data={macro} k="cpiYoy" color={C.hawk} /></div>
            <div><Stat label="Core CPI" value={pct(core?.coreCpiYoy ?? null, 1)} sub={core && `y/y, ${fmtMonth(core.month)}`} /><Spark data={macro} k="coreCpiYoy" color={C.hawk} /></div>
            <div><Stat label="Unemployment" value={pct(un?.unemployment ?? null, 1)} sub={un && fmtMonth(un.month)} /><Spark data={macro} k="unemployment" color={C.dove} /></div>
            <div><Stat label="10-year yield" value={pct(market.latest.t10y ?? null)} sub="last two years" /><Spark data={yields} k="t10y" color={C.amber} /></div>
          </div>
          <SourceNote>U.S. Bureau of Labor Statistics; U.S. Treasury. The Fed targets 2% inflation (PCE measure) and maximum employment.</SourceNote>
        </Card>
      </div>

      {/* Speeches */}
      <Card className="mt-5" title="Latest on policy from Fed officials" right={<Link href="/speeches">All {summary.counts.speeches + summary.counts.testimony} ›</Link>}>
        <ul>
          {recentTalks.map((t) => (
            <li key={t.id} className="flex flex-col gap-1 border-b border-line py-3 last:border-0 sm:grid sm:grid-cols-[110px_190px_1fr_auto] sm:items-center sm:gap-x-4">
              <span className="num text-[13px] text-muted">{fmtDate(t.date)}</span>
              <span className="text-[15px] font-semibold">{t.speaker}<span className="block text-[12px] font-normal text-muted">{t.kind === 'testimony' ? 'Testimony' : t.role}</span></span>
              <a href={t.url} target="_blank" rel="noreferrer" className="text-[15px] text-text">{t.title}</a>
              <ToneChip tone={t.tone} source={t.toneSource} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
