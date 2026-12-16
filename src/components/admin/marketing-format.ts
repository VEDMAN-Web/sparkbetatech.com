import type { SiteKey } from '@/lib/admin/meta';

export const SITE_COLOUR: Record<SiteKey, string> = { video: '#4F45DB', jewellery: '#D4761C' };

const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const int = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export const count = (v?: number | null) => (v === null || v === undefined ? '—' : int.format(v));
export const rupees = (v?: number | null) => (v === null || v === undefined ? '—' : Math.abs(v) < 100 ? inr2.format(v) : inr0.format(v));
