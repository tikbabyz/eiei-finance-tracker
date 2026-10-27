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
  title: 'ระบบบันทึกรายรับ - รายจ่าย | CPK Finance Tracker',
  description: 'เว็บแอปพลิเคชันบันทึกรายรับ-รายจ่าย คำนวณยอดเงินคงเหลือสุทธิ วิเคราะห์สัดส่วนหมวดหมู่ พร้อมส่งออกไฟล์ Excel 2 ชีท (.xlsx)',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'CPK รายรับรายจ่าย',
  },
  icons: {
    icon: '/icons/icon-192.svg',
    apple: '/icons/icon-192.svg',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#3b82f6',
};


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`${prompt.variable} ${kanit.variable}`}>
      <body>{children}</body>
    </html>
  );
}
