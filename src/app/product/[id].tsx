import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BottomBar } from '@/components/bottom-bar';
import { DeliveryCheck } from '@/components/delivery-check';
import { Icon } from '@/components/icon';
import { ImageCarousel } from '@/components/image-carousel';
import { PriceTag } from '@/components/price';
import { ProductQuestions } from '@/components/product-questions';
import { ProductReviews } from '@/components/product-reviews';
import { ProductRow } from '@/components/product-row';
import { RatingBadge } from '@/components/stars';
import { Button, Empty, ErrorView, Loading, T, useColors } from '@/components/ui';
import { WishlistButton } from '@/components/wishlist-button';
import { MaxContentWidth } from '@/constants/theme';
import { fetchProduct, fetchSeasonProducts, productPrice } from '@/lib/catalog';
import { toError } from '@/lib/errors';
import { registerForPush } from '@/lib/notifications';
import { recordView } from '@/lib/recent';
import { fetchMyStockAlerts, setStockAlert } from '@/lib/stock-alerts';
import { useAsync } from '@/lib/use-async';
import { useAuth } from '@/providers/auth';
import { useCart } from '@/providers/cart';

export default function ProductScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const { add } = useCart();
  const [selected, setSelected] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const userId = session?.user.id;
  const { data: savedAlerts } = useAsync(`stock-alerts:${userId ?? 'guest'}`, fetchMyStockAlerts);
  const [alertChanges, setAlertChanges] = useState<Record<string, boolean>>({});
  const [alertBusy, setAlertBusy] = useState(false);

  const { data, error, loading, reload } = useAsync(`product:${id}`, async () => {
    const product = await fetchProduct(id);
    if (product) recordView(product.id).catch(() => {});
    const related = product?.season_id
      ? (await fetchSeasonProducts(product.season_id)).filter((p) => p.id !== product.id).slice(0, 10)
      : [];
    return { product, related };
  });

  if (loading && !data) return <Loading />;
  if (error) return <ErrorView error={error} onRetry={reload} />;
  const product = data?.product;
  if (!product) return <Empty title="This item is no longer in season" />;

  const variants = product.product_variants ?? [];
  const variant = variants.find((v) => v.id === selected) ?? variants.find((v) => v.stock > 0) ?? variants[0];
  const price = productPrice(product, variant?.id);
  const inStock = !!variant && variant.stock > 0;

  const alertOn = !!variant && (alertChanges[variant.id] ?? (savedAlerts ?? []).includes(variant.id));

  async function toggleAlert() {
    if (!variant) return;
    if (!userId) {
      router.push('/sign-in');
      return;
    }
    const on = !alertOn;
    setAlertBusy(true);
    try {
      await setStockAlert(userId, variant.id, on);
      setAlertChanges((prev) => ({ ...prev, [variant.id]: on }));
      if (on && !(await registerForPush({ ask: true }).catch(() => false))) {
        Alert.alert('Turn on notifications', "Allow notifications for Seasons so we can tell you when it's back.");
      }
    } catch (e) {
      Alert.alert('Something went wrong', toError(e).message);
    } finally {
      setAlertBusy(false);
    }
  }

  function addToCart() {
    if (!variant) return;
    add({
      variantId: variant.id,
      productId: product!.id,
      productName: product!.name,
      variantName: variant.name,
      imageUrl: product!.image_urls[0] ?? null,
      unitPricePaise: price,
      mrpPaise: product!.mrp_paise,
    });
    setAdded(true);
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen options={{ title: '' }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View>
          <ImageCarousel urls={product.image_urls} />
          <WishlistButton productId={product.id} size={22} style={{ position: 'absolute', top: 12, right: 12 }} />
        </View>

        <View style={styles.inner}>
          <View style={styles.section}>
            <T style={{ fontSize: 20, fontWeight: '700' }}>{product.name}</T>
            <RatingBadge avg={product.rating_avg} count={product.rating_count} />
            <PriceTag price={price} mrp={product.mrp_paise} size="lg" />
            <T style={{ fontSize: 12, color: c.success, fontWeight: '600' }}>Inclusive of all taxes</T>
          </View>

          {variants.length > 1 ? (
            <View style={[styles.section, styles.divider, { borderColor: c.border }]}>
              <T style={{ fontWeight: '700' }}>Select option</T>
              <View style={styles.variants}>
                {variants.map((v) => {
                  const active = v.id === variant?.id;
                  const out = v.stock === 0;
                  return (
                    <Pressable
                      key={v.id}
                      onPress={() => {
                        setSelected(v.id);
                        setAdded(false);
                      }}
                      style={[
                        styles.variant,
                        { borderColor: active ? c.tint : c.border, opacity: out ? 0.45 : 1 },
                        active && { backgroundColor: c.backgroundElement },
                      ]}>
                      <T style={{ fontWeight: '600', color: active ? c.tint : c.text, textDecorationLine: out ? 'line-through' : 'none' }}>
                        {v.name}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {inStock && variant.stock <= 5 ? (
            <T style={{ color: c.danger, fontWeight: '700', paddingHorizontal: 16 }}>
              Hurry, only {variant.stock} left!
            </T>
          ) : null}

          <View style={[styles.section, styles.divider, { borderColor: c.border, gap: 12 }]}>
            <T style={{ fontWeight: '700' }}>Delivery & payment</T>
            <DeliveryCheck />
            <InfoRow ios="shippingbox" android="local_shipping" text="Free delivery on orders of ₹999 or more, otherwise ₹79" />
            <InfoRow ios="lock.shield" android="verified_user" text="Secure payment with UPI, cards, netbanking or wallets" />
          </View>

          {product.description ? (
            <View style={[styles.section, styles.divider, { borderColor: c.border }]}>
              <T style={{ fontWeight: '700' }}>Product details</T>
              <T variant="muted">{product.description}</T>
            </View>
          ) : null}

          <View style={[styles.section, styles.divider, { borderColor: c.border }]}>
            <ProductReviews product={product} />
          </View>

          <View style={[styles.section, styles.divider, { borderColor: c.border }]}>
            <ProductQuestions productId={product.id} />
          </View>

          {data.related.length > 0 ? (
            <View style={[styles.divider, { borderColor: c.border, paddingTop: 16 }]}>
              <ProductRow title="More from this season" products={data.related} />
            </View>
          ) : null}
        </View>
      </ScrollView>

      <BottomBar>
        {inStock ? (
          <>
            <Button
              title={added ? 'Go to cart' : 'Add to cart'}
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => (added ? router.navigate('/cart') : addToCart())}
            />
            <Button
              title="Buy now"
              style={{ flex: 1 }}
              onPress={() => {
                if (!added) addToCart();
                router.push(session ? '/checkout' : '/sign-in');
              }}
            />
          </>
        ) : (
          <Button
            title={alertOn ? "We'll notify you · Cancel" : 'Notify me when available'}
            variant={alertOn ? 'secondary' : 'primary'}
            loading={alertBusy}
            style={{ flex: 1 }}
            onPress={toggleAlert}
          />
        )}
      </BottomBar>
    </View>
  );
}

function InfoRow({ ios, android, text }: { ios: 'shippingbox' | 'lock.shield'; android: 'local_shipping' | 'verified_user'; text: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <Icon ios={ios} android={android} size={20} color={c.tint} />
      <T variant="muted" style={{ flex: 1, fontSize: 14 }}>
        {text}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  inner: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', gap: 16, paddingTop: 16 },
  section: { paddingHorizontal: 16, gap: 8 },
  divider: { borderTopWidth: 8, paddingTop: 16 },
  variants: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  variant: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, minWidth: 64, alignItems: 'center' },
});
