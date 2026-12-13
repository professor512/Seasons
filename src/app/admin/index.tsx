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
  const [paid, review, requests] = await Promise.all([
    count('paid'),
    count('needs_review'),
    supabase.from('order_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ]);
  const { count: questions } = await supabase
    .from('product_questions')
    .select('id', { count: 'exact', head: true })
    .is('answer', null);
  const { data: lowStock } = await supabase.rpc('low_stock_variants');
  return { paid, review, requests: requests.count ?? 0, questions: questions ?? 0, lowStock: lowStock?.length ?? 0 };
}

export default function AdminHome() {
  const { data } = useAsync('admin-stats', loadStats);
  return (
    <Screen edges={[]}>
      <Row style={{ flexWrap: 'wrap' }}>
        <Stat label="To pack" value={data?.paid} />
        <Stat label="Needs review" value={data?.review} />
        <Stat label="Low stock" value={data?.lowStock} />
        <Stat label="Requests" value={data?.requests} />
      </Row>
      <Button title="Sales dashboard" onPress={() => router.push('/admin/sales')} />
      <Button title="Seasons" variant="secondary" onPress={() => router.push('/admin/seasons')} />
      <Button title="Categories" variant="secondary" onPress={() => router.push('/admin/categories')} />
      <Button title="Products and stock" variant="secondary" onPress={() => router.push('/admin/products')} />
      <Button title="Bulk upload (CSV)" variant="secondary" onPress={() => router.push('/admin/import')} />
      <Button
        title={data?.lowStock ? `Low stock (${data.lowStock})` : 'Low stock'}
        variant="secondary"
        onPress={() => router.push('/admin/low-stock')}
      />
      <Button title="Coupons" variant="secondary" onPress={() => router.push('/admin/coupons')} />
      <Button title="Delivery areas" variant="secondary" onPress={() => router.push('/admin/delivery')} />
      <Button title="Orders" variant="secondary" onPress={() => router.push('/admin/orders')} />
      <Button title="Customers" variant="secondary" onPress={() => router.push('/admin/customers')} />
      <Button
        title={data?.requests ? `Cancel & return requests (${data.requests})` : 'Cancel & return requests'}
        variant="secondary"
        onPress={() => router.push('/admin/requests')}
      />
      <Button
        title={data?.questions ? `Reviews & questions (${data.questions} to answer)` : 'Reviews & questions'}
        variant="secondary"
        onPress={() => router.push('/admin/feedback')}
      />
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
