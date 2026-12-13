import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from './supabase';
import type { Product } from './types';

const KEY = 'seasons.recent.v1';
const MAX = 12;

export async function recordView(productId: string): Promise<void> {
  const ids = await recentIds();
  await AsyncStorage.setItem(KEY, JSON.stringify([productId, ...ids.filter((id) => id !== productId)].slice(0, MAX)));
}

async function recentIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

/** Recently viewed products that are still on sale, newest first. */
export async function fetchRecentlyViewed(excludeId?: string): Promise<Product[]> {
  const ids = (await recentIds()).filter((id) => id !== excludeId);
  if (!ids.length) return [];
  const { data, error } = await supabase.from('products').select('*, product_variants(*)').in('id', ids);
  if (error) throw error;
  const byId = new Map((data as Product[]).map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id)).filter((p): p is Product => !!p);
}
