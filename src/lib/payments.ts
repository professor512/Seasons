import RazorpayCheckout from 'react-native-razorpay';

import { Brand } from '@/constants/brand';

import { supabase } from './supabase';
import type { Address } from './types';

export type CheckoutItem = { variant_id: string; quantity: number };

type CreateOrderResponse = {
  order_id: string;
  razorpay_order_id: string;
  amount_paise: number;
  currency: string;
  key_id: string;
};

export class CheckoutCancelled extends Error {}

/**
 * Full checkout: the server prices the cart and creates a Razorpay order,
 * Razorpay Checkout collects payment (UPI, cards, netbanking, wallets), then
 * the server verifies the signature and marks the order paid.
 * Returns our order id.
 */
export async function payForCart(
  items: CheckoutItem[],
  address: Address,
  prefill: { email?: string; contact?: string; name?: string },
  coupon?: string | null,
): Promise<string> {
  const { data, error } = await supabase.functions.invoke<CreateOrderResponse>('create-order', {
    body: { items, address, coupon: coupon ?? null },
  });
  if (error || !data) throw new Error(await functionErrorMessage(error, 'Could not start checkout.'));

  let result: { razorpay_payment_id: string; razorpay_order_id?: string; razorpay_signature?: string };
  try {
    result = await RazorpayCheckout.open({
      key: data.key_id,
      order_id: data.razorpay_order_id,
      amount: data.amount_paise,
      currency: data.currency,
      name: Brand.name,
      description: Brand.paymentDescription,
      prefill,
      theme: { color: Brand.primary },
    });
  } catch (e) {
    const err = e as { code?: number; description?: string };
    // Code 0 / 2 = user closed the sheet or a network error inside Checkout.
    throw new CheckoutCancelled(err.description ?? 'Payment was cancelled.');
  }

  const verify = await supabase.functions.invoke<{ order_id: string; status: string }>('verify-payment', {
    body: {
      razorpay_order_id: result.razorpay_order_id ?? data.razorpay_order_id,
      razorpay_payment_id: result.razorpay_payment_id,
      razorpay_signature: result.razorpay_signature,
    },
  });
  // Even if this call fails, the Razorpay webhook will mark the order paid.
  if (verify.error) console.warn('verify-payment failed; webhook will reconcile', verify.error);

  return data.order_id;
}

async function functionErrorMessage(error: unknown, fallback: string): Promise<string> {
  const ctx = (error as { context?: Response } | null)?.context;
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = await ctx.json();
      if (body?.error) return body.error;
    } catch {
      // ignore
    }
  }
  return fallback;
}
