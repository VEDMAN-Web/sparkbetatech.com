import { route } from '@/lib/admin/api';
import { applicationsCsv } from '@/lib/admin/applications';
import { csvFile } from '@/lib/admin/csv';

export const GET = route(async ({ req }) => {
  const q = new URL(req.url).searchParams;
  return csvFile(await applicationsCsv({ status: q.get('status') ?? '', job: q.get('job') ?? '', q: q.get('q') ?? '' }), 'applications');
}, { area: 'careers' });
