// Sends a push notification when an order changes status, and the order
// confirmation email with the GST invoice when it is paid. Called by the
// order_events_notify database trigger (see the push_notifications migration).
import { json } from '../_shared/cors.ts';
import { sendOrderConfirmation } from '../_shared/order-email.ts';
import { fromTrigger, pushToUsers } from '../_shared/push.ts';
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

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!fromTrigger(req)) return json({ error: 'Unauthorized' }, 401);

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
  if (!make) return json({ email, sent: 0 });
  try {
    const sent = await pushToUsers(db, [order.user_id], {
      ...make(order.id.slice(0, 8).toUpperCase(), order.courier),
      data: { orderId: order.id },
    });
    return json({ email, sent });
  } catch (e) {
    console.error(e);
    return json({ email, error: 'Push service error' }, 502);
  }
});
