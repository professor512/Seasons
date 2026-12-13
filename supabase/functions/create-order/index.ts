// Creates an order from the cart: prices and stock are checked in the
// database (place_order), then a matching Razorpay order is created.
import { corsHeaders, json } from '../_shared/cors.ts';
import { createRazorpayOrder, keyId } from '../_shared/razorpay.ts';
import { requestUser, serviceClient } from '../_shared/supabase.ts';

type Body = {
  items: { variant_id: string; quantity: number }[];
  address: {
    name: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  coupon?: string | null;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const user = await requestUser(req);
  if (!user) return json({ error: 'Please sign in to check out.' }, 401);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request body' }, 400);
  }
  if (!Array.isArray(body.items) || body.items.length === 0 || !body.address) {
    return json({ error: 'Cart or address missing' }, 400);
  }

  const db = serviceClient();
  const { data: order, error } = await db.rpc('place_order', {
    p_user_id: user.id,
    p_items: body.items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
    p_address: body.address,
    p_coupon: typeof body.coupon === 'string' && body.coupon.trim() ? body.coupon.trim() : null,
  });
  if (error) {
    // P0001 errors are friendly messages such as "Only 2 left of ...".
    const friendly = error.code === 'P0001' ? error.message : 'Could not place the order.';
    if (error.code !== 'P0001') console.error('place_order failed', error);
    return json({ error: friendly }, 409);
  }

  try {
    const rzp = await createRazorpayOrder({
      amountPaise: order.total_paise,
      receipt: order.id,
      notes: { order_id: order.id, user_id: user.id },
    });
    const { error: updateError } = await db
      .from('orders')
      .update({ razorpay_order_id: rzp.id })
      .eq('id', order.id);
    if (updateError) throw updateError;

    return json({
      order_id: order.id,
      razorpay_order_id: rzp.id,
      amount_paise: order.total_paise,
      currency: 'INR',
      key_id: keyId(),
    });
  } catch (e) {
    console.error('Razorpay order creation failed', e);
    await db.rpc('cancel_order', { p_order_id: order.id });
    return json({ error: 'Payment service is unavailable. Please try again.' }, 502);
  }
});
