import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { T, useColors } from '@/components/ui';

/**
 * Daily bars, one series. Tap a bar to read its exact value; the latest day is
 * shown until then. Gridless: the max is labelled instead.
 */
export function DailyBars({
  data,
  format,
  color,
  height = 140,
}: {
  data: { label: string; value: number }[];
  format: (v: number) => string;
  color: string;
  height?: number;
}) {
  const c = useColors();
  const [picked, setPicked] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const shown = data[picked ?? data.length - 1];
  const gap = data.length > 45 ? 1 : 2;

  return (
    <View style={{ gap: 8 }}>
      {shown ? (
        <View>
          <T style={{ fontSize: 18, fontWeight: '700' }}>{format(shown.value)}</T>
          <T variant="small">{shown.label}</T>
        </View>
      ) : null}
      <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap }}>
        {data.map((d, i) => {
          const active = i === (picked ?? data.length - 1);
          return (
            <Pressable
              key={d.label}
              onPress={() => setPicked(i)}
              accessibilityLabel={`${d.label}: ${format(d.value)}`}
              style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
              <View
                style={{
                  height: d.value > 0 ? Math.max(3, (d.value / max) * height) : 1,
                  backgroundColor: d.value > 0 ? color : c.border,
                  opacity: active ? 1 : 0.55,
                  borderTopLeftRadius: 4,
                  borderTopRightRadius: 4,
                }}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T variant="small">{data[0]?.label}</T>
        <T variant="small">Highest {format(max)}</T>
        <T variant="small">{data[data.length - 1]?.label}</T>
      </View>
    </View>
  );
}

/** Ranked horizontal bars with the name and value as text beside each. */
export function RankedBars({
  rows,
  format,
  color,
}: {
  rows: { name: string; value: number; note?: string }[];
  format: (v: number) => string;
  color: string;
}) {
  const c = useColors();
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <T variant="muted">No sales in this period.</T>;
  return (
    <View style={{ gap: 12 }}>
      {rows.map((r) => (
        <View key={r.name} style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <T numberOfLines={1} style={{ flex: 1 }}>
              {r.name}
              {r.note ? <T variant="small"> · {r.note}</T> : null}
            </T>
            <T style={{ fontWeight: '600' }}>{format(r.value)}</T>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: c.backgroundElement }}>
            <View style={{ width: `${(r.value / max) * 100}%`, height: 8, borderRadius: 4, backgroundColor: color }} />
          </View>
        </View>
      ))}
    </View>
  );
}
