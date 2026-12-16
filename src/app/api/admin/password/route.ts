import { route, readJson } from '@/lib/admin/api';
import { startSession, type UserDoc } from '@/lib/admin/auth';
import { adminDb, oid } from '@/lib/admin/db';
import { ApiError } from '@/lib/admin/errors';
import { clientIp, countAttempt, clearAttempts } from '@/lib/admin/limits';
import { checkPassword, hashPassword, validPassword } from '@/lib/admin/password';

// Change your own password. Every other device is logged out.
export const POST = route(async ({ req, user }) => {
  const body = await readJson(req);
  const d = await adminDb();
  const users = d.collection<UserDoc>('users');
  const _id = oid(user.id);
  await countAttempt(clientIp(req), user.email);
  const me = await users.findOne({ _id });
  if (typeof body.current !== 'string' || !(await checkPassword(body.current.slice(0, 200), me?.password))) throw new ApiError(400, 'Your current password is not correct.');
  await users.updateOne({ _id }, { $set: { password: await hashPassword(validPassword(body.password)) } });
  await clearAttempts(clientIp(req), user.email);
  await d.collection('sessions').deleteMany({ userId: _id });
  await startSession(_id);
}, { area: 'any' });
