import 'server-only';

// Who is asking, for the few addresses that visitors can send something to.
export const visitorIp = (req: Request) => req.headers.get('cf-connecting-ip') ?? req.headers.get('x-real-ip') ?? 'unknown';

/** Counts tries from one address in ten minutes. Kept in memory only, the address itself is never saved. */
export function limiter(max: number) {
  const recent = new Map<string, number[]>();
  return (ip: string) => {
    const now = Date.now(), list = (recent.get(ip) ?? []).filter((t) => now - t < 600_000);
    list.push(now);
    if (recent.size > 5000) recent.clear();
    recent.set(ip, list);
    return list.length > max;
  };
}

/** JSON for the script on the page, a small page for a browser without JavaScript. */
export const reply = (req: Request, status: number, message: string) => (req.headers.get('accept') ?? '').includes('json') || (req.headers.get('content-type') ?? '').includes('json')
  ? Response.json({ message }, { status })
  : new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>SparkBeta Tech</title><body style="font:18px/1.5 Arial,sans-serif;max-width:520px;margin:15vh auto;padding:0 20px"><p>${message}</p><p><a href="/">Back to the website</a></p></html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
