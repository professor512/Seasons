import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';

import { Button, Card, Field, Row, Screen, T, useColors } from '@/components/ui';
import { previewCoupon, type AppliedCoupon } from '@/lib/coupons';
import { checkPincode, etaText, isPincode } from '@/lib/delivery';
import { addressSummary, fetchMyAddresses, saveAddress } from '@/lib/addresses';
import { toError } from '@/lib/errors';
import { estimateShipping, formatPaise } from '@/lib/format';
import { registerForPush } from '@/lib/notifications';
import { CheckoutCancelled, payForCart } from '@/lib/payments';
import type { Address } from '@/lib/types';
import { useAsync } from '@/lib/use-async';
import { useAuth } from '@/providers/auth';
import { useCart } from '@/providers/cart';

const EMPTY: Address = { name: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' };

function validate(a: Address): string | null {
  if (!a.name.trim()) return 'Enter the recipient name';
  if (!/^[6-9]\d{9}$/.test(a.phone)) return 'Enter a 10-digit mobile number';
  if (!a.line1.trim()) return 'Enter the address';
  if (!a.city.trim() || !a.state.trim()) return 'Enter city and state';
  if (!/^[1-9]\d{5}$/.test(a.pincode)) return 'Enter a valid 6-digit PIN code';
  return null;
}

export default function CheckoutScreen() {
  const c = useColors();
  const { session } = useAuth();
  const userId = session?.user.id;
  const { lines, subtotalPaise, clear } = useCart();
  const { data: saved = [] } = useAsync(`addresses:${userId}`, fetchMyAddresses);

  // null = not chosen yet: use the default saved address if there is one.
  const [choice, setChoice] = useState<string | null>(null);
  const [form, setForm] = useState<Address>(EMPTY);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shipping = estimateShipping(subtotalPaise);
  const [couponInput, setCouponInput] = useState('');
  const [applied, setApplied] = useState<AppliedCoupon | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  // A discount was worked out for a cart total; if the cart changed, it no longer applies.
  const coupon = applied && applied.subtotal === subtotalPaise ? applied : null;
  const discount = coupon?.discount_paise ?? 0;

  async function applyCoupon() {
    const code = couponInput.trim();
    if (!code) return;
    setChecking(true);
    setCouponError(null);
    try {
      setApplied(await previewCoupon(code, subtotalPaise));
    } catch (e) {
      setApplied(null);
      setCouponError(toError(e).message);
    } finally {
      setChecking(false);
    }
  }

  const selectedId = choice ?? saved[0]?.id ?? 'new';
  const selectedSaved = saved.find((a) => a.id === selectedId);
  const address: Address = selectedSaved ?? form;

  const pin = address.pincode;
  const { data: delivery } = useAsync(`delivery:${pin}`, async () =>
    isPincode(pin) ? { check: await checkPincode(pin), at: Date.now() } : null,
  );
  const undeliverable = !!delivery && delivery.check.valid && !delivery.check.serviceable;

  const set = (k: keyof Address) => (v: string) => setForm((a) => ({ ...a, [k]: v }));

  async function pay() {
    const problem = validate(address);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (!selectedSaved && remember && userId) {
        // Saving is a convenience: never block payment on it.
        await saveAddress(userId, address, saved).catch((e) => console.warn('Could not save address', e));
      }
      const orderId = await payForCart(
        lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity })),
        address,
        { email: session?.user.email, contact: address.phone, name: address.name },
        coupon?.code,
      );
      clear();
      router.replace({ pathname: '/orders/[id]', params: { id: orderId } });
      // Good moment to ask: they just ordered and will want shipping updates.
      registerForPush({ ask: true }).catch(() => {});
    } catch (e) {
      if (e instanceof CheckoutCancelled) {
        Alert.alert('Payment not completed', 'Your items are held for 30 minutes. You can try again.');
      } else {
        setError(toError(e).message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen edges={[]}>
      <T variant="heading">Delivery address</T>

      {saved.map((a) => (
        <AddressOption
          key={a.id}
          selected={selectedId === a.id}
          onPress={() => setChoice(a.id)}
          title={`${a.name} · ${a.phone}`}
          subtitle={addressSummary(a)}
        />
      ))}
      {saved.length > 0 ? (
        <AddressOption selected={selectedId === 'new'} onPress={() => setChoice('new')} title="Use a new address" />
      ) : null}

      {selectedId === 'new' ? (
        <View style={{ gap: 12 }}>
          <Field label="Full name" value={form.name} onChangeText={set('name')} autoComplete="name" />
          <Field
            label="Mobile number"
            value={form.phone}
            onChangeText={set('phone')}
            keyboardType="phone-pad"
            maxLength={10}
            autoComplete="tel"
          />
          <Field label="House, building, street" value={form.line1} onChangeText={set('line1')} />
          <Field label="Area, landmark (optional)" value={form.line2} onChangeText={set('line2')} />
          <Row>
            <Field label="City" value={form.city} onChangeText={set('city')} style={{ flex: 1 }} />
            <Field
              label="PIN code"
              value={form.pincode}
              onChangeText={set('pincode')}
              keyboardType="number-pad"
              maxLength={6}
            />
          </Row>
          <Field label="State" value={form.state} onChangeText={set('state')} />
          <Row style={{ justifyContent: 'space-between' }}>
            <T>Save this address for next time</T>
            <Switch value={remember} onValueChange={setRemember} />
          </Row>
        </View>
      ) : null}

      {delivery ? (
        <T style={{ fontWeight: '600', color: undeliverable ? c.danger : c.success }}>{etaText(delivery.check, delivery.at)}</T>
      ) : null}

      <T variant="heading">Coupon</T>
      {coupon ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '700', color: c.success }}>{coupon.code} applied</T>
              <T variant="small">{coupon.description ?? `You save ${formatPaise(discount)}`}</T>
            </View>
            <Pressable
              onPress={() => {
                setApplied(null);
                setCouponInput('');
              }}
              hitSlop={8}>
              <T style={{ color: c.danger, fontWeight: '600' }}>Remove</T>
            </Pressable>
          </Row>
        </Card>
      ) : (
        <Row style={{ alignItems: 'flex-end' }}>
          <Field
            label="Have a coupon code?"
            value={couponInput}
            onChangeText={(t) => setCouponInput(t.toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            style={{ flex: 1 }}
          />
          <Button title="Apply" variant="secondary" loading={checking} disabled={!couponInput.trim()} onPress={applyCoupon} />
        </Row>
      )}
      {couponError ? <T style={{ color: c.danger }}>{couponError}</T> : null}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="muted">Items ({lines.length})</T>
          <T>{formatPaise(subtotalPaise)}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="muted">Shipping</T>
          <T>{shipping === 0 ? 'Free' : formatPaise(shipping)}</T>
        </Row>
        {discount > 0 ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="muted">Coupon discount</T>
            <T style={{ color: c.success }}>− {formatPaise(discount)}</T>
          </Row>
        ) : null}
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="heading">To pay</T>
          <T variant="heading">{formatPaise(subtotalPaise - discount + shipping)}</T>
        </Row>
      </Card>

      {error ? <T style={{ color: c.danger }}>{error}</T> : null}
      <Button title="Pay with Razorpay" loading={busy} disabled={lines.length === 0 || undeliverable} onPress={pay} />
      <T variant="small">UPI, cards, netbanking and wallets accepted.</T>
    </Screen>
  );
}

function AddressOption({
  selected,
  onPress,
  title,
  subtitle,
}: {
  selected: boolean;
  onPress: () => void;
  title: string;
  subtitle?: string;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={{
        borderWidth: 1.5,
        borderColor: selected ? c.tint : c.border,
        borderRadius: 12,
        padding: 12,
        gap: 4,
      }}>
      <T style={{ fontWeight: '600', color: selected ? c.tint : c.text }}>{title}</T>
      {subtitle ? <T variant="small">{subtitle}</T> : null}
    </Pressable>
  );
}
