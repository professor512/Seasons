import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChipRow } from '@/components/chips';
import { Icon } from '@/components/icon';
import { ProductGrid } from '@/components/product-card';
import { ProductRow } from '@/components/product-row';
import { Empty, ErrorView, Loading, Row, T, useColors } from '@/components/ui';
import { fetchCategories, fetchLiveProducts } from '@/lib/catalog';
import { activeFilterCount, applyFilters, DEFAULT_FILTERS, PRICE_BANDS, type Filters } from '@/lib/filters';
import { fetchRecentlyViewed } from '@/lib/recent';
import { SORT_OPTIONS } from '@/lib/sort';
import { useAsync } from '@/lib/use-async';

// The catalogue is small (seasonal), so search and filters run on the phone.
async function loadCatalog() {
  const [products, categories] = await Promise.all([fetchLiveProducts(), fetchCategories()]);
  return { products, categories };
}

export default function SearchScreen() {
  const c = useColors();
  const { data, error, loading, reload } = useAsync('search-catalog', loadCatalog);
  const [visit, setVisit] = useState(0);
  useFocusEffect(useCallback(() => setVisit((v) => v + 1), []));
  const { data: recent } = useAsync(`recent:${visit}`, () => fetchRecentlyViewed());
  const [f, setF] = useState<Filters>(DEFAULT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((prev) => ({ ...prev, [k]: v }));

  const filtering = f.query.trim().length > 0 || activeFilterCount(f) > 0;
  const results = data && filtering ? applyFilters(data.products, f) : null;
  const count = activeFilterCount(f);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.background }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10, gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.backgroundElement, borderRadius: 12, paddingHorizontal: 12, height: 46 }}>
            <Icon ios="magnifyingglass" android="search" size={20} color={c.textSecondary} />
            <TextInput
              value={f.query}
              onChangeText={(query) => set('query', query)}
              placeholder="Search lights, sweets, kites..."
              placeholderTextColor={c.textSecondary}
              autoCorrect={false}
              returnKeyType="search"
              style={{ flex: 1, color: c.text, fontSize: 16 }}
            />
            {f.query ? (
              <Pressable onPress={() => set('query', '')} hitSlop={8} accessibilityLabel="Clear search">
                <Icon ios="xmark.circle.fill" android="cancel" size={18} color={c.textSecondary} />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            onPress={() => setShowFilters((s) => !s)}
            accessibilityRole="button"
            accessibilityLabel="Filters"
            style={{ width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: showFilters || count ? c.tint : c.backgroundElement }}>
            <Icon ios="slider.horizontal.3" android="tune" size={22} color={showFilters || count ? c.onTint : c.text} />
            {count ? (
              <View style={{ position: 'absolute', top: 4, right: 4, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: c.text, alignItems: 'center', justifyContent: 'center' }}>
                <T style={{ color: c.background, fontSize: 10, fontWeight: '800' }}>{count}</T>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40, gap: 16 }}>
        {showFilters && data ? (
          <View style={{ gap: 12 }}>
            <ChipRow
              options={[{ key: 'all', label: 'All categories' }, ...data.categories.map((cat) => ({ key: cat.id, label: cat.name }))]}
              value={f.categoryId ?? 'all'}
              onChange={(k) => set('categoryId', k === 'all' ? null : k)}
            />
            <ChipRow options={PRICE_BANDS} value={f.price} onChange={(k) => set('price', k)} />
            <ChipRow
              options={[
                { key: '0', label: 'Any discount' },
                { key: '10', label: '10% off or more' },
                { key: '25', label: '25% off or more' },
                { key: '50', label: '50% off or more' },
              ]}
              value={String(f.minDiscount)}
              onChange={(k) => set('minDiscount', Number(k) as Filters['minDiscount'])}
            />
            <View style={{ paddingHorizontal: 16, gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T>In stock only</T>
                <Switch value={f.inStock} onValueChange={(v) => set('inStock', v)} />
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <T>4★ and above</T>
                <Switch value={f.minRating === 4} onValueChange={(v) => set('minRating', v ? 4 : 0)} />
              </Row>
            </View>
            {count ? (
              <Pressable onPress={() => setF({ ...DEFAULT_FILTERS, query: f.query })} style={{ paddingHorizontal: 16 }}>
                <T style={{ color: c.tint, fontWeight: '700' }}>Clear filters</T>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {error ? <ErrorView error={error} onRetry={reload} /> : null}
        {loading && !data ? <Loading /> : null}

        {results ? (
          <View style={{ gap: 12 }}>
            <ChipRow options={SORT_OPTIONS} value={f.sort} onChange={(k) => set('sort', k)} />
            <T variant="small" style={{ paddingHorizontal: 16 }}>
              {results.length} result{results.length === 1 ? '' : 's'}
            </T>
            <View style={{ paddingHorizontal: 16 }}>
              {results.length ? <ProductGrid products={results} /> : <Empty title="No matches in season right now">{count ? <T variant="muted">Try removing a filter.</T> : null}</Empty>}
            </View>
          </View>
        ) : (
          <>
            {recent?.length ? <ProductRow title="Recently viewed" products={recent} /> : null}
            {data ? (
              <View style={{ paddingHorizontal: 16, gap: 10 }}>
                <T style={{ fontWeight: '700' }}>Popular searches</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {data.categories.slice(0, 8).map((cat) => (
                    <Pressable
                      key={cat.id}
                      onPress={() => {
                        set('categoryId', cat.id);
                        setShowFilters(true);
                      }}
                      style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: c.border }}>
                      <T style={{ fontSize: 13 }}>{cat.name}</T>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
