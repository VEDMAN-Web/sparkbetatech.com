import { readJson, route, str, validEmail } from '@/lib/admin/api';
import { ApiError } from '@/lib/admin/errors';
import { addRevision } from '@/lib/admin/revisions';
import { loadMail, notify, saveMail, seal } from '@/lib/mail';

/** The key itself is never sent back to the browser, only whether there is one. */
export const GET = route(async () => {
  const mail = await loadMail();
  return { ready: Boolean(mail?.key), from: mail?.from ?? '', last: mail?.last ?? null };
}, { owner: true });

export const PUT = route(async ({ req, user }) => {
  const body = await readJson(req);
  const key = str(body.key, 300);
  if (key && !/^re_[\w-]{10,}$/.test(key)) throw new ApiError(400, 'This does not look like a Resend key. It starts with re_');
  await saveMail({ from: str(body.from) ? validEmail(body.from) : '', ...(key && { key: seal(key) }) });
  await addRevision(user, { of: 'mail', ref: 'mail', action: 'saved', title: 'Email alerts' });
}, { owner: true });

/** Sends one test email for applications and one for enquiries. */
export const POST = route(async () => {
  const test: [string, string][] = [['Message', 'This is a test. Alerts are working.']];
  const [application, enquiry] = [await notify('application', 'Test: new application', test, '/admin/careers/applications'), await notify('enquiry', 'Test: new enquiry', test, '/admin/enquiries')];
  return { application, enquiry };
}, { owner: true });
