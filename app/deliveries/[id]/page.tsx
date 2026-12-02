'use client';

import { useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { RefreshButton } from '@/components/ui/refresh-button';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { PdfButton } from '@/components/ui/pdf-button';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { deliveryReceiptsApi } from '@/lib/resources';
import { exportDeliveryReceiptPdf } from '@/lib/pdf-documents';
import { DR_STATUS_COLORS, formatDate, formatDateOnly, formatNumber } from '@/lib/utils';

export default function DeliveryReceiptDetailPage() {
  const { ready } = useRequireAuth('sales.manage');
  const router = useRouter();
  const id = useParams().id as string;
  const qc = useQueryClient();

  const { data: dr, isLoading, isError, error } = useQuery({
    queryKey: ['delivery-receipt', id],
    queryFn: () => deliveryReceiptsApi.get(id),
    enabled: ready && !!id,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['delivery-receipt', id] });
    qc.invalidateQueries({ queryKey: ['delivery-receipts'] });
    qc.invalidateQueries({ queryKey: ['delivery-summary'] });
    if (dr) qc.invalidateQueries({ queryKey: ['deliverable', dr.saleId] });
  };
  const onError = (e: any) => toast.error(e?.response?.data?.message || 'Action failed');

  const deliverMutation = useMutation({
    mutationFn: (receivedBy?: string) => deliveryReceiptsApi.markDelivered(id, receivedBy),
    onSuccess: () => {
      toast.success('Marked as delivered');
      refresh();
    },
    onError,
  });

  const cancelMutation = useMutation({
    mutationFn: () => deliveryReceiptsApi.cancel(id),
    onSuccess: () => {
      toast.success('Delivery receipt cancelled');
      refresh();
    },
    onError,
  });

  // Summary of items: totals per unit.
  const byUnit = useMemo(() => {
    const m = new Map<string, { lines: number; qty: number }>();
    dr?.items.forEach((i) => {
      const u = i.unit?.unitName ?? 'unit';
      const cur = m.get(u) ?? { lines: 0, qty: 0 };
      m.set(u, { lines: cur.lines + 1, qty: cur.qty + Number(i.quantity) });
    });
    return Array.from(m.entries());
  }, [dr]);

  if (!ready) return <AuthLoadingShell />;
  if (isLoading) {
    return (
      <AppShell>
        <LoadingPanel />
      </AppShell>
    );
  }
  if (isError || !dr) {
    return (
      <AppShell>
        <p className="text-sm text-red-600">{(error as any)?.response?.data?.message || 'Delivery receipt not found'}</p>
      </AppShell>
    );
  }

  const totalQty = dr.items.reduce((s, i) => s + Number(i.quantity), 0);

  return (
    <AppShell>
      <div className="mb-4 flex items-center justify-between gap-2">
        <button onClick={() => router.push('/deliveries')} className="flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft size={15} /> Back to Delivery Receipts
        </button>
        <RefreshButton iconOnly />
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{dr.drNumber}</h1>
            <span className={`badge ${DR_STATUS_COLORS[dr.status]}`}>{dr.status}</span>
          </div>
          <p className="mt-1 text-sm text-muted">
            {dr.customer?.name || dr.customerName || 'Walk-in'} · Delivery {formatDateOnly(dr.deliveryDate)}
            {dr.createdBy?.fullName ? ` · Prepared by ${dr.createdBy.fullName}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <PdfButton onExport={() => exportDeliveryReceiptPdf(dr)} label="Download PDF" />
          {dr.status === 'PENDING' && (
            <button
              className="btn-accent"
              disabled={deliverMutation.isPending}
              onClick={() => {
                const name = window.prompt('Received by (name):', dr.receivedBy ?? '');
                if (name === null) return;
                deliverMutation.mutate(name.trim() || undefined);
              }}
            >
              <CheckCircle2 size={15} /> Mark delivered
            </button>
          )}
          {dr.status !== 'CANCELLED' && (
            <button
              className="btn-outline text-red-600"
              disabled={cancelMutation.isPending}
              onClick={() => confirm(`Cancel ${dr.drNumber}? Its quantities become deliverable again.`) && cancelMutation.mutate()}
            >
              <XCircle size={15} /> Cancel
            </button>
          )}
        </div>
      </div>

      <div className="card mb-6 grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <Info label="Sale">
          <button className="font-medium text-brand-600 hover:underline" onClick={() => router.push(`/sales/${dr.saleId}`)}>
            {dr.sale?.saleNumber}
          </button>
        </Info>
        <Info label="Delivered by">{dr.deliveredBy || '—'}</Info>
        <Info label="Received by">{dr.receivedBy || '—'}</Info>
        <Info label="Vehicle no.">{dr.vehicleNo || '—'}</Info>
        <div className="sm:col-span-2">
          <Info label="Delivery address">{dr.deliveryAddress || dr.customer?.address || '—'}</Info>
        </div>
        <Info label="Delivered at">{dr.deliveredAt ? formatDate(dr.deliveredAt) : '—'}</Info>
        <Info label="Remarks">{dr.remarks || '—'}</Info>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card overflow-x-auto lg:col-span-2">
          <div className="px-5 pb-3 pt-5">
            <h2 className="text-sm font-semibold">Items</h2>
          </div>
          <table className="table-shell">
            <thead>
              <tr>
                <th>#</th>
                <th>Product</th>
                <th>Unit</th>
                <th className="text-right">Quantity</th>
              </tr>
            </thead>
            <tbody>
              {dr.items.map((i, idx) => (
                <tr key={i.id}>
                  <td className="text-muted">{idx + 1}</td>
                  <td>
                    <div className="font-medium">{i.product?.name}</div>
                    <div className="text-xs text-muted">{i.product?.sku}</div>
                  </td>
                  <td className="text-muted">{i.unit?.unitName}</td>
                  <td className="text-right font-medium">{formatNumber(i.quantity)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3} className="px-4 pb-4 pt-3 text-right text-sm font-semibold">
                  Total quantity
                </td>
                <td className="px-4 pb-4 pt-3 text-right text-sm font-semibold">{formatNumber(totalQty)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="card h-fit p-5">
          <h2 className="mb-4 text-sm font-semibold">Summary of items</h2>
          <div className="mb-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-accent-soft p-3">
              <div className="text-xs text-muted">Line items</div>
              <div className="text-xl font-semibold">{dr.items.length}</div>
            </div>
            <div className="rounded-xl bg-accent-soft p-3">
              <div className="text-xs text-muted">Total qty</div>
              <div className="text-xl font-semibold">{formatNumber(totalQty)}</div>
            </div>
          </div>
          <ul className="divide-y divide-border-soft text-sm">
            {byUnit.map(([unit, v]) => (
              <li key={unit} className="flex items-center justify-between py-2">
                <span className="text-muted">
                  {unit} <span className="text-xs">({v.lines} line{v.lines === 1 ? '' : 's'})</span>
                </span>
                <span className="font-medium">{formatNumber(v.qty)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </AppShell>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-0.5 text-xs text-muted">{label}</div>
      <div className="text-sm font-medium">{children}</div>
    </div>
  );
}
