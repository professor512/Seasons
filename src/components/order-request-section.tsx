import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, Field, T, useColors } from '@/components/ui';
import { toError } from '@/lib/errors';
import { formatDate, formatPaise } from '@/lib/format';
import { allowedRequest, CANCEL_REASONS, requestOrderChange, RETURN_REASONS, RETURN_WINDOW_DAYS } from '@/lib/order-requests';
import type { Order, OrderRequest } from '@/lib/types';

/** Shows any cancel/return request on an order, or lets the customer start one. */
export function OrderRequestSection({ order, onChanged }: { order: Order; onChanged: () => void }) {
  const c = useColors();
  const [now] = useState(() => Date.now());
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requests = order.order_requests ?? [];
  const latest: OrderRequest | undefined = requests[requests.length - 1];
  const allowed = allowedRequest(order, now);
  const reasons = allowed === 'return' ? RETURN_REASONS : CANCEL_REASONS;

  async function submit() {
    if (!allowed || !reason) return;
    setBusy(true);
    setError(null);
    try {
      await requestOrderChange(order.id, allowed, details.trim() ? `${reason}: ${details.trim()}` : reason);
      setOpen(false);
      onChanged();
    } catch (e) {
      setError(toError(e).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 12 }}>
      {latest ? <RequestStatus request={latest} /> : null}

      {allowed && !open ? (
        <Button
          title={allowed === 'cancel' ? 'Cancel order' : 'Return items'}
          variant="secondary"
          onPress={() => setOpen(true)}
        />
      ) : null}
      {allowed === 'return' && !open ? (
        <T variant="small">Returns are open for {RETURN_WINDOW_DAYS} days after delivery.</T>
      ) : null}

      {allowed && open ? (
        <Card style={{ gap: 10 }}>
          <T variant="heading">{allowed === 'cancel' ? 'Why are you cancelling?' : 'Why are you returning it?'}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[...reasons, 'Other'].map((r) => (
              <Pressable
                key={r}
                onPress={() => setReason(r)}
                accessibilityRole="radio"
                accessibilityState={{ selected: reason === r }}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 999,
                  borderWidth: 1.5,
                  borderColor: reason === r ? c.tint : c.border,
                }}>
                <T style={{ fontSize: 13, fontWeight: reason === r ? '700' : '400' }}>{r}</T>
              </Pressable>
            ))}
          </View>
          <Field
            label={reason === 'Other' ? 'Tell us more' : 'More details (optional)'}
            value={details}
            onChangeText={setDetails}
            multiline
          />
          <T variant="small">
            {allowed === 'cancel'
              ? 'Once approved, the full amount is refunded to your original payment method in 5–7 working days.'
              : 'We will contact you to arrange pickup. The refund is issued once the return is approved.'}
          </T>
          {error ? <T style={{ color: c.danger }}>{error}</T> : null}
          <Button
            title={allowed === 'cancel' ? 'Request cancellation' : 'Request return'}
            loading={busy}
            disabled={!reason || (reason === 'Other' && details.trim().length < 3)}
            onPress={submit}
          />
          <Button title="Keep my order" variant="secondary" onPress={() => setOpen(false)} />
        </Card>
      ) : null}
    </View>
  );
}

function RequestStatus({ request: r }: { request: OrderRequest }) {
  const c = useColors();
  const what = r.kind === 'cancel' ? 'Cancellation' : 'Return';
  const color = r.status === 'approved' ? c.success : r.status === 'rejected' ? c.danger : c.text;
  const title =
    r.status === 'pending'
      ? `${what} requested`
      : r.status === 'approved'
        ? `${what} approved`
        : `${what} not approved`;
  return (
    <Card style={{ gap: 4 }}>
      <T style={{ fontWeight: '700', color }}>{title}</T>
      <T variant="small">
        {formatDate(r.created_at)} · {r.reason}
      </T>
      {r.status === 'pending' ? <T variant="small">We usually reply within a day.</T> : null}
      {r.status === 'approved' && r.refund_paise ? (
        <T variant="small">Refund of {formatPaise(r.refund_paise)} issued. It reaches your account in 5–7 working days.</T>
      ) : null}
      {r.admin_note ? <T variant="small">Note from the store: {r.admin_note}</T> : null}
    </Card>
  );
}
