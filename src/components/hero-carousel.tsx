import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useColors } from '@/components/ui';
import { daysUntil } from '@/lib/format';
import type { Season } from '@/lib/types';

/** Swipeable banners for the seasons that are on now. */
export function HeroCarousel({ seasons }: { seasons: Season[] }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width, 800) - 32;
  const [index, setIndex] = useState(0);
  if (seasons.length === 0) return null;

  return (
    <View style={{ gap: 10 }}>
      <FlatList
        data={seasons}
        keyExtractor={(s) => s.id}
        horizontal
        snapToInterval={cardWidth + 12}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / (cardWidth + 12)))}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/season/[slug]', params: { slug: item.slug } })}
            style={[styles.card, { width: cardWidth, backgroundColor: item.accent_color }]}>
            {item.banner_url ? (
              <Image source={{ uri: item.banner_url }} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <>
                <View style={[styles.blob, { right: -40, top: -40 }]} />
                <View style={[styles.blob, { right: 40, bottom: -70, width: 140, height: 140 }]} />
              </>
            )}
            <View style={styles.content}>
              <Text style={styles.kicker}>IN SEASON NOW</Text>
              <Text style={styles.title}>{item.name}</Text>
              {item.tagline ? <Text style={styles.tagline}>{item.tagline}</Text> : null}
              <View style={styles.cta}>
                <Text style={[styles.ctaText, { color: item.accent_color }]}>Shop now</Text>
              </View>
              <Text style={styles.ends}>Ends in {daysUntil(item.ends_at)} days</Text>
            </View>
          </Pressable>
        )}
      />
      {seasons.length > 1 ? (
        <View style={styles.dots}>
          {seasons.map((s, i) => (
            <View
              key={s.id}
              style={[styles.dot, { backgroundColor: i === index ? c.tint : c.border, width: i === index ? 18 : 6 }]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { height: 190, borderRadius: 20, overflow: 'hidden' },
  blob: { position: 'absolute', width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(255,255,255,0.15)' },
  content: { flex: 1, padding: 20, justifyContent: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.12)' },
  kicker: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 1.2, opacity: 0.9 },
  title: { color: '#fff', fontSize: 28, fontWeight: '800' },
  tagline: { color: '#fff', fontSize: 15, opacity: 0.95 },
  cta: { alignSelf: 'flex-start', backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, marginTop: 10 },
  ctaText: { fontWeight: '800', fontSize: 14 },
  ends: { color: '#fff', fontSize: 12, fontWeight: '600', marginTop: 6, opacity: 0.9 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { height: 6, borderRadius: 3 },
});
