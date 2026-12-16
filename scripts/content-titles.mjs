// One-time content change: shorter page titles, only where the first title is still in use.
import fs from 'node:fs';
import { MongoClient } from 'mongodb';
for (const f of ['.env', '.env.local']) if (fs.existsSync(f)) process.loadEnvFile(f);
const CHANGES = [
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
const client = await new MongoClient(process.env.MONGODB_URI).connect();
const pages = client.db(process.env.MONGODB_DB).collection('pages');
for (const [path, from, to] of CHANGES) await pages.updateOne({ path, 'seo.title': from }, { $set: { 'seo.title': to, updatedAt: new Date() } });
await client.db(process.env.MONGODB_DB).collection("posts").updateOne({ slug: "native-or-shared", "seo.title": /Three Quick Tests/ }, { $set: { "seo.title": "Native or Cross-Platform App? Quick Tests | SparkBeta Tech" } });
await client.close();
