import { router } from 'expo-router';
import { createContext, useContext, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';
import { useAsync } from '@/lib/use-async';
import { useAuth } from '@/providers/auth';

type WishlistState = {
  has: (productId: string) => boolean;
  /** Adds or removes; sends guests to sign in. */
  toggle: (productId: string) => void;
  count: number;
};

const WishlistContext = createContext<WishlistState | null>(null);

async function loadIds(userId: string | undefined): Promise<string[]> {
  if (!userId) return [];
  const { data, error } = await supabase.from('wishlist_items').select('product_id');
  if (error) throw error;
  return data.map((r) => r.product_id as string);
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const { data: saved } = useAsync(`wishlist:${userId ?? 'guest'}`, () => loadIds(userId));
  // Taps since the last load, applied on top of it right away (optimistic).
  const [changes, setChanges] = useState<{ owner?: string; map: Record<string, boolean> }>({ map: {} });
  const overrides = changes.owner === userId ? changes.map : {};

  const ids = new Set(saved ?? []);
  for (const [id, on] of Object.entries(overrides)) {
    if (on) ids.add(id);
    else ids.delete(id);
  }

  const value: WishlistState = {
    has: (id) => ids.has(id),
    count: ids.size,
    toggle(productId) {
      if (!userId) {
        router.push('/sign-in');
        return;
      }
      const on = !ids.has(productId);
      setChanges({ owner: userId, map: { ...overrides, [productId]: on } });
      const done = on
        ? supabase.from('wishlist_items').upsert({ user_id: userId, product_id: productId }, { onConflict: 'user_id,product_id', ignoreDuplicates: true })
        : supabase.from('wishlist_items').delete().eq('product_id', productId);
      done.then(({ error }) => {
        // Roll back the heart if the server said no.
        if (error) setChanges((prev) => ({ owner: userId, map: { ...prev.map, [productId]: !on } }));
      });
    },
  };

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistState {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside WishlistProvider');
  return ctx;
}
