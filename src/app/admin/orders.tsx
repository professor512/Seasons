import { useState } from 'react';
import { Pressable } from 'react-native';

import { Button, Card, ErrorView, Loading, Row, Screen, T, useColors } from '@/components/ui';
import { formatDate, formatPaise, statusLabel } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Order, OrderStatus } from '@/lib/types';
import { useAsync } from '@/lib/use-async';

const FILTERS: OrderStatus[] = ['paid', 'packed', 'shipped', 'needs_review', 'delivered'];
const NEXT: Partial<Record<OrderStatus, OrderStatus>> = { paid: 'packed', packed: 'shipped', shipped: 'delivered' };

export default function AdminOrders() {
  const c = useColors();
  const [filter, setFilter] = useState<OrderStatus>('paid');
  const { data, error, loading, reload } = useAsync(`admin-orders:${filter}`, async () => {
    const { data: rows, error: err } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('status', filter)
      .order('created_at');
    if (err) throw err;
    return rows as Order[];
  });

  async function advance(o: Order) {
    const next = NEXT[o.status];
    if (!next) return;
    await supabase.from('orders').update({ status: next }).eq('id', o.id);
    reload();
  }

  return (
    <Screen edges={[]}>
      <Row style={{ flexWrap: 'wrap' }}>
        {FILTERS.map((s) => (
          <Pressable
            key={s}
            onPress={() => setFilter(s)}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: filter === s ? c.tint : c.backgroundElement,
            }}>
            <T style={{ color: filter === s ? c.onTint : c.text }}>{statusLabel[s]}</T>
          </Pressable>
        ))}
      </Row>
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorView error={error} onRetry={reload} /> : null}
      {data?.length === 0 ? <T variant="muted">No orders here.</T> : null}
      {data?.map((o) => (
        <Card key={o.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T style={{ fontWeight: '600' }}>#{o.id.slice(0, 8).toUpperCase()}</T>
            <T variant="price">{formatPaise(o.total_paise)}</T>
          </Row>
          <T variant="small">
            {formatDate(o.created_at)} · {o.shipping_address.name}, {o.shipping_address.city} {o.shipping_address.pincode} ·{' '}
            {o.shipping_address.phone}
          </T>
          {o.order_items?.map((i) => (
            <T key={i.id} variant="small">
              {i.quantity} × {i.product_name} ({i.variant_name})
            </T>
          ))}
          {NEXT[o.status] ? (
            <Button title={`Mark ${statusLabel[NEXT[o.status]!].toLowerCase()}`} variant="secondary" onPress={() => advance(o)} />
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}
