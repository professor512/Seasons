import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';

import { OrderRequestSection } from '@/components/order-request-section';
import { OrderTimeline } from '@/components/order-timeline';
import { Button, Card, Empty, ErrorView, Loading, ProductImage, Row, Screen, T, useColors } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { fetchOrder } from '@/lib/catalog';
import { toError } from '@/lib/errors';
import { formatDate, formatPaise, statusLabel } from '@/lib/format';
import { planReorder } from '@/lib/reorder';
import { useAsync } from '@/lib/use-async';
import { useCart } from '@/providers/cart';

export default function OrderScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: order, error, loading, reload } = useAsync(`order:${id}`, () => fetchOrder(id));
  const { add } = useCart();
  const [reordering, setReordering] = useState(false);

  async function buyAgain() {
    if (!order?.order_items?.length) return;
    setReordering(true);
    try {
      const plan = await planReorder(order.order_items);
      for (const { line, quantity } of plan.lines) add(line, quantity);
      if (!plan.lines.length) {
        Alert.alert('Not available right now', 'None of these items are in stock or in season at the moment.');
        return;
      }
      if (plan.unavailable.length) {
        Alert.alert('Added to your cart', `These are not available right now:\n${plan.unavailable.join('\n')}`);
      }
      router.push('/cart');
    } catch (e) {
      Alert.alert('Could not add items', toError(e).message);
    } finally {
      setReordering(false);
    }
  }

  // Right after checkout the webhook may still be confirming payment.
  useEffect(() => {
    if (order?.status !== 'pending_payment') return;
    const t = setTimeout(reload, 3000);
    return () => clearTimeout(t);
  }, [order?.status, reload]);

  if (loading && !order) return <Loading />;
  if (error) return <ErrorView error={error} onRetry={reload} />;
  if (!order) return <Empty title="Order not found" />;

  const a = order.shipping_address;
  return (
    <Screen edges={[]}>
      <T variant="title">{order.status === 'paid' ? 'Thank you!' : statusLabel[order.status]}</T>
      <T variant="muted">
        Order #{order.id.slice(0, 8).toUpperCase()} · {formatDate(order.created_at)}
      </T>
      {order.invoice_number ? <T variant="small">Invoice {order.invoice_number} · sent to your email</T> : null}
      {order.status === 'pending_payment' ? <T variant="small">Confirming your payment…</T> : null}

      {['paid', 'packed', 'shipped', 'delivered'].includes(order.status) ? (
        <Card>
          <OrderTimeline order={order} />
        </Card>
      ) : null}
      {order.status === 'cancelled' ? (
        <Card>
          <T variant="muted">This order was cancelled. If you were charged, the amount will be refunded to your original payment method.</T>
        </Card>
      ) : null}
      {order.status === 'needs_review' ? (
        <Card>
          <T variant="muted">We received your payment and are checking this order. We will update you shortly.</T>
        </Card>
      ) : null}

      {order.tracking_number || order.tracking_url ? (
        <Card style={{ gap: Spacing.one }}>
          <T variant="small">Shipment</T>
          <T style={{ fontWeight: '600' }}>{order.courier ?? 'Courier'}</T>
          {order.tracking_number ? <T variant="muted">Tracking number: {order.tracking_number}</T> : null}
          {order.tracking_url ? (
            <Button title="Track package" variant="secondary" onPress={() => Linking.openURL(order.tracking_url!)} />
          ) : null}
        </Card>
      ) : null}

      {order.order_items?.map((i) => (
        <Pressable
          key={i.id}
          disabled={!i.product_id}
          onPress={() => i.product_id && router.push({ pathname: '/product/[id]', params: { id: i.product_id } })}>
          <Row>
            <ProductImage uri={i.image_url} size={56} />
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '600' }}>{i.product_name}</T>
              <T variant="small">
                {i.variant_name} · Qty {i.quantity}
              </T>
              {order.status === 'delivered' && i.product_id ? (
                <T variant="small" style={{ color: c.tint, fontWeight: '600' }}>
                  Rate this item ›
                </T>
              ) : null}
            </View>
            <T>{formatPaise(i.line_total_paise)}</T>
          </Row>
        </Pressable>
      ))}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="muted">Subtotal</T>
          <T>{formatPaise(order.subtotal_paise)}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="muted">Shipping</T>
          <T>{order.shipping_paise === 0 ? 'Free' : formatPaise(order.shipping_paise)}</T>
        </Row>
        {order.discount_paise > 0 ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="muted">Coupon {order.coupon_code}</T>
            <T>− {formatPaise(order.discount_paise)}</T>
          </Row>
        ) : null}
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="heading">Total</T>
          <T variant="heading">{formatPaise(order.total_paise)}</T>
        </Row>
      </Card>

      {order.status !== 'pending_payment' && order.order_items?.some((i) => i.product_id) ? (
        <Button title="Buy again" variant="secondary" loading={reordering} onPress={buyAgain} />
      ) : null}

      <OrderRequestSection order={order} onChanged={reload} />

      <Card style={{ gap: Spacing.one }}>
        <T variant="small">Delivering to</T>
        <T style={{ fontWeight: '600' }}>{a.name}</T>
        <T variant="muted">
          {[a.line1, a.line2, `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean).join('\n')}
        </T>
        <T variant="muted">{a.phone}</T>
      </Card>
    </Screen>
  );
}
