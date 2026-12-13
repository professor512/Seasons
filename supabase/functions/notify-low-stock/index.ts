// Tells admins that an option is running out: a push to every admin device,
// and an email to SELLER_EMAIL when Gmail is set up.
// Called by the product_variants_low_stock database trigger.
import { json } from '../_shared/cors.ts';
import { mailerConfigured, sendMail } from '../_shared/mailer.ts';
import { fromTrigger, pushToUsers } from '../_shared/push.ts';
import { serviceClient } from '../_shared/supabase.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!fromTrigger(req)) return json({ error: 'Unauthorized' }, 401);

  const { variant_id } = await req.json().catch(() => ({}));
  if (!variant_id) return json({ error: 'variant_id required' }, 400);

  const db = serviceClient();
  const { data: variant } = await db
    .from('product_variants')
    .select('id, name, stock, low_stock_threshold, products(id, name)')
    .eq('id', variant_id)
    .single();
  const product = variant?.products as unknown as { id: string; name: string } | null;
  // Restocked again before this ran: nothing to say.
  if (!variant || !product || variant.stock > variant.low_stock_threshold) return json({ sent: 0 });

  const option = variant.name === 'Standard' ? '' : ` (${variant.name})`;
  const what = `${product.name}${option}`;
  const title = variant.stock === 0 ? 'Sold out' : 'Running low';
  const body = variant.stock === 0 ? `${what} is sold out.` : `Only ${variant.stock} left of ${what}.`;

  const result: Record<string, unknown> = {};
  const { data: admins } = await db.from('profiles').select('id').eq('is_admin', true);
  try {
    result.pushed = await pushToUsers(db, (admins ?? []).map((a) => a.id as string), {
      title,
      body: `${body} Tap to restock.`,
      data: { adminScreen: 'low-stock' },
    });
  } catch (e) {
    console.error('push', e);
    result.pushed = 'error';
  }

  const to = Deno.env.get('SELLER_EMAIL');
  if (to && mailerConfigured()) {
    try {
      await sendMail({
        to,
        subject: `${title}: ${what}`,
        text: `${body}\n\nOpen the app and go to Admin > Low stock to restock it.`,
        html: `<p>${esc(body)}</p><p>Open the app and go to <b>Admin &gt; Low stock</b> to restock it.</p>`,
      });
      result.emailed = true;
    } catch (e) {
      console.error('mail', e);
      result.emailed = 'error';
    }
  }
  return json(result);
});
