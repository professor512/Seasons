import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ChipRow } from '@/components/chips';
import { Icon } from '@/components/icon';
import { ProductGrid } from '@/components/product-card';
import { Empty, ErrorView, Loading, T, useColors } from '@/components/ui';
import { categoryIcon } from '@/constants/category-icons';
import { MaxContentWidth } from '@/constants/theme';
import { fetchCategory, fetchCategoryProducts, fetchSeasons } from '@/lib/catalog';
import { SORT_OPTIONS, sortProducts, type SortKey } from '@/lib/sort';
import { useAsync } from '@/lib/use-async';

export default function CategoryScreen() {
  const c = useColors();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [sort, setSort] = useState<SortKey>('popular');
  const [season, setSeason] = useState<string>('all');

  const { data, error, loading, reload } = useAsync(`category:${slug}`, async () => {
    const category = await fetchCategory(slug);
    if (!category) return null;
    const [products, seasons] = await Promise.all([fetchCategoryProducts(category.id), fetchSeasons()]);
    return { category, products, seasons: seasons.current };
  });

  if (loading && !data) return <Loading />;
  if (error) return <ErrorView error={error} onRetry={reload} />;
  if (!data) return <Empty title="This category isn't available" />;

  const { category } = data;
  const icon = categoryIcon(category.icon);
  // Only offer season filters that actually have products here.
  const seasonOptions = data.seasons.filter((s) => data.products.some((p) => p.season_id === s.id));
  const filtered = season === 'all' ? data.products : data.products.filter((p) => p.season_id === season);
  const products = sortProducts(filtered, sort);

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ paddingBottom: 48 }}>
      <Stack.Screen options={{ title: category.name }} />
      <View style={[styles.banner, { backgroundColor: category.color }]}>
        <View style={styles.iconWrap}>
          <Icon ios={icon.ios} android={icon.android} size={34} color={category.color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{category.name}</Text>
          <Text style={styles.subtitle}>
            {data.products.length} item{data.products.length === 1 ? '' : 's'} in season now
          </Text>
        </View>
      </View>

      <View style={styles.inner}>
        {seasonOptions.length > 1 ? (
          <ChipRow
            options={[{ key: 'all', label: 'All seasons' }, ...seasonOptions.map((s) => ({ key: s.id, label: s.name }))]}
            value={season}
            onChange={setSeason}
          />
        ) : null}
        <ChipRow options={SORT_OPTIONS} value={sort} onChange={setSort} />
        <View style={{ paddingHorizontal: 16 }}>
          {products.length === 0 ? (
            <Empty title="Nothing here this season">
              <T variant="muted">New seasonal stock arrives regularly. Check back soon!</T>
            </Empty>
          ) : (
            <ProductGrid products={products} />
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 20, paddingVertical: 24 },
  iconWrap: { width: 64, height: 64, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontSize: 26, fontWeight: '800' },
  subtitle: { color: '#fff', fontSize: 14, opacity: 0.9, marginTop: 2 },
  inner: { gap: 12, paddingTop: 16, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
});
