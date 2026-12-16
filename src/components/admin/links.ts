'use client';
import { useEffect, useState } from 'react';
import { call } from './api';

export type SiteLinks = { pages: { name: string; path: string }[]; posts: { name: string; path: string }[] };
let cached: Promise<SiteLinks> | undefined;

/** All pages and posts, asked from the server once. */
export function useSiteLinks() {
  const [links, setLinks] = useState<SiteLinks>({ pages: [], posts: [] });
  useEffect(() => {
    cached ??= call<SiteLinks>('GET', 'links');
    cached.then(setLinks, () => { cached = undefined; });
  }, []);
  return links;
}

/** After a page is added or gets another address. */
export const forgetSiteLinks = () => { cached = undefined; };
