import type { ReactNode } from 'react';
import { SeoTabs } from '@/components/admin/SeoTabs';
import { Top } from '@/components/admin/Shell';

export default function SeoLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Top title="SEO" help="Helps people find your website in Google.">
        <a className="btn" href={`${process.env.SITE_URL || ''}/sitemap.xml`} target="_blank" rel="noreferrer">Open the sitemap</a>
      </Top>
      <main className="body"><SeoTabs />{children}</main>
    </>
  );
}
