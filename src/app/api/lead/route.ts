import { z } from 'zod';
import { db } from '@/lib/db';
import type { Lead } from '@/cms/types';

const line = (max: number) => z.string().trim().max(max).optional().default('');
const Form = z.object({
  name: z.string().trim().min(2).max(160), email: z.email().max(160), phone: line(60), company: line(160), need: line(80), message: line(4000),
  page: line(300), referrer: line(500), website: line(200), took: z.coerce.number().optional(), utm: z.record(z.string().max(40), z.string().max(300)).optional()
});

// At most 5 messages in 10 minutes from one address. Kept in memory only, the address itself is never saved.
const recent = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now(), list = (recent.get(ip) ?? []).filter((t) => now - t < 600_000);
  list.push(now);
  if (recent.size > 5000) recent.clear();
  recent.set(ip, list);
  return list.length > 5;
}

export async function POST(req: Request) {
  const asked = (req.headers.get('content-type') ?? '').includes('json');
  const answer = (status: number, message: string) => asked
    ? Response.json({ message }, { status })
    : new Response(`<!doctype html><meta name="viewport" content="width=device-width"><title>SparkBeta Tech</title><body style="font:18px/1.5 Arial,sans-serif;max-width:520px;margin:15vh auto;padding:0 20px"><p>${message}</p><p><a href="/">Back to the website</a></p>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });

  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-real-ip') ?? 'unknown';
  if (tooMany(ip)) return answer(429, 'That is a lot of messages in a short time. Please try again in ten minutes, or call us.');
  let raw: unknown;
  try { raw = asked ? await req.json() : Object.fromEntries(await req.formData()); } catch { return answer(400, 'We could not read the form. Please try again.'); }
  const parsed = Form.safeParse(raw);
  if (!parsed.success) return answer(400, 'Please check your name and email address, then send it again.');
  const { website, took, utm, page, ...f } = parsed.data;

  // Robots fill the hidden box or send within two seconds. They are kept aside as spam, so nothing real is ever lost.
  const spam = Boolean(website) || (took !== undefined && took < 2000) || (f.message.match(/https?:\/\//g) ?? []).length > 3;
  const lead: Lead = { ...f, page: page || '/', utm: utm && Object.keys(utm).length ? utm : undefined, status: spam ? 'spam' : 'new', notes: [], createdAt: new Date() };
  try {
    await (await db()).collection('leads').insertOne(lead as never, { ignoreUndefined: true });
  } catch {
    return answer(500, 'Something went wrong on our side. Please call or email us, so we do not miss you.');
  }
  return answer(200, 'Thank you. Your message reached our team, and we will come back to you with a few questions.');
}
