import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Empty, ErrorView, Loading, ProductImage, Row, Screen, T, useColors } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { fetchProduct, productPrice } from '@/lib/catalog';
import { formatPaise } from '@/lib/format';
import { useAsync } from '@/lib/use-async';
import { useCart } from '@/providers/cart';

export default function ProductScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: product, error, loading, reload } = useAsync(`product:${id}`, () => fetchProduct(id));
  const { add } = useCart();
  const [selected, setSelected] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  if (loading) return <Loading />;
  if (error) return <ErrorView error={error} onRetry={reload} />;
  if (!product) return <Empty title="This item is no longer in season" />;

  const variants = product.product_variants ?? [];
  const variant = variants.find((v) => v.id === selected) ?? variants.find((v) => v.stock > 0) ?? variants[0];
  const price = productPrice(product, variant?.id);
  const inStock = !!variant && variant.stock > 0;

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: product.name }} />
      <ProductImage uri={product.image_urls[0]} />
      <T variant="title">{product.name}</T>
      <Row>
        <T variant="price" style={{ fontSize: 22 }}>
          {formatPaise(price)}
        </T>
        {product.mrp_paise && product.mrp_paise > price ? (
          <T variant="muted" style={{ textDecorationLine: 'line-through' }}>
            {formatPaise(product.mrp_paise)}
          </T>
        ) : null}
      </Row>
      <T variant="small">Inclusive of all taxes</T>

      {variants.length > 1 ? (
        <View style={{ gap: Spacing.two }}>
          <T variant="heading">Options</T>
          <Row style={{ flexWrap: 'wrap' }}>
            {variants.map((v) => {
              const active = v.id === variant?.id;
              return (
                <Pressable
                  key={v.id}
                  onPress={() => {
                    setSelected(v.id);
                    setAdded(false);
                  }}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 999,
                    borderWidth: 1.5,
                    borderColor: active ? c.tint : c.border,
                    opacity: v.stock === 0 ? 0.5 : 1,
                  }}>
                  <T style={{ color: active ? c.tint : c.text }}>
                    {v.name}
                    {v.stock === 0 ? ' · sold out' : ''}
                  </T>
                </Pressable>
              );
            })}
          </Row>
        </View>
      ) : null}

      {inStock && variant.stock <= 5 ? (
        <T variant="small" style={{ color: c.danger }}>
          Only {variant.stock} left
        </T>
      ) : null}

      {product.description ? <T variant="muted">{product.description}</T> : null}

      <Button
        title={!inStock ? 'Sold out' : added ? 'Added. View cart' : 'Add to cart'}
        disabled={!inStock}
        onPress={() => {
          if (added) {
            router.navigate('/cart');
            return;
          }
          add({
            variantId: variant.id,
            productId: product.id,
            productName: product.name,
            variantName: variant.name,
            imageUrl: product.image_urls[0] ?? null,
            unitPricePaise: price,
          });
          setAdded(true);
        }}
      />
    </Screen>
  );
}
