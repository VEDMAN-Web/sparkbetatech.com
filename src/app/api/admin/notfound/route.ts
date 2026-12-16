import { route, readJson } from '@/lib/admin/api';
import { adminDb } from '@/lib/admin/db';

// Removes one line from the "not found" list.
export const DELETE = route(async ({ req }) => {
  const { path } = await readJson(req);
  await (await adminDb()).collection<{ _id: string }>('notfound').deleteOne({ _id: String(path) });
});
