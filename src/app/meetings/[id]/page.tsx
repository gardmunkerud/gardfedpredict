import Link from 'next/link';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { meetings, getMeeting } from '@/lib/data';
import { fmtDate, range } from '@/lib/format';
import { Card, ToneChip, ActionTag, SourceNote } from '@/components/ui';

export function generateStaticParams() {
  return meetings.map((m) => ({ id: m.id }));
}

export async function generateMetadata({ params }: PageProps<'/meetings/[id]'>): Promise<Metadata> {
  const { id } = await params;
  const m = meetings.find((x) => x.id === id);
  return { title: m ? `FOMC statement ${fmtDate(m.date)}` : 'FOMC meeting' };
}

export default function MeetingPage({ params }: PageProps<'/meetings/[id]'>) {
  return (
    <Suspense fallback={<div className="card h-96 animate-pulse" />}>
      <Meeting params={params} />
    </Suspense>
  );
}

async function Meeting({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await getMeeting(id);
  if (!m) notFound();
  const i = meetings.findIndex((x) => x.id === id);
  const prev = meetings[i - 1];
  const next = meetings[i + 1];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <Link href="/meetings" className="text-muted hover:text-text">← All meetings</Link>
        <div className="flex gap-4">
          {prev && <Link href={`/meetings/${prev.id}`} className="text-amber hover:underline">← {fmtDate(prev.date)}</Link>}
          {next && <Link href={`/meetings/${next.id}`} className="text-amber hover:underline">{fmtDate(next.date)} →</Link>}
        </div>
      </div>

      <header>
        <div className="label">FOMC statement</div>
        <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">{fmtDate(m.date)}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ActionTag action={m.action} changeBps={m.changeBps} />
          <span className="num">{range(m.lo, m.hi)}</span>
          <ToneChip tone={m.tone} source={m.toneSource} />
          {m.vote && <span className="num text-xs text-muted">Vote {m.vote}</span>}
          {m.sep && <span className="text-xs text-muted">· Economic projections released</span>}
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          {m.summary && (
            <Card title="In plain English">
              <p className="leading-relaxed">{m.summary}</p>
              {m.marketImplications && <p className="mt-3 text-sm leading-relaxed text-muted"><b className="text-text">Market implications: </b>{m.marketImplications}</p>}
            </Card>
          )}
          {m.keyChanges?.length ? (
            <Card title="Key changes in wording">
              <ul className="space-y-3 text-sm">
                {m.keyChanges.map((k, j) => <li key={j}><div className="font-medium">{k.change}</div><div className="mt-0.5 text-muted">{k.interpretation}</div></li>)}
              </ul>
            </Card>
          ) : null}
          <Card title={m.diff ? `Statement, with changes since ${prev ? fmtDate(prev.date) : 'the previous one'}` : 'Statement'} right={<span><span className="diff-add px-1">added</span> <span className="diff-del px-1">removed</span></span>}>
            <div className="whitespace-pre-line text-[15px] leading-7">
              {m.diff ? m.diff.map(([t, s], j) => (t === 0 ? <span key={j}>{s}</span> : <span key={j} className={t === 1 ? 'diff-add' : 'diff-del'}>{s}</span>)) : m.text}
            </div>
            <SourceNote>Source: <a className="underline" href={m.url} target="_blank" rel="noreferrer">Board of Governors of the Federal Reserve System</a>. Voting roll call omitted.</SourceNote>
          </Card>
        </div>

        <div className="space-y-5">
          {m.dissent && <Card title="Dissent"><p className="text-sm leading-relaxed">{m.dissent}</p></Card>}
          {m.signals?.length ? (
            <Card title="Signals for future policy"><ul className="list-disc space-y-1.5 pl-5 text-sm">{m.signals.map((s, j) => <li key={j}>{s}</li>)}</ul></Card>
          ) : null}
          <Card title="Tone">
            <ToneChip tone={m.tone} source={m.toneSource} />
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div><div className="label mb-1">Hawkish phrases ({m.lexicon.hawkish})</div><div className="text-muted">{m.lexicon.topHawkish.join(', ') || '–'}</div></div>
              <div><div className="label mb-1">Dovish phrases ({m.lexicon.dovish})</div><div className="text-muted">{m.lexicon.topDovish.join(', ') || '–'}</div></div>
            </div>
            <SourceNote>{m.toneSource === 'claude' ? 'Tone scored by Claude, read in the context of the time. ' : ''}Phrase counts from the FedPredict word list (see Method).</SourceNote>
          </Card>
          {m.minutes && (
            <Card title="Minutes of this meeting" right={<a href={m.minutes.url} target="_blank" rel="noreferrer" className="text-amber hover:underline">Read ↗</a>}>
              <ToneChip tone={m.minutes.tone} source={m.minutes.toneSource} />
              {m.minutes.summary && <p className="mt-3 text-sm leading-relaxed">{m.minutes.summary}</p>}
              {m.minutes.keyPoints?.length ? <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">{m.minutes.keyPoints.map((k, j) => <li key={j}>{k}</li>)}</ul> : null}
              <SourceNote>Minutes are published three weeks after the meeting · {m.minutes.words.toLocaleString('en-US')} words.</SourceNote>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
