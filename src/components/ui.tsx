import Link from 'next/link';
import { toneColor, toneLabel, actionColor } from '@/lib/format';

export function Card({ title, right, children, className = '' }: { title?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card p-4 ${className}`}>
      {(title || right) && (
        <header className="mb-3 flex items-baseline justify-between gap-3">
          {title && <h2 className="label">{title}</h2>}
          {right && <div className="text-xs text-muted">{right}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function ToneChip({ tone, source }: { tone: number | null; source?: string }) {
  return (
    <span className="num inline-flex w-fit shrink-0 items-center gap-1.5 rounded border border-line px-1.5 py-0.5 text-xs" title={source === 'claude' ? 'Tone scored by Claude' : 'Tone from the FedPredict word list'}>
      <span className="inline-block h-2 w-2 rounded-full" style={{ background: toneColor(tone) }} />
      {toneLabel(tone)}
      {tone != null && <span className="text-muted">{tone > 0 ? '+' : ''}{tone.toFixed(2)}</span>}
    </span>
  );
}

export function ActionTag({ action, changeBps }: { action: string; changeBps: number }) {
  const txt = action === 'hold' ? 'HOLD' : `${action.toUpperCase()} ${changeBps > 0 ? '+' : ''}${changeBps}bp`;
  return <span className="num rounded px-1.5 py-0.5 text-xs font-semibold" style={{ color: actionColor(action), border: `1px solid ${actionColor(action)}55` }}>{txt}</span>;
}

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="num mt-1 whitespace-nowrap text-lg font-semibold text-text sm:text-2xl">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function SourceNote({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-[11px] leading-relaxed text-muted">{children}</p>;
}

export const NAV = [
  { href: '/', label: 'Dashboard' },
  { href: '/meetings', label: 'FOMC meetings' },
  { href: '/speeches', label: 'Speeches' },
  { href: '/method', label: 'Method' },
];

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="text-amber hover:underline">{children}</Link>;
}
