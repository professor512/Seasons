import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomBar } from '@/components/bottom-bar';
import { Icon } from '@/components/icon';
import { PriceTag } from '@/components/price';
import { Button, ProductImage, T, useColors } from '@/components/ui';
import { MaxContentWidth } from '@/constants/theme';
import { estimateShipping, formatPaise } from '@/lib/format';
import { useAuth } from '@/providers/auth';
import { useCart } from '@/providers/cart';

export default function CartScreen() {
  const c = useColors();
  const { lines, count, subtotalPaise, mrpTotalPaise, setQuantity, remove } = useCart();
  const { session } = useAuth();
  const shipping = estimateShipping(subtotalPaise);
  const savings = mrpTotalPaise - subtotalPaise;
  const total = subtotalPaise + shipping;
  const toFreeShipping = 99900 - subtotalPaise;

  if (lines.length === 0) {
    return (
      <SafeAreaView edges={['top']} style={[styles.empty, { backgroundColor: c.background }]}>
        <Icon ios="bag" android="shopping_bag" size={64} color={c.textSecondary} />
        <T style={{ fontSize: 20, fontWeight: '700' }}>Your cart is empty</T>
        <T variant="muted" style={{ textAlign: 'center' }}>
          Seasonal picks sell out fast. Add something you love!
        </T>
        <Button title="Start shopping" onPress={() => router.navigate('/')} style={{ alignSelf: 'stretch' }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.background }}>
      <View style={[styles.header, { borderBottomColor: c.border }]}>
        <T style={{ fontSize: 20, fontWeight: '800' }}>Cart</T>
        <T variant="muted">
          {count} item{count === 1 ? '' : 's'}
        </T>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {toFreeShipping > 0 ? (
          <View style={[styles.notice, { backgroundColor: c.backgroundElement }]}>
            <Icon ios="shippingbox" android="local_shipping" size={20} color={c.tint} />
            <T style={{ flex: 1, fontSize: 13 }}>
              Add <T style={{ fontWeight: '800', fontSize: 13 }}>{formatPaise(toFreeShipping)}</T> more for free delivery
            </T>
          </View>
        ) : (
          <View style={[styles.notice, { backgroundColor: c.backgroundElement }]}>
            <Icon ios="checkmark.circle.fill" android="check_circle" size={20} color={c.success} />
            <T style={{ flex: 1, fontSize: 13, fontWeight: '600', color: c.success }}>
              Yay! You get free delivery on this order
            </T>
          </View>
        )}

        {lines.map((l) => (
          <View key={l.variantId} style={[styles.item, { borderColor: c.border }]}>
            <Pressable onPress={() => router.push({ pathname: '/product/[id]', params: { id: l.productId } })}>
              <ProductImage uri={l.imageUrl} size={96} />
            </Pressable>
            <View style={{ flex: 1, gap: 6 }}>
              <T numberOfLines={2} style={{ fontWeight: '600' }}>
                {l.productName}
              </T>
              <T variant="small">{l.variantName}</T>
              <PriceTag price={l.unitPricePaise * l.quantity} mrp={l.mrpPaise ? l.mrpPaise * l.quantity : null} size="sm" />
              <View style={styles.itemActions}>
                <View style={[styles.stepper, { borderColor: c.border }]}>
                  <Pressable
                    onPress={() => setQuantity(l.variantId, l.quantity - 1)}
                    hitSlop={6}
                    style={styles.stepBtn}
                    accessibilityLabel="Decrease quantity">
                    <Icon ios={l.quantity === 1 ? 'trash' : 'minus'} android={l.quantity === 1 ? 'delete' : 'remove'} size={16} color={c.text} />
                  </Pressable>
                  <T style={{ minWidth: 24, textAlign: 'center', fontWeight: '700' }}>{l.quantity}</T>
                  <Pressable
                    onPress={() => setQuantity(l.variantId, l.quantity + 1)}
                    hitSlop={6}
                    style={styles.stepBtn}
                    accessibilityLabel="Increase quantity">
                    <Icon ios="plus" android="add" size={16} color={c.text} />
                  </Pressable>
                </View>
                <Pressable onPress={() => remove(l.variantId)} hitSlop={8}>
                  <T style={{ color: c.textSecondary, fontSize: 13, fontWeight: '600' }}>Remove</T>
                </Pressable>
              </View>
            </View>
          </View>
        ))}

        <View style={[styles.details, { borderColor: c.border }]}>
          <T style={{ fontWeight: '800', fontSize: 13, letterSpacing: 0.5 }}>
            PRICE DETAILS ({count} item{count === 1 ? '' : 's'})
          </T>
          <Line label="Total MRP" value={formatPaise(mrpTotalPaise)} />
          {savings > 0 ? <Line label="Discount on MRP" value={`−${formatPaise(savings)}`} color={c.success} /> : null}
          <Line label="Delivery" value={shipping === 0 ? 'FREE' : formatPaise(shipping)} color={shipping === 0 ? c.success : undefined} />
          <View style={[styles.totalRow, { borderTopColor: c.border }]}>
            <T style={{ fontWeight: '800' }}>Total amount</T>
            <T style={{ fontWeight: '800' }}>{formatPaise(total)}</T>
          </View>
          {savings > 0 ? (
            <T style={{ color: c.success, fontWeight: '700', fontSize: 13 }}>
              You save {formatPaise(savings)} on this order
            </T>
          ) : null}
          <T variant="small">Prices include GST.</T>
        </View>
      </ScrollView>

      <BottomBar>
        <View style={{ flex: 1 }}>
          <T style={{ fontSize: 18, fontWeight: '800' }}>{formatPaise(total)}</T>
          <T variant="small">Total incl. delivery</T>
        </View>
        <Button
          title={session ? 'Place order' : 'Sign in to order'}
          style={{ flex: 1.3 }}
          onPress={() => router.push(session ? '/checkout' : '/sign-in')}
        />
      </BottomBar>
    </SafeAreaView>
  );
}

function Line({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.line}>
      <T variant="muted" style={{ fontSize: 14 }}>
        {label}
      </T>
      <T style={{ fontSize: 14, color }}>{value}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scroll: { padding: 16, gap: 14, paddingBottom: 32, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, padding: 12 },
  item: { flexDirection: 'row', gap: 12, borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 12 },
  itemActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8 },
  stepBtn: { width: 34, height: 32, alignItems: 'center', justifyContent: 'center' },
  details: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 14, gap: 10 },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
});
