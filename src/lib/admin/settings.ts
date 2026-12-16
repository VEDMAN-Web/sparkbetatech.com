import 'server-only';
import type { Settings } from '@/cms/types';
import { refreshSite } from '@/lib/refresh';
import type { User } from './auth';
import { cleanFields } from './clean';
import { adminDb } from './db';
import { ApiError } from './errors';
import { addRevision } from './revisions';
import { SETTINGS, getPart, setPart } from './settings-defs';

type SettingsDoc = Settings & { updatedBy?: string };
const table = async () => (await adminDb()).collection<SettingsDoc>('settings');

/** Tracking codes are for the owner only, so they never reach an editor's browser. */
export function forUser(settings: Record<string, any>, user: User) {
  const { _id, updatedAt, updatedBy, tracking, ...rest } = settings;
  return user.role === 'owner' ? { ...rest, tracking } : rest;
}

export async function loadSettings() {
  const doc = await (await table()).findOne({ _id: 'site' });
  return { doc: doc ?? ({ _id: 'site' } as SettingsDoc), version: doc?.updatedAt ? new Date(doc.updatedAt).getTime() : 0 };
}

/** Company name and the words added after titles. */
export async function loadNaming() {
  const { doc } = await loadSettings();
  return { brand: doc.brand?.name ?? '', suffix: doc.seo?.titleSuffix ?? '' };
}

const TRACKING = [['ga4', 'Google Analytics', /^G-[A-Z0-9]+$/i], ['metaPixel', 'Meta pixel', /^\d+$/], ['clarity', 'Clarity', /^[a-z0-9]+$/i]] as const;

export async function saveSettings(body: Record<string, any>, user: User) {
  if (!body.settings || typeof body.settings !== 'object') throw new ApiError(400, 'The settings were not complete.');
  const { doc, version } = await loadSettings();
  if (!body.force && body.base !== version) throw new ApiError(409, 'The settings were changed by someone else while you had them open.', { by: doc.updatedBy || 'Someone', at: doc.updatedAt });

  let next: any = doc;
  for (const group of SETTINGS) {
    if (group.ownerOnly && user.role !== 'owner') continue;
    for (const part of group.parts) {
      const keep = { ...getPart(next, part.path) };
      for (const f of part.fields) delete keep[f.key];
      next = setPart(next, part.path, { ...keep, ...cleanFields(part.fields, getPart(body.settings, part.path), part.title) });
    }
  }
  if (next.seo?.titleSuffix) next.seo.titleSuffix = ` ${next.seo.titleSuffix}`; // one space between the title and these words
  for (const [key, name, rule] of TRACKING) {
    if (next.tracking?.[key] && !rule.test(next.tracking[key])) throw new ApiError(400, `The ${name} ID does not look right. Copy only the ID, not the whole code.`);
  }
  const { _id, updatedAt: _at, updatedBy: _by, ...data } = next;
  const updatedAt = new Date();
  await (await table()).replaceOne({ _id: 'site' }, { ...data, updatedAt, updatedBy: user.name }, { upsert: true });
  await addRevision(user, { of: 'settings', ref: 'site', action: 'saved', title: 'Settings', data });
  refreshSite();
  return { version: updatedAt.getTime() };
}
