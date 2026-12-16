import 'server-only';
import { ObjectId } from 'mongodb';
import { str, validEmail } from './api';
import { ROLE_NAME } from './auth';
import type { Role, User, UserDoc } from './auth';
import { adminDb } from './db';
import { ApiError } from './errors';
import { hashPassword, validPassword } from './password';
import { addRevision } from './revisions';

const table = async () => (await adminDb()).collection<UserDoc>('users');
const endSessions = async (userId: ObjectId) => { await (await adminDb()).collection('sessions').deleteMany({ userId }); };

function validName(v: unknown) {
  const name = str(v, 80);
  if (!name) throw new ApiError(400, 'Enter a name.');
  return name;
}

const validRole = (v: unknown): Role => {
  if (v !== 'owner' && v !== 'editor' && v !== 'hr') throw new ApiError(400, 'Choose owner, editor or HR.');
  return v;
};

export async function createUser(body: Record<string, any>, role: Role, lastLogin?: Date) {
  const user = { _id: new ObjectId(), name: validName(body.name), email: validEmail(body.email), role, password: await hashPassword(validPassword(body.password)), createdAt: new Date(), ...(lastLogin && { lastLogin }) };
  await (await table()).insertOne(user).catch((e: { code?: number }) => {
    throw e.code === 11000 ? new ApiError(400, 'Someone with this email is already on the team.') : e;
  });
  return user;
}

export const addMember = async (body: Record<string, any>, by: User) => {
  const user = await createUser(body, validRole(body.role));
  await addRevision(by, { of: 'users', ref: String(user._id), action: 'added to the team', title: user.name });
};

export async function updateMember(id: ObjectId, body: Record<string, any>, by: User) {
  const t = await table();
  const member = await t.findOne({ _id: id });
  if (!member) throw new ApiError(404, 'This person was not found.');
  const set: Partial<UserDoc> = {};
  const done: string[] = [];
  if (body.role !== undefined && body.role !== member.role) { set.role = validRole(body.role); done.push(`gave the role ${ROLE_NAME[set.role]} to`); }
  if (typeof body.disabled === 'boolean' && body.disabled !== !!member.disabled) { set.disabled = body.disabled; done.push(body.disabled ? 'switched off the login of' : 'switched on the login of'); }
  if (body.password !== undefined) { set.password = await hashPassword(validPassword(body.password)); done.push('set a new password for'); }
  if (!done.length) return;
  // Nobody can lock themselves out, so there is always an owner left.
  if (String(id) === by.id && (set.role || set.disabled)) throw new ApiError(400, 'You cannot change your own role or switch off your own login.');
  await t.updateOne({ _id: id }, { $set: set });
  if (set.disabled || set.password) await endSessions(id);
  await addRevision(by, { of: 'users', ref: String(id), action: done.join(', '), title: member.name });
}

export const listUsers = async () => (await table()).find().project<Omit<UserDoc, 'password'>>({ password: 0 }).sort({ createdAt: 1 }).toArray();
