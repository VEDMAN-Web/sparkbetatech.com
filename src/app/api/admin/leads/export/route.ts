import { route } from '@/lib/admin/api';
import { csvFile } from '@/lib/admin/csv';
import { leadsCsv } from '@/lib/admin/leads';

export const GET = route(async ({ req }) => {
  const q = new URL(req.url).searchParams;
  return csvFile(await leadsCsv(q.get('status') ?? '', q.get('q') ?? ''), 'enquiries');
});
