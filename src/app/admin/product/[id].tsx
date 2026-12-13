import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch } from 'react-native';

import { PickPills } from '@/components/pick-pills';
import { Button, ErrorView, Field, Loading, ProductImage, Row, Screen, T, useColors } from '@/components/ui';
import { toError } from '@/lib/errors';
import { pickAndUploadProductImage } from '@/lib/images';
import { supabase } from '@/lib/supabase';
import type { Category, Product, Season } from '@/lib/types';
import { useAsync } from '@/lib/use-async';

const rupeesToPaise = (s: string) => Math.round(parseFloat(s) * 100);
const paiseToRupees = (p: number | null) => (p == null ? '' : String(p / 100));

type EditData = { product: Product; seasons: Season[]; categories: Category[] };

async function loadEdit(id: string): Promise<EditData> {
  const [p, s, cats] = await Promise.all([
    supabase.from('products').select('*').eq('id', id).single(),
    supabase.from('seasons').select('*').order('starts_at', { ascending: false }),
    supabase.from('categories').select('*').order('sort_order').order('name'),
  ]);
  if (p.error) throw p.error;
  return { product: p.data as Product, seasons: (s.data ?? []) as Season[], categories: (cats.data ?? []) as Category[] };
}

export default function EditProduct() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, loading, reload } = useAsync(`admin-product-${id}`, () => loadEdit(id));
  if (error) return <ErrorView error={error} onRetry={reload} />;
  if (loading || !data) return <Loading />;
  // Keyed so the form starts fresh from whatever was loaded.
  return <EditForm key={data.product.id} {...data} />;
}

function EditForm({ product, seasons, categories }: EditData) {
  const c = useColors();
  const [f, setF] = useState({
    name: product.name,
    description: product.description ?? '',
    price: paiseToRupees(product.price_paise),
    mrp: paiseToRupees(product.mrp_paise),
    gst: String(product.gst_rate),
  });
  const [seasonId, setSeasonId] = useState(product.season_id);
  const [categoryId, setCategoryId] = useState(product.category_id);
  const [published, setPublished] = useState(product.is_published);
  const [images, setImages] = useState(product.image_urls);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function changePhoto() {
    setUploading(true);
    setError(null);
    try {
      const url = await pickAndUploadProductImage();
      if (url) setImages((prev) => [url, ...prev]);
    } catch (e) {
      setError(toError(e).message);
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    const price = rupeesToPaise(f.price);
    if (!f.name.trim() || !(price >= 0)) {
      setError('Name and price are required.');
      return;
    }
    setSaving(true);
    setError(null);
    const { error: err } = await supabase
      .from('products')
      .update({
        name: f.name.trim(),
        description: f.description || null,
        price_paise: price,
        mrp_paise: f.mrp ? rupeesToPaise(f.mrp) : null,
        gst_rate: parseFloat(f.gst) || 18,
        season_id: seasonId,
        category_id: categoryId,
        is_published: published,
        image_urls: images,
      })
      .eq('id', product.id);
    setSaving(false);
    if (err) setError(err.message);
    else router.back();
  }

  return (
    <Screen edges={[]}>
      {images[0] ? <ProductImage uri={images[0]} size={160} /> : null}
      <Button title={images[0] ? 'Change photo' : 'Add photo'} variant="secondary" loading={uploading} onPress={changePhoto} />
      <Field label="Name" value={f.name} onChangeText={(name) => setF({ ...f, name })} />
      <Field label="Description" value={f.description} onChangeText={(description) => setF({ ...f, description })} multiline />
      <Row>
        <Field label="Price ₹ (incl. GST)" value={f.price} onChangeText={(price) => setF({ ...f, price })} keyboardType="decimal-pad" style={{ flex: 1 }} />
        <Field label="MRP ₹ (optional)" value={f.mrp} onChangeText={(mrp) => setF({ ...f, mrp })} keyboardType="decimal-pad" style={{ flex: 1 }} />
      </Row>
      <Field label="GST %" value={f.gst} onChangeText={(gst) => setF({ ...f, gst })} keyboardType="decimal-pad" />
      <PickPills label="Category" options={categories} value={categoryId} onChange={setCategoryId} noneLabel="None" />
      <PickPills
        label="Season"
        options={seasons.map((s) => ({ id: s.id, name: s.name, color: s.accent_color }))}
        value={seasonId}
        onChange={setSeasonId}
        noneLabel="No season"
      />
      <Row style={{ justifyContent: 'space-between' }}>
        <T>Published</T>
        <Switch value={published} onValueChange={setPublished} />
      </Row>
      <T variant="small">Options and stock are managed from the products list.</T>
      {error ? <T style={{ color: c.danger }}>{error}</T> : null}
      <Button title="Save changes" loading={saving} onPress={save} />
    </Screen>
  );
}
