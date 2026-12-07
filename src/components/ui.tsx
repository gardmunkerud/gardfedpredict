import Link from 'next/link';
import { toneLabel } from '@/lib/format';

export function Card({ title, right, children, className = '' }: { title?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || right) && (
        <header className="card-head">
          {title && <h2 className="card-title">{title}</h2>}
          {right && <div className="shrink-0 text-sm text-muted">{right}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

const toneClass = (t: number | null) => (t == null ? '' : t >= 0.15 ? 'hawk' : t <= -0.15 ? 'dove' : '');

export function ToneChip({ tone, source }: { tone: number | null; source?: string }) {
  return (
    <span className={`tag ${toneClass(tone)}`} title={source === 'claude' ? 'Tone scored by Claude' : 'Tone from the FedPredict word list'}>
      {toneLabel(tone)}
      {tone != null && <span className="n">{tone > 0 ? '+' : ''}{tone.toFixed(2)}</span>}
    </span>
  );
}

export function ActionTag({ action, changeBps }: { action: string; changeBps: number }) {
  const txt = action === 'hold' ? 'Hold' : `${action === 'hike' ? 'Hike' : 'Cut'} ${changeBps > 0 ? '+' : ''}${changeBps} bp`;
  return <span className={`tag ${action === 'hike' ? 'hawk' : action === 'cut' ? 'dove' : ''}`} style={{ fontWeight: 600 }}>{txt}</span>;
}

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="label">{label}</div>
      <div className="kpi-v mt-1.5">{value}</div>
      {sub && <div className="mt-0.5 text-[13px] text-muted">{sub}</div>}
    </div>
  );
}

export function SourceNote({ children }: { children: React.ReactNode }) {
  return <p className="note mt-4">{children}</p>;
}

export const NAV = [
  { href: '/', label: 'Overview', short: 'Overview' },
  { href: '/meetings', label: 'FOMC meetings', short: 'Meetings' },
  { href: '/speeches', label: 'Speeches', short: 'Speeches' },
  { href: '/method', label: 'Method', short: 'Method' },
];

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href}>{children}</Link>;
}
