// Sends a push notification when an order changes status, and the order
// confirmation email with the GST invoice when it is paid. Called by the
// order_events_notify database trigger (see the push_notifications migration),
// which sends the shared NOTIFY_SECRET in the x-notify-secret header.
import { json } from '../_shared/cors.ts';
import { sendOrderConfirmation } from '../_shared/order-email.ts';
import { serviceClient } from '../_shared/supabase.ts';

const MESSAGES: Record<string, (ref: string, courier: string | null) => { title: string; body: string }> = {
  paid: (ref) => ({ title: 'Order confirmed', body: `We've received your payment for order #${ref}.` }),
  packed: (ref) => ({ title: 'Order packed', body: `Order #${ref} is packed and will ship soon.` }),
  shipped: (ref, courier) => ({
    title: 'Order shipped',
    body: `Order #${ref} is on its way${courier ? ` with ${courier}` : ''}. Tap to track it.`,
  }),
  delivered: (ref) => ({ title: 'Delivered', body: `Order #${ref} has been delivered. Enjoy!` }),
  cancelled: (ref) => ({ title: 'Order cancelled', body: `Order #${ref} was cancelled.` }),
  refunded: (ref) => ({ title: 'Refund issued', body: `The refund for order #${ref} is on its way to you.` }),
};

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const secret = Deno.env.get('NOTIFY_SECRET');
  if (!secret || !timingSafeEqual(req.headers.get('x-notify-secret') ?? '', secret)) {
    return json({ error: 'Unauthorized' }, 401);
  }

  const { event_id } = await req.json().catch(() => ({}));
  if (!event_id) return json({ error: 'event_id required' }, 400);

  const db = serviceClient();
  const { data: event, error } = await db
    .from('order_events')
    .select('status, orders(id, user_id, courier)')
    .eq('id', event_id)
    .single();
  if (error || !event?.orders) return json({ error: 'Event not found' }, 404);

  const order = event.orders as unknown as { id: string; user_id: string; courier: string | null };

  let email = 'skipped';
  if (event.status === 'paid') {
    email = await sendOrderConfirmation(db, order.id).catch((e) => {
      console.error('Order email failed', order.id, e);
      return 'failed';
    });
  }

  const make = MESSAGES[event.status];
  if (!make) return json({ email, skipped: true });

  const { data: tokens } = await db.from('push_tokens').select('token').eq('user_id', order.user_id);
  if (!tokens?.length) return json({ email, sent: 0 });

  const { title, body } = make(order.id.slice(0, 8).toUpperCase(), order.courier);
  const messages = tokens.map(({ token }) => ({
    to: token,
    title,
    body,
    sound: 'default',
    channelId: 'orders',
    data: { orderId: order.id },
  }));

  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
  const expoToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  if (expoToken) headers.Authorization = `Bearer ${expoToken}`;

  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers,
    body: JSON.stringify(messages),
  });
  const result = await res.json().catch(() => null);
  if (!res.ok) {
    console.error('Expo push failed', res.status, result);
    return json({ email, error: 'Push service error' }, 502);
  }

  // Forget devices that uninstalled the app or turned notifications off.
  const tickets: { status: string; details?: { error?: string } }[] = result?.data ?? [];
  const dead = tickets
    .map((t, i) => (t.status === 'error' && t.details?.error === 'DeviceNotRegistered' ? messages[i].to : null))
    .filter((t): t is string => t !== null);
  if (dead.length) await db.from('push_tokens').delete().in('token', dead);

  return json({ email, sent: messages.length - dead.length });
});
