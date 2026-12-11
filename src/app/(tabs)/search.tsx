import { useEffect, useState } from 'react';

import { ProductGrid } from '@/components/product-card';
import { Empty, Field, Loading, Screen, T } from '@/components/ui';
import { searchProducts } from '@/lib/catalog';
import type { Product } from '@/lib/types';

export default function SearchScreen() {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<{ q: string; items: Product[] } | null>(null);
  const q = query.trim();
  const active = q.length >= 2;

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const t = setTimeout(() => {
      searchProducts(q)
        .then((items) => !cancelled && setResult({ q, items }))
        .catch(() => !cancelled && setResult({ q, items: [] }));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q, active]);

  const results = active && result?.q === q ? result.items : null;
  const loading = active && !results;

  return (
    <Screen>
      <T variant="title">Search</T>
      <Field
        label="Find seasonal goods"
        placeholder="Lights, kites, sweets..."
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        returnKeyType="search"
      />
      {loading ? <Loading /> : null}
      {results?.length === 0 ? <Empty title="No matches in season right now" /> : null}
      {results && results.length > 0 ? <ProductGrid products={results} /> : null}
    </Screen>
  );
}
