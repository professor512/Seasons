import { router } from 'expo-router';
import { useEffect } from 'react';

import { registerForPush, useLastNotificationResponse } from '@/lib/notifications';
import { useAuth } from '@/providers/auth';

/** Keeps this device's push token current and opens the order, product or season when a notification is tapped. */
export function PushRegistration() {
  const { session } = useAuth();
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    registerForPush({ ask: false }).catch((e) => console.warn('Push registration failed', e));
  }, [userId]);

  const response = useLastNotificationResponse();
  const data = response?.notification.request.content.data;
  const orderId = data?.orderId;
  const productId = data?.productId;
  const seasonSlug = data?.seasonSlug;
  useEffect(() => {
    if (typeof orderId === 'string') router.push({ pathname: '/orders/[id]', params: { id: orderId } });
    else if (typeof productId === 'string') router.push({ pathname: '/product/[id]', params: { id: productId } });
    else if (typeof seasonSlug === 'string') router.push({ pathname: '/season/[slug]', params: { slug: seasonSlug } });
  }, [orderId, productId, seasonSlug]);

  return null;
}
