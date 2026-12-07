'use client';
import { useMemo, useState } from 'react';
import type { Talk } from '@/lib/data';
import { fmtDate } from '@/lib/format';
import { ToneChip } from '@/components/ui';

export default function SpeechList({ talks }: { talks: Talk[] }) {
  const [speaker, setSpeaker] = useState('');
  const [policyOnly, setPolicyOnly] = useState(true);
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(60);
  const speakers = useMemo(() => {
    const n: Record<string, number> = {};
    talks.forEach((t) => { n[t.speaker] = (n[t.speaker] || 0) + 1; });
    return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([s]) => s);
  }, [talks]);
  const rows = talks.filter((t) => (!speaker || t.speaker === speaker) && (!policyOnly || t.relevant) && (!q || (t.title + ' ' + t.venue).toLowerCase().includes(q.toLowerCase())));
  const scored = rows.filter((t) => t.tone != null);
  const avg = scored.length ? scored.slice(0, 20).reduce((s, t) => s + (t.tone as number), 0) / Math.min(20, scored.length) : null;

  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-center gap-3">
        <select value={speaker} onChange={(e) => { setSpeaker(e.target.value); setShown(60); }} className="w-full rounded border border-line bg-panel-2 px-2 py-1.5 text-sm sm:w-auto">
          <option value="">All speakers</option>
          {speakers.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles…" className="min-w-0 flex-1 rounded border border-line bg-panel-2 px-2 py-1.5 text-sm sm:max-w-xs" />
        <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={policyOnly} onChange={(e) => setPolicyOnly(e.target.checked)} /> Monetary policy only</label>
        <span className="ml-auto flex items-center gap-2 text-xs text-muted">{rows.length} items{avg != null && <> · tone of latest 20: <ToneChip tone={+avg.toFixed(2)} /></>}</span>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {rows.slice(0, shown).map((t) => (
          <li key={t.id} className="py-3">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
              <span className="num w-24 shrink-0 text-xs text-muted">{fmtDate(t.date)}</span>
              <span className="w-48 shrink-0 text-sm">{t.speaker}<span className="text-muted"> · {t.kind === 'testimony' ? 'Testimony' : t.role}</span></span>
              <a href={t.url} target="_blank" rel="noreferrer" className="flex-1 text-sm hover:text-amber">{t.title}</a>
              {t.tone != null && <ToneChip tone={t.tone} source={t.toneSource} />}
            </div>
            {t.summary && <p className="mt-1.5 text-sm text-muted sm:pl-[17rem]">{t.summary}</p>}
          </li>
        ))}
      </ul>
      {rows.length > shown && <button onClick={() => setShown(shown + 100)} className="mt-3 w-full rounded border border-line py-2 text-sm text-muted hover:text-text">Show more</button>}
    </div>
  );
}
