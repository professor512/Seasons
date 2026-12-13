import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { T, useColors } from '@/components/ui';
import { checkPincode, etaText, isPincode, loadSavedPincode, savePincode, type PincodeCheck } from '@/lib/delivery';

type Result = { pincode: string; check: PincodeCheck; at: number };

/** "Deliver to 411001 · Delivery by Tue, 17 Dec". Remembers the last PIN on this phone. */
export function DeliveryCheck() {
  const c = useColors();
  const [input, setInput] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  async function run(pincode: string) {
    if (!isPincode(pincode)) {
      setResult({ pincode, check: { valid: false }, at: Date.now() });
      return;
    }
    setBusy(true);
    try {
      const check = await checkPincode(pincode);
      setResult({ pincode, check, at: Date.now() });
      setEditing(false);
      if (check.valid) savePincode(pincode).catch(() => {});
    } catch {
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  // Check the remembered PIN once when the screen opens.
  useEffect(() => {
    let active = true;
    loadSavedPincode().then((saved) => {
      if (!active || !isPincode(saved)) return;
      checkPincode(saved)
        .then((check) => active && setResult({ pincode: saved, check, at: Date.now() }))
        .catch(() => {});
    });
    return () => {
      active = false;
    };
  }, []);

  const ok = result?.check.valid && result.check.serviceable;
  const showInput = editing || !result || !result.check.valid;

  return (
    <View style={{ gap: 8 }}>
      {showInput ? (
        <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: c.border, borderRadius: 10, overflow: 'hidden' }}>
          <TextInput
            value={input}
            onChangeText={(t) => setInput(t.replace(/\D/g, '').slice(0, 6))}
            placeholder="Enter delivery PIN code"
            placeholderTextColor={c.textSecondary}
            keyboardType="number-pad"
            maxLength={6}
            onSubmitEditing={() => run(input)}
            style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 10, color: c.text, fontSize: 15 }}
          />
          <Pressable onPress={() => run(input)} disabled={busy || input.length !== 6} style={{ paddingHorizontal: 16, justifyContent: 'center' }}>
            <T style={{ color: input.length === 6 ? c.tint : c.textSecondary, fontWeight: '700' }}>{busy ? '…' : 'Check'}</T>
          </Pressable>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon ios="location" android="location_on" size={18} color={c.text} />
          <T style={{ flex: 1 }}>
            Deliver to <T style={{ fontWeight: '700' }}>{result!.pincode}</T>
          </T>
          <Pressable
            onPress={() => {
              setInput(result!.pincode);
              setEditing(true);
            }}
            hitSlop={8}>
            <T style={{ color: c.tint, fontWeight: '700' }}>Change</T>
          </Pressable>
        </View>
      )}
      {result ? (
        <T style={{ fontWeight: '600', color: ok ? c.success : c.danger }}>{etaText(result.check, result.at)}</T>
      ) : null}
    </View>
  );
}
