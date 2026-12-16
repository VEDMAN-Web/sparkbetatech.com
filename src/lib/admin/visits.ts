import 'server-only';
import type { Visit } from '@/cms/types';
import { adminDb } from './db';

const dayOf = (back: number) => new Date(Date.now() + 330 * 60_000 - back * 86400_000).toISOString().slice(0, 10);
const table = async () => (await adminDb()).collection<Visit>('visits');

/** Different people and pages opened, from the first day up to and with the last one. */
async function total(from: string, to: string) {
  const [r] = await (await table()).aggregate<{ views: number; people: number }>([
    { $match: { day: { $gte: from, $lte: to } } }, { $group: { _id: '$who', n: { $sum: 1 } } }, { $group: { _id: null, people: { $sum: 1 }, views: { $sum: '$n' } } }
  ]).toArray();
  return { people: r?.people ?? 0, views: r?.views ?? 0 };
}

export async function visitNumbers() {
  const now = (await table()).distinct('who', { at: { $gt: new Date(Date.now() - 5 * 60_000) } });
  const [live, today, yesterday, week, month] = await Promise.all([now, total(dayOf(0), dayOf(0)), total(dayOf(1), dayOf(1)), total(dayOf(6), dayOf(0)), total(dayOf(29), dayOf(0))]);
  return { live: live.length, today, yesterday, week, month };
}

export type Row = { name: string; people: number };

export async function visitReport(days: number) {
  const t = await table(), from = dayOf(days - 1), to = dayOf(0);
  // One row for each value: how many different people it had.
  const top = (key: 'path' | 'from' | 'device' | 'country', limit: number) => t.aggregate<Row>([
    { $match: { day: { $gte: from, $lte: to }, [key]: { $exists: true } } }, { $group: { _id: { k: `$${key}`, who: '$who' } } },
    { $group: { _id: '$_id.k', people: { $sum: 1 } } }, { $sort: { people: -1, _id: 1 } }, { $limit: limit }, { $project: { _id: 0, name: '$_id', people: 1 } }
  ]).toArray();
  const d = await adminDb();
  const since = new Date(`${from}T00:00:00+05:30`);
  const [now, before, perDay, pages, sources, devices, countries, enquiries, applications] = await Promise.all([
    total(from, to), total(dayOf(2 * days - 1), dayOf(days)),
    t.aggregate<{ _id: string; people: number; views: number }>([{ $match: { day: { $gte: from, $lte: to } } }, { $group: { _id: { day: '$day', who: '$who' }, n: { $sum: 1 } } }, { $group: { _id: '$_id.day', people: { $sum: 1 }, views: { $sum: '$n' } } }]).toArray(),
    top('path', 12), top('from', 10), top('device', 3), top('country', 10),
    d.collection('leads').countDocuments({ createdAt: { $gte: since }, status: { $ne: 'spam' } }),
    d.collection('applications').countDocuments({ createdAt: { $gte: since }, status: { $ne: 'spam' } })
  ]);
  const found = new Map(perDay.map((x) => [x._id, x]));
  const chart = Array.from({ length: days }, (_, i) => dayOf(days - 1 - i)).map((date) => ({ date, people: found.get(date)?.people ?? 0, views: found.get(date)?.views ?? 0 }));
  return { now, before, chart, pages, sources, devices, countries, enquiries, applications };
}
