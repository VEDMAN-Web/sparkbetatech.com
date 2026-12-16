import { SettingsEditor } from '@/components/admin/SettingsEditor';
import { requireUser } from '@/lib/admin/auth';
import { plain } from '@/lib/admin/db';
import { forUser, loadSettings } from '@/lib/admin/settings';

export const metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const user = await requireUser();
  const { doc, version } = await loadSettings();
  return <SettingsEditor start={plain(forUser(doc, user))} version={version} isOwner={user.role === 'owner'} />;
}
