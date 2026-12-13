import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';

type Names = ComponentProps<typeof SymbolView>['name'];

/** One icon for both platforms: an SF Symbol on iOS, a Material Symbol on Android and web. */
export function Icon({
  ios,
  android,
  size = 22,
  color,
  style,
}: {
  ios: Extract<Names, { ios?: unknown }>['ios'];
  android: Extract<Names, { android?: unknown }>['android'];
  size?: number;
  color?: ColorValue;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <SymbolView
      name={{ ios, android, web: android }}
      size={size}
      tintColor={color}
      style={style}
      resizeMode="scaleAspectFit"
    />
  );
}
