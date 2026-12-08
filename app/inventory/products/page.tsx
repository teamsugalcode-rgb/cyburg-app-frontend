'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { Modal } from '@/components/ui/modal';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { Pagination } from '@/components/ui/pagination';
import { usePagedQuery } from '@/hooks/use-pagination';
import { brandsApi, categoriesApi, productsApi } from '@/lib/resources';
import { formatCurrency, formatNumber } from '@/lib/utils';
import type { Product } from '@/types';
import { PdfButton } from '@/components/ui/pdf-button';
import { exportInventoryPdf } from '@/lib/pdf-documents';

export default function ProductsPage() {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  const { rows: products, isLoading, pagination } = usePagedQuery({
    queryKey: ['products', search],
    queryFn: (paging) => productsApi.paged(paging, search || undefined),
    enabled: ready,
  });

  const createMutation = useMutation({
    mutationFn: productsApi.create,
    onSuccess: () => {
      toast.success('Product created');
      qc.invalidateQueries({ queryKey: ['products'] });
      setModalOpen(false);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to create product'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Product> }) => productsApi.update(id, data),
    onSuccess: () => {
      toast.success('Product updated');
      qc.invalidateQueries({ queryKey: ['products'] });
      setEditing(null);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to update product'),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => productsApi.remove(id),
    onSuccess: (result: { deactivated?: boolean }) => {
      toast.success(result?.deactivated ? 'Product deactivated (has transaction history)' : 'Product removed');
      qc.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to remove product'),
  });

  const handleRemove = (p: Product) => {
    if (!confirm(`Remove "${p.name}"?`)) return;
    removeMutation.mutate(p.id);
  };

  if (!ready) {
    return <AuthLoadingShell />;
  }

  return (
    <AppShell>
      <PageHeader
        title="Products"
        description="Master catalog of items tracked in inventory."
        refresh
        action={
          <div className="flex flex-wrap gap-2">
            <PdfButton label="Inventory PDF" onExport={async () => exportInventoryPdf(await productsApi.list())} />
            <button className="btn-accent" onClick={() => setModalOpen(true)}>
              <Plus size={16} /> New Product
            </button>
          </div>
        }
      />

      <div className="mb-4 relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          className="input pl-9"
          placeholder="Search by name, SKU, or barcode…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Name</th>
              <th>Brand / Model</th>
              <th>Base Unit</th>
              <th>On Hand</th>
              <th>Cost</th>
              <th>Selling</th>
              <th>Status</th>
              <th className="w-24">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={9} />}
            {!isLoading && products.length === 0 && (
              <tr>
                <td colSpan={9} className="text-center text-muted py-8">
                  No products found.
                </td>
              </tr>
            )}
            {products.map((p: Product) => (
              <tr
                key={p.id}
                className="hover:bg-brand-50 cursor-pointer"
                onClick={() => router.push(`/inventory/products/${p.id}`)}
              >
                <td className="font-mono text-xs text-muted">{p.sku}</td>
                <td className="font-medium text-ink">{p.name}</td>
                <td className="text-muted">{[p.brand?.name, p.model].filter(Boolean).join(' · ') || '—'}</td>
                <td className="text-muted">{p.baseUnit?.unitName || '—'}</td>
                <td className="text-muted">{p.stock ? formatNumber(p.stock.baseOnHand) : '0'}</td>
                <td className="text-muted">{formatCurrency(p.costPrice)}</td>
                <td className="text-muted">{formatCurrency(p.sellingPrice)}</td>
                <td>
                  <span className={`badge ${p.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-50 text-muted'}`}>
                    {p.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setEditing(p)}
                      className="text-muted hover:text-ink"
                      title="Edit"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => handleRemove(p)}
                      disabled={removeMutation.isPending}
                      className="text-muted hover:text-red-600"
                      title="Remove"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...pagination} />
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Product">
        <ProductForm
          onSubmit={(data) => createMutation.mutate(data)}
          submitting={createMutation.isPending}
        />
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit Product">
        {editing && (
          <ProductForm
            initial={editing}
            onSubmit={(data) => {
              const { baseUnitName: _, ...payload } = data;
              updateMutation.mutate({ id: editing.id, data: payload });
            }}
            submitting={updateMutation.isPending}
            submitLabel="Save Changes"
          />
        )}
      </Modal>
    </AppShell>
  );
}

function ProductForm({
  onSubmit,
  submitting,
  initial,
  submitLabel = 'Create Product',
}: {
  onSubmit: (data: any) => void;
  submitting: boolean;
  initial?: Product;
  submitLabel?: string;
}) {
  const { data: categories } = useQuery({ queryKey: ['categories'], queryFn: categoriesApi.list });
  const { data: brands } = useQuery({ queryKey: ['brands'], queryFn: brandsApi.list });
  const [form, setForm] = useState({
    sku: initial?.sku || '',
    name: initial?.name || '',
    description: initial?.description || '',
    model: initial?.model || '',
    categoryId: initial?.categoryId || '',
    brandId: initial?.brandId || '',
    trackSerials: initial?.trackSerials ?? false,
    baseUnitName: initial?.baseUnit?.unitName || 'Piece',
    costPrice: initial ? String(initial.costPrice) : '0',
    sellingPrice: initial ? String(initial.sellingPrice) : '0',
    minimumStock: initial ? String(initial.minimumStock) : '0',
    barcode: initial?.barcode || '',
    isActive: initial?.isActive ?? true,
  });

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      ...form,
      costPrice: parseFloat(form.costPrice) || 0,
      sellingPrice: parseFloat(form.sellingPrice) || 0,
      minimumStock: parseFloat(form.minimumStock) || 0,
      barcode: form.barcode || undefined,
      model: form.model || undefined,
      categoryId: form.categoryId || null,
      brandId: form.brandId || null,
      trackSerials: form.trackSerials,
      ...(initial ? { isActive: form.isActive } : {}),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label">SKU</label>
          <input className="input" value={form.sku} onChange={set('sku')} required />
        </div>
        <div>
          <label className="label">Barcode (optional)</label>
          <input className="input" value={form.barcode} onChange={set('barcode')} />
        </div>
      </div>
      <div>
        <label className="label">Name</label>
        <input className="input" value={form.name} onChange={set('name')} required />
      </div>
      <div>
        <label className="label">Description</label>
        <textarea className="input" rows={2} value={form.description} onChange={set('description')} />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Category</label>
          <select className="input" value={form.categoryId} onChange={set('categoryId')}>
            <option value="">None</option>
            {categories?.filter((c) => c.isActive).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Brand</label>
          <select className="input" value={form.brandId} onChange={set('brandId')}>
            <option value="">None</option>
            {brands?.filter((b) => b.isActive).map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Model</label>
          <input className="input" value={form.model} onChange={set('model')} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.trackSerials}
          onChange={(e) => setForm((f) => ({ ...f, trackSerials: e.target.checked }))}
        />
        Track serial / model units
      </label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {!initial && (
          <div>
            <label className="label">Base Unit</label>
            <input className="input" value={form.baseUnitName} onChange={set('baseUnitName')} required />
          </div>
        )}
        <div>
          <label className="label">Cost Price</label>
          <input className="input" type="number" step="0.01" value={form.costPrice} onChange={set('costPrice')} />
        </div>
        <div>
          <label className="label">Selling Price</label>
          <input className="input" type="number" step="0.01" value={form.sellingPrice} onChange={set('sellingPrice')} />
        </div>
      </div>
      <div className={initial ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : ''}>
        <div>
          <label className="label">Minimum Stock (in base unit)</label>
          <input className="input" type="number" step="0.01" value={form.minimumStock} onChange={set('minimumStock')} />
        </div>
        {initial && (
          <div>
            <label className="label">Status</label>
            <select
              className="input"
              value={form.isActive ? 'true' : 'false'}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.value === 'true' }))}
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
        )}
      </div>
      <button type="submit" disabled={submitting} className="btn-accent w-full">
        {submitting ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}
