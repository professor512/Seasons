import { Image } from 'expo-image';
import { useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ProductImage, useColors } from '@/components/ui';
import { MaxContentWidth } from '@/constants/theme';

/** Full-width swipeable product photos with page dots. */
export function ImageCarousel({ urls }: { urls: string[] }) {
  const c = useColors();
  const { width: screen } = useWindowDimensions();
  const width = Math.min(screen, MaxContentWidth);
  const [index, setIndex] = useState(0);

  if (urls.length === 0) {
    return <ProductImage uri={null} style={{ width, height: width, borderRadius: 0 }} />;
  }

  return (
    <View style={{ width, alignSelf: 'center' }}>
      <FlatList
        data={urls}
        keyExtractor={(u, i) => `${i}:${u}`}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <Image source={{ uri: item }} style={{ width, height: width }} contentFit="cover" transition={150} />
        )}
      />
      {urls.length > 1 ? (
        <View style={styles.dots}>
          {urls.map((u, i) => (
            <View
              key={`${i}:${u}`}
              style={[styles.dot, { backgroundColor: i === index ? c.tint : 'rgba(255,255,255,0.8)' }]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { position: 'absolute', bottom: 12, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
