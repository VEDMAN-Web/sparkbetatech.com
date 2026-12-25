'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [['applications', 'Applications'], ['vacancies', 'Vacancies']];

export function CareersTabs() {
  const path = usePathname();
  return <nav className="tabs" aria-label="Careers">{TABS.map(([key, label]) => <Link prefetch={false} key={key} href={`/admin/careers/${key}`} aria-current={path === `/admin/careers/${key}` ? 'page' : undefined}>{label}</Link>)}</nav>;
}
