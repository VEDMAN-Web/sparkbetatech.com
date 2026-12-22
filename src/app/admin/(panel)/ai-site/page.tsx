import { AiSiteEditor } from '@/components/admin/AiSiteEditor';
import { loadAiSite } from '@/lib/admin/ai-site';
import { requireUser } from '@/lib/admin/auth';
import { plain } from '@/lib/admin/db';

export const metadata = { title: 'AI site' };

export default async function AiSitePage() {
  await requireUser();
  const { texts, version } = await loadAiSite();
  return <AiSiteEditor start={plain(texts)} version={version} />;
}
