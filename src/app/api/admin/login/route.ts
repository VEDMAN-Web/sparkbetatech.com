import { openRoute, readJson, str } from '@/lib/admin/api';
import { startSession, type UserDoc } from '@/lib/admin/auth';
import { adminDb } from '@/lib/admin/db';
import { ApiError } from '@/lib/admin/errors';
import { clearAttempts, clientIp, countAttempt } from '@/lib/admin/limits';
import { checkPassword } from '@/lib/admin/password';

export const POST = openRoute(async ({ req }) => {
  const body = await readJson(req);
  const email = str(body.email).toLowerCase();
  const ip = clientIp(req);
  await countAttempt(ip, email);
  const users = (await adminDb()).collection<UserDoc>('users');
  const user = await users.findOne({ email });
  const ok = await checkPassword(typeof body.password === 'string' ? body.password.slice(0, 200) : '', user?.password);
  if (!user || !ok || user.disabled) throw new ApiError(401, 'The email or password is not correct.');
  await clearAttempts(ip, email);
  await users.updateOne({ _id: user._id }, { $set: { lastLogin: new Date() } });
  await startSession(user._id);
});
