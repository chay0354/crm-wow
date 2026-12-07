import './globals.css';
import Nav from './components/Nav.js';
import { getConfig, missingConfig } from '../lib/config.js';
import { aiConfig } from '../lib/openai.js';

export const metadata = {
  title: 'Wowindow – מערכת סוכנים',
  description: 'סוכן ראשי, סוכן פרסום וסוכן קריאייטיב של Wowindow',
  robots: { index: false, follow: false },
};

export const viewport = { themeColor: '#123A34' };

export default function RootLayout({ children }) {
  // Cheap, env-only checks: the shell shows connection state on every screen without calling Meta.
  const cfg = getConfig();
  const status = {
    mock: cfg.mock,
    meta: !missingConfig(cfg).length,
    ai: Boolean(aiConfig().key),
    writes: cfg.allowWrites,
  };
  return (
    <html lang="he" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <div className="shell">
          <Nav status={status} />
          <div className="stage">{children}</div>
        </div>
      </body>
    </html>
  );
}
