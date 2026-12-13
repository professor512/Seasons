import { Redirect, Stack } from 'expo-router';

import { Loading } from '@/components/ui';
import { useAuth } from '@/providers/auth';

// The real protection is row level security in the database; this guard just
// keeps non-admins out of screens that would show them nothing.
export default function AdminLayout() {
  const { session, profile, loading } = useAuth();
  if (loading || (session && !profile)) return <Loading />;
  if (!profile?.is_admin) return <Redirect href="/" />;

  return (
    <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{ title: 'Store admin' }} />
      <Stack.Screen name="seasons" options={{ title: 'Seasons' }} />
      <Stack.Screen name="products" options={{ title: 'Products' }} />
      <Stack.Screen name="product-new" options={{ title: 'New product' }} />
      <Stack.Screen name="product/[id]" options={{ title: 'Edit product' }} />
      <Stack.Screen name="categories" options={{ title: 'Categories' }} />
      <Stack.Screen name="coupons" options={{ title: 'Coupons' }} />
      <Stack.Screen name="sales" options={{ title: 'Sales' }} />
      <Stack.Screen name="requests" options={{ title: 'Cancel & return requests' }} />
      <Stack.Screen name="feedback" options={{ title: 'Reviews & questions' }} />
      <Stack.Screen name="delivery" options={{ title: 'Delivery areas' }} />
      <Stack.Screen name="orders" options={{ title: 'Orders' }} />
      <Stack.Screen name="low-stock" options={{ title: 'Low stock' }} />
      <Stack.Screen name="customers" options={{ title: 'Customers' }} />
      <Stack.Screen name="import" options={{ title: 'Bulk upload' }} />
    </Stack>
  );
}
