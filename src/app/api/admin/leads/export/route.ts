import { route } from '@/lib/admin/api';
import { leadsCsv } from '@/lib/admin/leads';

export const GET = route(async ({ req }) => {
  const q = new URL(req.url).searchParams;
  return new Response(await leadsCsv(q.get('status') ?? '', q.get('q') ?? ''), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="enquiries-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store'
    }
  });
});
