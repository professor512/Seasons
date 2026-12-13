import { supabase } from './supabase';
import type { Category, Order, Product, Season } from './types';

const PRODUCT_FIELDS = '*, product_variants(*)';

/** Seasons that are on now, and published seasons that start in the future. */
export async function fetchSeasons(): Promise<{ current: Season[]; upcoming: Season[] }> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('seasons')
    .select('*')
    .gt('ends_at', now)
    .order('starts_at')
    .order('sort_order');
  if (error) throw error;
  const seasons = (data ?? []) as Season[];
  return {
    current: seasons.filter((s) => s.starts_at <= now),
    upcoming: seasons.filter((s) => s.starts_at > now),
  };
}

export async function fetchSeason(slug: string): Promise<Season | null> {
  const { data, error } = await supabase.from('seasons').select('*').eq('slug', slug).maybeSingle();
  if (error) throw error;
  return data as Season | null;
}

/** Row level security only returns products that are live right now. */
export async function fetchSeasonProducts(seasonId: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_FIELDS)
    .eq('season_id', seasonId)
    .order('created_at');
  if (error) throw error;
  return (data ?? []) as Product[];
}

/** Every product that is live right now (row level security filters the rest). */
export async function fetchLiveProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_FIELDS)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []) as Product[];
}

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from('categories').select('*').eq('is_published', true).order('sort_order').order('name');
  if (error) throw error;
  return (data ?? []) as Category[];
}

export async function fetchCategory(slug: string): Promise<Category | null> {
  const { data, error } = await supabase.from('categories').select('*').eq('slug', slug).eq('is_published', true).maybeSingle();
  if (error) throw error;
  return data as Category | null;
}

/** Live products in a category, across all seasons that are on now. */
export async function fetchCategoryProducts(categoryId: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_FIELDS)
    .eq('category_id', categoryId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Product[];
}

export async function searchProducts(query: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_FIELDS)
    .ilike('name', `%${query.replace(/[%_]/g, '')}%`)
    .limit(30);
  if (error) throw error;
  return (data ?? []) as Product[];
}

export async function fetchProduct(id: string): Promise<Product | null> {
  const { data, error } = await supabase.from('products').select(PRODUCT_FIELDS).eq('id', id).maybeSingle();
  if (error) throw error;
  if (data?.product_variants) {
    data.product_variants.sort((a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order);
  }
  return data as Product | null;
}

export async function fetchMyOrders(): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .neq('status', 'cancelled')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Order[];
}

export async function fetchOrder(id: string): Promise<Order | null> {
  const { data, error } = await supabase.from('orders')
    .select('*, order_items(*), order_events(*), order_requests(*)')
    .eq('id', id)
    .order('created_at', { referencedTable: 'order_events' })
    .order('created_at', { referencedTable: 'order_requests' })
    .maybeSingle();
  if (error) throw error;
  return data as Order | null;
}

export function productPrice(p: Product, variantId?: string): number {
  const v = p.product_variants?.find((x) => x.id === variantId);
  return v?.price_paise ?? p.price_paise;
}

export function totalStock(p: Product): number {
  return (p.product_variants ?? []).reduce((n, v) => n + v.stock, 0);
}
