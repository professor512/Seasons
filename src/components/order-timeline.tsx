import { View } from 'react-native';

import { T, useColors } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import type { Order, OrderStatus } from '@/lib/types';

const STEPS: { status: OrderStatus; label: string; hint: string }[] = [
  { status: 'paid', label: 'Order confirmed', hint: 'Payment received' },
  { status: 'packed', label: 'Packed', hint: 'Your items are packed and ready to ship' },
  { status: 'shipped', label: 'Shipped', hint: 'On the way with our courier partner' },
  { status: 'delivered', label: 'Delivered', hint: 'Enjoy your order!' },
];
const RANK: Partial<Record<OrderStatus, number>> = { paid: 0, packed: 1, shipped: 2, delivered: 3 };

/** Confirmed → Packed → Shipped → Delivered, with the time each step happened. */
export function OrderTimeline({ order }: { order: Order }) {
  const c = useColors();
  const reached = RANK[order.status] ?? -1;
  // Latest time each status was entered.
  const at = new Map<OrderStatus, string>();
  for (const e of order.order_events ?? []) at.set(e.status, e.created_at);

  return (
    <View>
      {STEPS.map((step, i) => {
        const done = i <= reached;
        const current = i === reached;
        const last = i === STEPS.length - 1;
        const when = at.get(step.status) ?? (step.status === 'paid' ? order.paid_at : null);
        return (
          <View key={step.status} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center', width: 20 }}>
              <View
                style={{
                  width: current ? 20 : 14,
                  height: current ? 20 : 14,
                  marginTop: current ? 0 : 3,
                  borderRadius: 10,
                  backgroundColor: done ? c.success : c.backgroundElement,
                  borderWidth: done ? 0 : 2,
                  borderColor: c.border,
                }}
              />
              {last ? null : (
                <View style={{ width: 2, flex: 1, minHeight: 28, backgroundColor: i < reached ? c.success : c.border }} />
              )}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 16 }}>
              <T style={{ fontWeight: current ? '700' : '600', color: done ? c.text : c.textSecondary }}>{step.label}</T>
              {done ? (
                <T variant="small">
                  {current ? step.hint : null}
                  {current && when ? ' · ' : null}
                  {when ? formatDateTime(when) : null}
                </T>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
