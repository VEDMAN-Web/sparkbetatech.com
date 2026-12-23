import 'server-only';

// Installs and rating of an app, from the report files Google Play writes once a day
// (one file a month, UTF-16 text). The numbers are usually two or three days behind.
export type PlayStats = { upTo: string; installs: number; uninstalls: number; devices: number | null; rating: number | null; daily: { date: string; installs: number }[] };
type Row = Record<string, string>;

function parse(file: ArrayBuffer): Row[] {
  const bytes = new Uint8Array(file);
  const text = new TextDecoder(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8').decode(file);
  const [head, ...lines] = text.split(/\r?\n/).filter(Boolean).map((l) => l.split(',').map((c) => c.trim().replace(/^"|"$/g, '')));
  return head ? lines.map((l) => Object.fromEntries(head.map((h, i) => [h.toLowerCase(), l[i] ?? '']))) : [];
}

async function month(kind: 'installs' | 'ratings', account: string, app: string, yyyymm: string, token: string) {
  const file = encodeURIComponent(`stats/${kind}/${kind}_${app}_${yyyymm}_overview.csv`);
  const res = await fetch(`${process.env.PLAY_API || 'https://storage.googleapis.com'}/storage/v1/b/pubsite_prod_${account}/o/${file}?alt=media`, { signal: AbortSignal.timeout(20_000), headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404) return []; // no report for this month (yet)
  if (res.status === 401 || res.status === 403) throw new Error('Google Play does not let the panel read this app yet. After access is given it can take a day.');
  if (!res.ok) throw new Error(`Google Play answered ${res.status}.`);
  return parse(await res.arrayBuffer());
}

export async function playStats(account: string, app: string, days: number, token: string): Promise<PlayStats | null> {
  const from = new Date(Date.now() - (days + 3) * 86400_000).toISOString().slice(0, 10), months: string[] = [];
  for (let d = new Date(`${from.slice(0, 7)}-01T00:00:00Z`); d.getTime() <= Date.now(); d.setUTCMonth(d.getUTCMonth() + 1)) months.push(d.toISOString().slice(0, 7).replace('-', ''));
  const read = async (kind: 'installs' | 'ratings') => (await Promise.all(months.map((m) => month(kind, account, app, m, token)))).flat().sort((a, b) => a.date.localeCompare(b.date));
  const [all, ratings] = await Promise.all([read('installs'), read('ratings')]);
  const last = all.slice(-days);
  if (!last.length) return null;
  const num = (r: Row, key: string) => Number(r[key]) || 0, sum = (key: string) => last.reduce((a, r) => a + num(r, key), 0);
  const devices = last.at(-1)!['active device installs'], rating = Number(ratings.at(-1)?.['total average rating']);
  return { upTo: last.at(-1)!.date, installs: sum('daily user installs'), uninstalls: sum('daily user uninstalls'), devices: devices ? Number(devices) : null, rating: rating || null, daily: last.map((r) => ({ date: r.date, installs: num(r, 'daily user installs') })) };
}
