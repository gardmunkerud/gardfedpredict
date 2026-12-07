import Link from 'next/link';
import type { Metadata } from 'next';
import { meetings } from '@/lib/data';
import { fmtDate, range } from '@/lib/format';
import { Card, ToneChip, ActionTag } from '@/components/ui';

export const metadata: Metadata = { title: 'FOMC meetings since 2008' };

export default function Meetings() {
  const rows = [...meetings].reverse();
  const hikes = meetings.filter((m) => m.action === 'hike').length;
  const cuts = meetings.filter((m) => m.action === 'cut').length;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Every FOMC decision since 2008</h1>
        <p className="mt-1 text-sm text-muted">{meetings.length} statements: {hikes} hikes, {cuts} cuts and {meetings.length - hikes - cuts} holds. Open a meeting to see the full statement, what changed from the previous one, and the tone analysis.</p>
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="label border-b border-line text-left">
                <th className="py-2 pr-3 font-normal">Date</th><th className="pr-3 font-normal">Decision</th><th className="pr-3 font-normal">Target range</th>
                <th className="pr-3 font-normal">Statement tone</th><th className="pr-3 font-normal">Minutes tone</th><th className="font-normal">Dissents</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((m) => (
                <tr key={m.id} className="hover:bg-panel-2">
                  <td className="num py-2 pr-3"><Link href={`/meetings/${m.id}`} className="text-amber hover:underline">{fmtDate(m.date)}</Link></td>
                  <td className="pr-3"><ActionTag action={m.action} changeBps={m.changeBps} /></td>
                  <td className="num pr-3">{range(m.lo, m.hi)}</td>
                  <td className="pr-3"><ToneChip tone={m.tone} source={m.toneSource} /></td>
                  <td className="pr-3">{m.minutes ? <ToneChip tone={m.minutes.tone} source={m.minutes.toneSource} /> : <span className="text-muted">–</span>}</td>
                  <td className="max-w-[260px] truncate text-muted" title={m.dissent ?? ''}>{m.dissent ? m.dissent.split(/,? who /)[0] : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
