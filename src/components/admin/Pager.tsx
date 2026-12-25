import Link from 'next/link';
import { plural } from '@/lib/admin/format';

export function Pager({ page, pages, total, unit, units, href }: { page: number; pages: number; total: number; unit: string; units?: string; href: (n: number) => string }) {
  if (!total) return null;
  return (
    <div className="pager">
      <span className="muted small">{plural(total, unit, units)}{pages > 1 && `, page ${page} of ${pages}`}</span>
      {pages > 1 && <div className="row">{page > 1 && <Link prefetch={false} className="btn sm" href={href(page - 1)}>Back</Link>}{page < pages && <Link prefetch={false} className="btn sm" href={href(page + 1)}>Next</Link>}</div>}
    </div>
  );
}
