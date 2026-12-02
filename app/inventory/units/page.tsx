'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { productsApi, productUnitsApi, conversionsApi } from '@/lib/resources';
import { formatNumber } from '@/lib/utils';
import type { Product, ProductUnit, ProductUnitConversion } from '@/types';

export default function UnitsModulePage() {
  const { ready } = useRequireAuth();
  const qc = useQueryClient();
  const [productId, setProductId] = useState('');
  const [newUnitName, setNewUnitName] = useState('');
  const [conv, setConv] = useState({ fromUnitId: '', multiplier: '' });
  const [editingUnitId, setEditingUnitId] = useState('');
  const [editingUnitName, setEditingUnitName] = useState('');
  const [editingConversionId, setEditingConversionId] = useState('');
  const [editingMultiplier, setEditingMultiplier] = useState('');

  const { data: products, isLoading: productsLoading } = useQuery({
    queryKey: ['products'],
    queryFn: () => productsApi.list(),
    enabled: ready,
  });

  const selectedProduct = products?.find((p) => p.id === productId);

  const { data: units, isLoading: unitsLoading } = useQuery({
    queryKey: ['product-units', productId],
    queryFn: () => productUnitsApi.listForProduct(productId),
    enabled: ready && !!productId,
  });

  const { data: conversions, isLoading: conversionsLoading } = useQuery({
    queryKey: ['product-conversions', productId],
    queryFn: () => conversionsApi.listForProduct(productId),
    enabled: ready && !!productId,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['product-units', productId] });
    qc.invalidateQueries({ queryKey: ['product-conversions', productId] });
    qc.invalidateQueries({ queryKey: ['products'] });
    qc.invalidateQueries({ queryKey: ['product', productId] });
  };

  const addUnit = useMutation({
    mutationFn: () => productUnitsApi.create({ productId, unitName: newUnitName.trim() }),
    onSuccess: () => {
      toast.success('Unit added');
      setNewUnitName('');
      invalidate();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to add unit'),
  });

  const updateUnit = useMutation({
    mutationFn: ({ id, unitName }: { id: string; unitName: string }) =>
      productUnitsApi.update(id, { unitName }),
    onSuccess: () => {
      toast.success('Unit updated');
      setEditingUnitId('');
      setEditingUnitName('');
      invalidate();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to update unit'),
  });

  const removeUnit = useMutation({
    mutationFn: (id: string) => productUnitsApi.remove(id),
    onSuccess: () => {
      toast.success('Unit removed');
      invalidate();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to remove unit'),
  });

  const addConversion = useMutation({
    mutationFn: () =>
      conversionsApi.create({
        productId,
        fromUnitId: conv.fromUnitId,
        toUnitId: selectedProduct!.baseUnitId as string,
        multiplier: parseFloat(conv.multiplier),
      }),
    onSuccess: () => {
      toast.success('Conversion added');
      setConv({ fromUnitId: '', multiplier: '' });
      invalidate();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to add conversion'),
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

  const removeConversion = useMutation({
    mutationFn: (id: string) => conversionsApi.remove(id),
    onSuccess: () => {
      toast.success('Conversion removed');
      invalidate();
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to remove conversion'),
  });

  if (!ready) {
    return <AuthLoadingShell />;
  }

  const nonBaseUnits = units?.filter((u) => !u.isBase) || [];
  const baseUnit = units?.find((u) => u.isBase) || selectedProduct?.baseUnit;

  return (
    <AppShell>
      <PageHeader
        title="Units & Conversions"
        description="Manage alternate units of measure and how they convert to each product's base unit."
        refresh
      />

      <div className="card p-5 mb-6">
        <label className="label">Product</label>
        <select
          className="input w-full max-w-md"
          value={productId}
          onChange={(e) => {
            setProductId(e.target.value);
            setNewUnitName('');
            setConv({ fromUnitId: '', multiplier: '' });
            setEditingUnitId('');
            setEditingConversionId('');
          }}
          disabled={productsLoading}
        >
          <option value="">Select a product…</option>
          {products?.map((p: Product) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.sku})
            </option>
          ))}
        </select>
        {selectedProduct && (
          <p className="text-sm text-muted mt-2">
            Base unit: <span className="font-medium text-ink">{baseUnit?.unitName || '—'}</span>
            {' · '}
            <Link href={`/inventory/products/${selectedProduct.id}`} className="text-brand-600 hover:underline">
              View product details
            </Link>
          </p>
        )}
      </div>

      {!productId && (
        <div className="card p-8 text-center text-sm text-muted">
          Select a product to manage its units and conversions.
        </div>
      )}

      {productId && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Product Units */}
          <div className="card p-5">
            <h2 className="text-sm font-semibold mb-4">Product Units</h2>
            <div className="overflow-x-auto mb-4">
              <table className="table-shell">
                <thead>
                  <tr>
                    <th>Unit Name</th>
                    <th>Type</th>
                    <th className="w-24" />
                  </tr>
                </thead>
                <tbody>
                  {unitsLoading && <LoadingTableRow colSpan={3} />}
                  {!unitsLoading && (!units || units.length === 0) && (
                    <tr>
                      <td colSpan={3} className="text-center text-muted py-6">
                        No units found.
                      </td>
                    </tr>
                  )}
                  {units?.map((u: ProductUnit) => (
                    <tr key={u.id}>
                      <td>
                        {editingUnitId === u.id ? (
                          <input
                            className="input"
                            value={editingUnitName}
                            onChange={(e) => setEditingUnitName(e.target.value)}
                          />
                        ) : (
                          <span className="font-medium">{u.unitName}</span>
                        )}
                      </td>
                      <td>
                        {u.isBase ? (
                          <span className="badge bg-brand-50 text-brand-600">Base</span>
                        ) : (
                          <span className="text-muted">Alternate</span>
                        )}
                      </td>
                      <td>
                        {!u.isBase && (
                          <div className="flex items-center justify-end gap-2">
                            {editingUnitId === u.id ? (
                              <>
                                <button
                                  className="text-xs text-brand-600 hover:underline"
                                  disabled={!editingUnitName.trim() || updateUnit.isPending}
                                  onClick={() =>
                                    updateUnit.mutate({ id: u.id, unitName: editingUnitName.trim() })
                                  }
                                >
                                  Save
                                </button>
                                <button
                                  className="text-xs text-muted hover:underline"
                                  onClick={() => {
                                    setEditingUnitId('');
                                    setEditingUnitName('');
                                  }}
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  className="text-xs text-muted hover:text-ink"
                                  onClick={() => {
                                    setEditingUnitId(u.id);
                                    setEditingUnitName(u.unitName);
                                  }}
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => removeUnit.mutate(u.id)}
                                  className="text-muted hover:text-red-600"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                className="input"
                placeholder="e.g. Pack, Case, Box"
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
              />
              <button
                className="btn-outline shrink-0 w-full sm:w-auto"
                disabled={!newUnitName.trim() || addUnit.isPending}
                onClick={() => addUnit.mutate()}
              >
                <Plus size={15} /> Add Unit
              </button>
            </div>
          </div>

          {/* Unit Conversions */}
          <div className="card p-5">
            <h2 className="text-sm font-semibold mb-1">Unit Conversions</h2>
            <p className="text-xs text-muted mb-4">
              Define how many {baseUnit?.unitName || 'base unit'}(s) are in 1 alternate unit.
            </p>
            <div className="overflow-x-auto mb-4">
              <table className="table-shell">
                <thead>
                  <tr>
                    <th>Conversion</th>
                    <th className="w-24" />
                  </tr>
                </thead>
                <tbody>
                  {conversionsLoading && <LoadingTableRow colSpan={2} />}
                  {!conversionsLoading && (!conversions || conversions.length === 0) && (
                    <tr>
                      <td colSpan={2} className="text-center text-muted py-6">
                        No conversions defined yet.
                      </td>
                    </tr>
                  )}
                  {conversions?.map((c: ProductUnitConversion) => (
                    <tr key={c.id}>
                      <td>
                        {editingConversionId === c.id ? (
                          <div className="flex items-center gap-2">
                            <span className="text-muted whitespace-nowrap">1 {c.fromUnit?.unitName} =</span>
                            <input
                              className="input max-w-24"
                              type="number"
                              step="0.0001"
                              value={editingMultiplier}
                              onChange={(e) => setEditingMultiplier(e.target.value)}
                            />
                            <span className="text-muted">{c.toUnit?.unitName}</span>
                          </div>
                        ) : (
                          <span>
                            1 {c.fromUnit?.unitName} = {formatNumber(c.multiplier)} {c.toUnit?.unitName}
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-2">
                          {editingConversionId === c.id ? (
                            <>
                              <button
                                className="text-xs text-brand-600 hover:underline"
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
                                className="text-xs text-muted hover:underline"
                                onClick={() => {
                                  setEditingConversionId('');
                                  setEditingMultiplier('');
                                }}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                className="text-xs text-muted hover:text-ink"
                                onClick={() => {
                                  setEditingConversionId(c.id);
                                  setEditingMultiplier(c.multiplier);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => removeConversion.mutate(c.id)}
                                className="text-muted hover:text-red-600"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {nonBaseUnits.length > 0 ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="label">From Unit</label>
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
                  <label className="label">= {baseUnit?.unitName}</label>
                  <input
                    className="input"
                    type="number"
                    step="0.0001"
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
            ) : (
              <p className="text-sm text-muted">
                Add an alternate unit first before defining conversions.
              </p>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
