import { router } from 'expo-router';
import { Alert, Linking, Platform } from 'react-native';

import { Button, Card, Screen, T } from '@/components/ui';
import { registerForPush } from '@/lib/notifications';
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
      <Button title="My wishlist" variant="secondary" onPress={() => router.push('/wishlist')} />
      {Platform.OS !== 'web' ? (
        <Button title="Order notifications" variant="secondary" onPress={turnOnNotifications} />
      ) : null}
      {profile?.is_admin ? (
        <Button title="Store admin" variant="secondary" onPress={() => router.push('/admin')} />
      ) : null}
      <Button title="Sign out" variant="danger" onPress={signOut} />
    </Screen>
  );
}

async function turnOnNotifications() {
  try {
    if (await registerForPush({ ask: true })) {
      Alert.alert('Notifications are on', "We'll let you know when your orders are packed, shipped and delivered.");
    } else {
      Alert.alert('Notifications are off', 'Allow notifications for Seasons in your phone settings to get order updates.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open settings', onPress: () => Linking.openSettings() },
      ]);
    }
  } catch (e) {
    Alert.alert('Could not turn on notifications', e instanceof Error ? e.message : String(e));
  }
}
