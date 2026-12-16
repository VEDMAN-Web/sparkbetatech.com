import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import './admin.css';

const font = localFont({ src: '../../fonts/schibsted-grotesk-latin-wght-normal.woff2', weight: '400 900', variable: '--font', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'SparkBeta Admin', template: '%s | SparkBeta Admin' },
  robots: { index: false, follow: false },
  icons: { icon: '/admin/mark.svg' }
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffffff' };
export const dynamic = 'force-dynamic';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={font.variable}><body>{children}</body></html>;
}
