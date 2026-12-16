import 'server-only';
import { MongoClient, type Db } from 'mongodb';

// One connection pool per server process, also across hot reloads in development.
const store = globalThis as unknown as { __mongo?: Promise<MongoClient> };

export async function db(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  store.__mongo ??= new MongoClient(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 5000 }).connect();
  try {
    return (await store.__mongo).db(process.env.MONGODB_DB || 'sparkbetatech');
  } catch (err) {
    store.__mongo = undefined; // try again on the next request
    throw err;
  }
}
