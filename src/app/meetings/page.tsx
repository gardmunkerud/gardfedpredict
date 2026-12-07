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
    <div className="space-y-8">
      <div>
        <h1>Every FOMC decision since 2008</h1>
        <p className="hero-sub mt-3 max-w-[760px]">{meetings.length} statements: {hikes} hikes, {cuts} cuts and {meetings.length - hikes - cuts} holds. Open a meeting to see the full statement, what changed from the previous one, and the tone analysis.</p>
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="tbl min-w-[640px]">
            <thead>
              <tr>
                <th>Date</th><th>Decision</th><th>Target range</th>
                <th>Statement tone</th><th>Minutes tone</th><th>Dissents</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td className="num font-semibold"><Link href={`/meetings/${m.id}`}>{fmtDate(m.date)}</Link></td>
                  <td><ActionTag action={m.action} changeBps={m.changeBps} /></td>
                  <td className="num">{range(m.lo, m.hi)}</td>
                  <td><ToneChip tone={m.tone} source={m.toneSource} /></td>
                  <td>{m.minutes ? <ToneChip tone={m.minutes.tone} source={m.minutes.toneSource} /> : <span className="text-muted">–</span>}</td>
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
