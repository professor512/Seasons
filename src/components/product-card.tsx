import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { DiscountBadge, discountPercent, PriceTag } from '@/components/price';
import { RatingBadge } from '@/components/stars';
import { ProductImage, T, useColors } from '@/components/ui';
import { WishlistButton } from '@/components/wishlist-button';
import { totalStock } from '@/lib/catalog';
import type { Product } from '@/lib/types';

const open = (id: string) => router.push({ pathname: '/product/[id]', params: { id } });

/** Shopping-style card: photo with discount badge, name, price, stock hint. */
export function ProductCard({ product, width }: { product: Product; width?: number }) {
  const c = useColors();
  const stock = totalStock(product);
  const off = discountPercent(product.price_paise, product.mrp_paise);
  // The heart sits beside the card's Pressable, not inside it: on the web both
  // render as <button>, and a button inside a button is invalid HTML.
  return (
    <View style={width ? { width } : { flex: 1 }}>
      <Pressable
        onPress={() => open(product.id)}
        accessibilityRole="button"
        accessibilityLabel={product.name}
        style={({ pressed }) => [styles.card, { opacity: pressed ? 0.85 : 1 }]}>
        <View>
          <ProductImage uri={product.image_urls[0]} style={{ borderRadius: 12 }} />
          <View style={styles.badgeSlot}>
            <DiscountBadge percent={off} />
          </View>
          {stock === 0 ? (
            <View pointerEvents="none" style={[styles.soldOut, { backgroundColor: 'rgba(0,0,0,0.45)' }]}>
              <T style={{ color: '#fff', fontWeight: '700' }}>Sold out</T>
            </View>
          ) : null}
        </View>
        <View style={styles.body}>
          <T numberOfLines={2} style={{ fontSize: 14, fontWeight: '500', minHeight: 38 }}>
            {product.name}
          </T>
          <RatingBadge avg={product.rating_avg} count={product.rating_count} />
          <PriceTag price={product.price_paise} mrp={product.mrp_paise} size="sm" />
          {stock > 0 && stock <= 5 ? (
            <T style={{ fontSize: 12, color: c.danger, fontWeight: '600' }}>Only {stock} left</T>
          ) : null}
        </View>
      </Pressable>
      <WishlistButton productId={product.id} size={16} style={styles.heart} />
    </View>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  const rows: Product[][] = [];
  for (let i = 0; i < products.length; i += 2) rows.push(products.slice(i, i + 2));
  return (
    <View style={{ gap: 16 }}>
      {rows.map((row) => (
        <View key={row[0].id} style={{ flexDirection: 'row', gap: 12 }}>
          {row.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
          {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 6 },
  heart: { position: 'absolute', top: 6, right: 6 },
  badgeSlot: { position: 'absolute', top: 8, left: 8 },
  soldOut: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 4, paddingHorizontal: 2 },
});
