import { useState } from 'react';
import { Switch, View } from 'react-native';

import { PickPills } from '@/components/pick-pills';
import { Button, Card, ErrorView, Field, Loading, Row, Screen, T, useColors } from '@/components/ui';
import { couponSummary } from '@/lib/coupons';
import { formatDate } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Coupon } from '@/lib/types';
import { useAsync } from '@/lib/use-async';

async function loadCoupons() {
  const [coupons, used] = await Promise.all([
    supabase.from('coupons').select('*').order('created_at', { ascending: false }),
    supabase.from('orders').select('coupon_code').not('coupon_code', 'is', null).not('status', 'in', '(cancelled,refunded)'),
  ]);
  if (coupons.error) throw coupons.error;
  const counts: Record<string, number> = {};
  for (const r of used.data ?? []) counts[r.coupon_code as string] = (counts[r.coupon_code as string] ?? 0) + 1;
  return { coupons: coupons.data as Coupon[], counts };
}

const KINDS = [
  { id: 'percent', name: '% off' },
  { id: 'flat', name: '₹ off' },
];
const EMPTY = { code: '', description: '', kind: 'percent', value: '', min: '', max: '', ends: '', limit: '', perUser: '1' };
const toPaise = (s: string) => Math.round(parseFloat(s) * 100);

export default function AdminCoupons() {
  const c = useColors();
  const { data, error, loading, reload } = useAsync('admin-coupons', loadCoupons);
  const [f, setF] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function toggle(cp: Coupon) {
    await supabase.from('coupons').update({ is_active: !cp.is_active }).eq('code', cp.code);
    reload();
  }

  async function create() {
    const code = f.code.trim().toUpperCase();
    const value = f.kind === 'percent' ? parseInt(f.value, 10) : toPaise(f.value);
    const ends = f.ends ? new Date(`${f.ends}T23:59:59+05:30`) : null;
    if (!/^[A-Z0-9_-]{3,20}$/.test(code)) return setFormError('Code: 3 to 20 letters or numbers, no spaces.');
    if (!(value > 0) || (f.kind === 'percent' && value > 90)) return setFormError('Enter a discount (1 to 90 for %).');
    if (ends && isNaN(+ends)) return setFormError('End date must be YYYY-MM-DD.');
    setSaving(true);
    setFormError(null);
    const { error: err } = await supabase.from('coupons').insert({
      code,
      description: f.description.trim() || null,
      kind: f.kind,
      value,
      min_order_paise: f.min ? toPaise(f.min) : 0,
      max_discount_paise: f.kind === 'percent' && f.max ? toPaise(f.max) : null,
      ends_at: ends?.toISOString() ?? null,
      usage_limit: f.limit ? parseInt(f.limit, 10) : null,
      per_user_limit: parseInt(f.perUser, 10) || 1,
    });
    setSaving(false);
    if (err) setFormError(err.code === '23505' ? 'That code already exists.' : err.message);
    else {
      setF(EMPTY);
      reload();
    }
  }

  return (
    <Screen edges={[]}>
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorView error={error} onRetry={reload} /> : null}
      {data?.coupons.map((cp) => {
        const expired = cp.ends_at && new Date(cp.ends_at) < new Date();
        return (
          <Card key={cp.code}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '700', letterSpacing: 1 }}>{cp.code}</T>
                <T variant="small">{couponSummary(cp)}</T>
                <T variant="small">
                  Used {data.counts[cp.code] ?? 0}
                  {cp.usage_limit ? ` of ${cp.usage_limit}` : ''} · {cp.per_user_limit} per customer
                  {cp.ends_at ? ` · ${expired ? 'ended' : 'ends'} ${formatDate(cp.ends_at)}` : ''}
                </T>
              </View>
              <Switch value={cp.is_active} onValueChange={() => toggle(cp)} />
            </Row>
          </Card>
        );
      })}
      {data?.coupons.length === 0 ? <T variant="muted">No coupons yet.</T> : null}

      <T variant="heading">New coupon</T>
      <Field label="Code" value={f.code} onChangeText={(code) => setF({ ...f, code: code.toUpperCase() })} autoCapitalize="characters" placeholder="DIWALI10" />
      <Field label="Shown to customers (optional)" value={f.description} onChangeText={(description) => setF({ ...f, description })} placeholder="10% off for Diwali" />
      <PickPills label="Type" options={KINDS} value={f.kind} onChange={(kind) => setF({ ...f, kind: kind ?? 'percent' })} />
      <Row>
        <Field
          label={f.kind === 'percent' ? 'Percent off' : 'Amount off ₹'}
          value={f.value}
          onChangeText={(value) => setF({ ...f, value })}
          keyboardType="decimal-pad"
          style={{ flex: 1 }}
        />
        <Field label="Min order ₹" value={f.min} onChangeText={(min) => setF({ ...f, min })} keyboardType="decimal-pad" style={{ flex: 1 }} />
      </Row>
      {f.kind === 'percent' ? (
        <Field label="Max discount ₹ (optional)" value={f.max} onChangeText={(max) => setF({ ...f, max })} keyboardType="decimal-pad" />
      ) : null}
      <Field label="Last day (YYYY-MM-DD, optional)" value={f.ends} onChangeText={(ends) => setF({ ...f, ends })} />
      <Row>
        <Field label="Total uses (optional)" value={f.limit} onChangeText={(limit) => setF({ ...f, limit })} keyboardType="number-pad" style={{ flex: 1 }} />
        <Field label="Uses per customer" value={f.perUser} onChangeText={(perUser) => setF({ ...f, perUser })} keyboardType="number-pad" style={{ flex: 1 }} />
      </Row>
      {f.value ? (
        <T variant="small">
          Customers see:{' '}
          {couponSummary({
            kind: f.kind as Coupon['kind'],
            value: f.kind === 'percent' ? parseInt(f.value, 10) || 0 : toPaise(f.value) || 0,
            max_discount_paise: f.max ? toPaise(f.max) : null,
            min_order_paise: f.min ? toPaise(f.min) : 0,
          })}
        </T>
      ) : null}
      {formError ? <T style={{ color: c.danger }}>{formError}</T> : null}
      <Button title="Create coupon" loading={saving} onPress={create} />
    </Screen>
  );
}
