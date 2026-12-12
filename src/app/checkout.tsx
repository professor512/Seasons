import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Button, Card, Field, Row, Screen, T, useColors } from '@/components/ui';
import { estimateShipping, formatPaise } from '@/lib/format';
import { CheckoutCancelled, payForCart } from '@/lib/payments';
import type { Address } from '@/lib/types';
import { useAuth } from '@/providers/auth';
import { useCart } from '@/providers/cart';
import { toError } from '@/lib/errors';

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
  const { lines, subtotalPaise, clear } = useCart();
  const [address, setAddress] = useState<Address>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shipping = estimateShipping(subtotalPaise);

  const set = (k: keyof Address) => (v: string) => setAddress((a) => ({ ...a, [k]: v }));

  async function pay() {
    const problem = validate(address);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const orderId = await payForCart(
        lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity })),
        address,
        { email: session?.user.email, contact: address.phone, name: address.name },
      );
      clear();
      router.replace({ pathname: '/orders/[id]', params: { id: orderId } });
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
      <Field label="Full name" value={address.name} onChangeText={set('name')} autoComplete="name" />
      <Field
        label="Mobile number"
        value={address.phone}
        onChangeText={set('phone')}
        keyboardType="phone-pad"
        maxLength={10}
        autoComplete="tel"
      />
      <Field label="House, building, street" value={address.line1} onChangeText={set('line1')} />
      <Field label="Area, landmark (optional)" value={address.line2} onChangeText={set('line2')} />
      <Row>
        <Field label="City" value={address.city} onChangeText={set('city')} style={{ flex: 1 }} />
        <Field label="PIN code" value={address.pincode} onChangeText={set('pincode')} keyboardType="number-pad" maxLength={6} />
      </Row>
      <Field label="State" value={address.state} onChangeText={set('state')} />

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="muted">Items ({lines.length})</T>
          <T>{formatPaise(subtotalPaise)}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="muted">Shipping</T>
          <T>{shipping === 0 ? 'Free' : formatPaise(shipping)}</T>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="heading">To pay</T>
          <T variant="heading">{formatPaise(subtotalPaise + shipping)}</T>
        </Row>
      </Card>

      {error ? <T style={{ color: c.danger }}>{error}</T> : null}
      <Button title="Pay with Razorpay" loading={busy} disabled={lines.length === 0} onPress={pay} />
      <T variant="small">UPI, cards, netbanking and wallets accepted.</T>
    </Screen>
  );
}
