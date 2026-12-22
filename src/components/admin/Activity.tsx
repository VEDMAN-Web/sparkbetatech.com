import Link from 'next/link';
import { formatTime } from '@/lib/admin/format';
import type { RevisionDoc } from '@/lib/admin/revisions';

const LINKS: Record<string, (ref: string) => string> = { pages: (r) => `/admin/pages/${r}`, posts: (r) => `/admin/blog/${r}`, settings: (r) => (r === 'ai' ? '/admin/ai-site' : '/admin/settings') };

/** Who changed what, newest first. */
export function Activity({ title, items }: { title: string; items: Omit<RevisionDoc, 'data'>[] }) {
  return (
    <section className="panel">
      <div className="panel-head"><h2>{title}</h2></div>
      {items.length ? (
        <ul className="feed">
          {items.map((a) => {
            const href = !a.action.startsWith('deleted') && LINKS[a.of]?.(a.ref);
            return <li key={String(a._id)}><span className="grow small">{a.by} {a.action} {href ? <Link href={href}>{a.title}</Link> : <b>{a.title}</b>}</span><time>{formatTime(a.at)}</time></li>;
          })}
        </ul>
      ) : <p className="empty">Nothing changed yet.</p>}
    </section>
  );
}
