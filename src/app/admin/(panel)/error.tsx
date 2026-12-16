'use client';
import { Top } from '@/components/admin/Shell';

export default function PanelError({ reset }: { reset: () => void }) {
  return (
    <>
      <Top title="Something went wrong" />
      <main className="body"><div className="panel empty stack" style={{ alignItems: 'center' }}>
        <p>This screen could not be opened. Your website is not affected.</p>
        <button type="button" className="btn main" onClick={reset}>Try again</button>
      </div></main>
    </>
  );
}
