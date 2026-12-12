/**
 * Turns anything thrown (Error, Supabase PostgrestError/AuthError plain
 * objects, strings) into an Error with a readable message.
 */
export function toError(e: unknown): Error {
  if (e instanceof Error) return e;
  if (e && typeof e === 'object') {
    const o = e as { message?: unknown; details?: unknown; hint?: unknown; code?: unknown };
    const parts = [o.message, o.details, o.hint].filter((p): p is string => typeof p === 'string' && p.length > 0);
    const msg = parts.join(' · ') || JSON.stringify(e);
    return new Error(typeof o.code === 'string' && o.code ? `${msg} (${o.code})` : msg);
  }
  return new Error(String(e));
}
