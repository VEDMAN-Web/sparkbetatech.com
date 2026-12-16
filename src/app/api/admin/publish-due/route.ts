import { adminDb } from '@/lib/admin/db';
import { sameText } from '@/lib/admin/password';
import { refreshSite } from '@/lib/refresh';

// The server calls this every few minutes, so a scheduled post also appears in the blog lists when its time comes.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET || '';
  if (!secret || !sameText(req.headers.get('authorization') ?? '', `Bearer ${secret}`)) return Response.json({ error: 'Not allowed.' }, { status: 401 });
  const { modifiedCount } = await (await adminDb()).collection('posts').updateMany({ status: 'scheduled', publishedAt: { $lte: new Date() } }, { $set: { status: 'published' } });
  if (modifiedCount) refreshSite();
  return Response.json({ published: modifiedCount });
}
