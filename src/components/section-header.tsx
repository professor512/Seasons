import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { T, useColors } from '@/components/ui';

export function SectionHeader({
  title,
  subtitle,
  onSeeAll,
}: {
  title: string;
  subtitle?: string;
  onSeeAll?: () => void;
}) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 16 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontSize: 18, fontWeight: '700' }}>{title}</T>
        {subtitle ? <T variant="small">{subtitle}</T> : null}
      </View>
      {onSeeAll ? (
        <Pressable onPress={onSeeAll} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T style={{ color: c.tint, fontWeight: '600', fontSize: 14 }}>See all</T>
          <Icon ios="chevron.right" android="chevron_right" size={16} color={c.tint} />
        </Pressable>
      ) : null}
    </View>
  );
}
