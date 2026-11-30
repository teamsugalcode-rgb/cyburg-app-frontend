'use client';

import { NamedCatalogPage } from '@/components/catalog/named-catalog-page';
import { categoriesApi } from '@/lib/resources';

export default function CategoriesPage() {
  return (
    <NamedCatalogPage
      title="Categories"
      description="Group products (tools, PPE, consumables, equipment)."
      queryKey="categories"
      permission="products.manage"
      api={categoriesApi}
    />
  );
}
