import { useState } from 'react';
import { Switch } from 'react-native';

import { Button, Card, ErrorView, Field, Loading, Row, Screen, T, useColors } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Season } from '@/lib/types';
import { useAsync } from '@/lib/use-async';

async function loadSeasons(): Promise<Season[]> {
  const { data, error } = await supabase.from('seasons').select('*').order('starts_at', { ascending: false });
  if (error) throw error;
  return data as Season[];
}

const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function AdminSeasons() {
  const c = useColors();
  const { data, error, loading, reload } = useAsync('admin-seasons', loadSeasons);
  const [form, setForm] = useState({ name: '', tagline: '', starts: '', ends: '', color: '#C2410C' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function togglePublished(s: Season) {
    await supabase.from('seasons').update({ is_published: !s.is_published }).eq('id', s.id);
    reload();
  }

  async function create() {
    const starts = new Date(form.starts);
    const ends = new Date(form.ends);
    if (!form.name || isNaN(+starts) || isNaN(+ends) || ends <= starts) {
      setFormError('Enter a name and valid dates (YYYY-MM-DD), with the end after the start.');
      return;
    }
    setSaving(true);
    setFormError(null);
    const { error: err } = await supabase.from('seasons').insert({
      name: form.name,
      slug: slugify(form.name),
      tagline: form.tagline || null,
      accent_color: form.color,
      starts_at: starts.toISOString(),
      ends_at: ends.toISOString(),
    });
    setSaving(false);
    if (err) setFormError(err.message);
    else {
      setForm({ name: '', tagline: '', starts: '', ends: '', color: '#C2410C' });
      reload();
    }
  }

  return (
    <Screen edges={[]}>
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorView error={error} onRetry={reload} /> : null}
      {data?.map((s) => (
        <Card key={s.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="heading" style={{ color: s.accent_color }}>
              {s.name}
            </T>
            <Row>
              <T variant="small">{s.is_published ? 'Published' : 'Draft'}</T>
              <Switch value={s.is_published} onValueChange={() => togglePublished(s)} />
            </Row>
          </Row>
          <T variant="small">
            {formatDate(s.starts_at)} to {formatDate(s.ends_at)}
          </T>
        </Card>
      ))}

      <T variant="heading">New season</T>
      <Field label="Name" value={form.name} onChangeText={(name) => setForm({ ...form, name })} placeholder="Holi 2027" />
      <Field label="Tagline" value={form.tagline} onChangeText={(tagline) => setForm({ ...form, tagline })} />
      <Row>
        <Field label="Starts (YYYY-MM-DD)" value={form.starts} onChangeText={(starts) => setForm({ ...form, starts })} style={{ flex: 1 }} />
        <Field label="Ends (YYYY-MM-DD)" value={form.ends} onChangeText={(ends) => setForm({ ...form, ends })} style={{ flex: 1 }} />
      </Row>
      <Field label="Accent colour" value={form.color} onChangeText={(color) => setForm({ ...form, color })} autoCapitalize="none" />
      {formError ? <T style={{ color: c.danger }}>{formError}</T> : null}
      <Button title="Create season (as draft)" loading={saving} onPress={create} />
    </Screen>
  );
}
