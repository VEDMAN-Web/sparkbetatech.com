import { randomBytes } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { after } from 'next/server';
import { z } from 'zod';
import { LEVELS } from '@/cms/jobs';
import type { Application } from '@/cms/types';
import { db } from '@/lib/db';
import { getJobs } from '@/lib/content';
import { cvPath } from '@/lib/cv';
import { notify } from '@/lib/mail';
import { limiter, reply, visitorIp } from '@/lib/visitor';

const MAX = 5 * 1024 * 1024;
const line = (max: number) => z.string().trim().max(max).optional().default('');
const Form = z.object({ name: z.string().trim().min(2).max(160), email: z.email().max(160), phone: z.string().trim().min(6).max(60), city: line(160), job: line(120), level: line(60), link: line(500), message: line(3000), website: line(200), took: z.coerce.number().optional() });
const tooMany = limiter(5);

/** The first bytes decide what a file really is, not its name. */
function kindOf(b: Buffer, name: string) {
  if (b.subarray(0, 1024).includes('%PDF-')) return 'pdf';
  if (b.readUInt32BE(0) === 0x504b0304 && /\.docx$/i.test(name) && b.includes('word/')) return 'docx';
  if (b.readUInt32BE(0) === 0xd0cf11e0 && /\.doc$/i.test(name)) return 'doc';
  return null;
}

export async function POST(req: Request) {
  const answer = (status: number, message: string) => reply(req, status, message);
  if (Number(req.headers.get('content-length')) > MAX + 200_000) return answer(413, 'Your CV is larger than 5 MB. Please send a smaller file.');
  if (tooMany(visitorIp(req))) return answer(429, 'That is a lot of applications in a short time. Please try again in ten minutes.');
  const form = await req.formData().catch(() => null);
  if (!form) return answer(400, 'We could not read the form. Please try again.');
  const cv = form.get('cv');
  const parsed = Form.safeParse(Object.fromEntries([...form].filter(([k]) => k !== 'cv')));
  if (!parsed.success) return answer(400, 'Please check your name, email address and phone number, then send it again.');
  if (!(cv instanceof File) || !cv.size) return answer(400, 'Please add your CV as a PDF or Word file.');
  if (cv.size > MAX) return answer(413, 'Your CV is larger than 5 MB. Please send a smaller file.');
  const bytes = Buffer.from(await cv.arrayBuffer());
  const kind = bytes.length > 100 ? kindOf(bytes, cv.name) : null;
  if (!kind) return answer(400, 'We can only open PDF and Word files. Please save your CV as a PDF and try again.');

  const { website, took, job: slug, level, ...f } = parsed.data;
  const file = `${randomBytes(12).toString('hex')}.${kind}`;
  try {
    const d = await db();
    if (await d.collection('applications').countDocuments({ createdAt: { $gt: new Date(Date.now() - 86400_000) } }) >= 500) return answer(503, 'We cannot take more applications today. Please send your CV by email.');
    const job = (await getJobs()).find((j) => j.slug === slug);
    await mkdir(path.dirname(cvPath(file)), { recursive: true, mode: 0o700 });
    await writeFile(cvPath(file), bytes, { mode: 0o600 });
    const doc: Application = {
      ...f, job: job?.slug ?? '', jobTitle: job?.title ?? 'Any job that fits', level: LEVELS.includes(level) ? level : '',
      cv: { file, name: cv.name.replace(/[^\p{L}\p{N} ._()-]/gu, '').slice(-120) || `cv.${kind}`, bytes: bytes.length },
      // Robots fill the hidden box or send within two seconds. They are kept aside, so nothing real is ever lost.
      status: website || (took !== undefined && took < 2000) ? 'spam' : 'new', notes: [], createdAt: new Date()
    };
    await d.collection('applications').insertOne(doc as never);
    if (doc.status === 'new') after(() => notify('application', `New application: ${doc.jobTitle}`, [['Name', doc.name], ['Job', doc.jobTitle], ['Experience', doc.level]], '/admin/careers/applications?status=new'));
  } catch (err) {
    console.error(err);
    await unlink(cvPath(file)).catch(() => {});
    return answer(500, 'Something went wrong on our side. Please send your CV by email, so we do not miss you.');
  }
  return answer(200, 'Thank you. Your application reached our hiring team.');
}
