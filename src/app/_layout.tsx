import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

import { PushRegistration } from '@/components/push-registration';
import { AuthProvider } from '@/providers/auth';
import { CartProvider } from '@/providers/cart';
import { WishlistProvider } from '@/providers/wishlist';

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <PushRegistration />
        <CartProvider>
          <WishlistProvider>
            <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="season/[slug]" options={{ title: '' }} />
              <Stack.Screen name="category/[slug]" options={{ title: '' }} />
              <Stack.Screen name="product/[id]" options={{ title: '' }} />
              <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
              <Stack.Screen name="sign-in" options={{ title: 'Sign in', presentation: 'modal' }} />
              <Stack.Screen name="wishlist" options={{ title: 'Wishlist' }} />
              <Stack.Screen name="orders/index" options={{ title: 'My orders' }} />
              <Stack.Screen name="orders/[id]" options={{ title: 'Order' }} />
              <Stack.Screen name="admin" options={{ headerShown: false }} />
            </Stack>
          </WishlistProvider>
        </CartProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
