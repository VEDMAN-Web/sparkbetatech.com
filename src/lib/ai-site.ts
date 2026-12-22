import 'server-only';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { db } from './db';

// ai.sparkbetatech.com is a finished page from its own repo (ai-sparkbetatech). Its build leaves
// slots for the texts (edit.html) and lists them as they are now (edit.json). The admin panel
// saves its own texts in the "aisite" collection. This file puts the two together.

type Texts = Record<string, any>;
type Page = { html: string; texts: Texts; blocks: Record<'word' | 'faq' | 'review', string>; ld: any; image: string };
export type AiSiteDoc = { _id: 'site'; texts: Texts; updatedAt: Date; updatedBy: string };

const DIR = () => process.env.AI_SITE_DIR || '/var/www/ai-sparkbetatech/edit';
let kept: { at: number; page: Page } | null = null;

/** The page with its slots. Read again only when a new version of the site arrives. */
async function loadPage(): Promise<Page> {
  const at = (await stat(join(DIR(), 'edit.json'))).mtimeMs;
  if (kept?.at !== at) {
    const [html, json] = await Promise.all(['edit.html', 'edit.json'].map((f) => readFile(join(DIR(), f), 'utf8')));
    kept = { at, page: { html, ...JSON.parse(json) } };
  }
  return kept.page;
}

const isObject = (v: unknown): v is Texts => !!v && typeof v === 'object' && !Array.isArray(v);
/** Saved texts win. Everything that was never saved comes from the site itself. */
const merge = (base: Texts, over: unknown): Texts =>
  isObject(over) ? Object.fromEntries(Object.entries(base).map(([k, v]) => [k, isObject(v) ? merge(v, over[k]) : over[k] ?? v])) : base;

export async function loadTexts() {
  const [page, doc] = await Promise.all([loadPage(), db().then((d) => d.collection<AiSiteDoc>('aisite').findOne({ _id: 'site' }))]);
  return { page, doc, texts: merge(page.texts, doc?.texts) };
}

const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\{\{/g, '{ {');
const fill = (block: string, values: Record<string, unknown>) => block.replace(/\{\{(\w+)\}\}/g, (_, k) => esc(values[k]));

export async function renderAiSite() {
  const { page, texts } = await loadTexts();
  const { word, faq, review } = page.blocks;
  const siteUrl = process.env.SITE_URL || 'https://sparkbetatech.com';
  const image = texts.seo.image ? new URL(texts.seo.image, siteUrl).href : page.image;
  const tel = String(texts.contact.phone).replace(/[^+\d]/g, '');
  const ld = structuredClone(page.ld);
  for (const item of ld['@graph']) {
    if (item['@type'] === 'Organization') Object.assign(item, { description: texts.seo.description, telephone: tel });
    if (item['@type'] === 'FAQPage') item.mainEntity = texts.faqs.map((q: Texts) => ({ '@type': 'Question', name: q.question, acceptedAnswer: { '@type': 'Answer', text: q.answer } }));
  }
  const made: Record<string, string> = {
    // "24/7" and "Free!" are drawn a little smaller, so they do not look bigger than the letters.
    'top.headline': String(texts.top.headline).split(/\s+/).filter(Boolean).map((w, i) => fill(word, { w, i, c: /^(\d[\d/]*|free!?)$/i.test(w) ? ' tf' : '' })).join(' '),
    faqs: texts.faqs.map((q: Texts, i: number) => fill(i ? faq : faq.replace('aria-expanded="false"', 'aria-expanded="true"').replace('class="pl "', 'class="pl cur"').replace('0fr', '1fr'), q)).join(''),
    reviews: texts.reviews.map((r: Texts) => fill(review, r)).join(''),
    ld: JSON.stringify(ld).replace(/</g, '\\u003c'),
    image: esc(image),
    tel: esc(tel)
  };
  return page.html.replace(/\{\{@([\w.]+)\}\}/g, (_, key: string) => made[key] ?? esc(key.split('.').reduce<any>((o, k) => o?.[k], texts)));
}
