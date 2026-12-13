import { useState } from 'react';
import { Switch, View } from 'react-native';

import { PickPills } from '@/components/pick-pills';
import { Button, Card, ErrorView, Field, Loading, Row, Screen, T, useColors } from '@/components/ui';
import { toError } from '@/lib/errors';
import { formatDate, formatPaise, statusLabel } from '@/lib/format';
import { resolveOrderRequest } from '@/lib/order-requests';
import { supabase } from '@/lib/supabase';
import type { Order, OrderRequest } from '@/lib/types';
import { useAsync } from '@/lib/use-async';

type Row_ = OrderRequest & { orders: Order };

const FILTERS = [
  { id: 'pending', name: 'Waiting' },
  { id: 'done', name: 'Handled' },
];

export default function AdminRequests() {
  const [filter, setFilter] = useState('pending');
  const { data, error, loading, reload } = useAsync(`admin-requests:${filter}`, async () => {
    let q = supabase.from('order_requests').select('*, orders(*, order_items(*))');
    q = filter === 'pending' ? q.eq('status', 'pending').order('created_at') : q.neq('status', 'pending').order('resolved_at', { ascending: false }).limit(50);
    const { data: rows, error: err } = await q;
    if (err) throw err;
    return rows as Row_[];
  });

  return (
    <Screen edges={[]}>
      <PickPills label="Show" options={FILTERS} value={filter} onChange={(v) => setFilter(v ?? 'pending')} />
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorView error={error} onRetry={reload} /> : null}
      {data?.length === 0 ? <T variant="muted">{filter === 'pending' ? 'No requests waiting.' : 'Nothing handled yet.'}</T> : null}
      {data?.map((r) => (filter === 'pending' ? <PendingCard key={r.id} r={r} onDone={reload} /> : <DoneCard key={r.id} r={r} />))}
    </Screen>
  );
}

function OrderSummary({ r }: { r: Row_ }) {
  const o = r.orders;
  return (
    <View style={{ gap: 2 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T style={{ fontWeight: '700' }}>
          {r.kind === 'cancel' ? 'Cancel' : 'Return'} · #{o.id.slice(0, 8).toUpperCase()}
        </T>
        <T variant="price">{formatPaise(o.total_paise)}</T>
      </Row>
      <T variant="small">
        {statusLabel[o.status]} · asked {formatDate(r.created_at)} · {o.shipping_address.name}, {o.shipping_address.phone}
      </T>
      {o.order_items?.map((i) => (
        <T key={i.id} variant="small">
          {i.quantity} × {i.product_name} ({i.variant_name})
        </T>
      ))}
      <T style={{ marginTop: 4 }}>“{r.reason}”</T>
    </View>
  );
}

function PendingCard({ r, onDone }: { r: Row_; onDone: () => void }) {
  const c = useColors();
  const [refund, setRefund] = useState(String(r.orders.total_paise / 100));
  // A cancelled order never left, so its stock always goes back. For returns, only once the parcel is back.
  const [restock, setRestock] = useState(r.kind === 'cancel');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function resolve(approve: boolean) {
    const refundPaise = Math.round(parseFloat(refund || '0') * 100);
    if (approve && !(refundPaise >= 0 && refundPaise <= r.orders.total_paise)) {
      setErr(`Refund must be between ₹0 and ${formatPaise(r.orders.total_paise)}.`);
      return;
    }
    if (!approve && !note.trim()) {
      setErr('Add a note so the customer knows why.');
      return;
    }
    setBusy(approve ? 'approve' : 'reject');
    setErr(null);
    try {
      await resolveOrderRequest({ request_id: r.id, approve, note, refund_paise: approve ? refundPaise : 0, restock });
      onDone();
    } catch (e) {
      setErr(toError(e).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card style={{ gap: 10 }}>
      <OrderSummary r={r} />
      <Field label="Refund ₹ (0 for none)" value={refund} onChangeText={setRefund} keyboardType="decimal-pad" />
      <Row style={{ justifyContent: 'space-between' }}>
        <T style={{ flex: 1 }}>{r.kind === 'cancel' ? 'Put items back in stock' : 'Items received back, restock them'}</T>
        <Switch value={restock} onValueChange={setRestock} />
      </Row>
      <Field label="Note to customer (required to reject)" value={note} onChangeText={setNote} multiline />
      {err ? <T style={{ color: c.danger }}>{err}</T> : null}
      <Row>
        <Button
          title={parseFloat(refund || '0') > 0 ? 'Approve and refund' : 'Approve'}
          loading={busy === 'approve'}
          disabled={!!busy}
          onPress={() => resolve(true)}
          style={{ flex: 1 }}
        />
        <Button title="Reject" variant="danger" loading={busy === 'reject'} disabled={!!busy} onPress={() => resolve(false)} style={{ flex: 1 }} />
      </Row>
      <T variant="small">{"Refunds go back to the customer's original payment method through Razorpay and can't be undone."}</T>
    </Card>
  );
}

function DoneCard({ r }: { r: Row_ }) {
  const c = useColors();
  return (
    <Card style={{ gap: 6 }}>
      <OrderSummary r={r} />
      <T style={{ fontWeight: '600', color: r.status === 'approved' ? c.success : c.danger }}>
        {r.status === 'approved' ? 'Approved' : 'Rejected'}
        {r.resolved_at ? ` · ${formatDate(r.resolved_at)}` : ''}
        {r.refund_paise ? ` · refunded ${formatPaise(r.refund_paise)}` : ''}
        {r.restocked ? ' · restocked' : ''}
      </T>
      {r.admin_note ? <T variant="small">Note: {r.admin_note}</T> : null}
    </Card>
  );
}
