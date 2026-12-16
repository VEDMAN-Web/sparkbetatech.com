// Runs once on the server: makes the first admin login from the password of the old panel,
// so the owner signs in with the password he already knows. It is read and stored here as a
// hash only, and never printed. Does nothing when a login already exists.
import { randomBytes, scryptSync } from 'node:crypto';
import { MongoClient } from 'mongodb';

const [email, name] = process.argv.slice(2);
const password = process.env.OLD_PASSWORD?.replace(/^(["'])(.*)\1$/, '$2');
if (!email || !name || !password) throw new Error('Needs an email, a name and OLD_PASSWORD');
const client = await new MongoClient(process.env.MONGODB_URI).connect();
const users = client.db(process.env.MONGODB_DB).collection('users');
if (await users.countDocuments()) console.log('A login already exists');
else {
  const salt = randomBytes(16); // the same recipe as src/lib/admin/password.ts
  const key = scryptSync(password.normalize('NFKC'), salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  await users.insertOne({ name, email, role: 'owner', password: `${salt.toString('base64')}.${key.toString('base64')}`, createdAt: new Date() });
  console.log(`Login made for ${email}${password.length < 10 ? ' (short password, please change it)' : ''}`);
}
await client.close();
