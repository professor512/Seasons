import { Platform, Pressable, Text, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/icon';
import { useColors } from '@/components/ui';
import { useWishlist } from '@/providers/wishlist';

const RED = '#E11D48';

/** Heart toggle shown on product photos. */
export function WishlistButton({ productId, size = 20, style }: { productId: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const { has, toggle } = useWishlist();
  const on = has(productId);
  return (
    <Pressable
      onPress={() => toggle(productId)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={on ? 'Remove from wishlist' : 'Add to wishlist'}
      accessibilityState={{ selected: on }}
      style={[
        {
          width: size + 16,
          height: size + 16,
          borderRadius: (size + 16) / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(255,255,255,0.92)',
        },
        style,
      ]}>
      {on && Platform.OS !== 'ios' ? (
        // Material Symbols only ships the outline heart, so the filled one is a text glyph.
        <Text style={{ color: RED, fontSize: size * 1.15, lineHeight: size * 1.3, includeFontPadding: false }}>{'\u2665\uFE0E'}</Text>
      ) : (
        <Icon ios={on ? 'heart.fill' : 'heart'} android="favorite" size={size} color={on ? RED : c.textSecondary} />
      )}
    </Pressable>
  );
}
