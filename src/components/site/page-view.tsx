import type { ReactNode } from 'react';
import type { Job, Page, Post, Section } from '@/cms/types';
import { getProjects, getServices, getTestimonials } from '@/lib/content';
import { hyphenList } from '@/lib/hyphens';
import { ContactBlock, ContactHero, Cta, HomeHero, PageHero, renderSection } from './sections';
import { Footer, Header } from './chrome';
import { PostView } from './blog';
import { JobView } from './careers';

const TOPS = new Set(['homeHero', 'pageHero', 'contactHero']);
const ENDS = new Set(['cta', 'contactBlock']);

const end = (s: Section) => (s.type === 'cta' ? <Cta key={s.id} d={s.data} /> : <ContactBlock key={s.id} d={s.data} />);

/** Sections appear in the order they were saved. Only two places are fixed: a page top
 *  shares its colours with the menu, and a closing section shares them with the footer. */
export async function PageView({ page }: { page: Page }) {
  const all = page.sections.filter((s) => !s.hidden);
  const top = all[0] && TOPS.has(all[0].type) ? all[0] : null;
  const last = all.length > 1 && ENDS.has(all[all.length - 1].type) ? all[all.length - 1] : null;
  const middle = all.slice(top ? 1 : 0, last ? -1 : undefined);
  const header = <Header />;
  let hero: ReactNode = <PageHero d={{ title: page.name, align: 'center' }} header={header} />;
  if (top) hero = top.type === 'homeHero' ? <HomeHero d={top.data} header={header} /> : top.type === 'pageHero' ? <PageHero d={top.data} header={header} /> : <ContactHero d={top.data} header={header} />;
  return (
    <div className="p" id="top">
      {hero}
      <main id="main">{middle.map((s) => (ENDS.has(s.type) ? <div className="sec" key={s.id}>{end(s)}</div> : TOPS.has(s.type) ? null : renderSection(s, page.path)))}</main>
      <Closing>{last && end(last)}</Closing>
      <Hyphens of={page.sections} />
    </div>
  );
}

export function PostPage({ post }: { post: Post }) {
  return (
    <div className="p" id="top">
      <PostView post={post} header={<Header />} />
      <Closing><Cta d={{ title: 'Want help with this?', lead: 'Tell us how it works in your company today. We will suggest a first step.', cta: { label: 'Talk to our team', href: '/contact' } }} /></Closing>
      <Hyphens of={post} />
    </div>
  );
}

export function JobPage({ job }: { job: Job }) {
  return (
    <div className="p" id="top">
      <JobView job={job} header={<Header />} />
      <Closing>{null}</Closing>
      <Hyphens of={job} />
    </div>
  );
}

function Closing({ children }: { children: ReactNode }) {
  return children ? <div className="ct"><div className="bgt" aria-hidden="true" />{children}<Footer /></div> : <div className="ct cf9"><Footer /></div>;
}

/** Word breaks for the words on this page, so justified text never gets wide gaps. */
async function Hyphens({ of }: { of: unknown }) {
  const shared = await Promise.all([getServices(), getProjects(), getTestimonials()]);
  return <script type="text/plain" id="hy" dangerouslySetInnerHTML={{ __html: hyphenList([of, shared]) }} />;
}
