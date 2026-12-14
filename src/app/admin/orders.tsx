import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable } from 'react-native';

import { PickPills } from '@/components/pick-pills';
import { Button, Card, ErrorView, Field, Loading, Row, Screen, T, useColors } from '@/components/ui';
import { toError } from '@/lib/errors';
import { formatDate, formatPaise, statusLabel } from '@/lib/format';
import { printPackingSlips } from '@/lib/packing-slip';
import { supabase } from '@/lib/supabase';
import type { Order, OrderStatus } from '@/lib/types';
import { useAsync } from '@/lib/use-async';

const FILTERS: OrderStatus[] = ['paid', 'packed', 'shipped', 'needs_review', 'delivered'];
const COURIERS = ['Delhivery', 'Blue Dart', 'DTDC', 'India Post', 'Ekart', 'Xpressbees', 'Shadowfax', 'Other'].map((n) => ({ id: n, name: n }));
const NEXT: Partial<Record<OrderStatus, OrderStatus>> = { paid: 'packed', packed: 'shipped', shipped: 'delivered' };

export default function AdminOrders() {
  const c = useColors();
  const { status } = useLocalSearchParams<{ status?: string }>();
  const [filter, setFilter] = useState<OrderStatus>(FILTERS.includes(status as OrderStatus) ? (status as OrderStatus) : 'paid');
  const { data, error, loading, reload } = useAsync(`admin-orders:${filter}`, async () => {
    const { data: rows, error: err } = await supabase
      .from('orders')
      .select('*, order_items(*), order_requests(kind, status)')
      .eq('status', filter)
      .order('created_at');
    if (err) throw err;
    return rows as Order[];
  });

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
      {data?.length && (filter === 'paid' || filter === 'packed') ? (
        <Button title={`Print packing slips (${data.length})`} onPress={() => printSlips(data)} />
      ) : null}
      {data?.map((o) => (
        <OrderCard key={o.id} order={o} onChanged={reload} />
      ))}
    </Screen>
  );
}

function printSlips(orders: Order[]) {
  printPackingSlips(orders).catch((e) => Alert.alert('Could not print', toError(e).message));
}

function OrderCard({ order: o, onChanged }: { order: Order; onChanged: () => void }) {
  const c = useColors();
  const next = NEXT[o.status];
  const [courier, setCourier] = useState<string | null>(o.courier);
  const [trackingNumber, setTrackingNumber] = useState(o.tracking_number ?? '');
  const [trackingUrl, setTrackingUrl] = useState(o.tracking_url ?? '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const shipping = next === 'shipped';

  async function advance() {
    if (!next) return;
    const update: Partial<Order> = { status: next };
    if (shipping) {
      const url = trackingUrl.trim();
      if (!courier || !trackingNumber.trim()) {
        setErr('Pick a courier and enter the tracking number.');
        return;
      }
      if (url && !/^https?:\/\//i.test(url)) {
        setErr('The tracking link must start with https://');
        return;
      }
      Object.assign(update, { courier, tracking_number: trackingNumber.trim(), tracking_url: url || null });
    }
    setSaving(true);
    setErr(null);
    const { error } = await supabase.from('orders').update(update).eq('id', o.id);
    setSaving(false);
    if (error) setErr(error.message);
    else onChanged();
  }

  return (
    <Card>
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
      {o.order_requests?.some((r) => r.status === 'pending') ? (
        <T style={{ color: c.danger, fontWeight: '700' }}>Customer asked to cancel or return. Check Requests before shipping.</T>
      ) : null}
      {o.tracking_number ? (
        <T variant="small">
          {o.courier} · {o.tracking_number}
        </T>
      ) : null}
      {shipping ? (
        <>
          <PickPills label="Courier" options={COURIERS} value={courier} onChange={setCourier} />
          <Field label="Tracking number" value={trackingNumber} onChangeText={setTrackingNumber} autoCapitalize="characters" />
          <Field
            label="Tracking link (optional)"
            value={trackingUrl}
            onChangeText={setTrackingUrl}
            autoCapitalize="none"
            keyboardType="url"
            placeholder="https://"
          />
        </>
      ) : null}
      {err ? <T style={{ color: c.danger }}>{err}</T> : null}
      <Button title="Packing slip" variant="secondary" onPress={() => printSlips([o])} />
      {next ? (
        <Button title={`Mark ${statusLabel[next].toLowerCase()}`} variant="secondary" loading={saving} onPress={advance} />
      ) : null}
    </Card>
  );
}
