// Writes every collection to one compressed file. Restore with scripts/restore.mjs.
import fs from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import zlib from 'node:zlib';
import { MongoClient, BSON } from 'mongodb';

const client = await new MongoClient(process.env.MONGODB_URI).connect();
const db = client.db(process.env.MONGODB_DB);
async function* lines() {
  for (const { name } of await db.listCollections().toArray()) {
    if (['sessions', 'previews'].includes(name)) continue;
    for await (const doc of db.collection(name).find()) yield `${BSON.EJSON.stringify({ c: name, d: doc })}\n`;
  }
}
await pipeline(Readable.from(lines()), zlib.createGzip(), fs.createWriteStream(process.argv[2], { mode: 0o600 }));
await client.close();
