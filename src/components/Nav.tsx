'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { NAV } from './ui';

export default function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (h: string) => (h === '/' ? path === '/' : path.startsWith(h));
  return (
    <>
      <nav className="hidden items-center gap-1 md:flex">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`rounded px-3 py-1.5 text-sm ${active(n.href) ? 'bg-panel-2 text-text' : 'text-muted hover:text-text'}`}>{n.label}</Link>
        ))}
      </nav>
      <button className="rounded border border-line px-2.5 py-1 text-sm text-muted md:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">☰</button>
      {open && (
        <div className="absolute inset-x-0 top-full z-20 border-b border-line bg-panel md:hidden">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={`block px-4 py-3 text-sm ${active(n.href) ? 'text-amber' : 'text-text'}`}>{n.label}</Link>
          ))}
        </div>
      )}
    </>
  );
}
