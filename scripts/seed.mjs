// Puts the first content into an empty database and makes sure the indexes exist.
// Safe to run again: it never overwrites something that is already there, and never
// brings back something that was deleted in the admin.
// Use --reset to start over (development only).
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';

const root = path.resolve(import.meta.dirname, '..');
for (const file of ['.env', '.env.local']) {
  const full = path.join(root, file);
  if (fs.existsSync(full)) process.loadEnvFile(full);
}
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'seed', `${name}.json`), 'utf8'));
const client = await new MongoClient(process.env.MONGODB_URI).connect();
const db = client.db(process.env.MONGODB_DB || 'sparkbetatech');

if (process.argv.includes('--reset')) {
  if (process.env.NODE_ENV === 'production') throw new Error('--reset is not allowed in production');
  await db.dropDatabase();
}

const index = (name, spec, options) => db.collection(name).createIndex(spec, options);
await Promise.all([
  index('pages', { path: 1 }, { unique: true }),
  index('posts', { slug: 1 }, { unique: true }),
  index('posts', { status: 1, publishedAt: -1 }),
  index('redirects', { from: 1 }, { unique: true }),
  index('leads', { createdAt: -1 }),
  index('leads', { status: 1, createdAt: -1 }),
  index('applications', { status: 1, createdAt: -1 }),
  index('visits', { day: 1 }),
  index('visits', { at: 1 }, { expireAfterSeconds: 400 * 86400 }),
  index('revisions', { of: 1, ref: 1, at: -1 }),
  index('previews', { at: 1 }, { expireAfterSeconds: 3600 }),
  ...['services', 'projects', 'authors', 'jobs'].map((n) => index(n, { slug: 1 }, { unique: true })),
  ...['services', 'projects', 'testimonials', 'technologies', 'authors'].map((n) => index(n, { order: 1 }))
]);

const now = new Date();
const added = {};
const before = (await db.collection('private').findOne({ _id: 'seeded' }))?.keys ?? [];
const seeded = new Set(before);
async function add(name, key, docs) {
  added[name] = 0;
  for (const doc of docs) {
    const mark = `${name}:${doc[key]}`.slice(0, 120);
    if (seeded.has(mark)) continue;
    seeded.add(mark);
    const res = await db.collection(name).updateOne({ [key]: doc[key] }, { $setOnInsert: doc }, { upsert: true });
    added[name] += res.upsertedCount;
  }
}

const keyOf = { services: 'slug', projects: 'slug', testimonials: 'quote', technologies: 'name', authors: 'slug', jobs: 'slug' };
for (const [name, key] of Object.entries(keyOf)) await add(name, key, read(name).map((d, i) => ({ ...d, order: i, ...(name === 'jobs' && { createdAt: now, updatedAt: now }) })));
await add('pages', 'path', read('pages').map((p) => ({ ...p, status: 'published', sections: p.sections.map((s) => ({ id: randomUUID().slice(0, 8), ...s })), createdAt: now, updatedAt: now })));
await add('posts', 'slug', read('posts').map((p, i) => ({ ...p, status: 'published', publishedAt: new Date(now.getTime() - i * 60000), createdAt: now, updatedAt: now })));
await add('redirects', 'from', read('redirects').map((r) => ({ ...r, hits: 0, updatedAt: now })));
await add('settings', '_id', [{ _id: 'site', ...read('settings'), updatedAt: now }]);

await db.collection('private').updateOne({ _id: 'seeded' }, { $set: { keys: [...seeded] } }, { upsert: true });
console.log(added);
await client.close();
