// Changes to content that is already live. Each one runs once and is remembered, and it
// only touches words that nobody has changed in the admin.
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
for (const f of ['.env', '.env.local']) if (fs.existsSync(f)) process.loadEnvFile(f);
const client = await new MongoClient(process.env.MONGODB_URI).connect();
const db = client.db(process.env.MONGODB_DB);
const now = new Date();

const CHANGES = {
  'titles-2026-12-17': async () => {
    const titles = [
      [
        "/",
        "AI Agents, Automation, Apps and Websites | SparkBeta Tech",
        "SparkBeta Tech | AI Agents, Automation, Apps and Websites"
      ],
      [
        "/services",
        "AI, App, Web and Video Services | SparkBeta Tech",
        "AI, App, Web and Video Services | SparkBeta Tech"
      ],
      [
        "/services/ai-agents",
        "AI Agent Development Company in India | SparkBeta Tech",
        "AI Agent Development Company | SparkBeta Tech"
      ],
      [
        "/services/ai-automation",
        "AI Automation Services for Invoices and Reports | SparkBeta Tech",
        "AI Automation Services | SparkBeta Tech"
      ],
      [
        "/services/mobile-app-development",
        "Mobile App Development Company, iOS and Android | SparkBeta Tech",
        "Mobile App Development Company | SparkBeta Tech"
      ],
      [
        "/services/web-development",
        "Web Development Company: Next.js, Shopify, WordPress | SparkBeta Tech",
        "Web Development Company | SparkBeta Tech"
      ],
      [
        "/services/results-as-a-service",
        "Results as a Service: Pay for the Outcome | SparkBeta Tech",
        "Results as a Service | SparkBeta Tech"
      ],
      [
        "/services/video-animation",
        "AI Video Ads, Editing and Animation Studio | SparkBeta Tech",
        "AI Video Ads and Animation | SparkBeta Tech"
      ],
      [
        "/work",
        "Our Work: Live Websites and Products | SparkBeta Tech",
        "Our Work | SparkBeta Tech"
      ],
      [
        "/about",
        "About Us: 54 People Building AI and Software | SparkBeta Tech",
        "About Us | SparkBeta Tech"
      ],
      [
        "/blog",
        "Blog: Plain Advice on AI, Software and Video | SparkBeta Tech",
        "Blog | SparkBeta Tech"
      ],
      [
        "/contact",
        "Contact SparkBeta Tech, Surat | AI, Apps and Websites",
        "Contact Us | SparkBeta Tech"
      ]
    ];
    for (const [path, from, to] of titles) await db.collection('pages').updateOne({ path, 'seo.title': from }, { $set: { 'seo.title': to, updatedAt: now } });
  },
  'blog-covers-2026-12-17': async () => {
    for (const p of JSON.parse(fs.readFileSync('seed/posts.json', 'utf8'))) await db.collection('posts').updateOne({ slug: p.slug, $or: [{ cover: { $exists: false } }, { cover: { $in: ['', null] } }] }, { $set: { cover: p.cover, coverAlt: p.coverAlt, updatedAt: now } });
  },
  'careers-links-2026-12-17': async () => {
    const link = { label: 'Careers', href: '/careers' }, settings = db.collection('settings');
    await settings.updateOne({ _id: 'site', 'nav.href': { $ne: '/careers' } }, { $push: { nav: link } });
    const s = await settings.findOne({ _id: 'site' });
    const footer = s.footer.map((c) => (c.title === 'Company' && !c.links.some((l) => l.href === '/careers') ? { ...c, links: [...c.links.slice(0, 3), link, ...c.links.slice(3)] } : c));
    await settings.updateOne({ _id: 'site' }, { $set: { footer, updatedAt: now } });
    const about = await db.collection('pages').findOne({ path: '/about' });
    const sections = about?.sections.map((x) => (x.type === 'notice' && x.data.cta?.href === 'mailto:hr@sparkbetatech.com' ? { ...x, data: { ...x.data, cta: { label: 'See careers', href: '/careers' } } } : x));
    if (sections) await db.collection('pages').updateOne({ _id: about._id }, { $set: { sections, updatedAt: now } });
  },
  // Google Analytics for sparkbetatech.com, unless someone already set an ID in the admin.
  'ga4-2026-12-18': async () => {
    await db.collection('settings').updateOne({ _id: 'site', $or: [{ 'tracking.ga4': { $exists: false } }, { 'tracking.ga4': '' }] }, { $set: { 'tracking.ga4': 'G-KY71J75BTY', updatedAt: now } });
  },
  // Seven vacancies open, in this order. Other vacancies stay as they are, below them.
  'vacancies-2026-12-18': async () => {
    const jobs = db.collection('jobs'), open = JSON.parse(fs.readFileSync('seed/jobs.json', 'utf8')).filter((j) => !j.hidden), slugs = open.map((j) => j.slug);
    for (const [i, j] of open.entries()) await jobs.updateOne({ slug: j.slug }, { $set: { ...j, order: i, createdAt: now, updatedAt: now } }, { upsert: true });
    let n = open.length;
    for (const j of await jobs.find({ slug: { $nin: slugs } }).sort({ order: 1 }).toArray()) await jobs.updateOne({ _id: j._id }, { $set: { order: n++ } });
  },
  // The AI data center section on the homepage, right after "Built by us". Its page comes from seed/pages.json.
  'ai-data-center-2026-12-26': async () => {
    const pages = db.collection('pages'), home = await pages.findOne({ path: '/' });
    if (!home || home.sections.some((x) => x.data?.panel === 'gpuRack')) return;
    const seed = JSON.parse(fs.readFileSync('seed/pages.json', 'utf8')).find((p) => p.path === '/').sections.find((x) => x.data?.panel === 'gpuRack');
    const at = home.sections.findIndex((x) => x.type === 'projectsRail');
    const sections = [...home.sections];
    sections.splice(at < 0 ? 1 : at + 1, 0, { id: randomUUID().slice(0, 8), ...seed });
    await pages.updateOne({ _id: home._id }, { $set: { sections, updatedAt: now } });
  },
  // "How we work" and "What clients say" are off the homepage. Hidden, not deleted, so the admin can show them again.
  'home-hide-steps-reviews-2026-12-26': async () => {
    await db.collection('pages').updateOne({ path: '/' }, { $set: { 'sections.$[s].hidden': true, updatedAt: now } }, { arrayFilters: [{ 's.type': { $in: ['steps', 'reviews'] } }] });
  },
  // Then taken out for good. The page as it was goes into its history first.
  'home-drop-steps-reviews-2026-12-26': async () => {
    const pages = db.collection('pages'), home = await pages.findOne({ path: '/' }), gone = (x) => x.hidden && ['steps', 'reviews'].includes(x.type);
    if (!home?.sections.some(gone)) return;
    const { _id, status, createdAt, updatedAt, updatedBy, ...data } = home;
    await db.collection('revisions').insertOne({ of: 'pages', ref: String(_id), action: 'removed two sections from', title: home.name, data, by: 'Website update', at: now });
    await pages.updateOne({ _id }, { $set: { sections: home.sections.filter((x) => !gone(x)), updatedAt: now } });
  }
};
for (const [name, run] of Object.entries(CHANGES)) {
  if (await db.collection('private').findOne({ _id: `change:${name}` })) continue;
  await run();
  await db.collection('private').insertOne({ _id: `change:${name}`, at: now });
  console.log(`done: ${name}`);
}
await client.close();
