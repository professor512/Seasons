import { toError } from './errors';
import { formatPaise } from './format';
import { supabase } from './supabase';
import type { Coupon } from './types';

export type AppliedCoupon = { code: string; discount_paise: number; description: string | null; subtotal: number };

/** Asks the server what a code takes off this cart. The real discount is fixed when the order is placed. */
export async function previewCoupon(code: string, subtotal: number): Promise<AppliedCoupon> {
  const { data, error } = await supabase.rpc('preview_coupon', { p_code: code, p_subtotal: subtotal });
  if (error) throw error.code === 'P0001' ? new Error(error.message) : toError(error);
  return { ...(data as Omit<AppliedCoupon, 'subtotal'>), subtotal };
}

export function couponSummary(k: Pick<Coupon, 'kind' | 'value' | 'max_discount_paise' | 'min_order_paise'>) {
  const off = k.kind === 'percent' ? `${k.value}% off` : `${formatPaise(k.value)} off`;
  const cap = k.kind === 'percent' && k.max_discount_paise ? ` up to ${formatPaise(k.max_discount_paise)}` : '';
  const min = k.min_order_paise ? ` on orders of ${formatPaise(k.min_order_paise)}+` : '';
  return off + cap + min;
}
