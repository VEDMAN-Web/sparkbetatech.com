// One-time content change: text for the video row on the video page, only where nobody wrote something else yet.
import fs from 'node:fs';
import { MongoClient } from 'mongodb';
for (const f of ['.env', '.env.local']) if (fs.existsSync(f)) process.loadEnvFile(f);
const client = await new MongoClient(process.env.MONGODB_URI).connect();
const pages = client.db(process.env.MONGODB_DB).collection('pages');
for (const page of await pages.find({ 'sections.type': 'videoStrip' }).toArray()) {
  for (const s of page.sections) if (s.type === 'videoStrip') {
    if (s.data.wide && !s.data.title) Object.assign(s.data, { title: 'Some of our videos', lead: 'Ads, tours, podcasts and talking heads, made for a phone screen first.', cta: { label: 'Visit SparkBeta Videos', href: 'https://videos.sparkbetatech.com' } });
    for (const v of s.data.images) if (v.alt === 'Talking head video') v.alt = 'Talking head';
  }
  await pages.updateOne({ _id: page._id }, { $set: { sections: page.sections, updatedAt: new Date() } });
}
await client.close();
