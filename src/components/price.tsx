import { StyleSheet, View } from 'react-native';

import { T, useColors } from '@/components/ui';
import { formatPaise } from '@/lib/format';

export function discountPercent(price: number, mrp: number | null | undefined): number {
  if (!mrp || mrp <= price) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

/** ₹499  ₹799  37% OFF */
export function PriceTag({
  price,
  mrp,
  size = 'md',
}: {
  price: number;
  mrp?: number | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const c = useColors();
  const off = discountPercent(price, mrp);
  const main = size === 'lg' ? 24 : size === 'md' ? 16 : 14;
  const sub = size === 'lg' ? 16 : 13;
  return (
    <View style={styles.row}>
      <T style={{ fontSize: main, fontWeight: '700' }}>{formatPaise(price)}</T>
      {off > 0 ? (
        <>
          <T variant="muted" style={{ fontSize: sub, textDecorationLine: 'line-through' }}>
            {formatPaise(mrp!)}
          </T>
          <T style={{ fontSize: sub, fontWeight: '700', color: c.success }}>{off}% OFF</T>
        </>
      ) : null}
    </View>
  );
}

export function DiscountBadge({ percent }: { percent: number }) {
  const c = useColors();
  if (percent <= 0) return null;
  return (
    <View style={[styles.badge, { backgroundColor: c.tint }]}>
      <T style={{ color: c.onTint, fontSize: 11, fontWeight: '800' }}>{percent}% OFF</T>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 6 },
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
});
