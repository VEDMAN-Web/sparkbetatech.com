import Link from 'next/link';
import { Top } from '@/components/admin/Shell';

export default function PanelNotFound() {
  return (
    <>
      <Top title="Not found" />
      <main className="body"><div className="panel empty stack" style={{ alignItems: 'center' }}>
        <p>This does not exist. It may have been deleted.</p>
        <Link className="btn main" href="/admin">Go to the dashboard</Link>
      </div></main>
    </>
  );
}
