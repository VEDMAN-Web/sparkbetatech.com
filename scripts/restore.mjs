// node scripts/restore.mjs <file.jsonl.gz>  Puts back every document in the file. Documents added later stay.
import fs from 'node:fs';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { MongoClient, BSON } from 'mongodb';

const client = await new MongoClient(process.env.MONGODB_URI).connect();
const db = client.db(process.env.MONGODB_DB);
let n = 0;
for await (const line of readline.createInterface({ input: fs.createReadStream(process.argv[2]).pipe(zlib.createGunzip()) })) {
  const { c, d } = BSON.EJSON.parse(line);
  await db.collection(c).replaceOne({ _id: d._id }, d, { upsert: true });
  n++;
}
console.log(`${n} documents restored`);
await client.close();
