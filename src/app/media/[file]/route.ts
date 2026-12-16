import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { FILE_NAME, uploadPath } from '@/lib/admin/media';

// Pictures uploaded in the admin panel. A file never changes after upload, so it can be kept for a year.
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const info = FILE_NAME.test(file) ? await stat(uploadPath(file)).catch(() => null) : null;
  if (!info?.isFile()) return new Response('Not found', { status: 404 });
  return new Response(Readable.toWeb(createReadStream(uploadPath(file))) as ReadableStream, {
    headers: { 'Content-Type': 'image/webp', 'Content-Length': String(info.size), 'Cache-Control': 'public, max-age=31536000, immutable' }
  });
}
