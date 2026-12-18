import 'server-only';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import type { Settings } from '@/cms/types';
import { db } from './db';

// Short emails to the team when someone writes or applies. The server cannot send mail itself
// (its host blocks that), so they go through Resend. Without a key nothing is sent: everything
// is always saved in the admin first, an email only points to it.
export type MailDoc = { _id: 'mail'; key?: string; from?: string; last?: { at: Date; ok: boolean; text: string } };
const table = async () => (await db()).collection<MailDoc>('private');
export const loadMail = async () => (await table()).findOne({ _id: 'mail' });
export const saveMail = async (set: Partial<MailDoc>) => { await (await table()).updateOne({ _id: 'mail' }, { $set: set }, { upsert: true }); };

// The key is stored scrambled, so a copy of the database alone does not give it away.
const lock = () => createHash('sha256').update(`mail:${process.env.SESSION_SECRET}`).digest();
export function seal(text: string) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', lock(), iv);
  return Buffer.concat([iv, c.update(text, 'utf8'), c.final(), c.getAuthTag()]).toString('base64');
}
export function open(sealed: string) {
  const b = Buffer.from(sealed, 'base64'), d = createDecipheriv('aes-256-gcm', lock(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(-16));
  return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString('utf8');
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const API = process.env.MAIL_API || 'https://api.resend.com/emails';

/** Sends one alert. It never throws, and the outcome is shown in Settings, Email alerts. */
export async function notify(kind: 'application' | 'enquiry', subject: string, facts: [string, string | undefined][], path: string): Promise<{ ok: boolean; text: string }> {
  let last = { at: new Date(), ok: false, text: '' };
  try {
    const mail = await loadMail();
    if (!mail?.key) return { ok: false, text: 'Add the key first.' };
    const s = await (await db()).collection<Settings>('settings').findOne({ _id: 'site' });
    const to = kind === 'application' ? s?.contact.careersEmail : s?.contact.email;
    if (!to) return { ok: false, text: 'The address is missing in Settings, Contact.' };
    const link = `https://${process.env.ADMIN_HOST || 'admin.sparkbetatech.com'}${path}`, rows = facts.filter((f): f is [string, string] => Boolean(f[1]));
    const res = await fetch(API, {
      method: 'POST', signal: AbortSignal.timeout(15_000), headers: { Authorization: `Bearer ${open(mail.key)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: `SparkBeta Tech website <${mail.from || 'onboarding@resend.dev'}>`, to: [to], subject: subject.replace(/[\r\n]+/g, ' ').slice(0, 150),
        text: `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nOpen it in the admin: ${link}`,
        html: `<div style="font:16px/1.6 Arial,sans-serif;color:#16143a">${rows.map(([k, v]) => `<p style="margin:0 0 6px"><span style="color:#64647f">${esc(k)}:</span> <b>${esc(v)}</b></p>`).join('')}<p style="margin:20px 0 0"><a href="${esc(link)}" style="display:inline-block;padding:11px 20px;border-radius:10px;background:#4f45db;color:#fff;text-decoration:none">Open it in the admin</a></p></div>`
      })
    });
    const out = (await res.json().catch(() => ({}))) as { message?: string };
    last = { at: new Date(), ok: res.ok, text: res.ok ? `Sent to ${to}.` : `The mail service said: ${String(out.message ?? `error ${res.status}`).slice(0, 300)}` };
  } catch {
    last = { at: new Date(), ok: false, text: 'The mail service did not answer. Try again in a few minutes.' };
  }
  await saveMail({ last }).catch(() => {});
  return last;
}
