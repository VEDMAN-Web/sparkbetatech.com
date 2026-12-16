import type { Application } from '@/cms/types';

type Status = Application['status'];
export const APPLICATION_STATUS: Record<Status, string> = { new: 'New', shortlisted: 'Shortlisted', interview: 'Interview', hired: 'Hired', rejected: 'Not selected', spam: 'Spam' };
export const APPLICATION_TONE: Record<Status, string> = { new: 'brand', shortlisted: 'warn', interview: 'warn', hired: 'good', rejected: '', spam: '' };
export const isApplicationStatus = (v: unknown): v is Status => typeof v === 'string' && Object.hasOwn(APPLICATION_STATUS, v);
