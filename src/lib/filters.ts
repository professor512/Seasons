import { discountPercent } from '@/components/price';

import { totalStock } from './catalog';
import { sortProducts, type SortKey } from './sort';
import type { Product } from './types';

export type PriceBand = 'any' | 'u500' | '500-1000' | '1000-2000' | 'o2000';
export type Filters = {
  query: string;
  categoryId: string | null;
  price: PriceBand;
  inStock: boolean;
  minDiscount: 0 | 10 | 25 | 50;
  minRating: 0 | 4;
  sort: SortKey;
};

export const DEFAULT_FILTERS: Filters = {
  query: '',
  categoryId: null,
  price: 'any',
  inStock: false,
  minDiscount: 0,
  minRating: 0,
  sort: 'popular',
};

export const PRICE_BANDS: { key: PriceBand; label: string }[] = [
  { key: 'any', label: 'Any price' },
  { key: 'u500', label: 'Under ₹500' },
  { key: '500-1000', label: '₹500–1,000' },
  { key: '1000-2000', label: '₹1,000–2,000' },
  { key: 'o2000', label: 'Over ₹2,000' },
];

const inBand = (paise: number, band: PriceBand) => {
  const r = paise / 100;
  switch (band) {
    case 'u500':
      return r < 500;
    case '500-1000':
      return r >= 500 && r <= 1000;
    case '1000-2000':
      return r > 1000 && r <= 2000;
    case 'o2000':
      return r > 2000;
    default:
      return true;
  }
};

/** How many filters (other than the search text and sort) are switched on. */
export function activeFilterCount(f: Filters): number {
  return [f.categoryId !== null, f.price !== 'any', f.inStock, f.minDiscount > 0, f.minRating > 0].filter(Boolean).length;
}

export function applyFilters(products: Product[], f: Filters): Product[] {
  const words = f.query.toLowerCase().split(/\s+/).filter(Boolean);
  const out = products.filter((p) => {
    const text = `${p.name} ${p.description ?? ''}`.toLowerCase();
    if (words.length && !words.every((w) => text.includes(w))) return false;
    if (f.categoryId && p.category_id !== f.categoryId) return false;
    if (!inBand(p.price_paise, f.price)) return false;
    if (f.inStock && totalStock(p) === 0) return false;
    if (f.minDiscount && discountPercent(p.price_paise, p.mrp_paise) < f.minDiscount) return false;
    if (f.minRating && (p.rating_avg ?? 0) < f.minRating) return false;
    return true;
  });
  return sortProducts(out, f.sort);
}
