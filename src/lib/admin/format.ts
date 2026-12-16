// Dates are shown in India time, where the team works.
const ZONE = 'Asia/Kolkata';
const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONE });
const dayTime = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: ZONE });

export const formatDay = (d: Date | string) => day.format(new Date(d));
export const formatTime = (d: Date | string) => dayTime.format(new Date(d)).replace(/\b(am|pm)\b/, (m) => m.toUpperCase());

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
export const fileSize = (bytes: number) => (bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** Value for a date and time box, in India time, and back again. */
export const toLocalInput = (d: Date | string | null) => (d ? new Date(new Date(d).getTime() + 330 * 60_000).toISOString().slice(0, 16) : '');
export const fromLocalInput = (v: string) => (v ? new Date(`${v}:00+05:30`).toISOString() : null);
