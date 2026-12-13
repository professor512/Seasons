import { supabase } from './supabase';

export type LowStockRow = {
  variant_id: string;
  variant_name: string;
  stock: number;
  low_stock_threshold: number;
  product_id: string;
  product_name: string;
  image_url: string | null;
};

export type Customer = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  joined_at: string;
  orders: number;
  spent_paise: number;
  last_order_at: string | null;
  city: string | null;
};

export async function fetchLowStock(): Promise<LowStockRow[]> {
  const { data, error } = await supabase.rpc('low_stock_variants');
  if (error) throw error;
  return (data ?? []) as LowStockRow[];
}

export async function updateVariantStock(variantId: string, stock: number, threshold: number): Promise<void> {
  const { error } = await supabase
    .from('product_variants')
    .update({ stock, low_stock_threshold: threshold })
    .eq('id', variantId);
  if (error) throw error;
}

export async function fetchCustomers(search: string): Promise<Customer[]> {
  const { data, error } = await supabase.rpc('admin_customers', { p_search: search.trim() || null });
  if (error) throw error;
  return ((data ?? []) as Customer[]).map((c) => ({ ...c, orders: Number(c.orders), spent_paise: Number(c.spent_paise) }));
}
