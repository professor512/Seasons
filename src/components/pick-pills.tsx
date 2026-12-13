import { Pressable, View } from 'react-native';

import { T, useColors } from '@/components/ui';

/** Wrapping pill picker for admin forms. A null value means "none". */
export function PickPills({
  label,
  options,
  value,
  onChange,
  noneLabel,
}: {
  label: string;
  options: { id: string; name: string; color?: string }[];
  value: string | null;
  onChange: (id: string | null) => void;
  noneLabel?: string;
}) {
  const c = useColors();
  const all = noneLabel ? [{ id: '', name: noneLabel }, ...options] : options;
  return (
    <View style={{ gap: 6 }}>
      <T variant="small">{label}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {all.map((o) => {
          const active = (value ?? '') === o.id;
          return (
            <Pressable
              key={o.id || 'none'}
              onPress={() => onChange(o.id || null)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 999,
                borderWidth: 1.5,
                borderColor: active ? (o.color ?? c.tint) : c.border,
              }}>
              <T style={{ fontWeight: active ? '600' : '400' }}>{o.name}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
