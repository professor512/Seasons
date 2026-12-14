import { supabase } from './supabase';

export async function fetchMyStockAlerts(): Promise<string[]> {
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) return [];
  const { data, error } = await supabase.from('stock_alerts').select('variant_id');
  if (error) throw error;
  return data.map((r) => r.variant_id as string);
}

export async function setStockAlert(userId: string, variantId: string, on: boolean): Promise<void> {
  const { error } = on
    ? await supabase.from('stock_alerts').upsert({ user_id: userId, variant_id: variantId }, { onConflict: 'user_id,variant_id', ignoreDuplicates: true })
    : await supabase.from('stock_alerts').delete().eq('variant_id', variantId);
  if (error) throw error;
}
