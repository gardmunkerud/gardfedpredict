import type { Metadata } from 'next';
import Link from 'next/link';
import { Inter } from 'next/font/google';
import { DesktopNav, MobileNav } from '@/components/Nav';
import { summary, market } from '@/lib/data';
import { fmtDate, range } from '@/lib/format';
import './globals.css';

const inter = Inter({ variable: '--font-inter', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'FedPredict – what the Fed says, and what it means for rates', template: '%s · FedPredict' },
  description: 'Hawk/dove tone of every FOMC statement, minutes and Fed speech since 2008, statement-by-statement changes, and a transparent model of the next rate decision.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  const L = market.latest;
  const next = summary.upcoming[0];
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <header className="top">
          <div className="mx-auto flex h-[52px] max-w-[1180px] items-center gap-7 px-[22px]">
            <Link href="/" className="flex items-center gap-2.5 text-text no-underline hover:no-underline">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.svg" alt="" width={28} height={28} className="rounded-[7px]" />
              <span className="text-[19px] font-[650] tracking-[-0.02em]">FedPredict</span>
            </Link>
            <DesktopNav />
          </div>
        </header>
        <div className="subbar">
          <div className="mx-auto flex max-w-[1180px] items-center gap-2 overflow-x-auto px-[22px] py-2 [scrollbar-width:none]">
            <span className="mr-2 shrink-0 text-[15px] font-semibold tracking-[-0.015em]">Markets</span>
            <span className="pill"><span className="k">Fed funds</span><span className="v">{range(L.lo ?? null, L.hi ?? null)}</span></span>
            <span className="pill"><span className="k">EFFR</span><span className="v">{L.effr?.toFixed(2)}%</span></span>
            <span className="pill"><span className="k">2-year</span><span className="v">{L.t2y?.toFixed(2)}%</span></span>
            <span className="pill"><span className="k">10-year</span><span className="v">{L.t10y?.toFixed(2)}%</span></span>
            {next && <span className="pill"><span className="k">Next FOMC</span><span className="v">{fmtDate(next.date)}</span></span>}
            <span className="ml-auto shrink-0 pl-3 text-[12px] text-muted">As of {fmtDate(L.date)}</span>
          </div>
        </div>
        <main className="mx-auto w-full max-w-[1180px] flex-1 px-[22px] pb-20 pt-10">{children}</main>
        <footer className="mx-auto w-full max-w-[1180px] px-[22px] pb-10">
          <div className="note border-t border-[var(--border)] pt-4">
            <p>FedPredict analyses public communication from the Federal Reserve. Sources: Board of Governors of the Federal Reserve System, Federal Reserve Bank of New York, U.S. Department of the Treasury, U.S. Bureau of Labor Statistics.</p>
            <p className="mt-1">Analysis and probabilities are model estimates, not investment advice. Not affiliated with the Federal Reserve.</p>
          </div>
        </footer>
        <MobileNav />
      </body>
    </html>
  );
}
