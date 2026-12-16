// Talks to /api/admin from the browser.

export class CallError extends Error {
  constructor(message: string, public status: number, public body: any) { super(message); }
}

export async function call<T = any>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`/api/admin/${path}`, {
      method,
      ...(body !== undefined && { body: form ? body : JSON.stringify(body) }),
      ...(body !== undefined && !form && { headers: { 'Content-Type': 'application/json' } })
    });
  } catch {
    throw new CallError('No connection to the server. Check your internet and try again.', 0, {});
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new CallError(data.error || 'Something went wrong. Please try again.', res.status, data);
  return data;
}
