import { plainHtml } from '@/lib/plain-html';

// src/proxy.ts shows this for every address that does not exist, so junk addresses are never stored.
export const dynamic = 'force-dynamic';
export const GET = () => plainHtml('/render-missing', 404);
