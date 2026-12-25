import { after } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { notify } from '@/lib/mail';
import { limiter, reply, visitorIp } from '@/lib/visitor';
import type { Lead } from '@/cms/types';

const line = (max: number) => z.string().trim().max(max).optional().default('');
const Form = z.object({
  name: z.string().trim().min(2).max(160), email: z.email().max(160), phone: line(60), company: line(160), need: line(80), message: line(4000),
  gpu: line(60), gpus: line(30), period: line(40), page: line(300), referrer: line(500), website: line(200), took: z.coerce.number().optional(), utm: z.record(z.string().max(40), z.string().max(300)).optional()
});

const tooMany = limiter(5);

export async function POST(req: Request) {
  const answer = (status: number, message: string) => reply(req, status, message);
  if (tooMany(visitorIp(req))) return answer(429, 'That is a lot of messages in a short time. Please try again in ten minutes, or call us.');
  let raw: unknown;
  try { raw = (req.headers.get('content-type') ?? '').includes('json') ? await req.json() : Object.fromEntries(await req.formData()); } catch { return answer(400, 'We could not read the form. Please try again.'); }
  const parsed = Form.safeParse(raw);
  if (!parsed.success) return answer(400, 'Please check your name and email address, then send it again.');
  const { website, took, utm, page, gpu, gpus, period, ...f } = parsed.data;
  // The GPU request form: its choices are added to the message, so they show wherever the message does.
  const choices = [gpu && `GPUs: ${gpu}`, gpus && `How many: ${gpus}`, period && `How long: ${period}`].filter(Boolean).join(' · ');
  if (choices) f.message = [f.message, choices].filter(Boolean).join('\n\n');

  // Robots fill the hidden box or send within two seconds. They are kept aside as spam, so nothing real is ever lost.
  const spam = Boolean(website) || (took !== undefined && took < 2000) || (f.message.match(/https?:\/\//g) ?? []).length > 3;
  const lead: Lead = { ...f, page: page || '/', utm: utm && Object.keys(utm).length ? utm : undefined, status: spam ? 'spam' : 'new', notes: [], createdAt: new Date() };
  try {
    await (await db()).collection('leads').insertOne(lead as never, { ignoreUndefined: true });
  } catch {
    return answer(500, 'Something went wrong on our side. Please call or email us, so we do not miss you.');
  }
  if (!spam) after(() => notify('enquiry', `New enquiry from ${lead.name}`, [['Name', lead.name], ['Company', lead.company], ['Needs', lead.need]], '/admin/enquiries?status=new'));
  return answer(200, 'Thank you. Your message reached our team, and we will come back to you with a few questions.');
}
