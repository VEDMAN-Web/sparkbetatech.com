'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [['/admin/seo', 'All pages'], ['/admin/seo/redirects', 'Redirects'], ['/admin/seo/not-found', 'Not found']];

export function SeoTabs() {
  const path = usePathname();
  return <nav className="tabs" aria-label="SEO">{TABS.map(([href, label]) => <Link prefetch={false} key={href} href={href} aria-current={path === href ? 'page' : undefined}>{label}</Link>)}</nav>;
}
