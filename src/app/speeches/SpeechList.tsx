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
    <div className="card">
      <div className="flex flex-wrap items-center gap-2.5">
        <select value={speaker} onChange={(e) => { setSpeaker(e.target.value); setShown(60); }} className="field w-full sm:w-auto">
          <option value="">All speakers</option>
          {speakers.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles" className="field min-w-0 flex-1 sm:max-w-[260px]" />
        <label className="flex items-center gap-2 text-[14px] text-text-2"><input type="checkbox" checked={policyOnly} onChange={(e) => setPolicyOnly(e.target.checked)} className="accent-[var(--accent)]" /> Monetary policy only</label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-muted">{rows.length} items{avg != null && <> · tone of the latest 20: <ToneChip tone={+avg.toFixed(2)} /></>}</div>
      <ul className="mt-2">
        {rows.slice(0, shown).map((t) => (
          <li key={t.id} className="border-b border-line py-3.5 last:border-0">
            <div className="flex flex-col gap-1 sm:grid sm:grid-cols-[110px_200px_1fr_auto] sm:items-center sm:gap-x-4">
              <span className="num text-[13px] text-muted">{fmtDate(t.date)}</span>
              <span className="text-[15px] font-semibold">{t.speaker}<span className="block text-[12px] font-normal text-muted">{t.kind === 'testimony' ? 'Testimony' : t.role}</span></span>
              <a href={t.url} target="_blank" rel="noreferrer" className="text-[15px] text-text">{t.title}</a>
              {t.tone != null && <ToneChip tone={t.tone} source={t.toneSource} />}
            </div>
            {t.summary && <p className="mt-1.5 text-[14px] text-muted sm:pl-[334px]">{t.summary}</p>}
          </li>
        ))}
      </ul>
      {rows.length > shown && <div className="mt-4 text-center"><button onClick={() => setShown(shown + 100)} className="btn-ghost">Show more</button></div>}
    </div>
  );
}
