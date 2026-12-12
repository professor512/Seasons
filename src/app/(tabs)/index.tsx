import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SeasonBanner } from '@/components/season-banner';
import { Empty, ErrorView, Loading, T, useColors } from '@/components/ui';
import { Brand } from '@/constants/brand';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { fetchSeasons } from '@/lib/catalog';
import { useAsync } from '@/lib/use-async';

export default function HomeScreen() {
  const c = useColors();
  const { data, error, loading, reload } = useAsync('seasons', fetchSeasons);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
        contentContainerStyle={{
          padding: Spacing.three,
          gap: Spacing.three,
          maxWidth: MaxContentWidth,
          width: '100%',
          alignSelf: 'center',
        }}>
        <T variant="title">{Brand.name}</T>
        {loading && !data ? <Loading /> : null}
        {error ? <ErrorView error={error} onRetry={reload} /> : null}
        {data ? (
          <>
            <T variant="heading">In season now</T>
            {data.current.length === 0 ? (
              <Empty title="Nothing in season right now">
                <T variant="muted">Check the upcoming collections below.</T>
              </Empty>
            ) : (
              data.current.map((s) => <SeasonBanner key={s.id} season={s} />)
            )}
            {data.upcoming.length > 0 ? (
              <View style={{ gap: Spacing.three, marginTop: Spacing.two }}>
                <T variant="heading">Coming soon</T>
                {data.upcoming.map((s) => (
                  <SeasonBanner key={s.id} season={s} upcoming />
                ))}
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
