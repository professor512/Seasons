import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ComponentProps } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CategoryGrid } from '@/components/category-grid';
import { HeroCarousel } from '@/components/hero-carousel';
import { Icon } from '@/components/icon';
import { RemindMeButton } from '@/components/remind-me-button';
import { discountPercent } from '@/components/price';
import { ProductRow } from '@/components/product-row';
import { SeasonChips } from '@/components/season-chips';
import { SectionHeader } from '@/components/section-header';
import { Empty, ErrorView, Loading, T, useColors } from '@/components/ui';
import { Brand } from '@/constants/brand';
import { MaxContentWidth } from '@/constants/theme';
import { fetchCategories, fetchLiveProducts, fetchSeasons } from '@/lib/catalog';
import { daysUntil, formatDate } from '@/lib/format';
import { fetchRecentlyViewed } from '@/lib/recent';
import type { Product } from '@/lib/types';
import { useAsync } from '@/lib/use-async';
import { useCart } from '@/providers/cart';

async function loadHome() {
  const [seasons, products, categories] = await Promise.all([fetchSeasons(), fetchLiveProducts(), fetchCategories()]);
  return { ...seasons, products, categories };
}

export default function HomeScreen() {
  const c = useColors();
  const { count } = useCart();
  const { data, error, loading, reload } = useAsync('home', loadHome);
  const [visit, setVisit] = useState(0);
  useFocusEffect(useCallback(() => setVisit((v) => v + 1), []));
  const { data: recent } = useAsync(`home-recent:${visit}`, () => fetchRecentlyViewed());

  const deals: Product[] = (data?.products ?? [])
    .filter((p) => discountPercent(p.price_paise, p.mrp_paise) > 0)
    .sort((a, b) => discountPercent(b.price_paise, b.mrp_paise) - discountPercent(a.price_paise, a.mrp_paise))
    .slice(0, 10);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.background }}>
      {/* Top bar */}
      <View style={[styles.topBar, { borderBottomColor: c.border }]}>
        <T style={{ fontSize: 22, fontWeight: '800', color: c.tint, flex: 1 }}>{Brand.name}</T>
        <Pressable onPress={() => router.push('/wishlist')} hitSlop={10} accessibilityLabel="Wishlist">
          <Icon ios="heart" android="favorite" size={26} color={c.text} />
        </Pressable>
        <Pressable onPress={() => router.navigate('/cart')} hitSlop={10} accessibilityLabel="Cart">
          <Icon ios="bag" android="shopping_bag" size={26} color={c.text} />
          {count > 0 ? (
            <View style={[styles.cartBadge, { backgroundColor: c.tint }]}>
              <T style={{ color: c.onTint, fontSize: 10, fontWeight: '800' }}>{count}</T>
            </View>
          ) : null}
        </Pressable>
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
        contentContainerStyle={styles.scroll}>
        {/* Search */}
        <Pressable
          onPress={() => router.navigate('/search')}
          style={[styles.search, { backgroundColor: c.backgroundElement }]}>
          <Icon ios="magnifyingglass" android="search" size={20} color={c.textSecondary} />
          <T variant="muted">Search lights, sweets, kites…</T>
        </Pressable>

        {loading && !data ? <Loading /> : null}
        {error ? <ErrorView error={error} onRetry={reload} /> : null}

        {data ? (
          <>
            <SeasonChips current={data.current} upcoming={data.upcoming} />
            <HeroCarousel seasons={data.current} />

            {/* Why shop here */}
            <View style={[styles.perks, { backgroundColor: c.backgroundElement }]}>
              <Perk ios="shippingbox" android="local_shipping" label={'Free delivery\nabove ₹999'} />
              <Perk ios="lock.shield" android="verified_user" label={'Secure UPI\n& card payments'} />
              <Perk ios="clock" android="schedule" label={'Limited\nseason stock'} />
            </View>

            {data.categories.length > 0 ? (
              <View style={{ gap: 14 }}>
                <SectionHeader title="Shop by category" />
                <CategoryGrid categories={data.categories} />
              </View>
            ) : null}

            {data.current.length === 0 ? (
              <Empty title="Nothing in season right now">
                <T variant="muted">Check the upcoming collections below.</T>
              </Empty>
            ) : null}

            {recent?.length ? <ProductRow title="Recently viewed" products={recent} /> : null}

            <ProductRow title="Best deals" subtitle="Biggest discounts this season" products={deals} />

            {data.current.map((s) => (
              <ProductRow
                key={s.id}
                title={s.name}
                subtitle={`Ends in ${daysUntil(s.ends_at)} days`}
                products={data.products.filter((p) => p.season_id === s.id).slice(0, 10)}
                onSeeAll={() => router.push({ pathname: '/season/[slug]', params: { slug: s.slug } })}
              />
            ))}

            {data.upcoming.length > 0 ? (
              <View style={{ gap: 12 }}>
                <SectionHeader title="Coming soon" subtitle="Collections launching next" />
                {data.upcoming.map((s) => (
                  <View key={s.id} style={[styles.upcoming, { borderColor: s.accent_color }]}>
                    <View style={[styles.upcomingDot, { backgroundColor: s.accent_color }]} />
                    <View style={{ flex: 1 }}>
                      <T style={{ fontWeight: '700' }}>{s.name}</T>
                      {s.tagline ? <T variant="small">{s.tagline}</T> : null}
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      <T style={{ fontWeight: '700', color: s.accent_color }}>
                        {daysUntil(s.starts_at)} days · {formatDate(s.starts_at)}
                      </T>
                      <RemindMeButton seasonId={s.id} color={s.accent_color} />
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

type IconProps = ComponentProps<typeof Icon>;

function Perk({ ios, android, label }: { ios: IconProps['ios']; android: IconProps['android']; label: string }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      <Icon ios={ios} android={android} size={24} color={c.tint} />
      <T style={{ fontSize: 11, textAlign: 'center', fontWeight: '600' }}>{label}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cartBadge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { gap: 24, paddingVertical: 12, paddingBottom: 48, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  search: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
  },
  perks: { marginHorizontal: 16, borderRadius: 16, paddingVertical: 14, flexDirection: 'row' },
  upcoming: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
  },
  upcomingDot: { width: 12, height: 12, borderRadius: 6 },
});
