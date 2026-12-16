import type { Lead } from '@/cms/types';
import { LEAD_STATUS } from '@/lib/admin/leads-defs';

const TONE: Record<Lead['status'], string> = { new: 'brand', contacted: 'warn', won: 'good', lost: '', spam: '' };
export const LeadPill = ({ status }: { status: Lead['status'] }) => <span className={`pill ${TONE[status]}`}>{LEAD_STATUS[status]}</span>;
