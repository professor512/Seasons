import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

export type Push = { title: string; body: string; data: Record<string, string> };

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Database triggers authenticate with the shared NOTIFY_SECRET header. */
export function fromTrigger(req: Request): boolean {
  const secret = Deno.env.get('NOTIFY_SECRET');
  return !!secret && timingSafeEqual(req.headers.get('x-notify-secret') ?? '', secret);
}

/**
 * Sends one notification to every device of each user through Expo's push
 * service, and forgets devices that uninstalled the app. Returns how many
 * notifications were accepted.
 */
export async function pushToUsers(db: SupabaseClient, userIds: string[], push: Push): Promise<number> {
  if (!userIds.length) return 0;
  const { data: tokens } = await db.from('push_tokens').select('token').in('user_id', userIds);
  if (!tokens?.length) return 0;

  const messages = tokens.map(({ token }) => ({
    to: token,
    title: push.title,
    body: push.body,
    sound: 'default',
    channelId: 'orders',
    data: push.data,
  }));

  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  const expoToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  if (expoToken) headers.Authorization = `Bearer ${expoToken}`;

  let sent = 0;
  // Expo accepts up to 100 messages per request.
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    const res = await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers, body: JSON.stringify(batch) });
    const result = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`Expo push failed (${res.status}): ${JSON.stringify(result)}`);
    const tickets: { status: string; details?: { error?: string } }[] = result?.data ?? [];
    const dead = tickets
      .map((t, k) => (t.status === 'error' && t.details?.error === 'DeviceNotRegistered' ? batch[k].to : null))
      .filter((t): t is string => t !== null);
    if (dead.length) await db.from('push_tokens').delete().in('token', dead);
    sent += tickets.filter((t) => t.status === 'ok').length;
  }
  return sent;
}
