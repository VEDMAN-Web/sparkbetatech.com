import Form from 'next/form';
import { Icon } from '@/components/admin/Icon';
import { MediaLibrary, MediaUpload } from '@/components/admin/MediaLibrary';
import { Pager } from '@/components/admin/Pager';
import { Top } from '@/components/admin/Shell';
import { requireUser } from '@/lib/admin/auth';
import { plain } from '@/lib/admin/db';
import { findMedia } from '@/lib/admin/media';
import { pageNumber } from '@/lib/admin/paging';

export const metadata = { title: 'Media' };

export default async function MediaPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireUser();
  const params = await searchParams;
  const q = String(params.q ?? '');
  const page = pageNumber(params.page);
  const { items, total, pages } = await findMedia(q, page);
  return (
    <>
      <Top title="Media" help="Pictures you can use on pages, posts and projects. JPG, PNG, WebP or AVIF, up to 12 MB. They are made smaller by themselves, so the website stays fast."><MediaUpload /></Top>
      <main className="body">
        <Form action="/admin/media" className="row"><div className="search"><Icon name="find" size={18} /><input className="input" type="search" name="q" defaultValue={q} placeholder="Search pictures" aria-label="Search pictures" /></div><button className="btn">Search</button></Form>
        {items.length ? <MediaLibrary items={plain(items)} siteUrl={process.env.SITE_URL || ''} /> : <p className="panel empty">{q ? 'No picture matches this search.' : 'No pictures yet. Upload the first one.'}</p>}
        <Pager page={page} pages={pages} total={total} unit="picture" href={(n) => `/admin/media?${new URLSearchParams({ ...(q && { q }), page: String(n) })}`} />
      </main>
    </>
  );
}
