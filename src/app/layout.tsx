import type { Metadata, Viewport } from 'next';
import { Prompt, Kanit } from 'next/font/google';
import './globals.css';

const prompt = Prompt({
  variable: '--font-prompt',
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const kanit = Kanit({
  variable: '--font-kanit',
  subsets: ['thai', 'latin'],
  weight: ['300', '400', '500', '600'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'CPK Finance — รายรับ-รายจ่าย & วางแผนชีวิตการเงิน',
  description:
    'เว็บแอปพลิเคชันบริหารการเงินส่วนบุคคล รายรับ-รายจ่าย งบประมาณ หนี้สิน แผนชีวิตประจำวัน และส่งออกรายงาน Excel',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'CPK Finance',
  },
  icons: {
    icon: '/icons/icon-192.svg',
    apple: '/icons/icon-192.svg',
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

const THEME_INIT_SCRIPT = `(function(){try{var raw=localStorage.getItem('cpk_theme');var saved=raw?raw.replace(/^"|"$/g,'').trim():'';var isDark=saved==='dark'||(!saved&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var root=document.documentElement;if(isDark){root.setAttribute('data-theme','dark');root.classList.add('dark');}else{root.setAttribute('data-theme','light');root.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      data-theme="light"
      suppressHydrationWarning
      className={`${prompt.variable} ${kanit.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
