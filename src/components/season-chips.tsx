import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { T } from '@/components/ui';
import type { Season } from '@/lib/types';

/** Round "category" shortcuts, one per season, like a store's department row. */
export function SeasonChips({ current, upcoming }: { current: Season[]; upcoming: Season[] }) {
  const all = [...current.map((s) => ({ s, soon: false })), ...upcoming.map((s) => ({ s, soon: true }))];
  if (all.length === 0) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {all.map(({ s, soon }) => (
        <Pressable
          key={s.id}
          disabled={soon}
          onPress={() => router.push({ pathname: '/season/[slug]', params: { slug: s.slug } })}
          style={styles.item}>
          <View style={[styles.circle, { backgroundColor: s.accent_color, opacity: soon ? 0.55 : 1 }]}>
            <Text style={styles.initial}>{initials(s.name)}</Text>
          </View>
          <T numberOfLines={2} style={styles.label}>
            {s.name}
          </T>
          {soon ? <T style={styles.soon}>Soon</T> : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, gap: 16 },
  item: { width: 76, alignItems: 'center', gap: 6 },
  circle: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#fff', fontSize: 20, fontWeight: '800' },
  label: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  soon: { fontSize: 10, fontWeight: '700', opacity: 0.6, marginTop: -4 },
});
