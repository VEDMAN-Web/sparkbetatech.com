import { openRoute, readJson, str } from '@/lib/admin/api';
import { startSession } from '@/lib/admin/auth';
import { adminDb } from '@/lib/admin/db';
import { ApiError } from '@/lib/admin/errors';
import { clientIp, countAttempt } from '@/lib/admin/limits';
import { sameText } from '@/lib/admin/password';
import { createUser } from '@/lib/admin/users';

export const POST = openRoute(async ({ req }) => {
  const body = await readJson(req);
  await countAttempt(clientIp(req), 'setup');
  const secret = process.env.SETUP_TOKEN || '';
  const none = (await (await adminDb()).collection('users').countDocuments()) === 0;
  if (!none || !secret || !sameText(str(body.token, 500), secret)) throw new ApiError(403, 'This setup link is not valid any more.');
  const user = await createUser(body, 'owner', new Date());
  await startSession(user._id);
});
