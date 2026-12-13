import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { ProductGrid } from '@/components/product-card';
import { Button, Empty, ErrorView, Loading, T, useColors } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import type { Product } from '@/lib/types';
import { useAsync } from '@/lib/use-async';
import { useAuth } from '@/providers/auth';
import { useWishlist } from '@/providers/wishlist';

async function loadWishlist(): Promise<Product[]> {
  const { data, error } = await supabase
    .from('wishlist_items')
    .select('product_id, products(*, product_variants(*))')
    .order('created_at', { ascending: false });
  if (error) throw error;
  // Items whose season has ended come back as null (they're not on sale), so they drop out.
  return data.map((r) => r.products as unknown as Product | null).filter((p): p is Product => !!p);
}

export default function WishlistScreen() {
  const c = useColors();
  const { session } = useAuth();
  const { has, count } = useWishlist();
  // Reload when hearts change elsewhere so removed items disappear.
  const { data, error, loading, reload } = useAsync(`wishlist-products:${session?.user.id}:${count}`, loadWishlist);

  if (!session) {
    return (
      <Empty title="Save items you love">
        <Button title="Sign in" onPress={() => router.push('/sign-in')} />
      </Empty>
    );
  }
  if (loading && !data) return <Loading />;
  if (error) return <ErrorView error={error} onRetry={reload} />;
  const items = (data ?? []).filter((p) => has(p.id));
  if (!items.length) {
    return (
      <Empty title="Your wishlist is empty">
        <T variant="muted">Tap the heart on any product to save it here.</T>
      </Empty>
    );
  }
  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: 16 }}>
      <View style={{ gap: 12 }}>
        <T variant="small">
          {items.length} saved item{items.length === 1 ? '' : 's'}
        </T>
        <ProductGrid products={items} />
      </View>
    </ScrollView>
  );
}
