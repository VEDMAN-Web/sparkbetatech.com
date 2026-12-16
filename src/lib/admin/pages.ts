import 'server-only';
import type { Page } from '@/cms/types';
import { cleanPath, cleanSections, cleanSeo } from './clean';
import { str } from './api';
import { ApiError } from './errors';

export const KINDS: Page['kind'][] = ['home', 'service', 'industry', 'company', 'page'];

export function cleanPage(input: any, isHome: boolean) {
  const name = str(input?.name, 120);
  if (!name) throw new ApiError(400, 'Give the page a name.');
  const kind: Page['kind'] = isHome ? 'home' : KINDS.includes(input.kind) && input.kind !== 'home' ? input.kind : 'page';
  return { path: cleanPath(input.path, isHome), name, kind, sections: cleanSections(input.sections), seo: cleanSeo(input.seo) };
}
