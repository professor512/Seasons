import { router } from 'expo-router';

import { Button, Card, Row, Screen, T } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useAsync } from '@/lib/use-async';

async function loadStats() {
  const count = async (status: string) => {
    const { count: n } = await supabase
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('status', status);
    return n ?? 0;
  };
  const [paid, review] = await Promise.all([count('paid'), count('needs_review')]);
  const { count: lowStock } = await supabase
    .from('product_variants')
    .select('id', { count: 'exact', head: true })
    .lte('stock', 5);
  return { paid, review, lowStock: lowStock ?? 0 };
}

export default function AdminHome() {
  const { data } = useAsync('admin-stats', loadStats);
  return (
    <Screen edges={[]}>
      <Row style={{ flexWrap: 'wrap' }}>
        <Stat label="To pack" value={data?.paid} />
        <Stat label="Needs review" value={data?.review} />
        <Stat label="Low stock" value={data?.lowStock} />
      </Row>
      <Button title="Sales dashboard" onPress={() => router.push('/admin/sales')} />
      <Button title="Seasons" variant="secondary" onPress={() => router.push('/admin/seasons')} />
      <Button title="Categories" variant="secondary" onPress={() => router.push('/admin/categories')} />
      <Button title="Products and stock" variant="secondary" onPress={() => router.push('/admin/products')} />
      <Button title="Coupons" variant="secondary" onPress={() => router.push('/admin/coupons')} />
      <Button title="Orders" variant="secondary" onPress={() => router.push('/admin/orders')} />
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value?: number }) {
  return (
    <Card style={{ flex: 1, minWidth: 100 }}>
      <T variant="title">{value ?? '–'}</T>
      <T variant="small">{label}</T>
    </Card>
  );
}
