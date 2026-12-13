// Tells everyone waiting on a sold-out option that it is back in stock.
// Called by the product_variants_restock database trigger.
import { json } from '../_shared/cors.ts';
import { fromTrigger, pushToUsers } from '../_shared/push.ts';
import { serviceClient } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!fromTrigger(req)) return json({ error: 'Unauthorized' }, 401);

  const { variant_id } = await req.json().catch(() => ({}));
  if (!variant_id) return json({ error: 'variant_id required' }, 400);

  const db = serviceClient();
  const { data: variant } = await db
    .from('product_variants')
    .select('id, name, stock, products(id, name)')
    .eq('id', variant_id)
    .single();
  const product = variant?.products as unknown as { id: string; name: string } | null;
  if (!variant || !product || variant.stock <= 0) return json({ sent: 0 });

  // Take the waiting list; each person is alerted once.
  const { data: alerts } = await db.from('stock_alerts').delete().eq('variant_id', variant_id).select('user_id');
  const userIds = [...new Set((alerts ?? []).map((a) => a.user_id as string))];

  const option = variant.name === 'Standard' ? '' : ` (${variant.name})`;
  try {
    const sent = await pushToUsers(db, userIds, {
      title: 'Back in stock',
      body: `${product.name}${option} is available again. Grab it before it sells out!`,
      data: { productId: product.id },
    });
    return json({ waiting: userIds.length, sent });
  } catch (e) {
    console.error(e);
    return json({ error: 'Push service error' }, 502);
  }
});
