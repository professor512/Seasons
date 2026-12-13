import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { T } from '@/components/ui';
import { categoryIcon } from '@/constants/category-icons';
import type { Category } from '@/lib/types';

/** 4-column grid of category shortcuts with tinted icon tiles. */
export function CategoryGrid({ categories }: { categories: Category[] }) {
  if (categories.length === 0) return null;
  return (
    <View style={styles.grid}>
      {categories.map((cat) => {
        const icon = categoryIcon(cat.icon);
        return (
          <Pressable
            key={cat.id}
            onPress={() => router.push({ pathname: '/category/[slug]', params: { slug: cat.slug } })}
            accessibilityRole="button"
            accessibilityLabel={cat.name}
            style={({ pressed }) => [styles.item, { opacity: pressed ? 0.7 : 1 }]}>
            <View style={[styles.tile, { backgroundColor: `${cat.color}1A` }]}>
              <Icon ios={icon.ios} android={icon.android} size={28} color={cat.color} />
            </View>
            <T numberOfLines={2} style={styles.label}>
              {cat.name}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8, rowGap: 16 },
  item: { width: '25%', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  tile: { width: 60, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
});
