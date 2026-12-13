import { PRODUCT_FIELDS } from './catalog';
import { supabase } from './supabase';
import type { OrderItem, Product } from './types';
import type { CartLine } from '@/providers/cart';

export type ReorderPlan = {
  lines: { line: Omit<CartLine, 'quantity'>; quantity: number }[];
  /** Names of items that can't be bought right now. */
  unavailable: string[];
};

function onSale(p: Product, now: number): boolean {
  if (!p.is_published) return false;
  if (p.available_from && Date.parse(p.available_from) > now) return false;
  if (p.available_until && Date.parse(p.available_until) < now) return false;
  return true;
}

/** Works out which items of a past order can go back into the cart, at today's prices. */
export async function planReorder(items: OrderItem[]): Promise<ReorderPlan> {
  const ids = [...new Set(items.map((i) => i.product_id).filter((x): x is string => !!x))];
  const { data, error } = ids.length
    ? await supabase.from('products').select(PRODUCT_FIELDS).in('id', ids)
    : { data: [], error: null };
  if (error) throw error;
  const byId = new Map((data as Product[]).map((p) => [p.id, p]));
  const now = Date.now();
  const plan: ReorderPlan = { lines: [], unavailable: [] };

  for (const item of items) {
    const product = item.product_id ? byId.get(item.product_id) : undefined;
    const variant = product?.product_variants?.find((v) => v.id === item.variant_id);
    if (!product || !variant || !onSale(product, now) || variant.stock <= 0) {
      plan.unavailable.push(`${item.product_name} (${item.variant_name})`);
      continue;
    }
    plan.lines.push({
      quantity: Math.min(item.quantity, variant.stock),
      line: {
        variantId: variant.id,
        productId: product.id,
        productName: product.name,
        variantName: variant.name,
        imageUrl: product.image_urls[0] ?? null,
        unitPricePaise: variant.price_paise ?? product.price_paise,
        mrpPaise: product.mrp_paise,
      },
    });
  }
  return plan;
}
