'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { RefreshButton } from '@/components/ui/refresh-button';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useClientPagination } from '@/hooks/use-pagination';
import { productsApi, productUnitsApi, conversionsApi, stockMovementsApi, brandsApi, categoriesApi } from '@/lib/resources';
import { formatCurrency, formatNumber } from '@/lib/utils';

export default function ProductDetailPage() {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const params = useParams();
  const productId = params.id as string;
  const qc = useQueryClient();

  const { data: product, isLoading, isError, error } = useQuery({
    queryKey: ['product', productId],
    queryFn: () => productsApi.get(productId),
    enabled: ready && !!productId,
  });
  const { pageRows: serialRows, pagination: serialPagination } = useClientPagination(product?.serials, productId, 10);

  const [newUnitName, setNewUnitName] = useState('');
  const [conv, setConv] = useState({ fromUnitId: '', multiplier: '' });
  const [adjust, setAdjust] = useState({ type: 'ADJUSTMENT_IN', unitId: '', quantity: '', remarks: '' });
  const [editingUnitId, setEditingUnitId] = useState('');
  const [editingUnitName, setEditingUnitName] = useState('');
  const [editingConversionId, setEditingConversionId] = useState('');
  const [editingMultiplier, setEditingMultiplier] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [newSerial, setNewSerial] = useState('');
  const [editForm, setEditForm] = useState({
    sku: '',
    name: '',
    description: '',
    model: '',
    categoryId: '',
    brandId: '',
    trackSerials: false,
    costPrice: '',
    sellingPrice: '',
    minimumStock: '',
    barcode: '',
    isActive: true,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['product', productId] });
    qc.invalidateQueries({ queryKey: ['products'] });
  };

  const addUnit = useMutation({
    mutationFn: () => productUnitsApi.create({ productId, unitName: newUnitName }),
    onSuccess: () => {
      toast.success('Unit added');
      setNewUnitName('');
      invalidate();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to add unit'),
  });

  const addConversion = useMutation({
    mutationFn: () =>
      conversionsApi.create({
        productId,
        fromUnitId: conv.fromUnitId,
        toUnitId: product!.baseUnitId as string,
        multiplier: parseFloat(conv.multiplier),
      }),
    onSuccess: () => {
      toast.success('Conversion added');
      setConv({ fromUnitId: '', multiplier: '' });
      invalidate();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to add conversion'),
  });

  const removeUnit = useMutation({
    mutationFn: (id: string) => productUnitsApi.remove(id),
    onSuccess: () => invalidate(),
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to remove unit'),
  });

  const updateUnit = useMutation({
    mutationFn: ({ id, unitName }: { id: string; unitName: string }) => productUnitsApi.update(id, { unitName }),
    onSuccess: () => {
      toast.success('Unit updated');
      setEditingUnitId('');
      setEditingUnitName('');
      invalidate();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to update unit'),
  });

  const removeConversion = useMutation({
    mutationFn: (id: string) => conversionsApi.remove(id),
    onSuccess: () => invalidate(),
  });

  const updateConversion = useMutation({
    mutationFn: ({ id, multiplier }: { id: string; multiplier: number }) =>
      conversionsApi.update(id, { multiplier }),
    onSuccess: () => {
      toast.success('Conversion updated');
      setEditingConversionId('');
      setEditingMultiplier('');
      invalidate();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to update conversion'),
  });

  const adjustStock = useMutation({
    mutationFn: () =>
      stockMovementsApi.create({
        productId,
        movementType: adjust.type as any,
        unitId: adjust.unitId,
        quantity: parseFloat(adjust.quantity),
        remarks: adjust.remarks || undefined,
      }),
    onSuccess: () => {
      toast.success('Stock adjusted');
      setAdjust({ type: 'ADJUSTMENT_IN', unitId: '', quantity: '', remarks: '' });
      invalidate();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Adjustment failed'),
  });

  const updateProduct = useMutation({
    mutationFn: () =>
      productsApi.update(productId, {
        sku: editForm.sku,
        name: editForm.name,
        description: editForm.description || undefined,
        costPrice: parseFloat(editForm.costPrice) || 0,
        sellingPrice: parseFloat(editForm.sellingPrice) || 0,
        minimumStock: parseFloat(editForm.minimumStock) || 0,
        barcode: editForm.barcode || undefined,
        model: editForm.model || undefined,
        categoryId: editForm.categoryId || null,
        brandId: editForm.brandId || null,
        trackSerials: editForm.trackSerials,
        isActive: editForm.isActive,
      } as any),
    onSuccess: () => {
      toast.success('Product updated');
      setEditOpen(false);
      invalidate();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to update product'),
  });

  const addSerial = useMutation({
    mutationFn: () => productsApi.addSerial(productId, { serialNumber: newSerial }),
    onSuccess: () => {
      toast.success('Serial added');
      setNewSerial('');
      invalidate();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to add serial'),
  });

  const removeSerial = useMutation({
    mutationFn: (serialId: string) => productsApi.removeSerial(productId, serialId),
    onSuccess: () => invalidate(),
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to remove serial'),
  });

  const { data: categories } = useQuery({ queryKey: ['categories'], queryFn: categoriesApi.list, enabled: ready });
  const { data: brands } = useQuery({ queryKey: ['brands'], queryFn: brandsApi.list, enabled: ready });

  const removeProduct = useMutation({
    mutationFn: () => productsApi.remove(productId),
    onSuccess: (result: { deactivated?: boolean }) => {
      toast.success(result?.deactivated ? 'Product deactivated (has transaction history)' : 'Product removed');
      if (result?.deactivated) {
        invalidate();
      } else {
        router.push('/inventory/products');
      }
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to remove product'),
  });

  const openEdit = () => {
    if (!product) return;
    setEditForm({
      sku: product.sku,
      name: product.name,
      description: product.description || '',
      model: product.model || '',
      categoryId: product.categoryId || '',
      brandId: product.brandId || '',
      trackSerials: product.trackSerials ?? false,
      costPrice: String(product.costPrice),
      sellingPrice: String(product.sellingPrice),
      minimumStock: String(product.minimumStock),
      barcode: product.barcode || '',
      isActive: product.isActive,
    });
    setEditOpen(true);
  };

  const handleRemove = () => {
    if (!product || !confirm(`Remove "${product.name}"?`)) return;
    removeProduct.mutate();
  };

  if (!ready) {
    return <AuthLoadingShell />;
  }

  if (isLoading) {
    return (
      <AppShell>
        <LoadingPanel />
      </AppShell>
    );
  }

  if (isError || !product) {
    const message =
      (error as any)?.response?.data?.message || 'Unable to load this product. Please try again.';
    return (
      <AppShell>
        <button onClick={() => router.push('/inventory/products')} className="flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-4">
          <ArrowLeft size={15} /> Back to Products
        </button>
        <div className="card p-5 text-sm text-red-600">{message}</div>
      </AppShell>
    );
  }

  const nonBaseUnits = product.units?.filter((u) => !u.isBase) || [];
  const startUnitEdit = (id: string, unitName: string) => {
    setEditingUnitId(id);
    setEditingUnitName(unitName);
  };
  const startConversionEdit = (id: string, multiplier: string) => {
    setEditingConversionId(id);
    setEditingMultiplier(multiplier);
  };

  return (
    <AppShell>
      <div className="mb-4 flex items-center justify-between gap-2">
        <button onClick={() => router.push('/inventory/products')} className="flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft size={15} /> Back to Products
        </button>
        <RefreshButton iconOnly />
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold text-ink">{product.name}</h1>
            <span className={`badge ${product.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-50 text-muted'}`}>
              {product.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
          <p className="text-sm text-muted mt-1">
            {product.sku}
            {product.category?.name ? ` · ${product.category.name}` : ''}
            {product.brand?.name ? ` · ${product.brand.name}` : ''}
            {product.model ? ` · ${product.model}` : ''}
            {' · '}Base unit: {product.baseUnit?.unitName} · On hand:{' '}
            {formatNumber(product.stock?.baseOnHand || 0)} {product.baseUnit?.unitName}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <div className="text-left sm:text-right">
            <div className="text-xs text-muted">Cost / Selling</div>
            <div className="text-sm font-medium">
              {formatCurrency(product.costPrice)} / {formatCurrency(product.sellingPrice)}
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={openEdit} className="btn-outline flex-1 sm:flex-none">
              <Pencil size={15} /> Edit
            </button>
            <button
              onClick={handleRemove}
              disabled={removeProduct.isPending}
              className="btn-outline flex-1 text-red-600 hover:border-red-300 sm:flex-none"
            >
              <Trash2 size={15} /> Remove
            </button>
          </div>
        </div>
      </div>

      <div className="card mb-6 p-5">
        <h2 className="mb-4 text-sm font-semibold">Serial numbers</h2>
        <ul className="mb-4 space-y-2">
          {(product.serials ?? []).length === 0 && <li className="text-sm text-muted">No serials recorded.</li>}
          {serialRows.map((s) => (
            <li key={s.id} className="flex items-center justify-between text-sm border-b border-border pb-2">
              <span>
                <span className="font-mono">{s.serialNumber}</span>
                <span className={`badge ml-2 ${s.status === 'IN_STOCK' ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-50 text-muted'}`}>
                  {s.status}
                </span>
              </span>
              {s.status === 'IN_STOCK' && (
                <button onClick={() => removeSerial.mutate(s.id)} className="text-muted hover:text-red-600">
                  <Trash2 size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
        {(product.serials?.length ?? 0) > serialPagination.pageSize && (
          <Pagination {...serialPagination} className="-mx-5 mb-4 border-b" />
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            className="input"
            placeholder="Serial / model unit number"
            value={newSerial}
            onChange={(e) => setNewSerial(e.target.value)}
          />
          <button className="btn-outline" disabled={!newSerial.trim() || addSerial.isPending} onClick={() => addSerial.mutate()}>
            <Plus size={15} /> Add serial
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Units */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-4">Units of Measure</h2>
          <ul className="space-y-2 mb-4">
            {product.units?.map((u) => (
              <li key={u.id} className="flex items-center justify-between text-sm border-b border-border pb-2">
                {editingUnitId === u.id ? (
                  <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      className="input"
                      value={editingUnitName}
                      onChange={(e) => setEditingUnitName(e.target.value)}
                    />
                    <div className="flex gap-2">
                    <button
                      className="btn-outline shrink-0 flex-1 sm:flex-none"
                      disabled={!editingUnitName.trim() || updateUnit.isPending}
                      onClick={() => updateUnit.mutate({ id: u.id, unitName: editingUnitName.trim() })}
                    >
                      Save
                    </button>
                    <button
                      className="btn-outline shrink-0 flex-1 sm:flex-none"
                      onClick={() => {
                        setEditingUnitId('');
                        setEditingUnitName('');
                      }}
                    >
                      Cancel
                    </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <span>
                      {u.unitName} {u.isBase && <span className="badge bg-brand-50 text-brand-600 ml-1.5">Base</span>}
                    </span>
                    {!u.isBase && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => startUnitEdit(u.id, u.unitName)}
                          className="text-xs text-muted hover:text-ink"
                        >
                          Edit
                        </button>
                        <button onClick={() => removeUnit.mutate(u.id)} className="text-muted hover:text-red-600">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              className="input"
              placeholder="e.g. Pack, Case"
              value={newUnitName}
              onChange={(e) => setNewUnitName(e.target.value)}
            />
            <button
              className="btn-outline shrink-0 w-full sm:w-auto"
              disabled={!newUnitName || addUnit.isPending}
              onClick={() => addUnit.mutate()}
            >
              <Plus size={15} /> Add
            </button>
          </div>
        </div>

        {/* Conversions */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-1">Unit Conversions</h2>
          <p className="text-xs text-muted mb-4">
            Define how many {product.baseUnit?.unitName}(s) are in 1 of another unit. e.g. Pack = 6 Pieces.
          </p>
          <ul className="space-y-2 mb-4">
            {product.conversions?.map((c) => (
              <li key={c.id} className="flex items-center justify-between text-sm border-b border-border pb-2">
                {editingConversionId === c.id ? (
                  <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="shrink-0 text-muted">1 {c.fromUnit?.unitName} =</span>
                    <input
                      className="input max-w-28"
                      type="number"
                      step="0.0001"
                      value={editingMultiplier}
                      onChange={(e) => setEditingMultiplier(e.target.value)}
                    />
                    <span className="text-muted">{c.toUnit?.unitName}</span>
                    </div>
                    <div className="flex gap-2">
                    <button
                      className="btn-outline shrink-0 flex-1 sm:flex-none"
                      disabled={!editingMultiplier || updateConversion.isPending}
                      onClick={() =>
                        updateConversion.mutate({
                          id: c.id,
                          multiplier: parseFloat(editingMultiplier),
                        })
                      }
                    >
                      Save
                    </button>
                    <button
                      className="btn-outline shrink-0 flex-1 sm:flex-none"
                      onClick={() => {
                        setEditingConversionId('');
                        setEditingMultiplier('');
                      }}
                    >
                      Cancel
                    </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <span>
                      1 {c.fromUnit?.unitName} = {formatNumber(c.multiplier)} {c.toUnit?.unitName}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => startConversionEdit(c.id, c.multiplier)}
                        className="text-xs text-muted hover:text-ink"
                      >
                        Edit
                      </button>
                      <button onClick={() => removeConversion.mutate(c.id)} className="text-muted hover:text-red-600">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
            {(!product.conversions || product.conversions.length === 0) && (
              <li className="text-sm text-muted">No conversions defined yet.</li>
            )}
          </ul>
          {nonBaseUnits.length > 0 && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="label">Unit</label>
                <select
                  className="input"
                  value={conv.fromUnitId}
                  onChange={(e) => setConv((c) => ({ ...c, fromUnitId: e.target.value }))}
                >
                  <option value="">Select unit…</option>
                  {nonBaseUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.unitName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:w-28">
                <label className="label">= {product.baseUnit?.unitName}</label>
                <input
                  className="input"
                  type="number"
                  placeholder="6"
                  value={conv.multiplier}
                  onChange={(e) => setConv((c) => ({ ...c, multiplier: e.target.value }))}
                />
              </div>
              <button
                className="btn-outline shrink-0 w-full sm:w-auto"
                disabled={!conv.fromUnitId || !conv.multiplier || addConversion.isPending}
                onClick={() => addConversion.mutate()}
              >
                <Plus size={15} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Manual stock adjustment */}
      <div className="card p-5">
        <h2 className="text-sm font-semibold mb-4">Manual Stock Adjustment</h2>
        <div className="grid grid-cols-1 gap-3 items-end sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="label">Type</label>
            <select
              className="input"
              value={adjust.type}
              onChange={(e) => setAdjust((a) => ({ ...a, type: e.target.value }))}
            >
              <option value="ADJUSTMENT_IN">Adjustment In</option>
              <option value="ADJUSTMENT_OUT">Adjustment Out</option>
              <option value="RETURN_IN">Return In</option>
              <option value="RETURN_OUT">Return Out</option>
            </select>
          </div>
          <div>
            <label className="label">Unit</label>
            <select
              className="input"
              value={adjust.unitId}
              onChange={(e) => setAdjust((a) => ({ ...a, unitId: e.target.value }))}
            >
              <option value="">Select unit…</option>
              {product.units?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.unitName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Quantity</label>
            <input
              className="input"
              type="number"
              value={adjust.quantity}
              onChange={(e) => setAdjust((a) => ({ ...a, quantity: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">Remarks</label>
            <input
              className="input"
              value={adjust.remarks}
              onChange={(e) => setAdjust((a) => ({ ...a, remarks: e.target.value }))}
            />
          </div>
          <button
            className="btn-accent w-full lg:w-auto"
            disabled={!adjust.unitId || !adjust.quantity || adjustStock.isPending}
            onClick={() => adjustStock.mutate()}
          >
            Apply
          </button>
        </div>
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Product">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateProduct.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label">SKU</label>
              <input
                className="input"
                value={editForm.sku}
                onChange={(e) => setEditForm((f) => ({ ...f, sku: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="label">Barcode (optional)</label>
              <input
                className="input"
                value={editForm.barcode}
                onChange={(e) => setEditForm((f) => ({ ...f, barcode: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="label">Name</label>
            <input
              className="input"
              value={editForm.name}
              onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              className="input"
              rows={2}
              value={editForm.description}
              onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="label">Category</label>
              <select className="input" value={editForm.categoryId} onChange={(e) => setEditForm((f) => ({ ...f, categoryId: e.target.value }))}>
                <option value="">None</option>
                {categories?.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Brand</label>
              <select className="input" value={editForm.brandId} onChange={(e) => setEditForm((f) => ({ ...f, brandId: e.target.value }))}>
                <option value="">None</option>
                {brands?.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Model</label>
              <input className="input" value={editForm.model} onChange={(e) => setEditForm((f) => ({ ...f, model: e.target.value }))} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={editForm.trackSerials}
              onChange={(e) => setEditForm((f) => ({ ...f, trackSerials: e.target.checked }))}
            />
            Track serial numbers
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="label">Cost Price</label>
              <input
                className="input"
                type="number"
                step="0.01"
                value={editForm.costPrice}
                onChange={(e) => setEditForm((f) => ({ ...f, costPrice: e.target.value }))}
              />
            </div>
            <div>
              <label className="label">Selling Price</label>
              <input
                className="input"
                type="number"
                step="0.01"
                value={editForm.sellingPrice}
                onChange={(e) => setEditForm((f) => ({ ...f, sellingPrice: e.target.value }))}
              />
            </div>
            <div>
              <label className="label">Minimum Stock</label>
              <input
                className="input"
                type="number"
                step="0.01"
                value={editForm.minimumStock}
                onChange={(e) => setEditForm((f) => ({ ...f, minimumStock: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="label">Status</label>
            <select
              className="input"
              value={editForm.isActive ? 'true' : 'false'}
              onChange={(e) => setEditForm((f) => ({ ...f, isActive: e.target.value === 'true' }))}
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
          <button type="submit" disabled={updateProduct.isPending} className="btn-accent w-full">
            {updateProduct.isPending ? 'Saving…' : 'Save Changes'}
          </button>
        </form>
      </Modal>
    </AppShell>
  );
}
