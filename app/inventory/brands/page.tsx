'use client';

import { NamedCatalogPage } from '@/components/catalog/named-catalog-page';
import { brandsApi } from '@/lib/resources';

export default function BrandsPage() {
  return (
    <NamedCatalogPage
      title="Brands"
      description="Manufacturer or brand names used on the product catalog."
      queryKey="brands"
      permission="products.manage"
      api={brandsApi}
    />
  );
}
