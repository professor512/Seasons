// Admin approves or rejects a cancel/return request. Approving refunds the
// chosen amount through Razorpay first, then closes the request (and puts the
// stock back if asked). The order's status change sends the customer a push.
import { corsHeaders, json } from '../_shared/cors.ts';
import { pushToUsers } from '../_shared/push.ts';
import { refundPayment } from '../_shared/razorpay.ts';
import { requestUser, serviceClient } from '../_shared/supabase.ts';

type Body = { request_id: string; approve: boolean; note?: string; refund_paise?: number; restock?: boolean };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const user = await requestUser(req);
  if (!user) return json({ error: 'Unauthorized' }, 401);
  const db = serviceClient();
  const { data: profile } = await db.from('profiles').select('is_admin').eq('id', user.id).single();
  if (!profile?.is_admin) return json({ error: 'Admins only' }, 403);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request body' }, 400);
  }

  const { data: request } = await db
    .from('order_requests')
    .select('*, orders(id, user_id, total_paise, razorpay_payment_id, status)')
    .eq('id', body.request_id)
    .single();
  if (!request) return json({ error: 'Request not found' }, 404);
  if (request.status !== 'pending') return json({ error: 'This request was already handled' }, 409);
  const order = request.orders as { id: string; user_id: string; total_paise: number; razorpay_payment_id: string | null };
  const ref = order.id.slice(0, 8).toUpperCase();

  let refundId: string | null = null;
  const refund = body.approve ? Math.round(body.refund_paise ?? order.total_paise) : 0;
  if (body.approve) {
    if (!(refund >= 0 && refund <= order.total_paise)) {
      return json({ error: 'Refund must be between ₹0 and the order total' }, 400);
    }
    if (refund > 0) {
      if (!order.razorpay_payment_id) return json({ error: 'No payment found to refund' }, 409);
      try {
        const r = await refundPayment(order.razorpay_payment_id, refund, { order_id: order.id, request_id: request.id });
        refundId = r.id;
      } catch (e) {
        console.error(e);
        return json({ error: 'Razorpay refused the refund. Check the Razorpay dashboard and try again.' }, 502);
      }
    }
  }

  const { error } = await db.rpc('finish_order_request', {
    p_request_id: request.id,
    p_approve: body.approve,
    p_note: body.note ?? null,
    p_refund_paise: refund,
    p_refund_id: refundId,
    p_restock: body.restock ?? true,
  });
  if (error) {
    // The money already moved: record it in the logs so it can be matched by hand.
    console.error('finish_order_request failed after refund', refundId, error);
    return json({ error: `Refund ${refundId ?? ''} done but the request could not be closed. Please contact support.` }, 500);
  }

  // Approvals notify through the order status change; rejections need their own message.
  if (!body.approve) {
    await pushToUsers(db, [order.user_id], {
      title: request.kind === 'cancel' ? 'Cancellation not possible' : 'Return request declined',
      body: body.note?.trim() || `We couldn't approve your request for order #${ref}. Tap for details.`,
      data: { orderId: order.id },
    }).catch((e) => console.error('push failed', e));
  }
  return json({ ok: true, refund_id: refundId });
});
