import type { Metadata } from 'next';
import Link from 'next/link';
import { Geist, Geist_Mono } from 'next/font/google';
import Nav from '@/components/Nav';
import { summary, market } from '@/lib/data';
import { fmtDate, range } from '@/lib/format';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'FedPredict – what the Fed says, and what it means for rates', template: '%s · FedPredict' },
  description: 'Hawk/dove tone of every FOMC statement, minutes and Fed speech since 2008, statement-by-statement changes, and a transparent model of the next rate decision.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  const L = market.latest;
  const next = summary.upcoming[0];
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="relative border-b border-line bg-[#0a0d12]">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
            <Link href="/" className="flex items-center gap-2">
              <span className="num rounded bg-amber px-1.5 py-0.5 text-xs font-bold text-black">FP</span>
              <span className="font-semibold tracking-tight">FedPredict</span>
            </Link>
            <Nav />
          </div>
          <div className="border-t border-line">
            <div className="num mx-auto flex max-w-7xl gap-6 overflow-x-auto whitespace-nowrap px-4 py-1.5 text-xs text-muted">
              <span>FED FUNDS <b className="text-text">{range(L.lo ?? null, L.hi ?? null)}</b></span>
              <span>EFFR <b className="text-text">{L.effr?.toFixed(2)}%</b></span>
              <span>2Y <b className="text-text">{L.t2y?.toFixed(2)}%</b></span>
              <span>10Y <b className="text-text">{L.t10y?.toFixed(2)}%</b></span>
              {next && <span>NEXT FOMC <b className="text-amber">{fmtDate(next.date)}</b>{next.sep ? ' · with projections' : ''}</span>}
              <span>DATA AS OF {fmtDate(L.date)}</span>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
        <footer className="border-t border-line">
          <div className="mx-auto max-w-7xl px-4 py-5 text-xs leading-relaxed text-muted">
            FedPredict analyses public communication from the Federal Reserve. Sources: Board of Governors of the Federal Reserve System, Federal Reserve Bank of New York, U.S. Treasury, U.S. Bureau of Labor Statistics.
            Analysis and probabilities are model estimates, not investment advice. Not affiliated with the Federal Reserve.
          </div>
        </footer>
      </body>
    </html>
  );
}
