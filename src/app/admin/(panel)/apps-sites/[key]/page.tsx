import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlacePage } from '@/components/admin/AppsSites';
import { Top } from '@/components/admin/Shell';
import { requireUser } from '@/lib/admin/auth';
import { placeOf } from '@/lib/admin/places';

type Props = { params: Promise<{ key: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: placeOf((await params).key)?.name };
}

export default async function OnePlacePage({ params }: Props) {
  const user = await requireUser();
  const place = placeOf((await params).key);
  if (!place) notFound();
  return (
    <>
      <Top title={place.name} back={{ href: '/admin/apps-sites', label: 'All apps and websites' }} help={place.kind === 'app' ? 'How many people use this app, how new users find it, and its installs and rating on Google Play.' : 'How many people visit this website, what they read and how they found it.'} />
      <main className="body wide"><PlacePage key={place.key} place={place.key} owner={user.role === 'owner'} /></main>
    </>
  );
}
