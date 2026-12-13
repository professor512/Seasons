import type { Address } from './types';

export type CheckoutItem = { variant_id: string; quantity: number };
export class CheckoutCancelled extends Error {}

/** Razorpay's native SDK only runs on Android and iOS. The web build is for the admin dashboard. */
export async function payForCart(
  _items: CheckoutItem[],
  _address: Address,
  _prefill: { email?: string; contact?: string; name?: string },
  _coupon?: string | null,
): Promise<string> {
  throw new Error('Checkout is available in the Android and iOS apps.');
}
