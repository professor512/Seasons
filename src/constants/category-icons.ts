import type { ComponentProps } from 'react';

import type { Icon } from '@/components/icon';

type IconProps = ComponentProps<typeof Icon>;

/**
 * Icons a category can use. The database stores the key (categories.icon),
 * so admins pick from this list instead of typing symbol names.
 */
export const CategoryIcons = {
  food: { label: 'Food', ios: 'fork.knife', android: 'restaurant' },
  decor: { label: 'Decor', ios: 'lightbulb', android: 'lightbulb' },
  electronics: { label: 'Electronics', ios: 'headphones', android: 'headphones' },
  clothing: { label: 'Clothing', ios: 'tshirt', android: 'checkroom' },
  gifts: { label: 'Gifts', ios: 'gift', android: 'redeem' },
  puja: { label: 'Puja', ios: 'flame', android: 'local_fire_department' },
  toys: { label: 'Toys', ios: 'gamecontroller', android: 'toys' },
  home: { label: 'Home', ios: 'house', android: 'home' },
  beauty: { label: 'Beauty', ios: 'sparkles', android: 'spa' },
  books: { label: 'Books', ios: 'book', android: 'menu_book' },
  sports: { label: 'Sports', ios: 'figure.run', android: 'sports_cricket' },
  other: { label: 'Other', ios: 'square.grid.2x2', android: 'category' },
} satisfies Record<string, { label: string; ios: IconProps['ios']; android: IconProps['android'] }>;

export type CategoryIconKey = keyof typeof CategoryIcons;

export function categoryIcon(key: string | null | undefined) {
  return CategoryIcons[(key ?? 'other') as CategoryIconKey] ?? CategoryIcons.other;
}
