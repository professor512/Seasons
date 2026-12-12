import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Field, Screen, T, useColors } from '@/components/ui';
import { useAuth } from '@/providers/auth';
import { toError } from '@/lib/errors';

export default function SignInScreen() {
  const c = useColors();
  const { sendCode, verifyCode } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(toError(e).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen edges={[]}>
      {step === 'email' ? (
        <>
          <T variant="muted">We&apos;ll email you a sign-in code. No password needed.</T>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            placeholder="you@example.com"
          />
          <Button
            title="Send code"
            loading={busy}
            disabled={!email.includes('@')}
            onPress={() => run(async () => {
              await sendCode(email.trim());
              setStep('code');
            })}
          />
        </>
      ) : (
        <>
          <T variant="muted">Enter the code we sent to {email}.</T>
          <Field
            label="Code"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            maxLength={8}
          />
          <Button
            title="Sign in"
            loading={busy}
            disabled={!/^\d{6,8}$/.test(code)}
            onPress={() => run(async () => {
              await verifyCode(email.trim(), code.trim());
              router.back();
            })}
          />
          <Button title="Use a different email" variant="secondary" onPress={() => setStep('email')} />
        </>
      )}
      {error ? <T style={{ color: c.danger }}>{error}</T> : null}
    </Screen>
  );
}
