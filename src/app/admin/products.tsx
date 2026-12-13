import { router } from 'expo-router';
import { Alert, Pressable, Switch } from 'react-native';

import { MAX_PHOTOS } from '@/components/photo-manager';
import { Button, Card, ErrorView, Loading, ProductImage, Row, Screen, T, useColors } from '@/components/ui';
import { toError } from '@/lib/errors';
import { formatPaise } from '@/lib/format';
import { pickAndUploadProductImage } from '@/lib/images';
import { supabase } from '@/lib/supabase';
import type { Product, Variant } from '@/lib/types';
import { useAsync } from '@/lib/use-async';

type AdminProduct = Product & { seasons: { name: string } | null; categories: { name: string } | null };

async function loadProducts(): Promise<AdminProduct[]> {
  const { data, error } = await supabase
    .from('products')
    .select('*, product_variants(*), seasons(name), categories(name)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data as AdminProduct[];
}

export default function AdminProducts() {
  const c = useColors();
  const { data, error, loading, reload } = useAsync('admin-products', loadProducts);

  async function togglePublished(p: Product) {
    await supabase.from('products').update({ is_published: !p.is_published }).eq('id', p.id);
    reload();
  }

  async function changePhoto(p: Product) {
    try {
      const url = await pickAndUploadProductImage();
      if (!url) return;
      // New photo becomes the main image; older ones are kept after it.
      await supabase.from('products').update({ image_urls: [url, ...p.image_urls].slice(0, MAX_PHOTOS) }).eq('id', p.id);
      reload();
    } catch (e) {
      Alert.alert('Upload failed', toError(e).message);
    }
  }

  async function adjustStock(v: Variant, delta: number) {
    const stock = Math.max(0, v.stock + delta);
    await supabase.from('product_variants').update({ stock }).eq('id', v.id);
    reload();
  }

  return (
    <Screen edges={[]}>
      <Button title="Add product" onPress={() => router.push('/admin/product-new')} />
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorView error={error} onRetry={reload} /> : null}
      {data?.map((p) => (
        <Card key={p.id}>
          <Row style={{ alignItems: 'flex-start' }}>
            <Pressable onPress={() => changePhoto(p)} accessibilityLabel="Change photo">
              <ProductImage uri={p.image_urls[0]} size={56} />
              <T variant="small" style={{ textAlign: 'center', color: c.tint }}>
                Photo
              </T>
            </Pressable>
            <Pressable
              style={{ flex: 1 }}
              onPress={() => router.push({ pathname: '/admin/product/[id]', params: { id: p.id } })}
              accessibilityHint="Opens the edit screen">
              <T style={{ fontWeight: '600' }}>{p.name}</T>
              <T variant="small">
                {p.categories?.name ?? 'No category'} · {p.seasons?.name ?? 'No season'} · {formatPaise(p.price_paise)}
              </T>
              <T variant="small" style={{ color: c.tint }}>
                Edit details
              </T>
            </Pressable>
            <Switch value={p.is_published} onValueChange={() => togglePublished(p)} />
          </Row>
          {(p.product_variants ?? []).map((v) => (
            <Row key={v.id} style={{ justifyContent: 'space-between' }}>
              <T variant="small">
                {v.name}
                {v.sku ? ` (${v.sku})` : ''}
              </T>
              <Row>
                <Pressable onPress={() => adjustStock(v, -1)} hitSlop={8}>
                  <T style={{ fontSize: 18, color: c.tint }}>−</T>
                </Pressable>
                <T style={{ minWidth: 36, textAlign: 'center', color: v.stock <= (v.low_stock_threshold ?? 5) ? c.danger : c.text }}>
                  {v.stock}
                </T>
                <Pressable onPress={() => adjustStock(v, +10)} hitSlop={8}>
                  <T style={{ fontSize: 14, color: c.tint }}>+10</T>
                </Pressable>
              </Row>
            </Row>
          ))}
        </Card>
      ))}
    </Screen>
  );
}
