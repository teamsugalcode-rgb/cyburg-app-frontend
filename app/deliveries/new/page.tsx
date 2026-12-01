'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, PackageCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { deliveryReceiptsApi, salesApi } from '@/lib/resources';
import { formatNumber } from '@/lib/utils';

export default function NewDeliveryReceiptPage() {
  return (
    <Suspense fallback={<AuthLoadingShell />}>
      <NewDeliveryReceipt />
    </Suspense>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

function NewDeliveryReceipt() {
  const { ready } = useRequireAuth('sales.manage');
  const router = useRouter();
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const [saleId, setSaleId] = useState(searchParams.get('saleId') ?? '');
  const [qty, setQty] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    deliveryDate: today(),
    deliveryAddress: '',
    deliveredBy: '',
    receivedBy: '',
    vehicleNo: '',
    remarks: '',
  });

  const { data: sales } = useQuery({ queryKey: ['sales'], queryFn: salesApi.list, enabled: ready });
  const completedSales = useMemo(() => (sales ?? []).filter((s) => s.status === 'COMPLETED'), [sales]);

  const { data: deliverable, isLoading: loadingDeliverable } = useQuery({
    queryKey: ['deliverable', saleId],
    queryFn: () => deliveryReceiptsApi.deliverable(saleId),
    enabled: ready && !!saleId,
  });

  // Default each line to its remaining quantity, and the address to the customer's.
  useEffect(() => {
    if (!deliverable) return;
    setQty(Object.fromEntries(deliverable.items.map((i) => [i.saleItemId, String(i.remaining)])));
    setForm((f) => ({ ...f, deliveryAddress: deliverable.sale.customer?.address ?? '' }));
  }, [deliverable]);

  const lines = (deliverable?.items ?? [])
    .map((i) => ({ ...i, qty: Number(qty[i.saleItemId] || 0) }))
    .filter((i) => i.qty > 0);
  const invalid = (deliverable?.items ?? []).some((i) => Number(qty[i.saleItemId] || 0) > i.remaining + 1e-9 || Number(qty[i.saleItemId] || 0) < 0);
  const nothingLeft = deliverable && deliverable.items.every((i) => i.remaining <= 0);

  const createMutation = useMutation({
    mutationFn: () =>
      deliveryReceiptsApi.create({
        saleId,
        deliveryDate: form.deliveryDate || undefined,
        deliveryAddress: form.deliveryAddress || undefined,
        deliveredBy: form.deliveredBy || undefined,
        receivedBy: form.receivedBy || undefined,
        vehicleNo: form.vehicleNo || undefined,
        remarks: form.remarks || undefined,
        items: lines.map((l) => ({ saleItemId: l.saleItemId, quantity: l.qty })),
      }),
    onSuccess: (dr) => {
      toast.success(`${dr.drNumber} created`);
      qc.invalidateQueries({ queryKey: ['delivery-receipts'] });
      qc.invalidateQueries({ queryKey: ['deliverable', saleId] });
      router.push(`/deliveries/${dr.id}`);
    },
    onError: (e: any) => {
      const m = e?.response?.data?.message || 'Failed to create delivery receipt';
      toast.error(Array.isArray(m) ? m[0] : m);
    },
  });

  if (!ready) return <AuthLoadingShell />;

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <AppShell>
      <button onClick={() => router.back()} className="mb-4 flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={15} /> Back
      </button>
      <PageHeader title="New Delivery Receipt" description="Choose a completed sale and the quantities being delivered." />

      <div className="card mb-6 p-5">
        <label className="label">Sale</label>
        <select className="input max-w-xl" value={saleId} onChange={(e) => setSaleId(e.target.value)}>
          <option value="">Select a completed sale…</option>
          {completedSales.map((s) => (
            <option key={s.id} value={s.id}>
              {s.saleNumber} — {s.customer?.name || s.customerName || 'Walk-in'}
            </option>
          ))}
        </select>
      </div>

      {saleId && loadingDeliverable && <LoadingPanel />}

      {deliverable && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!lines.length) return toast.error('Enter at least one quantity to deliver');
            createMutation.mutate();
          }}
        >
          <div className="card mb-6 grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label">Customer</label>
              <div className="py-2 text-sm font-medium">
                {deliverable.sale.customer?.name || deliverable.sale.customerName || 'Walk-in'}
              </div>
            </div>
            <div>
              <label className="label">Delivery date</label>
              <input type="date" className="input" value={form.deliveryDate} onChange={set('deliveryDate')} required />
            </div>
            <div>
              <label className="label">Vehicle / plate no.</label>
              <input className="input" value={form.vehicleNo} onChange={set('vehicleNo')} />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="label">Delivery address</label>
              <input className="input" value={form.deliveryAddress} onChange={set('deliveryAddress')} />
            </div>
            <div>
              <label className="label">Delivered by</label>
              <input className="input" value={form.deliveredBy} onChange={set('deliveredBy')} />
            </div>
            <div>
              <label className="label">Received by</label>
              <input className="input" value={form.receivedBy} onChange={set('receivedBy')} placeholder="Can be filled on delivery" />
            </div>
            <div>
              <label className="label">Remarks</label>
              <input className="input" value={form.remarks} onChange={set('remarks')} />
            </div>
          </div>

          <div className="card mb-6 overflow-x-auto">
            <div className="px-5 pb-3 pt-5">
              <h2 className="text-sm font-semibold">Items to deliver</h2>
              {nothingLeft && <p className="mt-1 text-sm text-muted">Every item on this sale has already been delivered.</p>}
            </div>
            <table className="table-shell">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Unit</th>
                  <th className="text-right">Sold</th>
                  <th className="text-right">Delivered</th>
                  <th className="text-right">Remaining</th>
                  <th className="w-36 text-right">Deliver now</th>
                </tr>
              </thead>
              <tbody>
                {deliverable.items.map((i) => {
                  const v = Number(qty[i.saleItemId] || 0);
                  const over = v > i.remaining + 1e-9;
                  return (
                    <tr key={i.saleItemId}>
                      <td>
                        <div className="font-medium">{i.product?.name}</div>
                        <div className="text-xs text-muted">{i.product?.sku}</div>
                      </td>
                      <td className="text-muted">{i.unit?.unitName}</td>
                      <td className="text-right text-muted">{formatNumber(i.ordered)}</td>
                      <td className="text-right text-muted">{formatNumber(i.delivered)}</td>
                      <td className="text-right font-medium">{formatNumber(i.remaining)}</td>
                      <td className="text-right">
                        <input
                          type="number"
                          min={0}
                          max={i.remaining}
                          step="any"
                          disabled={i.remaining <= 0}
                          className={`input text-right ${over ? 'ring-2 ring-red-400' : ''}`}
                          value={qty[i.saleItemId] ?? ''}
                          onChange={(e) => setQty((q) => ({ ...q, [i.saleItemId]: e.target.value }))}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 text-sm">
              <div className="text-muted">
                Summary: <span className="font-medium text-ink">{lines.length}</span> line(s),{' '}
                <span className="font-medium text-ink">{formatNumber(lines.reduce((s, l) => s + l.qty, 0))}</span> total qty
              </div>
              <button type="submit" className="btn-accent" disabled={createMutation.isPending || invalid || !lines.length}>
                <PackageCheck size={16} /> {createMutation.isPending ? 'Saving…' : 'Create delivery receipt'}
              </button>
            </div>
          </div>
        </form>
      )}
    </AppShell>
  );
}
