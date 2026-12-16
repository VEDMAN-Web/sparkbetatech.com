import { notFound } from 'next/navigation';
// src/proxy.ts shows this for every address that does not exist, so junk addresses are never stored.
export const dynamic = 'force-dynamic';
export default function Missing(): never { notFound(); }
