import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { daysUntil } from '@/lib/format';
import type { Season } from '@/lib/types';

export function SeasonBanner({ season, upcoming = false }: { season: Season; upcoming?: boolean }) {
  const subtitle = upcoming
    ? `Starts in ${daysUntil(season.starts_at)} days`
    : `Ends in ${daysUntil(season.ends_at)} days`;
  return (
    <Pressable
      disabled={upcoming}
      onPress={() => router.push({ pathname: '/season/[slug]', params: { slug: season.slug } })}
      style={({ pressed }) => [styles.banner, { backgroundColor: season.accent_color, opacity: pressed ? 0.9 : 1 }]}>
      {season.banner_url ? (
        <Image source={{ uri: season.banner_url }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : null}
      <View style={styles.overlay}>
        <Text style={styles.name}>{season.name}</Text>
        {season.tagline ? <Text style={styles.tagline}>{season.tagline}</Text> : null}
        <Text style={styles.badge}>{upcoming ? `Coming soon · ${subtitle}` : subtitle}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: 20, overflow: 'hidden', minHeight: 140, justifyContent: 'flex-end' },
  overlay: { padding: 16, gap: 4, backgroundColor: 'rgba(0,0,0,0.25)' },
  name: { color: '#fff', fontSize: 24, fontWeight: '700' },
  tagline: { color: '#fff', fontSize: 15 },
  badge: { color: '#fff', fontSize: 13, fontWeight: '600', opacity: 0.9 },
});
