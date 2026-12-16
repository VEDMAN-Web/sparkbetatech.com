// Bundles src/site.ts into one small file before every build.
import { build } from 'esbuild';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
await build({ entryPoints: [path.join(root, 'src/site.ts')], outfile: path.join(root, 'public/site.js'), bundle: true, minify: true, target: 'es2020', format: 'iife', logLevel: 'warning' });
