import 'server-only';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

/** Address of the public script, with a fingerprint so browsers fetch a new one only when it changed. */
let address: Promise<string> | undefined;
export const siteScript = () => (address ??= readFile(path.join(process.cwd(), 'public/site.js')).then((b) => `/site.js?v=${createHash('sha1').update(b).digest('hex').slice(0, 8)}`));
