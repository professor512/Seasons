import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, ErrorView, Field, Loading, ProductImage, Row, Screen, T, useColors } from '@/components/ui';
import { fetchLowStock, updateVariantStock, type LowStockRow } from '@/lib/admin';
import { toError } from '@/lib/errors';
import { useAsync } from '@/lib/use-async';

export default function AdminLowStock() {
  const { data, error, loading, reload } = useAsync('admin-low-stock', fetchLowStock);
  return (
    <Screen edges={[]}>
      <T variant="small">
        Options at or below their alert level. You get a notification (and an email, if Gmail is set up) the moment an
        option drops to its level. Set the level to 0 to only hear when it sells out.
      </T>
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorView error={error} onRetry={reload} /> : null}
      {data?.length === 0 ? <T variant="muted">Everything is well stocked.</T> : null}
      {data?.map((r) => (
        <LowStockCard key={r.variant_id} row={r} onSaved={reload} />
      ))}
    </Screen>
  );
}

function LowStockCard({ row, onSaved }: { row: LowStockRow; onSaved: () => void }) {
  const c = useColors();
  const [stock, setStock] = useState(String(row.stock));
  const [threshold, setThreshold] = useState(String(row.low_stock_threshold));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    const s = Number(stock);
    const t = Number(threshold);
    if (!Number.isInteger(s) || s < 0 || !Number.isInteger(t) || t < 0) return setErr('Use whole numbers, 0 or more.');
    setSaving(true);
    setErr(null);
    try {
      await updateVariantStock(row.variant_id, s, t);
      onSaved();
    } catch (e) {
      setErr(toError(e).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <Pressable onPress={() => router.push({ pathname: '/admin/product/[id]', params: { id: row.product_id } })}>
        <Row>
          <ProductImage uri={row.image_url} size={48} />
          <View style={{ flex: 1 }}>
            <T style={{ fontWeight: '600' }}>{row.product_name}</T>
            <T variant="small">{row.variant_name}</T>
          </View>
          <T style={{ fontWeight: '800', color: row.stock === 0 ? c.danger : c.text }}>
            {row.stock === 0 ? 'Sold out' : `${row.stock} left`}
          </T>
        </Row>
      </Pressable>
      <Row>
        <View style={{ flex: 1 }}>
          <Field label="Stock" value={stock} onChangeText={setStock} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Alert at or below" value={threshold} onChangeText={setThreshold} keyboardType="number-pad" />
        </View>
      </Row>
      {err ? <T style={{ color: c.danger }}>{err}</T> : null}
      <Button title="Save" variant="secondary" loading={saving} onPress={save} />
    </Card>
  );
}
