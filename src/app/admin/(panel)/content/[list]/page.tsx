import { notFound } from 'next/navigation';
import { ListEditor } from '@/components/admin/ListEditor';
import { requireUser } from '@/lib/admin/auth';
import { plain } from '@/lib/admin/db';
import { isListName, LISTS } from '@/lib/admin/list-defs';
import { getList } from '@/lib/admin/lists';

type Props = { params: Promise<{ list: string }> };

export async function generateMetadata({ params }: Props) {
  const { list } = await params;
  return { title: isListName(list) ? LISTS[list].label : 'Content' };
}

export default async function ContentListPage({ params }: Props) {
  await requireUser();
  const { list } = await params;
  if (!isListName(list) || LISTS[list].careers) notFound();
  const items = (await getList(list)).map((x) => ({ ...x, base: x.updatedAt?.getTime() ?? 0 }));
  return <ListEditor key={list} name={list} items={plain(items)} />;
}
