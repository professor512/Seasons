import { discountPercent } from '@/components/price';

import { totalStock } from './catalog';
import type { Product } from './types';

export type SortKey = 'popular' | 'low' | 'high' | 'discount' | 'rating';

export const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'popular', label: 'Recommended' },
  { key: 'discount', label: 'Best discount' },
  { key: 'rating', label: 'Top rated' },
  { key: 'low', label: 'Price: low to high' },
  { key: 'high', label: 'Price: high to low' },
];

/** Sorts a product list; in-stock items always come before sold-out ones. */
export function sortProducts(list: Product[], key: SortKey): Product[] {
  const inStockFirst = (a: Product, b: Product) => Number(totalStock(b) > 0) - Number(totalStock(a) > 0);
  const sorted = [...list];
  switch (key) {
    case 'low':
      return sorted.sort((a, b) => inStockFirst(a, b) || a.price_paise - b.price_paise);
    case 'high':
      return sorted.sort((a, b) => inStockFirst(a, b) || b.price_paise - a.price_paise);
    case 'discount':
      return sorted.sort(
        (a, b) =>
          inStockFirst(a, b) ||
          discountPercent(b.price_paise, b.mrp_paise) - discountPercent(a.price_paise, a.mrp_paise),
      );
    case 'rating':
      return sorted.sort(
        (a, b) => inStockFirst(a, b) || (b.rating_avg ?? 0) - (a.rating_avg ?? 0) || b.rating_count - a.rating_count,
      );
    default:
      return sorted.sort(inStockFirst);
  }
}
