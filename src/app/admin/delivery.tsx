import { useState } from 'react';
import { Switch, View } from 'react-native';

import { Button, Card, ErrorView, Field, Loading, Row, Screen, T, useColors } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { toError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { useAsync } from '@/lib/use-async';

type Zone = { prefix: string; label: string; days_min: number; days_max: number; is_serviceable: boolean };

const EMPTY = { prefix: '', label: '', min: '', max: '', serviceable: true };

export default function AdminDelivery() {
  const c = useColors();
  const { data, error, loading, reload } = useAsync('admin-zones', async () => {
    const { data: rows, error: err } = await supabase.from('delivery_zones').select('*');
    if (err) throw err;
    // Most specific first, the catch-all last.
    return (rows as Zone[]).sort((a, b) => b.prefix.length - a.prefix.length || a.prefix.localeCompare(b.prefix));
  });
  const [f, setF] = useState(EMPTY);
  /** Prefix of the zone being edited, or null when adding a new one. */
  const [editing, setEditing] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function save() {
    const min = parseInt(f.min || '0', 10);
    const max = parseInt(f.max || f.min || '0', 10);
    const isDefault = editing === '';
    if (!isDefault && !/^\d{1,6}$/.test(f.prefix)) return setFormError('PIN prefix: 1 to 6 digits, e.g. 411 for Pune.');
    if (!f.label.trim()) return setFormError('Give the zone a name.');
    if (f.serviceable && !(max >= min && min >= 0)) return setFormError('Days: the second number must be at least the first.');
    if (editing !== f.prefix && data?.some((z) => z.prefix === f.prefix)) {
      return setFormError(`There is already a zone for PIN ${f.prefix}…. Edit that one instead.`);
    }
    const row = {
      prefix: isDefault ? '' : f.prefix,
      label: f.label.trim(),
      days_min: f.serviceable ? min : 0,
      days_max: f.serviceable ? max : 0,
      is_serviceable: f.serviceable,
    };
    setSaving(true);
    setFormError(null);
    const { error: err } =
      editing === null
        ? await supabase.from('delivery_zones').insert(row)
        : await supabase.from('delivery_zones').update(row).eq('prefix', editing);
    setSaving(false);
    if (err) setFormError(toError(err).message);
    else {
      cancelEdit();
      reload();
    }
  }

  function edit(z: Zone) {
    setEditing(z.prefix);
    setFormError(null);
    setF({ prefix: z.prefix, label: z.label, min: String(z.days_min), max: String(z.days_max), serviceable: z.is_serviceable });
  }

  function cancelEdit() {
    setEditing(null);
    setF(EMPTY);
    setFormError(null);
  }

  async function remove(z: Zone) {
    if (!(await confirm(`Delete ${z.label}?`, 'PIN codes in it will use the next broader zone.', 'Delete'))) return;
    setListError(null);
    const { error: err } = await supabase.from('delivery_zones').delete().eq('prefix', z.prefix);
    if (err) setListError(toError(err).message);
    if (editing === z.prefix) cancelEdit();
    reload();
  }

  return (
    <Screen edges={[]}>
      <T variant="small">
        The most specific zone wins: 411001 uses &quot;411&quot; before &quot;4&quot;, and anything unmatched uses the default
        zone.
      </T>
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorView error={error} onRetry={reload} /> : null}
      {listError ? <T style={{ color: c.danger }}>{listError}</T> : null}
      {data?.map((z) => (
        <Card key={z.prefix || 'default'} style={editing === z.prefix ? { borderWidth: 1.5, borderColor: c.tint } : undefined}>
          <View>
            <T style={{ fontWeight: '700' }}>
              {z.label} · {z.prefix ? `PIN ${z.prefix}…` : 'default'}
            </T>
            <T variant="small" style={{ color: z.is_serviceable ? c.textSecondary : c.danger }}>
              {z.is_serviceable
                ? z.days_min === z.days_max
                  ? `${z.days_max} days`
                  : `${z.days_min}–${z.days_max} days`
                : 'Not delivered'}
            </T>
          </View>
          <Row>
            <View style={{ flex: 1 }}>
              <Button title="Edit" variant="secondary" onPress={() => edit(z)} />
            </View>
            {z.prefix ? (
              <View style={{ flex: 1 }}>
                <Button title="Delete" variant="secondary" onPress={() => remove(z)} />
              </View>
            ) : null}
          </Row>
        </Card>
      ))}

      <T variant="heading">
        {editing === null ? 'Add a zone' : editing === '' ? 'Edit the default zone' : `Edit PIN ${editing}…`}
      </T>
      <Row>
        {editing !== '' ? (
          <View style={{ flex: 1 }}>
            <Field
              label="PIN starts with"
              value={f.prefix}
              onChangeText={(prefix) => setF({ ...f, prefix: prefix.replace(/\D/g, '').slice(0, 6) })}
              keyboardType="number-pad"
              placeholder="411"
            />
          </View>
        ) : null}
        <View style={{ flex: 2 }}>
          <Field label="Name" value={f.label} onChangeText={(label) => setF({ ...f, label })} placeholder="Pune city" />
        </View>
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <T>We deliver here</T>
        <Switch value={f.serviceable} onValueChange={(serviceable) => setF({ ...f, serviceable })} />
      </Row>
      {f.serviceable ? (
        <Row>
          <Field label="Fastest (days)" value={f.min} onChangeText={(min) => setF({ ...f, min })} keyboardType="number-pad" style={{ flex: 1 }} />
          <Field label="Slowest (days)" value={f.max} onChangeText={(max) => setF({ ...f, max })} keyboardType="number-pad" style={{ flex: 1 }} />
        </Row>
      ) : null}
      {formError ? <T style={{ color: c.danger }}>{formError}</T> : null}
      <Button title={editing === null ? 'Add zone' : 'Save changes'} loading={saving} onPress={save} />
      {editing !== null ? <Button title="Cancel editing" variant="secondary" onPress={cancelEdit} /> : null}
    </Screen>
  );
}
