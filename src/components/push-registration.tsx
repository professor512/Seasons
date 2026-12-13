import { router } from 'expo-router';
import { useEffect } from 'react';

import { registerForPush, useLastNotificationResponse } from '@/lib/notifications';
import { useAuth } from '@/providers/auth';

/** Keeps this device's push token current and opens the order when a notification is tapped. */
export function PushRegistration() {
  const { session } = useAuth();
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    registerForPush({ ask: false }).catch((e) => console.warn('Push registration failed', e));
  }, [userId]);

  const response = useLastNotificationResponse();
  const orderId = response?.notification.request.content.data?.orderId;
  useEffect(() => {
    if (typeof orderId === 'string') router.push({ pathname: '/orders/[id]', params: { id: orderId } });
  }, [orderId]);

  return null;
}
