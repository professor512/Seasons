import { router } from 'expo-router';

import { Button, Card, Screen, T } from '@/components/ui';
import { useAuth } from '@/providers/auth';

export default function AccountScreen() {
  const { session, profile, signOut } = useAuth();

  if (!session) {
    return (
      <Screen>
        <T variant="title">Account</T>
        <T variant="muted">Sign in to see your orders and check out faster.</T>
        <Button title="Sign in" onPress={() => router.push('/sign-in')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <T variant="title">Account</T>
      <Card>
        <T variant="small">Signed in as</T>
        <T style={{ fontWeight: '600' }}>{session.user.email}</T>
      </Card>
      <Button title="My orders" variant="secondary" onPress={() => router.push('/orders')} />
      {profile?.is_admin ? (
        <Button title="Store admin" variant="secondary" onPress={() => router.push('/admin')} />
      ) : null}
      <Button title="Sign out" variant="danger" onPress={signOut} />
    </Screen>
  );
}
