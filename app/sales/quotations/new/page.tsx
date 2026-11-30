'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { customersApi, productsApi, quotationsApi } from '@/lib/resources';
import { formatCurrency } from '@/lib/utils';

interface Line {
  productId: string;
  unitId: string;
  quantity: string;
  unitPrice: string;
}

export default function NewQuotationPage() {
  const { ready } = useRequireAuth('quotations.manage');
  const router = useRouter();
  const { data: products, isLoading: productsLoading } = useQuery({
    queryKey: ['products'],
    queryFn: () => productsApi.list(),
    enabled: ready,
  });
  const { data: customers, isLoading: customersLoading } = useQuery({
    queryKey: ['customers'],
    queryFn: () => customersApi.list(),
    enabled: ready,
  });

  const [customerId, setCustomerId] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [remarks, setRemarks] = useState('');
  const [lines, setLines] = useState<Line[]>([{ productId: '', unitId: '', quantity: '', unitPrice: '' }]);

  const createMutation = useMutation({
    mutationFn: quotationsApi.create,
    onSuccess: (quote) => {
      toast.success(`Quotation ${quote.quoteNumber} created`);
      router.push(`/sales/quotations/${quote.id}`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to create quotation'),
  });

  const updateLine = (idx: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, ...patch } : l)));

  const onProductChange = (idx: number, productId: string) => {
    const product = products?.find((p) => p.id === productId);
    updateLine(idx, {
      productId,
      unitId: product?.baseUnitId || '',
      unitPrice: product?.sellingPrice || '',
    });
  };

  const total = lines.reduce((sum, l) => sum + (parseFloat(l.quantity) || 0) * (parseFloat(l.unitPrice) || 0), 0);

  if (!ready) return <AuthLoadingShell />;
  if (productsLoading || customersLoading) {
    return (
      <AppShell>
        <LoadingPanel />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <button onClick={() => router.push('/sales/quotations')} className="mb-4 flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={15} /> Back to Quotations
      </button>
      <h1 className="mb-6 text-xl font-semibold text-ink">New Quotation</h1>
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          createMutation.mutate({
            customerId,
            validUntil: validUntil || undefined,
            remarks: remarks || undefined,
            items: lines.map((l) => ({
              productId: l.productId,
              unitId: l.unitId,
              quantity: parseFloat(l.quantity),
              unitPrice: parseFloat(l.unitPrice),
            })),
          });
        }}
      >
        <div className="card grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
          <div>
            <label className="label">Customer</label>
            <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
              <option value="">Select…</option>
              {customers?.filter((c) => c.isActive).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Valid until</label>
            <input className="input" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
          </div>
          <div>
            <label className="label">Remarks</label>
            <input className="input" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </div>
        </div>
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Line Items</h2>
            <button
              type="button"
              className="btn-outline"
              onClick={() => setLines((ls) => [...ls, { productId: '', unitId: '', quantity: '', unitPrice: '' }])}
            >
              <Plus size={15} /> Add Line
            </button>
          </div>
          <div className="space-y-3">
            {lines.map((line, idx) => {
              const product = products?.find((p) => p.id === line.productId);
              return (
                <div key={idx} className="grid grid-cols-1 gap-3 border-b border-border pb-4 sm:grid-cols-12 sm:items-end sm:border-0 sm:pb-0">
                  <div className="sm:col-span-4">
                    <label className="label">Product</label>
                    <select className="input" value={line.productId} onChange={(e) => onProductChange(idx, e.target.value)} required>
                      <option value="">Select…</option>
                      {products?.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Unit</label>
                    <select className="input" value={line.unitId} onChange={(e) => updateLine(idx, { unitId: e.target.value })} required>
                      <option value="">Select…</option>
                      {product?.units?.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.unitName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Qty</label>
                    <input className="input" type="number" step="0.01" value={line.quantity} onChange={(e) => updateLine(idx, { quantity: e.target.value })} required />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Unit Price</label>
                    <input className="input" type="number" step="0.01" value={line.unitPrice} onChange={(e) => updateLine(idx, { unitPrice: e.target.value })} required />
                  </div>
                  <div className="flex items-center justify-between sm:col-span-2 sm:justify-end sm:pb-2">
                    <span className="text-sm text-muted">
                      {formatCurrency((parseFloat(line.quantity) || 0) * (parseFloat(line.unitPrice) || 0))}
                    </span>
                    {lines.length > 1 && (
                      <button type="button" onClick={() => setLines((ls) => ls.filter((_, i) => i !== idx))} className="text-muted hover:text-red-600">
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex justify-end border-t border-border pt-4">
            <span className="text-muted mr-2 text-sm">Total</span>
            <span className="text-lg font-semibold">{formatCurrency(total)}</span>
          </div>
        </div>
        <button type="submit" disabled={createMutation.isPending} className="btn-accent">
          {createMutation.isPending ? 'Saving…' : 'Save Quotation'}
        </button>
      </form>
    </AppShell>
  );
}
