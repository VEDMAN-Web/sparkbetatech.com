// Bundles the scripts of the public website before every build: src/site.ts, and the background
// drawing of the homepage threads.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const make = (from, to, define) => build({ entryPoints: [path.join(root, from)], outfile: path.join(root, to), bundle: true, minify: true, target: 'es2020', format: 'iife', logLevel: 'warning', define });
await make('src/components/site/threads-worker.ts', 'public/threads.js');
const version = createHash('sha1').update(readFileSync(path.join(root, 'public/threads.js'))).digest('hex').slice(0, 8);
await make('src/site.ts', 'public/site.js', { THREADS_WORKER: JSON.stringify(`/threads.js?v=${version}`) });
