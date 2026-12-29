import type { Metadata, Viewport } from 'next';
import { Jost, Anuphan } from 'next/font/google';
import './globals.css';

const jost = Jost({
  variable: '--font-jost',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  display: 'swap',
});

const anuphan = Anuphan({
  variable: '--font-anuphan',
  subsets: ['thai', 'latin'],
  weight: ['300', '400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'TT Finance — รายรับ-รายจ่าย & วางแผนชีวิตการเงิน',
  description:
    'เว็บแอปพลิเคชันบริหารการเงินส่วนบุคคล รายรับ-รายจ่าย งบประมาณ หนี้สิน แผนชีวิตประจำวัน และส่งออกรายงาน Excel',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'TT Finance',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-192.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fdf8f4' },
    { media: '(prefers-color-scheme: dark)', color: '#1a1517' },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var root=document.documentElement;var raw=localStorage.getItem('cpk_theme');var saved=raw?raw.replace(/^"|"$/g,'').trim():'';var isDark=saved==='dark'||(!saved&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(isDark){root.setAttribute('data-theme','dark');root.classList.add('dark');}else{root.setAttribute('data-theme','light');root.classList.remove('dark');}var rawColor=localStorage.getItem('cpk_color_theme');var color=rawColor?rawColor.replace(/^"|"$/g,'').trim():'';var validColors=['rose','matcha','lavender','sky','latte'];root.setAttribute('data-color-theme',validColors.indexOf(color)!==-1?color:'rose');var rawLocale=localStorage.getItem('cpk_locale');var loc=rawLocale?rawLocale.replace(/^"|"$/g,'').trim():'';root.setAttribute('lang',loc==='en'?'en':'th');}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      data-theme="light"
      data-color-theme="rose"
      suppressHydrationWarning
      className={`${jost.variable} ${anuphan.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
