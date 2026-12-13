import { functionErrorMessage, toError } from './errors';
import { supabase } from './supabase';
import type { Order } from './types';

export const RETURN_WINDOW_DAYS = 7;

export const CANCEL_REASONS = ['Ordered by mistake', 'Found a better price', 'Delivery is too late', 'Changed my mind'];
export const RETURN_REASONS = ['Damaged or broken', 'Wrong item received', 'Not as described', 'Quality not as expected'];

/** What the customer may ask for right now (mirrors request_order_change in the database). */
export function allowedRequest(order: Order, now: number): 'cancel' | 'return' | null {
  if ((order.order_requests ?? []).some((r) => r.status === 'pending')) return null;
  if (order.status === 'paid' || order.status === 'packed') return 'cancel';
  if (order.status === 'delivered') {
    const delivered = [...(order.order_events ?? [])].reverse().find((e) => e.status === 'delivered');
    const at = delivered ? new Date(delivered.created_at).getTime() : 0;
    if (at && now - at <= RETURN_WINDOW_DAYS * 86_400_000) return 'return';
  }
  return null;
}

export async function requestOrderChange(orderId: string, kind: 'cancel' | 'return', reason: string): Promise<void> {
  const { error } = await supabase.rpc('request_order_change', { p_order_id: orderId, p_kind: kind, p_reason: reason });
  if (error) throw error.code === 'P0001' ? new Error(error.message) : toError(error);
}

export async function resolveOrderRequest(input: {
  request_id: string;
  approve: boolean;
  note?: string;
  refund_paise?: number;
  restock?: boolean;
}): Promise<void> {
  const { error } = await supabase.functions.invoke('resolve-order-request', { body: input });
  if (error) throw new Error(await functionErrorMessage(error, 'Could not update the request.'));
}
