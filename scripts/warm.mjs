// Opens every page and picture size once, so the first visitor never waits. Fails if a page does not open.
const origin = process.argv[2] ?? 'http://127.0.0.1:3400';
const headers = { Host: 'sparkbetatech.com', 'X-Forwarded-Proto': 'https', Accept: 'image/avif,image/webp,*/*' };
import http from 'node:http';
const get = (path) => new Promise((ok, no) => http.get(new URL(path, origin), { headers }, (r) => { const b = []; r.on('data', (c) => b.push(c)).on('end', () => ok({ status: r.statusCode, text: Buffer.concat(b) })); }).on('error', no));
const map = (await get('/sitemap.xml')).text.toString();
const paths = [...map.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)<\/loc>/g)].map((m) => m[1] || '/');
if (!paths.length) throw new Error('The sitemap is empty');
const pictures = new Set();
for (const p of paths) {
  const r = await get(p);
  if (r.status !== 200) { console.error(`${p} answered ${r.status}`); process.exit(1); }
  for (const m of r.text.toString().matchAll(/\/_next\/image\?url=[^"\s\\]+/g)) pictures.add(m[0].replace(/&amp;/g, '&'));
}
const list = [...pictures];
let bad = 0;
await Promise.all([0, 1].map(async () => { for (let p; (p = list.pop()); ) if ((await get(p)).status !== 200) bad++; }));
await Promise.all(paths.map((p) => get(`/og${p === '/' ? '/home' : p}`)));
console.log(`${paths.length} pages and ${pictures.size} picture sizes ready`);
if (bad) { console.error(`${bad} pictures failed`); process.exit(1); }
