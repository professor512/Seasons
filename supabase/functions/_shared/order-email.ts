import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { buildInvoicePdf, invoiceLines, sellerFromEnv, type InvoiceOrder } from './invoice.ts';
import { mailerConfigured, sendMail } from './mailer.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const inr = (paise: number) =>
  '₹' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/**
 * Emails the order confirmation with the GST invoice attached. Runs at most
 * once per order: invoice_emailed_at is claimed before sending and released
 * again if Gmail refuses, so a retry can send it.
 */
export async function sendOrderConfirmation(db: SupabaseClient, orderId: string): Promise<'sent' | 'skipped'> {
  if (!mailerConfigured()) return 'skipped';

  const { data: claimed } = await db
    .from('orders')
    .update({ invoice_emailed_at: new Date().toISOString() })
    .eq('id', orderId)
    .is('invoice_emailed_at', null)
    .not('paid_at', 'is', null)
    .select('id, user_id')
    .maybeSingle();
  if (!claimed) return 'skipped';

  try {
    const { error: numErr } = await db.rpc('assign_invoice_number', { p_order_id: orderId });
    if (numErr) throw numErr;
    const { data: order, error } = await db.from('orders').select('*, order_items(*)').eq('id', orderId).single();
    if (error) throw error;
    const { data: userData, error: userErr } = await db.auth.admin.getUserById(claimed.user_id);
    if (userErr || !userData.user?.email) throw userErr ?? new Error('Customer has no email');

    const inv = order as InvoiceOrder;
    const seller = sellerFromEnv();
    const pdf = await buildInvoicePdf(inv, seller);
    const ref = inv.id.slice(0, 8).toUpperCase();
    const first = inv.shipping_address.name.split(' ')[0];
    const rows = invoiceLines(inv)
      .map(
        (l) =>
          `<tr><td style="padding:6px 0">${esc(l.name)}${l.qty > 1 ? ` × ${l.qty}` : ''}</td><td align="right" style="padding:6px 0">${inr(l.total)}</td></tr>`,
      )
      .join('');
    const a = inv.shipping_address;
    const address = [a.name, a.line1, a.line2, `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean).map((x) => esc(x!)).join('<br>');

    await sendMail({
      to: userData.user.email,
      subject: `Order confirmed #${ref} · ${seller.name}`,
      text: `Hi ${first},\n\nThanks for your order #${ref}. We've received your payment of ${inr(inv.total_paise)} and will let you know when it ships.\n\nYour GST invoice (${inv.invoice_number}) is attached.\n\n${seller.name}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1a1a1a">
  <h2 style="color:#C2410C;margin-bottom:4px">${esc(seller.name)}</h2>
  <p>Hi ${esc(first)},</p>
  <p>Thanks for your order <b>#${ref}</b>. We've received your payment and will let you know when it ships.</p>
  <table width="100%" style="border-collapse:collapse;border-top:1px solid #e4e4e7;border-bottom:1px solid #e4e4e7">${rows}
    <tr><td style="padding:8px 0"><b>Total paid</b></td><td align="right"><b>${inr(inv.total_paise)}</b></td></tr></table>
  <p style="color:#60646C;font-size:13px">Delivering to<br>${address}</p>
  <p style="color:#60646C;font-size:13px">Your GST invoice <b>${esc(inv.invoice_number)}</b> is attached as a PDF.</p>
</div>`,
      attachments: [{ filename: `Invoice-${inv.invoice_number.replace(/\//g, '-')}.pdf`, content: pdf, contentType: 'application/pdf' }],
    });
    return 'sent';
  } catch (e) {
    await db.from('orders').update({ invoice_emailed_at: null }).eq('id', orderId);
    throw e;
  }
}
