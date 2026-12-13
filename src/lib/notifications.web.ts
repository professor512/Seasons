// Push notifications are mobile only.
export async function configureNotifications() {}
export async function registerForPush(_: { ask: boolean }): Promise<boolean> {
  return false;
}
export async function unregisterPush() {}
export function useLastNotificationResponse(): null {
  return null;
}
