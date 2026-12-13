import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { supabase } from './supabase';

let configured = false;
let currentToken: string | null = null;

/** Show order updates even while the app is open, and set up the Android channel. */
export async function configureNotifications() {
  if (configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('orders', {
      name: 'Order updates',
      importance: AndroidImportance.HIGH,
    });
  }
}

/**
 * Saves this device's push token for the signed-in user. With ask=false it only
 * refreshes the token when permission was already given, so it never pops a
 * prompt on app start. Returns whether notifications are on.
 */
export async function registerForPush({ ask }: { ask: boolean }): Promise<boolean> {
  if (!Device.isDevice) return false;
  await configureNotifications();

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && ask) ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return false;

  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) {
    console.warn('Push notifications need an EAS project id. Run `npx eas init` once.');
    return false;
  }
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.rpc('register_push_token', { p_token: token, p_platform: Platform.OS });
  if (error) throw error;
  currentToken = token;
  return true;
}

/** Call before signing out so the next account on this phone doesn't get these alerts. */
export async function unregisterPush() {
  if (!currentToken) return;
  await supabase.rpc('unregister_push_token', { p_token: currentToken });
  currentToken = null;
}

export const useLastNotificationResponse = Notifications.useLastNotificationResponse;
