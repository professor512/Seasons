import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { pickAndUploadProductImage } from '@/lib/images';
import { toError } from '@/lib/errors';

import { Button, Field, ProductImage, Row, Screen, T, useColors } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { PickPills } from '@/components/pick-pills';
import { fetchCategories } from '@/lib/catalog';
import type { Season } from '@/lib/types';
import { useAsync } from '@/lib/use-async';

const rupeesToPaise = (s: string) => Math.round(parseFloat(s) * 100);

export default function NewProduct() {
  const c = useColors();
  const { data: seasons } = useAsync('admin-season-picker', async () => {
    const { data } = await supabase.from('seasons').select('*').order('starts_at', { ascending: false });
    return (data ?? []) as Season[];
  });
  const { data: categories } = useAsync('admin-category-picker', fetchCategories);
  const [seasonId, setSeasonId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [f, setF] = useState({ name: '', description: '', price: '', mrp: '', gst: '18', image: '', variants: 'Standard', stock: '0' });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function addPhoto() {
    setUploading(true);
    setError(null);
    try {
      const url = await pickAndUploadProductImage();
      if (url) setF((prev) => ({ ...prev, image: url }));
    } catch (e) {
      setError(toError(e).message);
    } finally {
      setUploading(false);
    }
  }
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const price = rupeesToPaise(f.price);
    if (!f.name || !(price >= 0)) {
      setError('Name and price are required.');
      return;
    }
    setSaving(true);
    setError(null);
    const { data: product, error: err } = await supabase
      .from('products')
      .insert({
        name: f.name,
        description: f.description || null,
        season_id: seasonId,
        category_id: categoryId,
        price_paise: price,
        mrp_paise: f.mrp ? rupeesToPaise(f.mrp) : null,
        gst_rate: parseFloat(f.gst) || 18,
        image_urls: f.image ? [f.image.trim()] : [],
      })
      .select('id')
      .single();
    if (err || !product) {
      setSaving(false);
      setError(err?.message ?? 'Could not save');
      return;
    }
    const names = f.variants.split(',').map((s) => s.trim()).filter(Boolean);
    const stock = parseInt(f.stock, 10) || 0;
    const { error: vErr } = await supabase.from('product_variants').insert(
      (names.length ? names : ['Standard']).map((name, i) => ({ product_id: product.id, name, stock, sort_order: i })),
    );
    setSaving(false);
    if (vErr) setError(vErr.message);
    else router.back();
  }

  return (
    <Screen edges={[]}>
      <T variant="small">Season</T>
      <Row style={{ flexWrap: 'wrap' }}>
        {seasons?.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => setSeasonId(s.id)}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 999,
              borderWidth: 1.5,
              borderColor: seasonId === s.id ? c.tint : c.border,
            }}>
            <T>{s.name}</T>
          </Pressable>
        ))}
      </Row>
      <PickPills label="Category" options={categories ?? []} value={categoryId} onChange={setCategoryId} noneLabel="None" />
      <Field label="Name" value={f.name} onChangeText={(name) => setF({ ...f, name })} />
      <Field label="Description" value={f.description} onChangeText={(description) => setF({ ...f, description })} multiline />
      <Row>
        <Field label="Price ₹ (incl. GST)" value={f.price} onChangeText={(price) => setF({ ...f, price })} keyboardType="decimal-pad" style={{ flex: 1 }} />
        <Field label="MRP ₹ (optional)" value={f.mrp} onChangeText={(mrp) => setF({ ...f, mrp })} keyboardType="decimal-pad" style={{ flex: 1 }} />
      </Row>
      <Field label="GST %" value={f.gst} onChangeText={(gst) => setF({ ...f, gst })} keyboardType="decimal-pad" />
      <T variant="small">Photo</T>
      {f.image ? <ProductImage uri={f.image} size={160} /> : null}
      <Button
        title={f.image ? 'Change photo' : 'Add photo from gallery'}
        variant="secondary"
        loading={uploading}
        onPress={addPhoto}
      />
      <Field label="Options, comma separated" value={f.variants} onChangeText={(variants) => setF({ ...f, variants })} />
      <Field label="Starting stock per option" value={f.stock} onChangeText={(stock) => setF({ ...f, stock })} keyboardType="number-pad" />
      <T variant="small">New products are saved as drafts. Publish them from the products list.</T>
      {error ? <T style={{ color: c.danger }}>{error}</T> : null}
      <Button title="Save product" loading={saving} onPress={save} />
    </Screen>
  );
}
