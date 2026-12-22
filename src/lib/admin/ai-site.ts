import 'server-only';
import { loadTexts, type AiSiteDoc } from '@/lib/ai-site';
import { AI_SITE } from './ai-site-defs';
import type { User } from './auth';
import { cleanFields } from './clean';
import { adminDb } from './db';
import { ApiError } from './errors';
import { addRevision } from './revisions';
import { getPart, setPart } from './settings-defs';

export async function loadAiSite() {
  const { doc, texts } = await loadTexts();
  return { texts, version: doc ? new Date(doc.updatedAt).getTime() : 0 };
}

export async function saveAiSite(body: Record<string, any>, user: User) {
  if (!body.texts || typeof body.texts !== 'object') throw new ApiError(400, 'The texts were not complete.');
  const table = (await adminDb()).collection<AiSiteDoc>('aisite');
  const old = await table.findOne({ _id: 'site' });
  if (!body.force && body.base !== (old ? new Date(old.updatedAt).getTime() : 0)) throw new ApiError(409, 'The AI site was changed by someone else while you had it open.', { by: old?.updatedBy || 'Someone', at: old?.updatedAt });

  let texts: Record<string, any> = {};
  for (const { parts } of AI_SITE) for (const part of parts) texts = setPart(texts, part.path, { ...getPart(texts, part.path), ...cleanFields(part.fields, getPart(body.texts, part.path), part.title) });
  for (const [key, name] of [['faqs', 'question'], ['reviews', 'review']]) if (!texts[key]?.length) throw new ApiError(400, `Keep at least one ${name}.`);

  const updatedAt = new Date();
  await table.replaceOne({ _id: 'site' }, { texts, updatedAt, updatedBy: user.name }, { upsert: true });
  await addRevision(user, { of: 'settings', ref: 'ai', action: 'saved', title: 'AI site', data: texts });
  return { version: updatedAt.getTime() };
}
