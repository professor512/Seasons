import { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';

import { Button, Card, ErrorView, Field, Loading, Row, Screen, T, useColors } from '@/components/ui';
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
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function save() {
    const min = parseInt(f.min || '0', 10);
    const max = parseInt(f.max || f.min || '0', 10);
    if (!/^\d{1,6}$/.test(f.prefix)) return setFormError('PIN prefix: 1 to 6 digits, e.g. 411 for Pune.');
    if (!f.label.trim()) return setFormError('Give the zone a name.');
    if (f.serviceable && !(max >= min && min >= 0)) return setFormError('Days: the second number must be at least the first.');
    setSaving(true);
    setFormError(null);
    const { error: err } = await supabase.from('delivery_zones').upsert({
      prefix: f.prefix,
      label: f.label.trim(),
      days_min: f.serviceable ? min : 0,
      days_max: f.serviceable ? max : 0,
      is_serviceable: f.serviceable,
    });
    setSaving(false);
    if (err) setFormError(toError(err).message);
    else {
      setF(EMPTY);
      reload();
    }
  }

  function edit(z: Zone) {
    setF({ prefix: z.prefix, label: z.label, min: String(z.days_min), max: String(z.days_max), serviceable: z.is_serviceable });
  }

  function remove(z: Zone) {
    Alert.alert(`Delete ${z.label}?`, 'PIN codes in it will use the next broader zone.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('delivery_zones').delete().eq('prefix', z.prefix);
          reload();
        },
      },
    ]);
  }

  return (
    <Screen edges={[]}>
      <T variant="small">
        The most specific zone wins: 411001 uses &quot;411&quot; before &quot;4&quot;, and anything unmatched uses the default
        zone.
      </T>
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorView error={error} onRetry={reload} /> : null}
      {data?.map((z) => (
        <Card key={z.prefix || 'default'}>
          <Pressable onPress={() => edit(z)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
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
              {z.prefix ? (
                <Pressable onPress={() => remove(z)} hitSlop={8}>
                  <T style={{ color: c.danger, fontWeight: '600' }}>Delete</T>
                </Pressable>
              ) : null}
            </Row>
          </Pressable>
        </Card>
      ))}

      <T variant="heading">Add or edit a zone</T>
      <T variant="small">Tap a zone above to edit it. Saving a prefix that exists updates it.</T>
      <Row>
        <Field
          label="PIN starts with"
          value={f.prefix}
          onChangeText={(prefix) => setF({ ...f, prefix: prefix.replace(/\D/g, '').slice(0, 6) })}
          keyboardType="number-pad"
          placeholder="411"
          style={{ flex: 1 }}
        />
        <Field label="Name" value={f.label} onChangeText={(label) => setF({ ...f, label })} placeholder="Pune city" style={{ flex: 2 }} />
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
      <Button title="Save zone" loading={saving} onPress={save} />
    </Screen>
  );
}
