import { router } from 'expo-router';
import { View } from 'react-native';

import { Card, ProductImage, Row, T, useColors } from '@/components/ui';
import { totalStock } from '@/lib/catalog';
import { formatPaise } from '@/lib/format';
import type { Product } from '@/lib/types';

export function ProductCard({ product }: { product: Product }) {
  const c = useColors();
  const soldOut = totalStock(product) === 0;
  return (
    <Card
      style={{ flex: 1, minWidth: 150 }}
      onPress={() => router.push({ pathname: '/product/[id]', params: { id: product.id } })}>
      <ProductImage uri={product.image_urls[0]} />
      <T numberOfLines={2} style={{ fontWeight: '600' }}>
        {product.name}
      </T>
      <Row>
        <T variant="price">{formatPaise(product.price_paise)}</T>
        {product.mrp_paise && product.mrp_paise > product.price_paise ? (
          <T variant="small" style={{ textDecorationLine: 'line-through' }}>
            {formatPaise(product.mrp_paise)}
          </T>
        ) : null}
      </Row>
      {soldOut ? (
        <T variant="small" style={{ color: c.danger }}>
          Sold out
        </T>
      ) : null}
    </Card>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {products.map((p) => (
        <View key={p.id} style={{ width: '48%', flexGrow: 1 }}>
          <ProductCard product={p} />
        </View>
      ))}
    </View>
  );
}
