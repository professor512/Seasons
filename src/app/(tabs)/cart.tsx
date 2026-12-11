import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button, Card, Empty, ProductImage, Row, Screen, T, useColors } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { estimateShipping, formatPaise } from '@/lib/format';
import { useAuth } from '@/providers/auth';
import { useCart } from '@/providers/cart';

export default function CartScreen() {
  const c = useColors();
  const { lines, subtotalPaise, setQuantity, remove } = useCart();
  const { session } = useAuth();
  const shipping = estimateShipping(subtotalPaise);

  if (lines.length === 0) {
    return (
      <Screen>
        <T variant="title">Cart</T>
        <Empty title="Your cart is empty">
          <Button title="Browse this season" onPress={() => router.navigate('/')} />
        </Empty>
      </Screen>
    );
  }

  return (
    <Screen>
      <T variant="title">Cart</T>
      {lines.map((l) => (
        <Card key={l.variantId}>
          <Row style={{ alignItems: 'flex-start' }}>
            <ProductImage uri={l.imageUrl} size={72} />
            <View style={{ flex: 1, gap: Spacing.one }}>
              <T style={{ fontWeight: '600' }}>{l.productName}</T>
              <T variant="small">{l.variantName}</T>
              <T variant="price">{formatPaise(l.unitPricePaise * l.quantity)}</T>
            </View>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row>
              <QtyButton label="−" onPress={() => setQuantity(l.variantId, l.quantity - 1)} />
              <T style={{ minWidth: 24, textAlign: 'center' }}>{l.quantity}</T>
              <QtyButton label="+" onPress={() => setQuantity(l.variantId, l.quantity + 1)} />
            </Row>
            <Pressable onPress={() => remove(l.variantId)}>
              <T variant="small" style={{ color: c.danger }}>
                Remove
              </T>
            </Pressable>
          </Row>
        </Card>
      ))}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="muted">Subtotal</T>
          <T>{formatPaise(subtotalPaise)}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="muted">Shipping</T>
          <T>{shipping === 0 ? 'Free' : formatPaise(shipping)}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="heading">Total</T>
          <T variant="heading">{formatPaise(subtotalPaise + shipping)}</T>
        </Row>
        <T variant="small">Prices include GST. Free shipping on orders of ₹999 or more.</T>
      </Card>

      <Button
        title={session ? 'Checkout' : 'Sign in to checkout'}
        onPress={() => router.push(session ? '/checkout' : '/sign-in')}
      />
    </Screen>
  );
}

function QtyButton({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={{
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: c.backgroundSelected,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <T style={{ fontSize: 18 }}>{label}</T>
    </Pressable>
  );
}
