'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { LoadingPanel } from '@/components/ui/loading-panel';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { productsApi, purchaseOrdersApi, suppliersApi } from '@/lib/resources';
import { formatCurrency } from '@/lib/utils';

interface Line {
  productId: string;
  unitId: string;
  quantity: string;
  unitCost: string;
}

export default function EditPurchaseOrderPage() {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const qc = useQueryClient();

  const { data: po, isLoading } = useQuery({
    queryKey: ['purchase-order', id],
    queryFn: () => purchaseOrdersApi.get(id),
    enabled: ready,
  });

  const { data: suppliers } = useQuery({ queryKey: ['suppliers'], queryFn: () => suppliersApi.list(), enabled: ready });
  const { data: products } = useQuery({ queryKey: ['products'], queryFn: () => productsApi.list(), enabled: ready });

  const [supplierId, setSupplierId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!po || initialized) return;
    if (po.status === 'RECEIVED' || po.status === 'CANCELLED') {
      toast.error(
        po.status === 'RECEIVED'
          ? 'Received purchase orders cannot be edited'
          : 'Cancelled purchase orders cannot be edited',
      );
      router.replace(`/purchasing/purchase-orders/${id}`);
      return;
    }
    setSupplierId(po.supplierId);
    setRemarks(po.remarks || '');
    setLines(
      po.items.map((item) => ({
        productId: item.productId,
        unitId: item.unitId,
        quantity: String(item.quantity),
        unitCost: String(item.unitCost),
      })),
    );
    setInitialized(true);
  }, [po, initialized, id, router]);

  const updateMutation = useMutation({
    mutationFn: () =>
      purchaseOrdersApi.update(id, {
        supplierId,
        remarks: remarks || undefined,
        items: lines.map((l) => ({
          productId: l.productId,
          unitId: l.unitId,
          quantity: parseFloat(l.quantity),
          unitCost: parseFloat(l.unitCost),
        })),
      }),
    onSuccess: () => {
      toast.success('Purchase order updated');
      qc.invalidateQueries({ queryKey: ['purchase-order', id] });
      qc.invalidateQueries({ queryKey: ['purchase-orders'] });
      router.push(`/purchasing/purchase-orders/${id}`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to update purchase order'),
  });

  const updateLine = (idx: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, ...patch } : l)));

  const addLine = () => setLines((ls) => [...ls, { productId: '', unitId: '', quantity: '', unitCost: '' }]);
  const removeLine = (idx: number) => setLines((ls) => ls.filter((_, i) => i !== idx));

  const total = lines.reduce((sum, l) => sum + (parseFloat(l.quantity) || 0) * (parseFloat(l.unitCost) || 0), 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate();
  };

  if (!ready || isLoading || !po || !initialized) {
    return (
      <AppShell>
        <LoadingPanel />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <button
        onClick={() => router.push(`/purchasing/purchase-orders/${id}`)}
        className="flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-4"
      >
        <ArrowLeft size={15} /> Back to {po.poNumber}
      </button>

      <h1 className="text-xl font-semibold text-ink mb-6">Edit {po.poNumber}</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Supplier</label>
            <select className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} required>
              <option value="">Select supplier…</option>
              {suppliers?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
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
                      onChange={(e) => updateLine(idx, { productId: e.target.value, unitId: '' })}
                      required
                    >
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
                    <select
                      className="input"
                      value={line.unitId}
                      onChange={(e) => updateLine(idx, { unitId: e.target.value })}
                      required
                      disabled={!product}
                    >
                      <option value="">Select…</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.unitName}
                        </option>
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
                    <label className="label">Unit Cost</label>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      value={line.unitCost}
                      onChange={(e) => updateLine(idx, { unitCost: e.target.value })}
                      required
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end sm:pb-2">
                    <span className="text-sm text-muted">
                      {formatCurrency((parseFloat(line.quantity) || 0) * (parseFloat(line.unitCost) || 0))}
                    </span>
                    {lines.length > 1 && (
                      <button type="button" onClick={() => removeLine(idx)} className="text-muted hover:text-red-600">
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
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

        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <button type="submit" disabled={updateMutation.isPending} className="btn-accent w-full sm:w-auto">
            {updateMutation.isPending ? 'Saving…' : 'Save Changes'}
          </button>
          <button
            type="button"
            className="btn-outline w-full sm:w-auto"
            onClick={() => router.push(`/purchasing/purchase-orders/${id}`)}
          >
            Discard
          </button>
        </div>
      </form>
    </AppShell>
  );
}
