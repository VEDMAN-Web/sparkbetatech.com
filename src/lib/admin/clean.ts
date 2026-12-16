import 'server-only';
import { randomBytes } from 'node:crypto';
import type { Field } from '@/cms/fields';
import { ICONS } from '@/cms/icons';
import { SECTIONS } from '@/cms/sections';
import type { Section, Seo } from '@/cms/types';
import { cleanHtml } from './clean-html';
import { ApiError } from './errors';
import { isAddressKey } from './address';

// Checks saved data against the field registry. Unknown keys are dropped, lengths are capped,
// addresses are checked. Keys that were never filled in stay away, so a save changes nothing by itself.

const oneLine = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, max).trim();
const manyLines = (v: unknown, max: number) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').slice(0, max).trim();

export function cleanHref(v: unknown, where: string) {
  const href = oneLine(v, 2000);
  if (!href || /^(https?:\/\/[^\s/]|mailto:\S|tel:\S|#)/i.test(href) || /^\/(?![/\\])/.test(href)) return href;
  throw new ApiError(400, `The address "${href.slice(0, 60)}" in "${where}" will not work. Start it with https:// for another website, or / for a page on this site.`);
}

export function cleanImage(v: unknown, where: string) {
  const src = oneLine(v, 500);
  if (!src || /^(https:\/\/[^\s/]|\/(?![/\\]))/i.test(src)) return src;
  throw new ApiError(400, `The picture in "${where}" has an address that will not work. Choose it again from Media.`);
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function cleanValue(f: Field, v: unknown, where: string): unknown {
  switch (f.kind) {
    case 'text': return isAddressKey(f.key) ? cleanHref(v, where) : oneLine(v, 4 * (f.max ?? 250));
    case 'textarea': return manyLines(v, 4 * (f.max ?? 1000));
    case 'html': return cleanHtml(String(v ?? '').slice(0, 300_000));
    case 'number': {
      const n = Number(v);
      return Math.min(f.max ?? Infinity, Math.max(f.min ?? -Infinity, Number.isFinite(n) ? n : 0));
    }
    case 'toggle': return v === true;
    case 'select': return f.options.some((o) => o.value === v) ? v : f.options[0].value;
    case 'tone': return [0, 1, 2, 3, 4, 5].includes(v as number) ? v : 0;
    case 'icon': return typeof v === 'string' && Object.hasOwn(ICONS, v) ? v : '';
    case 'image': return cleanImage(v, where);
    case 'link': {
      const link = isObject(v) ? v : {};
      return { label: oneLine(link.label, 160), href: cleanHref(link.href, where) };
    }
    case 'lines': return (Array.isArray(v) ? v : []).slice(0, 100).map((x) => oneLine(x, 1000)).filter(Boolean);
    case 'list': return (Array.isArray(v) ? v : []).filter(isObject).slice(0, f.max ?? 100).map((x) => cleanFields(f.fields, x, where));
  }
}

export function cleanFields(fields: Field[], data: unknown, where: string) {
  const input = isObject(data) ? data : {};
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    if (input[f.key] === undefined) continue;
    out[f.key] = cleanValue(f, input[f.key], `${where}: ${f.label}`);
    if ('required' in f && f.required && !out[f.key]) throw new ApiError(400, `Fill in "${f.label}" in "${where}".`);
  }
  return out;
}

export function cleanSections(input: unknown): Section[] {
  if (!Array.isArray(input) || input.length > 60) throw new ApiError(400, 'The list of sections is not complete.');
  const seen = new Set<string>();
  return input.map((s) => {
    const def = isObject(s) && typeof s.type === 'string' && Object.hasOwn(SECTIONS, s.type) ? SECTIONS[s.type] : null;
    if (!def) throw new ApiError(400, 'This page has a section this panel does not know. Reload the page and try again.');
    let id = typeof s.id === 'string' && /^[\w-]{1,40}$/.test(s.id) ? s.id : '';
    if (!id || seen.has(id)) id = randomBytes(6).toString('hex');
    seen.add(id);
    return { id, type: def.type, ...(s.hidden === true && { hidden: true }), data: cleanFields(def.fields, s.data, def.label) };
  });
}

export function cleanSeo(input: unknown): Seo {
  const s = isObject(input) ? input : {};
  const image = cleanImage(s.image, 'Share picture');
  const canonical = cleanHref(s.canonical, 'Main copy of this page');
  const keyword = oneLine(s.keyword, 200);
  return {
    title: oneLine(s.title, 240),
    description: oneLine(s.description, 640),
    ...(image && { image }),
    ...(s.noindex === true && { noindex: true }),
    ...(canonical && { canonical }),
    ...(keyword && { keyword })
  };
}

const RESERVED = /^\/(admin|api|media|img|_next|blog)(\/|$)/;

export function cleanPath(v: unknown, home = false) {
  if (home) return '/';
  const path = '/' + oneLine(v, 200).toLowerCase().replace(/^\/+|\/+$/g, '');
  if (!/^(\/[a-z0-9]+(-[a-z0-9]+)*)+$/.test(path)) throw new ApiError(400, 'Use only small letters, numbers and dashes in the web address, for example /services/ai-agents.');
  if (RESERVED.test(path) && path !== '/blog') throw new ApiError(400, 'This web address is used by the system. Choose another one.');
  return path;
}

export const slugify = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
