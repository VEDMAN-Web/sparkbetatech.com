import { adminDb } from '@/lib/admin/db';
import { sameText } from '@/lib/admin/password';
import { refreshSite } from '@/lib/refresh';

// The server calls this every few minutes, so a scheduled post also appears in the blog lists when its time comes.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET || '';
  if (!secret || !sameText(req.headers.get('authorization') ?? '', `Bearer ${secret}`)) return Response.json({ error: 'Not allowed.' }, { status: 401 });
  const { modifiedCount } = await (await adminDb()).collection('posts').updateMany({ status: 'scheduled', publishedAt: { $lte: new Date() } }, { $set: { status: 'published' } });
  // A vacancy closes by itself the day after its last day (India time).
  const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  const closed = await (await adminDb()).collection('jobs').updateMany({ hidden: { $ne: true }, closes: { $gt: '', $lt: today } }, { $set: { hidden: true } });
  if (modifiedCount || closed.modifiedCount) refreshSite();
  return Response.json({ published: modifiedCount });
}
