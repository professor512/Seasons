// Called by the app right after Razorpay Checkout succeeds. The webhook marks
// the order paid as well, so this is a fast path, not the only path.
import { corsHeaders, json } from '../_shared/cors.ts';
import { verifyPaymentSignature } from '../_shared/razorpay.ts';
import { requestUser, serviceClient } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const user = await requestUser(req);
  if (!user) return json({ error: 'Unauthorized' }, 401);

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return json({ error: 'Missing payment fields' }, 400);
  }

  const valid = await verifyPaymentSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature);
  if (!valid) return json({ error: 'Payment could not be verified' }, 400);

  const db = serviceClient();
  const { data: existing } = await db
    .from('orders')
    .select('id, user_id')
    .eq('razorpay_order_id', razorpay_order_id)
    .single();
  if (!existing || existing.user_id !== user.id) return json({ error: 'Order not found' }, 404);

  const { data: order, error } = await db.rpc('mark_order_paid', {
    p_razorpay_order_id: razorpay_order_id,
    p_payment_id: razorpay_payment_id,
  });
  if (error) {
    console.error('mark_order_paid failed', error);
    return json({ error: 'Could not update the order' }, 500);
  }
  return json({ order_id: order.id, status: order.status });
});
