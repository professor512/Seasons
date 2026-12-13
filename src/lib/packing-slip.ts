import * as Print from 'expo-print';

import { Brand } from '@/constants/brand';
import { formatDate } from './format';
import type { Order } from './types';

const esc = (s: string | null | undefined) =>
  (s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

function slip(o: Order): string {
  const a = o.shipping_address;
  const items = (o.order_items ?? [])
    .map(
      (i) => `<tr><td class="box"></td><td>${esc(i.product_name)}<div class="muted">${esc(i.variant_name)}</div></td><td class="qty">${i.quantity}</td></tr>`,
    )
    .join('');
  const units = (o.order_items ?? []).reduce((n, i) => n + i.quantity, 0);
  return `
  <section class="slip">
    <header>
      <div><div class="brand">${esc(Brand.name)}</div><div class="muted">Packing slip</div></div>
      <div class="right"><div class="big">#${o.id.slice(0, 8).toUpperCase()}</div><div class="muted">${formatDate(o.created_at)}</div></div>
    </header>
    <div class="cols">
      <div class="to">
        <div class="label">Ship to</div>
        <div class="name">${esc(a.name)}</div>
        <div>${esc(a.line1)}</div>
        ${a.line2 ? `<div>${esc(a.line2)}</div>` : ''}
        <div>${esc(a.city)}, ${esc(a.state)}</div>
        <div class="pin">PIN ${esc(a.pincode)}</div>
        <div>Phone ${esc(a.phone)}</div>
      </div>
      ${Brand.returnAddress ? `<div class="from"><div class="label">From</div><div>${esc(Brand.name)}</div><div>${esc(Brand.returnAddress).replace(/\n/g, '<br>')}</div></div>` : ''}
    </div>
    <table>
      <thead><tr><th class="box"></th><th>Item</th><th class="qty">Qty</th></tr></thead>
      <tbody>${items}</tbody>
      <tfoot><tr><td></td><td>${units} item${units === 1 ? '' : 's'} in total</td><td></td></tr></tfoot>
    </table>
    <p class="muted">Prepaid order. Do not collect cash on delivery.${o.invoice_number ? ` Invoice ${esc(o.invoice_number)}.` : ''}</p>
  </section>`;
}

/** HTML for one A4 page per order. */
export function packingSlipsHtml(orders: Order[]): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 14mm; }
    body { font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif; color: #111; font-size: 13px; }
    .slip { page-break-after: always; }
    .slip:last-child { page-break-after: auto; }
    header { display: flex; justify-content: space-between; border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 14px; }
    .brand { font-size: 22px; font-weight: 800; }
    .big { font-size: 20px; font-weight: 800; letter-spacing: 1px; }
    .right { text-align: right; }
    .muted { color: #555; font-size: 12px; }
    .cols { display: flex; gap: 24px; margin-bottom: 16px; }
    .to { flex: 2; border: 1.5px solid #111; border-radius: 6px; padding: 10px 12px; font-size: 15px; line-height: 1.45; }
    .from { flex: 1; font-size: 12px; line-height: 1.4; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #555; margin-bottom: 4px; }
    .name { font-weight: 700; font-size: 17px; }
    .pin { font-weight: 800; font-size: 18px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th { text-align: left; font-size: 11px; text-transform: uppercase; color: #555; border-bottom: 1px solid #999; padding: 6px 4px; }
    td { border-bottom: 1px solid #ddd; padding: 8px 4px; vertical-align: top; }
    tfoot td { border-bottom: none; font-weight: 700; }
    .qty { width: 48px; text-align: center; font-weight: 700; font-size: 15px; }
    td.box { width: 18px; } td.box::before { content: ''; display: inline-block; width: 12px; height: 12px; border: 1.5px solid #111; border-radius: 2px; }
  </style></head><body>${orders.map(slip).join('')}</body></html>`;
}

/** Opens the system print dialog (print, or save as PDF) for these orders' packing slips. */
export async function printPackingSlips(orders: Order[]): Promise<void> {
  await Print.printAsync({ html: packingSlipsHtml(orders) });
}
