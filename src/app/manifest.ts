import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CPK Finance',
    short_name: 'CPK Finance',
    description:
      'ระบบบันทึกรายรับ-รายจ่าย งบประมาณ หนี้สิน วางแผนชีวิตการเงิน และส่งออก Excel',
    start_url: '/',
    display: 'standalone',
    background_color: '#fdf8f4',
    theme_color: '#e8729a',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icons/icon-192.svg',
        sizes: '192x192',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.svg',
        sizes: '512x512',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable.svg',
        sizes: '512x512',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
  };
}
