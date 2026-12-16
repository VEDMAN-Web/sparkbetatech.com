import { readFile } from 'node:fs/promises';
import { route } from '@/lib/admin/api';
import type { ApplicationDoc } from '@/lib/admin/applications';
import { adminDb, oid } from '@/lib/admin/db';
import { ApiError } from '@/lib/admin/errors';
import { CV_NAME, cvPath } from '@/lib/cv';

const TYPES: Record<string, string> = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };

// A PDF opens in the browser, a Word file is downloaded. Only the owner and HR get it.
export const GET = route(async ({ params }) => {
  const doc = await (await adminDb()).collection<ApplicationDoc>('applications').findOne({ _id: oid(params.id) });
  const file = doc && CV_NAME.test(doc.cv.file) ? await readFile(cvPath(doc.cv.file)).catch(() => null) : null;
  if (!file) throw new ApiError(404, 'This CV was not found.');
  const kind = doc!.cv.file.split('.')[1];
  return new Response(new Uint8Array(file), {
    headers: { 'Content-Type': TYPES[kind], 'Content-Disposition': `${kind === 'pdf' ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(doc!.cv.name)}`, 'Cache-Control': 'private, no-store' }
  });
}, { area: 'careers' });
