import { Stack, useLocalSearchParams } from 'expo-router';

import { ProductGrid } from '@/components/product-card';
import { Empty, ErrorView, Loading, Screen, T } from '@/components/ui';
import { fetchSeason, fetchSeasonProducts } from '@/lib/catalog';
import { daysUntil } from '@/lib/format';
import { useAsync } from '@/lib/use-async';

export default function SeasonScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data, error, loading, reload } = useAsync(`season:${slug}`, async () => {
    const season = await fetchSeason(slug);
    if (!season) return null;
    return { season, products: await fetchSeasonProducts(season.id) };
  });

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: data?.season.name ?? '' }} />
      {loading ? <Loading /> : null}
      {error ? <ErrorView error={error} onRetry={reload} /> : null}
      {data === null ? <Empty title="This season isn't available" /> : null}
      {data ? (
        <>
          {data.season.tagline ? <T variant="muted">{data.season.tagline}</T> : null}
          <T variant="small">Available for {daysUntil(data.season.ends_at)} more days</T>
          {data.products.length === 0 ? (
            <Empty title="No products yet" />
          ) : (
            <ProductGrid products={data.products} />
          )}
        </>
      ) : null}
    </Screen>
  );
}
