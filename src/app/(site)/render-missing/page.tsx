// Drawn for every address that does not exist. See src/app/missing.
import { PageHero } from '@/components/site/sections';
import { Footer, Header } from '@/components/site/chrome';

export const metadata = { title: 'Page not found | SparkBeta Tech', robots: { index: false } };
export const dynamic = 'force-dynamic';
export default function NotFound() {
  return (
    <div className="p" id="top">
      <PageHero header={<Header />} d={{ title: 'This page has moved or never existed', lead: 'The address may be old or have a typing mistake. These links will get you back on track.', tone: 0, align: 'center', primary: { label: 'Go to the homepage', href: '/' }, secondary: { label: 'Contact us', href: '/contact' } }} />
      <main id="main" /><div className="ct cf9"><Footer /></div>
    </div>
  );
}
