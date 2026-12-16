import 'server-only';
import { ApiError } from './errors';
import { getUser, mayOpen, type Area, type User } from './auth';

type Params = Record<string, string>;
type Context = { params: Promise<any> };
type Handler<U> = (args: { req: Request; params: Params; user: U }) => Promise<unknown>;

function checkOrigin(req: Request) {
  if (req.method === 'GET' || req.method === 'HEAD') return;
  let host = '';
  try { host = new URL(req.headers.get('origin') || '').host; } catch { /* missing or broken header */ }
  if (!host || host !== req.headers.get('host')) throw new ApiError(403, 'This request did not come from the admin panel.');
}

async function answer(run: () => Promise<unknown>) {
  try {
    const result = await run();
    return result instanceof Response ? result : Response.json(result ?? { ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    if (err instanceof ApiError) return Response.json({ error: err.message, ...err.extra }, { status: err.status });
    console.error(err);
    return Response.json({ error: 'Something went wrong on the server. Please try again.' }, { status: 500 });
  }
}

/** Wraps every /api/admin route: checks where the request came from, who is asking, and turns errors into plain messages. */
export const route = (handler: Handler<User>, { owner = false, area = 'website' as Area } = {}) => (req: Request, ctx: Context) =>
  answer(async () => {
    checkOrigin(req);
    const user = await getUser();
    if (!user) throw new ApiError(401, 'Please log in again.');
    if (owner && user.role !== 'owner') throw new ApiError(403, 'Only the owner can do this.');
    if (!mayOpen(user.role, area)) throw new ApiError(403, 'Your login does not include this.');
    return handler({ req, params: await ctx.params, user });
  });

/** The few routes that work before login. */
export const openRoute = (handler: Handler<null>) => (req: Request, ctx: Context) =>
  answer(async () => {
    checkOrigin(req);
    return handler({ req, params: await ctx.params, user: null });
  });

export async function readJson(req: Request): Promise<Record<string, any>> {
  if (Number(req.headers.get('content-length')) > 3_000_000) throw new ApiError(413, 'This is too large to save.');
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'The request was not complete.');
  return body;
}

export const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '');

export function validEmail(v: unknown) {
  const email = str(v).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, 'Enter a correct email address.');
  return email;
}
