import 'server-only';
import { cache } from 'react';
import { db } from './db';
import type { Author, Job, Page, Post, Project, Service, Settings, Technology, Testimonial } from '@/cms/types';

// Reads for the public site. cache() means one page build asks the database once for each list.
const NO_ID = { projection: { _id: 0 } } as const;
const list = <T>(name: string) => cache(async () => (await db()).collection(name).find({ hidden: { $ne: true } }, NO_ID).sort({ order: 1 }).toArray() as unknown as Promise<T[]>);

export const getServices = list<Service>('services');
export const getProjects = list<Project>('projects');
export const getTestimonials = list<Testimonial>('testimonials');
export const getTechnologies = list<Technology>('technologies');
export const getAuthors = list<Author>('authors');

export const getSettings = cache(async () => {
  const doc = await (await db()).collection<Settings>('settings').findOne({ _id: 'site' });
  if (!doc) throw new Error('Site settings are missing. Run: npm run seed');
  return doc;
});

export const getPage = cache(async (path: string) => (await db()).collection('pages').findOne({ path, status: 'published' }, NO_ID) as Promise<Page | null>);

export const livePosts = () => ({ $or: [{ status: 'published' }, { status: 'scheduled' }], publishedAt: { $lte: new Date() } });
export const getPosts = cache(async () => (await db()).collection('posts').find(livePosts(), { projection: { _id: 0, html: 0 } }).sort({ publishedAt: -1 }).toArray() as unknown as Promise<Post[]>);
export const getPost = cache(async (slug: string) => (await db()).collection('posts').findOne({ slug, ...livePosts() }, NO_ID) as Promise<Post | null>);

export const getLiveUrls = cache(async () => {
  const d = await db();
  const [pages, posts, jobs] = await Promise.all([
    d.collection('pages').find({ status: 'published', 'seo.noindex': { $ne: true } }, { projection: { _id: 0, path: 1, updatedAt: 1 } }).sort({ path: 1 }).toArray(),
    d.collection('posts').find({ ...livePosts(), 'seo.noindex': { $ne: true } }, { projection: { _id: 0, slug: 1, updatedAt: 1 } }).sort({ publishedAt: -1 }).toArray(),
    d.collection('jobs').find(openJobs(), { projection: { _id: 0, slug: 1, updatedAt: 1 } }).sort({ order: 1 }).toArray()
  ]);
  return [...pages.map((p) => ({ path: p.path as string, updatedAt: p.updatedAt as Date })), ...posts.map((p) => ({ path: `/blog/${p.slug}`, updatedAt: p.updatedAt as Date })), ...jobs.map((j) => ({ path: `/careers/${j.slug}`, updatedAt: j.updatedAt as Date }))];
});

/** A vacancy is open until it is closed in the admin or its last day has passed (India time). */
export const openJobs = () => ({ hidden: { $ne: true }, $or: [{ closes: { $in: ['', null] } }, { closes: { $gte: new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10) } }] });
export const getJobs = cache(async () => (await db()).collection('jobs').find(openJobs(), NO_ID).sort({ order: 1 }).toArray() as unknown as Promise<Job[]>);

export async function getPreview(token: string) {
  const doc = await (await db()).collection<{ _id: string; path: string; page?: Page; post?: Post }>('previews').findOne({ _id: token });
  return doc ? { page: doc.page, post: doc.post } : null;
}
