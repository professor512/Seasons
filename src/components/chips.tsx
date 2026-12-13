import { Pressable, ScrollView } from 'react-native';

import { T, useColors } from '@/components/ui';

/** A row of selectable pill buttons (sort options, filters). */
export function ChipRow<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
}) {
  const c = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: active ? c.text : c.border,
              backgroundColor: active ? c.text : 'transparent',
            }}>
            <T style={{ fontSize: 13, fontWeight: '600', color: active ? c.background : c.text }}>{o.label}</T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
