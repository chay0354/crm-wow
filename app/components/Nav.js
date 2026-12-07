'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ADS = ['/ads', '/manage', '/new'];
export const ADS_TABS = [
  { href: '/ads', label: 'סקירה והצעות' },
  { href: '/manage', label: 'ניהול קמפיינים' },
  { href: '/new', label: 'קמפיין חדש' },
];

// A pane with one clean pass of the squeegee across it.
export function WindowMark({ size = 26 }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 26 26" aria-hidden="true">
      <rect x="1.5" y="1.5" width="23" height="23" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M5 17.5c4.5-1.6 10.5-6.4 16-11" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

const Icon = {
  chief: (
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4.5h14v9H8.5L5 16.5v-3H3z" /></svg>
  ),
  ads: (
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 16.5h14M5.5 13.5v-4M10 13.5v-9M14.5 13.5v-6" /></svg>
  ),
  creative: (
    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13.5 3.5l3 3-8.5 8.5-4 1 1-4z M11.5 5.5l3 3" /></svg>
  ),
  team: (
    <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="7" cy="7" r="2.6" /><circle cx="14" cy="8" r="2.1" /><path d="M2.5 16.5c.6-3 2.4-4.6 4.5-4.6s3.9 1.6 4.5 4.6M11.8 12.6c.7-.5 1.4-.8 2.2-.8 1.8 0 3.1 1.4 3.5 4.7" /></svg>
  ),
  leads: (
    <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5" /><circle cx="10" cy="10" r="2.2" /><path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3" /></svg>
  ),
};

const MAIN = [
  { href: '/', label: 'הסוכן הראשי', short: 'ראשי', icon: Icon.chief, match: (p) => p === '/' },
  { href: '/ads', label: 'סוכן הפרסום', short: 'פרסום', icon: Icon.ads, match: (p) => ADS.includes(p) },
  { href: '/creative', label: 'סוכן הקריאייטיב', short: 'קריאייטיב', icon: Icon.creative, match: (p) => p === '/creative' },
  { href: '/leads', label: 'צייד הלידים', short: 'לידים', icon: Icon.leads, match: (p) => p === '/leads' },
  { href: '/team', label: 'כל הצוות (50)', short: 'צוות', icon: Icon.team, match: (p) => p.startsWith('/team') },
];

function StatusList({ status }) {
  const rows = [
    { on: status.meta, label: status.mock ? 'Meta: נתוני דמו' : status.meta ? 'מחובר ל־Meta' : 'Meta לא מחובר' },
    { on: status.ai, label: status.ai ? 'OpenAI מוכן' : 'חסר מפתח OpenAI' },
    { on: status.writes, label: status.writes ? 'שינויים בפרסום פעילים' : 'מצב הצעות בלבד' },
  ];
  return (
    <ul className="sys">
      {rows.map((r) => (
        <li key={r.label} className={r.on ? 'on' : 'off'}><i aria-hidden="true" />{r.label}</li>
      ))}
    </ul>
  );
}

export default function Nav({ status }) {
  const path = usePathname();
  const inAds = ADS.includes(path);
  const healthy = status.meta && status.ai && !status.mock;
  return (
    <>
      <aside className="side-nav" aria-label="ניווט">
        <Link href="/" className="brand" aria-label="Wowindow, דף הבית">
          <WindowMark />
          <span><b>Wowindow</b><small>מערכת סוכנים</small></span>
        </Link>
        <nav className="agents-nav">
          {MAIN.map((t) => {
            const on = t.match(path);
            return (
              <div key={t.href} className={`nav-item${on ? ' on' : ''}`}>
                <Link href={t.href} aria-current={on && path === t.href ? 'page' : undefined}>
                  {t.icon}
                  {t.label}
                </Link>
                {t.href === '/ads' && on && (
                  <div className="nav-sub">
                    {ADS_TABS.map((s) => (
                      <Link key={s.href} href={s.href} className={path === s.href ? 'on' : ''} aria-current={path === s.href ? 'page' : undefined}>{s.label}</Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
        <StatusList status={status} />
      </aside>

      {/* phones: a slim top bar, agents at the bottom, ads sections as a strip */}
      <header className="m-top">
        <Link href="/" className="brand" aria-label="Wowindow, דף הבית"><WindowMark size={22} /><b>Wowindow</b></Link>
        <span className={`m-health ${healthy ? 'on' : 'off'}`}>
          <i aria-hidden="true" />
          {status.mock ? 'נתוני דמו' : healthy ? 'הכל מחובר' : 'חסר חיבור'}
        </span>
      </header>
      {inAds && (
        <nav className="m-sub" aria-label="סוכן הפרסום">
          {ADS_TABS.map((s) => (
            <Link key={s.href} href={s.href} className={path === s.href ? 'on' : ''} aria-current={path === s.href ? 'page' : undefined}>{s.label}</Link>
          ))}
        </nav>
      )}
      <nav className="m-tabs" aria-label="סוכנים">
        {MAIN.map((t) => {
          const on = t.match(path);
          return (
            <Link key={t.href} href={t.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
              {t.icon}
              <span>{t.short}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
