import { Pressable, View } from 'react-native';

import { T } from '@/components/ui';

const GOLD = '#F59E0B';
const EMPTY = '#D4D4D8';

/** Five stars, filled to the nearest whole star. */
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const full = Math.round(value);
  return (
    // Text stars render filled the same way on every platform.
    <View accessible accessibilityLabel={`${value} out of 5 stars`}>
      <T style={{ fontSize: size, lineHeight: size + 4, letterSpacing: 1 }}>
        <T style={{ fontSize: size, color: GOLD }}>{'★'.repeat(full)}</T>
        <T style={{ fontSize: size, color: EMPTY }}>{'★'.repeat(5 - full)}</T>
      </T>
    </View>
  );
}

/** Tap-to-rate stars for the review form. */
export function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const labels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Pressable key={i} onPress={() => onChange(i)} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${i} star${i > 1 ? 's' : ''}`}>
          <T style={{ fontSize: 34, lineHeight: 38, color: i <= value ? GOLD : EMPTY }}>★</T>
        </Pressable>
      ))}
      {value ? <T style={{ fontWeight: '600', marginLeft: 6 }}>{labels[value]}</T> : null}
    </View>
  );
}

/** Compact "★ 4.3 (12)" badge for product cards. */
export function RatingBadge({ avg, count }: { avg: number | null; count: number }) {
  if (!count || avg == null) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: '#15803D', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1 }}>
        <T style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{Number(avg).toFixed(1)}</T>
        <T style={{ color: '#fff', fontSize: 10 }}>★</T>
      </View>
      <T variant="small" style={{ fontSize: 11 }}>
        ({count})
      </T>
    </View>
  );
}
