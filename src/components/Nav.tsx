'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV } from './ui';

const ICONS: Record<string, React.ReactNode> = {
  '/': <><rect x="3" y="3" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="2" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" /></>,
  '/meetings': <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  '/speeches': <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></>,
  '/method': <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.01" /></>,
};

export function DesktopNav() {
  const path = usePathname();
  const active = (h: string) => (h === '/' ? path === '/' : path.startsWith(h));
  return (
    <nav className="nav mx-auto hidden gap-8 md:flex">
      {NAV.map((n) => <Link key={n.href} href={n.href} className={active(n.href) ? 'active' : ''}>{n.label}</Link>)}
    </nav>
  );
}

/** Phone: bottom tab bar in the same order as the desktop menu. */
export function MobileNav() {
  const path = usePathname();
  const active = (h: string) => (h === '/' ? path === '/' : path.startsWith(h));
  return (
    <nav className="mnav" aria-label="Main">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} className={active(n.href) ? 'active' : ''}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[n.href]}</svg>
          {n.short}
        </Link>
      ))}
    </nav>
  );
}
