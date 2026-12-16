import { ListEditor } from '@/components/admin/ListEditor';
import { applicationsPerJob } from '@/lib/admin/applications';
import { requireUser } from '@/lib/admin/auth';
import { plain } from '@/lib/admin/db';
import { plural } from '@/lib/admin/format';
import { getList } from '@/lib/admin/lists';

export const metadata = { title: 'Vacancies' };

export default async function VacanciesPage() {
  await requireUser('careers');
  const [jobs, counts] = await Promise.all([getList('jobs'), applicationsPerJob()]);
  const notes = Object.fromEntries(jobs.filter((j) => counts[j.slug!]).map((j) => [String(j._id), { text: plural(counts[j.slug!], 'application'), href: `/admin/careers/applications?job=${j.slug}` }]));
  return <ListEditor name="jobs" items={plain(jobs.map((x) => ({ ...x, base: x.updatedAt?.getTime() ?? 0 })))} notes={notes} />;
}
