import { createHmac, randomBytes } from 'node:crypto';
import type { Visit } from '@/cms/types';
import { db } from '@/lib/db';
import { limiter, visitorIp } from '@/lib/visitor';

// Counts visitors for the admin panel. No cookie is set and the network address is never saved:
// a person becomes a short code made with a secret that stays in our own database.
const ROBOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse|monitor|curl|wget|python|axios|node-fetch|go-http/i;
const KNOWN: [RegExp, string][] = [[/(^|\.)google\./, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/duckduckgo/, 'DuckDuckGo'], [/(facebook|fb)\.com$/, 'Facebook'], [/instagram\.com$/, 'Instagram'], [/linkedin\.com$|lnkd\.in$/, 'LinkedIn'], [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'X'], [/youtube\.com$|youtu\.be$/, 'YouTube'], [/whatsapp\.com$|wa\.me$/, 'WhatsApp'], [/chatgpt\.com$|openai\.com$/, 'ChatGPT'], [/perplexity\.ai$/, 'Perplexity'], [/claude\.ai$/, 'Claude'], [/gemini\.google/, 'Gemini']];
const tooMany = limiter(300);
let secret: Promise<string> | null = null;

async function loadSecret() {
  const keys = (await db()).collection<{ _id: string; value: string }>('private');
  await keys.updateOne({ _id: 'visits' }, { $setOnInsert: { value: randomBytes(32).toString('hex') } }, { upsert: true });
  return (await keys.findOne({ _id: 'visits' }))!.value;
}

function source(referrer: string, utm: string, own: string) {
  if (utm) return KNOWN.find(([, name]) => name.toLowerCase() === utm.toLowerCase())?.[1] ?? utm;
  let host = '';
  try { host = new URL(referrer).hostname.replace(/^www\./, ''); } catch { return 'Typed the address'; }
  if (host === own) return undefined; // from one of our own pages to the next
  return KNOWN.filter(([test]) => test.test(host)).pop()?.[1] ?? host;
}

export async function POST(req: Request) {
  const done = new Response(null, { status: 204 });
  const host = (req.headers.get('host') ?? '').replace(/:\d+$/, ''), agent = req.headers.get('user-agent') ?? '', ip = visitorIp(req);
  if (!agent || ROBOT.test(agent) || Number(req.headers.get('content-length')) > 2000 || !(req.headers.get('origin') ?? '').endsWith(`//${req.headers.get('host')}`) || tooMany(ip)) return done;
  const body = await req.json().catch(() => null);
  const path = String(body?.path ?? '');
  if (!/^\/[\w\-/]{0,200}$/.test(path)) return done;
  const country = req.headers.get('cf-ipcountry') ?? '';
  const visit: Visit = {
    at: new Date(), day: new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10), path,
    who: createHmac('sha256', await (secret ??= loadSecret())).update(`${ip}|${agent}`).digest('base64url').slice(0, 16),
    from: source(String(body.from ?? '').slice(0, 500), String(body.utm ?? '').replace(/[^\w .-]/g, '').slice(0, 40), host),
    device: /iPad|Tablet|Android(?!.*Mobile)/i.test(agent) ? 'Tablet' : /Mobi|iPhone|Android/i.test(agent) ? 'Phone' : 'Computer',
    country: /^[A-Z]{2}$/.test(country) && country !== 'XX' ? country : undefined
  };
  await (await db()).collection('visits').insertOne(visit as never, { ignoreUndefined: true }).catch(() => {});
  return done;
}
