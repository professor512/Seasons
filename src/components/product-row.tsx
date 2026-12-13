import { ScrollView, View } from 'react-native';

import { ProductCard } from '@/components/product-card';
import { SectionHeader } from '@/components/section-header';
import type { Product } from '@/lib/types';

/** Horizontally scrolling shelf of products with a section title. */
export function ProductRow({
  title,
  subtitle,
  products,
  onSeeAll,
}: {
  title: string;
  subtitle?: string;
  products: Product[];
  onSeeAll?: () => void;
}) {
  if (products.length === 0) return null;
  return (
    <View style={{ gap: 12 }}>
      <SectionHeader title={title} subtitle={subtitle} onSeeAll={onSeeAll} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
        {products.map((p) => (
          <ProductCard key={p.id} product={p} width={150} />
        ))}
      </ScrollView>
    </View>
  );
}
