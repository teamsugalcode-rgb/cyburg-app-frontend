'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { customersApi, productsApi, salesApi } from '@/lib/resources';
import { formatCurrency } from '@/lib/utils';

interface Line {
  productId: string;
  unitId: string;
  quantity: string;
  unitPrice: string;
  serialIds: string[];
}

export default function NewSalePage() {
  const { ready } = useRequireAuth();
  const router = useRouter();

  const { data: products, isLoading: productsLoading } = useQuery({ queryKey: ['products'], queryFn: () => productsApi.list(), enabled: ready });
  const { data: customers } = useQuery({ queryKey: ['customers'], queryFn: () => customersApi.list(), enabled: ready });

  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [remarks, setRemarks] = useState('');
  const [lines, setLines] = useState<Line[]>([{ productId: '', unitId: '', quantity: '', unitPrice: '', serialIds: [] }]);

  const createMutation = useMutation({
    mutationFn: salesApi.create,
    onSuccess: (sale) => {
      toast.success(`Sale ${sale.saleNumber} recorded`);
      router.push('/sales');
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to record sale'),
  });

  const updateLine = (idx: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, ...patch } : l)));

  const addLine = () => setLines((ls) => [...ls, { productId: '', unitId: '', quantity: '', unitPrice: '', serialIds: [] }]);
  const removeLine = (idx: number) => setLines((ls) => ls.filter((_, i) => i !== idx));

  // Auto-fill selling price when a product+unit is chosen (base unit price; user can override)
  const onProductChange = (idx: number, productId: string) => {
    const product = products?.find((p) => p.id === productId);
    updateLine(idx, {
      productId,
      unitId: product?.baseUnitId || '',
      unitPrice: product?.sellingPrice || '',
      serialIds: [],
    });
  };

  const total = lines.reduce((sum, l) => sum + (parseFloat(l.quantity) || 0) * (parseFloat(l.unitPrice) || 0), 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      customerId: customerId || undefined,
      customerName: customerName || undefined,
      remarks: remarks || undefined,
      items: lines.map((l) => ({
        productId: l.productId,
        unitId: l.unitId,
        quantity: parseFloat(l.quantity),
        unitPrice: parseFloat(l.unitPrice),
        serialIds: l.serialIds.length ? l.serialIds : undefined,
      })),
    });
  };

  if (!ready) {
    return <AuthLoadingShell />;
  }

  if (productsLoading) {
    return (
      <AppShell>
        <LoadingPanel label="Loading products…" />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <button onClick={() => router.push('/sales')} className="flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-4">
        <ArrowLeft size={15} /> Back to Sales
      </button>

      <h1 className="text-xl font-semibold text-ink mb-6">New Sale</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="card p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="label">Customer</label>
            <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Walk-in / other</option>
              {customers?.filter((c) => c.isActive).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Customer name (optional)</label>
            <input className="input" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Walk-in" />
          </div>
          <div>
            <label className="label">Remarks</label>
            <input className="input" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-semibold">Line Items</h2>
            <button type="button" className="btn-outline w-full sm:w-auto" onClick={addLine}>
              <Plus size={15} /> Add Line
            </button>
          </div>

          <div className="space-y-3">
            {lines.map((line, idx) => {
              const product = products?.find((p) => p.id === line.productId);
              const units = product?.units || [];
              return (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-3 border-b border-border pb-4 last:border-0 last:pb-0 sm:grid-cols-12 sm:items-end sm:gap-2 sm:border-0 sm:pb-0"
                >
                  <div className="sm:col-span-4">
                    <label className="label">Product</label>
                    <select
                      className="input"
                      value={line.productId}
                      onChange={(e) => onProductChange(idx, e.target.value)}
                      required
                    >
                      <option value="">Select…</option>
                      {products?.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Unit</label>
                    <select
                      className="input"
                      value={line.unitId}
                      onChange={(e) => updateLine(idx, { unitId: e.target.value })}
                      required
                      disabled={!product}
                    >
                      <option value="">Select…</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>{u.unitName}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Quantity</label>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      value={line.quantity}
                      onChange={(e) => updateLine(idx, { quantity: e.target.value })}
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Unit Price</label>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      value={line.unitPrice}
                      onChange={(e) => updateLine(idx, { unitPrice: e.target.value })}
                      required
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end sm:pb-2">
                    <span className="text-sm text-muted">
                      {formatCurrency((parseFloat(line.quantity) || 0) * (parseFloat(line.unitPrice) || 0))}
                    </span>
                    {lines.length > 1 && (
                      <button type="button" onClick={() => removeLine(idx)} className="text-muted hover:text-red-600">
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                  {product?.trackSerials && (
                    <div className="sm:col-span-12">
                      <label className="label">Serial numbers (select {line.quantity || 0})</label>
                      <div className="flex flex-wrap gap-2">
                        {(product.serials ?? []).filter((s) => s.status === 'IN_STOCK').map((s) => {
                          const on = line.serialIds.includes(s.id);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              className={`badge border ${on ? 'border-brand-500 bg-brand-500 text-white dark:text-black' : 'border-border'}`}
                              onClick={() =>
                                updateLine(idx, {
                                  serialIds: on ? line.serialIds.filter((id) => id !== s.id) : [...line.serialIds, s.id],
                                })
                              }
                            >
                              {s.serialNumber}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-end mt-4 pt-4 border-t border-border">
            <div className="text-sm">
              <span className="text-muted mr-2">Total</span>
              <span className="font-semibold text-lg">{formatCurrency(total)}</span>
            </div>
          </div>
        </div>

        <button type="submit" disabled={createMutation.isPending} className="btn-accent w-full sm:w-auto">
          {createMutation.isPending ? 'Recording…' : 'Complete Sale'}
        </button>
      </form>
    </AppShell>
  );
}
