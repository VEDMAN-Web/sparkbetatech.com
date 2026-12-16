import { route } from '@/lib/admin/api';
import { ApiError } from '@/lib/admin/errors';
import { marketing, marketingReady } from '@/lib/admin/meta';

export const GET = route(async ({ req }) => {
  if (!marketingReady()) throw new ApiError(503, 'The Meta access key is not on the server yet, so there are no ad numbers to show.', { missing: true });
  return marketing(new URL(req.url).searchParams.get('range') || 'last_7d').catch((e: Error) => { throw new ApiError(502, e.message); });
});
