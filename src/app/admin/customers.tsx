import { useState } from 'react';
import { Linking, Pressable, TextInput, View } from 'react-native';

import { Card, ErrorView, Loading, Row, Screen, T, useColors } from '@/components/ui';
import { fetchCustomers, type Customer } from '@/lib/admin';
import { formatDate, formatPaise } from '@/lib/format';
import { useAsync } from '@/lib/use-async';

export default function AdminCustomers() {
  const c = useColors();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const { data, error, loading, reload } = useAsync(`admin-customers:${search}`, () => fetchCustomers(search));
  const buyers = data?.filter((u) => u.orders > 0).length ?? 0;

  return (
    <Screen edges={[]}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={() => setSearch(query)}
        onBlur={() => setSearch(query)}
        placeholder="Search name, email or phone"
        placeholderTextColor={c.textSecondary}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        style={{ backgroundColor: c.backgroundElement, color: c.text, borderRadius: 12, paddingHorizontal: 14, height: 46, fontSize: 16 }}
      />
      {data ? (
        <T variant="small">
          {data.length} {data.length === 1 ? 'customer' : 'customers'} · {buyers} have ordered · sorted by spend
        </T>
      ) : null}
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorView error={error} onRetry={reload} /> : null}
      {data?.length === 0 ? <T variant="muted">No customers found.</T> : null}
      {data?.map((u) => (
        <CustomerCard key={u.user_id} customer={u} />
      ))}
    </Screen>
  );
}

function CustomerCard({ customer: u }: { customer: Customer }) {
  const c = useColors();
  return (
    <Card style={{ gap: 4 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '700' }}>{u.full_name || 'No name yet'}</T>
          {u.city ? <T variant="small">{u.city}</T> : null}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T style={{ fontWeight: '700' }}>{formatPaise(u.spent_paise)}</T>
          <T variant="small">
            {u.orders} {u.orders === 1 ? 'order' : 'orders'}
          </T>
        </View>
      </Row>
      {u.email ? (
        <Pressable onPress={() => Linking.openURL(`mailto:${u.email}`)}>
          <T variant="small" style={{ color: c.tint }}>
            {u.email}
          </T>
        </Pressable>
      ) : null}
      {u.phone ? (
        <Pressable onPress={() => Linking.openURL(`tel:${u.phone}`)}>
          <T variant="small" style={{ color: c.tint }}>
            {u.phone}
          </T>
        </Pressable>
      ) : null}
      <T variant="small">
        Joined {formatDate(u.joined_at)}
        {u.last_order_at ? ` · last order ${formatDate(u.last_order_at)}` : ''}
      </T>
    </Card>
  );
}
