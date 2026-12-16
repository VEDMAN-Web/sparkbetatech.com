import type { DocStatus } from './useDoc';

const LOOK: Record<DocStatus, [string, string]> = { published: ['good', 'On the website'], draft: ['', 'Draft'], scheduled: ['brand', 'Scheduled'] };

export function StatusPill({ status }: { status: DocStatus }) {
  const [tone, text] = LOOK[status];
  return <span className={`pill ${tone}`}>{text}</span>;
}
