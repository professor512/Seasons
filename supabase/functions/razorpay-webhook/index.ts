// Razorpay webhook: set its URL to
//   https://<project-ref>.supabase.co/functions/v1/razorpay-webhook
// and subscribe to payment.captured and order.paid.
import { json } from '../_shared/cors.ts';
import { verifyWebhookSignature } from '../_shared/razorpay.ts';
import { serviceClient } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const raw = await req.text();
  const signature = req.headers.get('X-Razorpay-Signature') ?? '';
  if (!(await verifyWebhookSignature(raw, signature))) {
    return json({ error: 'Invalid signature' }, 401);
  }

  const event = JSON.parse(raw);
  const payment = event?.payload?.payment?.entity;

  switch (event.event) {
    case 'payment.captured':
    case 'order.paid': {
      if (!payment?.order_id) break;
      const { error } = await serviceClient().rpc('mark_order_paid', {
        p_razorpay_order_id: payment.order_id,
        p_payment_id: payment.id,
      });
      if (error) {
        console.error('mark_order_paid failed', error);
        // A non-2xx response makes Razorpay retry later.
        return json({ error: 'Retry later' }, 500);
      }
      break;
    }
    case 'payment.failed':
      // Stock stays reserved until expire_pending_orders() runs, so the
      // customer can retry payment on the same order.
      console.log('Payment failed', payment?.order_id, payment?.error_description);
      break;
  }

  return json({ received: true });
});
