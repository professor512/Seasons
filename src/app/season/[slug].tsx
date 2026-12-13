import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ChipRow } from '@/components/chips';
import { discountPercent } from '@/components/price';
import { ProductGrid } from '@/components/product-card';
import { Empty, ErrorView, Loading, T, useColors } from '@/components/ui';
import { MaxContentWidth } from '@/constants/theme';
import { fetchSeason, fetchSeasonProducts, totalStock } from '@/lib/catalog';
import { daysUntil } from '@/lib/format';
import type { Product } from '@/lib/types';
import { useAsync } from '@/lib/use-async';

type SortKey = 'popular' | 'low' | 'high' | 'discount';
const SORTS: { key: SortKey; label: string }[] = [
  { key: 'popular', label: 'Recommended' },
  { key: 'discount', label: 'Best discount' },
  { key: 'low', label: 'Price: low to high' },
  { key: 'high', label: 'Price: high to low' },
];

function sortProducts(list: Product[], key: SortKey): Product[] {
  const inStockFirst = (a: Product, b: Product) => Number(totalStock(b) > 0) - Number(totalStock(a) > 0);
  const sorted = [...list];
  switch (key) {
    case 'low':
      return sorted.sort((a, b) => inStockFirst(a, b) || a.price_paise - b.price_paise);
    case 'high':
      return sorted.sort((a, b) => inStockFirst(a, b) || b.price_paise - a.price_paise);
    case 'discount':
      return sorted.sort(
        (a, b) =>
          inStockFirst(a, b) ||
          discountPercent(b.price_paise, b.mrp_paise) - discountPercent(a.price_paise, a.mrp_paise),
      );
    default:
      return sorted.sort(inStockFirst);
  }
}

export default function SeasonScreen() {
  const c = useColors();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [sort, setSort] = useState<SortKey>('popular');
  const { data, error, loading, reload } = useAsync(`season:${slug}`, async () => {
    const season = await fetchSeason(slug);
    if (!season) return null;
    return { season, products: await fetchSeasonProducts(season.id) };
  });

  if (loading && !data) return <Loading />;
  if (error) return <ErrorView error={error} onRetry={reload} />;
  if (!data) return <Empty title="This season isn't available" />;

  const { season } = data;
  const products = sortProducts(data.products, sort);

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ paddingBottom: 48 }}>
      <Stack.Screen options={{ title: season.name }} />
      <View style={[styles.banner, { backgroundColor: season.accent_color }]}>
        <View style={[styles.blob, { right: -50, top: -60 }]} />
        <Text style={styles.title}>{season.name}</Text>
        {season.tagline ? <Text style={styles.tagline}>{season.tagline}</Text> : null}
        <View style={styles.pill}>
          <Text style={[styles.pillText, { color: season.accent_color }]}>
            Ends in {daysUntil(season.ends_at)} days
          </Text>
        </View>
      </View>

      <View style={styles.inner}>
        <View style={{ paddingHorizontal: 16 }}>
          <T variant="small">{data.products.length} items</T>
        </View>
        <ChipRow options={SORTS} value={sort} onChange={setSort} />
        <View style={{ paddingHorizontal: 16 }}>
          {products.length === 0 ? <Empty title="No products yet" /> : <ProductGrid products={products} />}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  banner: { padding: 20, paddingTop: 24, paddingBottom: 28, gap: 6, overflow: 'hidden' },
  blob: { position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.15)' },
  title: { color: '#fff', fontSize: 30, fontWeight: '800' },
  tagline: { color: '#fff', fontSize: 15, opacity: 0.95 },
  pill: { alignSelf: 'flex-start', backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, marginTop: 8 },
  pillText: { fontSize: 12, fontWeight: '800' },
  inner: { gap: 14, paddingTop: 16, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
});
