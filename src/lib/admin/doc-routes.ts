import 'server-only';
import { blankFor, SECTIONS } from '@/cms/sections';
import { route, readJson, str } from './api';
import { cleanPath } from './clean';
import { oid } from './db';
import { contentOf, createDoc, deleteDoc, discardDraft, loadDoc, saveDoc, unpublish, type Kind } from './docs';
import { ApiError } from './errors';
import { cleanPage } from './pages';
import { cleanPost } from './posts';
import { slugify } from './slug';

// Pages and posts share the same routes. Only the checks differ.

/** POST: a new page or post, empty or as a copy of another one. */
export const createRoute = (kind: Kind) => route(async ({ req, user }) => {
  const body = await readJson(req);
  const source = body.copyOf ? await loadDoc(kind, oid(body.copyOf)) : null;
  const from = source && (source.draft?.content ?? contentOf(kind, source.doc));
  const name = str(body.name, 120);
  if (!name) throw new ApiError(400, 'Write a name first.');
  const seo = { ...from?.seo, title: '', description: '' };
  if (kind === 'posts') return createDoc(kind, cleanPost({ ...from, title: name, slug: slugify(name), publishedAt: null, seo }), user);
  const sections = from?.sections ?? [{ type: 'pageHero', data: { ...blankFor(SECTIONS.pageHero.fields), title: name } }];
  const input = { name, path: cleanPath(body.path), kind: from && from.kind !== 'home' ? from.kind : body.kind, sections, seo };
  return createDoc(kind, cleanPage(input, false), user);
});

/** PUT: save as a draft, or publish. */
export const saveRoute = (kind: Kind) => route(async ({ req, params, user }) => {
  const id = oid(params.id);
  const body = await readJson(req);
  const publish = body.publish === true;
  let content;
  let status: 'draft' | 'published' | 'scheduled' = publish ? 'published' : 'draft';
  if (kind === 'pages') {
    const { doc } = await loadDoc(kind, id);
    content = cleanPage(body.content, doc.path === '/');
  } else {
    content = cleanPost(body.content);
    if (publish) {
      content.publishedAt ??= new Date();
      if (content.publishedAt.getTime() > Date.now()) status = 'scheduled';
    }
  }
  return saveDoc({ kind, id, user, base: body.base, force: body.force === true, status, content });
});

/** PATCH: take off the website, or throw away unpublished changes. */
export const actionRoute = (kind: Kind) => route(async ({ req, params, user }) => {
  const { action } = await readJson(req);
  if (action === 'unpublish') return unpublish(kind, oid(params.id), user);
  if (action === 'discard') return discardDraft(kind, oid(params.id), user);
  throw new ApiError(400, 'This is not possible here.');
});

export const deleteRoute = (kind: Kind) => route(async ({ params, user }) => deleteDoc(kind, oid(params.id), user));
