import type { Lead } from '@/cms/types';

export const LEAD_STATUS: Record<Lead['status'], string> = { new: 'New', contacted: 'Contacted', won: 'Won', lost: 'Lost', spam: 'Spam' };
export const isLeadStatus = (v: unknown): v is Lead['status'] => typeof v === 'string' && Object.hasOwn(LEAD_STATUS, v);
