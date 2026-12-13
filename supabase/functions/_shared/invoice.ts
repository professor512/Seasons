// Builds the invoice PDF. With SELLER_GSTIN set it is a GST tax invoice;
// without it (not GST registered) it is a plain invoice with no tax shown,
// since an unregistered seller can't charge or show GST.
//
// Tax invoice details: Prices in the store include GST, so the
// taxable value is worked back from each line total. Same-state buyers are
// charged CGST + SGST; other states IGST.
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'npm:pdf-lib@1.17.1';

export type InvoiceOrder = {
  id: string;
  invoice_number: string;
  paid_at: string;
  subtotal_paise: number;
  shipping_paise: number;
  discount_paise?: number;
  coupon_code?: string | null;
  total_paise: number;
  shipping_address: { name: string; phone: string; line1: string; line2?: string | null; city: string; state: string; pincode: string };
  order_items: { product_name: string; variant_name: string; quantity: number; unit_price_paise: number; gst_rate: number; line_total_paise: number }[];
};

export type Seller = { name: string; gstin: string | null; address: string; state: string; email: string | null };

/** The store's own details come from Edge Function secrets. */
export function sellerFromEnv(): Seller {
  return {
    name: Deno.env.get('SELLER_NAME') ?? 'Seasons',
    gstin: Deno.env.get('SELLER_GSTIN') ?? null,
    address: Deno.env.get('SELLER_ADDRESS') ?? '',
    state: Deno.env.get('SELLER_STATE') ?? '',
    email: Deno.env.get('SELLER_EMAIL') ?? null,
  };
}

// The built-in PDF fonts have no ₹ sign, so amounts are written "Rs. 1,299.00".
const rs = (paise: number) =>
  'Rs. ' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SHIPPING_GST = 18;
const sameState = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

type Line = { name: string; qty: number; rate: number; taxable: number; tax: number; total: number };

export function invoiceLines(order: InvoiceOrder): Line[] {
  const split = (name: string, qty: number, rate: number, total: number): Line => {
    const taxable = Math.round(total / (1 + rate / 100));
    return { name, qty, rate, taxable, tax: total - taxable, total };
  };
  // A coupon discount is spread over the items in proportion to their value,
  // since GST is charged on the price actually paid.
  const discount = order.discount_paise ?? 0;
  const itemsTotal = order.order_items.reduce((s, i) => s + i.line_total_paise, 0);
  let left = discount;
  const lines = order.order_items.map((i, k) => {
    const share = k === order.order_items.length - 1 ? left : Math.round((discount * i.line_total_paise) / (itemsTotal || 1));
    left -= share;
    return split(`${i.product_name} (${i.variant_name})`, i.quantity, Number(i.gst_rate), i.line_total_paise - share);
  });
  if (order.shipping_paise > 0) lines.push(split('Shipping', 1, SHIPPING_GST, order.shipping_paise));
  return lines;
}

/** Keep text the standard fonts can draw (they only cover Latin-1). */
const safe = (s: string) => s.replace(/₹/g, 'Rs.').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');

export async function buildInvoicePdf(order: InvoiceOrder, seller: Seller): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Invoice ${order.invoice_number}`);
  const page = pdf.addPage([595, 842]); // A4
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const grey = rgb(0.4, 0.4, 0.45);
  const brand = rgb(0.76, 0.25, 0.05);
  let y = 790;

  const text = (s: string, x: number, size = 10, f: PDFFont = font, color = rgb(0.1, 0.1, 0.1)) =>
    page.drawText(safe(s), { x, y, size, font: f, color });
  const right = (s: string, xRight: number, size = 10, f: PDFFont = font) =>
    page.drawText(safe(s), { x: xRight - f.widthOfTextAtSize(safe(s), size), y, size, font: f });
  const rule = (p: PDFPage, dy = 12) => p.drawLine({ start: { x: 40, y: y + dy }, end: { x: 555, y: y + dy }, thickness: 0.5, color: grey });

  text(seller.name, 40, 20, bold, brand);
  const gst = !!seller.gstin;
  right(gst ? 'TAX INVOICE' : 'INVOICE', 555, 14, bold);
  y -= 18;
  for (const l of seller.address.split('\n').filter(Boolean)) {
    text(l, 40, 9, font, grey);
    y -= 12;
  }
  if (seller.gstin) {
    text(`GSTIN: ${seller.gstin}`, 40, 9, font, grey);
    y -= 12;
  }

  y -= 10;
  const a = order.shipping_address;
  const top = y;
  text('Bill to / Ship to', 40, 9, bold);
  y -= 14;
  for (const l of [a.name, a.line1, a.line2, `${a.city}, ${a.state} ${a.pincode}`, `Phone: ${a.phone}`].filter(Boolean) as string[]) {
    text(l, 40, 10);
    y -= 13;
  }
  const bottom = y;
  y = top;
  const paid = new Date(order.paid_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
  for (const [k, v] of [
    ['Invoice no.', order.invoice_number],
    ['Invoice date', paid],
    ['Order', '#' + order.id.slice(0, 8).toUpperCase()],
    ...(gst ? [['Place of supply', a.state]] : []),
  ]) {
    text(k, 340, 9, font, grey);
    right(v, 555, 10, bold);
    y -= 14;
  }
  y = Math.min(y, bottom) - 16;

  const intra = sameState(seller.state, a.state);
  const cols = gst
    ? { item: 40, qty: 300, taxable: 390, tax: 470, total: 555 }
    : { item: 40, qty: 380, taxable: 470, tax: 0, total: 555 };
  text('Item', cols.item, 9, bold);
  right('Qty', cols.qty, 9, bold);
  if (gst) {
    right('Taxable value', cols.taxable, 9, bold);
    right(intra ? 'CGST + SGST' : 'IGST', cols.tax, 9, bold);
  } else {
    right('Rate', cols.taxable, 9, bold);
  }
  right('Amount', cols.total, 9, bold);
  y -= 8;
  rule(page, -12 + 8);
  y -= 16;

  const lines = invoiceLines(order);
  for (const l of lines) {
    const name = l.name.length > 48 ? l.name.slice(0, 47) + '...' : l.name;
    text(name, cols.item, 10);
    right(String(l.qty), cols.qty);
    if (gst) {
      right(rs(l.taxable), cols.taxable);
      right(rs(l.tax), cols.tax);
    } else {
      right(rs(Math.round(l.total / l.qty)), cols.taxable);
    }
    right(rs(l.total), cols.total);
    if (gst) {
      y -= 12;
      text(`GST ${l.rate}%`, cols.item, 8, font, grey);
      y -= 16;
    } else {
      y -= 20;
    }
  }
  rule(page);
  y -= 8;

  const taxable = lines.reduce((s, l) => s + l.taxable, 0);
  const tax = lines.reduce((s, l) => s + l.tax, 0);
  const summary: [string, string][] = [];
  if (order.discount_paise) {
    summary.push([`Coupon ${order.coupon_code ?? ''} (included above)`, '- ' + rs(order.discount_paise)]);
  }
  // No tax lines for an unregistered seller.
  if (gst) {
    summary.push(['Taxable value', rs(taxable)]);
    if (intra) {
      const cgst = Math.floor(tax / 2);
      summary.push(['CGST', rs(cgst)], ['SGST', rs(tax - cgst)]);
    } else {
      summary.push(['IGST', rs(tax)]);
    }
  }
  for (const [k, v] of summary) {
    text(k, 300, 10, font, grey);
    right(v, 555);
    y -= 15;
  }
  y -= 4;
  text('Total paid', 300, 12, bold);
  right(rs(order.total_paise), 555, 12, bold);

  y = 60;
  text(
    `This is a computer-generated invoice and does not need a signature.${gst ? '' : ' Seller not registered under GST.'}`,
    40,
    8,
    font,
    grey,
  );
  y -= 11;
  text(`Paid online via Razorpay.${seller.email ? ` Questions? Write to ${seller.email}.` : ''}`, 40, 8, font, grey);

  return await pdf.save();
}
