import './globals.css';
import Nav from './components/Nav.js';

export const metadata = {
  title: 'Wowindow – מערכת סוכנים',
  description: 'סוכן ראשי, סוכן פרסום וסוכן קריאייטיב של Wowindow',
  robots: { index: false, follow: false },
};

export const viewport = { themeColor: '#2B2F33' };

export default function RootLayout({ children }) {
  return (
    <html lang="he" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Hebrew:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Nav />
        {children}
      </body>
    </html>
  );
}
