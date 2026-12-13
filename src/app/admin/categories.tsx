import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button, Card, ErrorView, Field, Loading, Row, Screen, T, useColors } from '@/components/ui';
import { CategoryIcons, categoryIcon, type CategoryIconKey } from '@/constants/category-icons';
import { supabase } from '@/lib/supabase';
import type { Category } from '@/lib/types';
import { useAsync } from '@/lib/use-async';

async function loadCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from('categories').select('*').order('sort_order').order('name');
  if (error) throw error;
  return data as Category[];
}

const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const COLORS = ['#D97706', '#B91C1C', '#2563EB', '#7C3AED', '#DB2777', '#EA580C', '#059669', '#0D9488', '#4B5563'];

export default function AdminCategories() {
  const c = useColors();
  const { data, error, loading, reload } = useAsync('admin-categories', loadCategories);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<CategoryIconKey>('other');
  const [color, setColor] = useState(COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function togglePublished(cat: Category) {
    await supabase.from('categories').update({ is_published: !cat.is_published }).eq('id', cat.id);
    reload();
  }

  async function create() {
    if (!name.trim()) {
      setFormError('Enter a name.');
      return;
    }
    setSaving(true);
    setFormError(null);
    const { error: err } = await supabase.from('categories').insert({
      name: name.trim(),
      slug: slugify(name),
      icon,
      color,
      sort_order: (data?.length ?? 0) * 10 + 10,
    });
    setSaving(false);
    if (err) setFormError(err.code === '23505' ? 'A category with that name already exists.' : err.message);
    else {
      setName('');
      setIcon('other');
      reload();
    }
  }

  return (
    <Screen edges={[]}>
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorView error={error} onRetry={reload} /> : null}
      {data?.map((cat) => {
        const ic = categoryIcon(cat.icon);
        return (
          <Card key={cat.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row style={{ flex: 1 }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: cat.color + '22', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon ios={ic.ios} android={ic.android} size={20} color={cat.color} />
                </View>
                <T style={{ fontWeight: '600', flex: 1 }}>{cat.name}</T>
              </Row>
              <Row>
                <T variant="small">{cat.is_published ? 'Shown' : 'Hidden'}</T>
                <Switch value={cat.is_published} onValueChange={() => togglePublished(cat)} />
              </Row>
            </Row>
          </Card>
        );
      })}

      <T variant="heading">New category</T>
      <Field label="Name" value={name} onChangeText={setName} placeholder="Stationery" />
      <T variant="small">Icon</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(Object.keys(CategoryIcons) as CategoryIconKey[]).map((key) => {
          const ic = CategoryIcons[key];
          const active = key === icon;
          return (
            <Pressable
              key={key}
              onPress={() => setIcon(key)}
              accessibilityLabel={ic.label}
              accessibilityState={{ selected: active }}
              style={{ width: 64, alignItems: 'center', padding: 6, borderRadius: 10, borderWidth: 1.5, borderColor: active ? color : c.border }}>
              <Icon ios={ic.ios} android={ic.android} size={22} color={active ? color : c.text} />
              <T variant="small" style={{ fontSize: 11 }}>{ic.label}</T>
            </Pressable>
          );
        })}
      </View>
      <T variant="small">Colour</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {COLORS.map((col) => (
          <Pressable
            key={col}
            onPress={() => setColor(col)}
            accessibilityLabel={`Colour ${col}`}
            accessibilityState={{ selected: col === color }}
            style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: col, borderWidth: 3, borderColor: col === color ? c.text : 'transparent' }}
          />
        ))}
      </View>
      {formError ? <T style={{ color: c.danger }}>{formError}</T> : null}
      <Button title="Add category" loading={saving} onPress={create} />
    </Screen>
  );
}
