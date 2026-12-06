'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ADS = ['/ads', '/manage', '/new'];
const MAIN = [
  { href: '/', label: 'הסוכן הראשי', short: 'ראשי', match: (p) => p === '/' },
  { href: '/ads', label: 'סוכן הפרסום', short: 'פרסום', match: (p) => ADS.includes(p) },
  { href: '/creative', label: 'סוכן הקריאייטיב', short: 'קריאייטיב', match: (p) => p === '/creative' },
];
const ADS_TABS = [
  { href: '/ads', label: 'סקירה והצעות' },
  { href: '/manage', label: 'ניהול קמפיינים' },
  { href: '/new', label: 'קמפיין חדש' },
];

// A window seen from the front: one wide pane on top, two sashes below.
export function WindowMark({ size = 22 }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="1.5" y="1.5" width="21" height="21" rx="2" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M2.5 10h19M12 10v12" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
}

export default function Nav() {
  const path = usePathname();
  return (
    <>
      <header className="topbar">
        <div className="topbar-in">
          <Link href="/" className="brand" aria-label="Wowindow, דף הבית">
            <WindowMark />
            <b>Wowindow</b>
          </Link>
          <nav className="mainnav" aria-label="סוכנים">
            {MAIN.map((t) => {
              const on = t.match(path);
              return (
                <Link key={t.href} href={t.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
                  <span className="long">{t.label}</span>
                  <span className="short">{t.short}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      {ADS.includes(path) && (
        <nav className="subnav" aria-label="סוכן הפרסום">
          <div className="subnav-in">
            {ADS_TABS.map((t) => (
              <Link key={t.href} href={t.href} className={path === t.href ? 'on' : ''} aria-current={path === t.href ? 'page' : undefined}>{t.label}</Link>
            ))}
          </div>
        </nav>
      )}
    </>
  );
}
