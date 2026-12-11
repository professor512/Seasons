import { router } from 'expo-router';

import { Card, Empty, ErrorView, Loading, Row, Screen, T } from '@/components/ui';
import { fetchMyOrders } from '@/lib/catalog';
import { formatDate, formatPaise, statusLabel } from '@/lib/format';
import { useAsync } from '@/lib/use-async';

export default function OrdersScreen() {
  const { data, error, loading, reload } = useAsync('my-orders', fetchMyOrders);
  if (loading) return <Loading />;
  if (error) return <ErrorView error={error} onRetry={reload} />;
  if (!data?.length) return <Empty title="No orders yet" />;

  return (
    <Screen edges={[]}>
      {data.map((o) => (
        <Card key={o.id} onPress={() => router.push({ pathname: '/orders/[id]', params: { id: o.id } })}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T style={{ fontWeight: '600' }}>{statusLabel[o.status]}</T>
            <T variant="price">{formatPaise(o.total_paise)}</T>
          </Row>
          <T variant="small">
            {formatDate(o.created_at)} · {o.order_items?.length ?? 0} item(s) · #{o.id.slice(0, 8).toUpperCase()}
          </T>
        </Card>
      ))}
    </Screen>
  );
}
