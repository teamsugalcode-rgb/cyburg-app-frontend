'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Pencil, Trash2, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { RefreshButton } from '@/components/ui/refresh-button';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { purchaseOrdersApi } from '@/lib/resources';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';
import { PdfButton } from '@/components/ui/pdf-button';
import { exportPurchaseOrderPdf } from '@/lib/pdf-documents';

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-amber-100 text-amber-700',
  RECEIVED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-brand-50 text-muted',
};

export default function PurchaseOrderDetailPage() {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const qc = useQueryClient();

  const { data: po, isLoading, isError, error } = useQuery({
    queryKey: ['purchase-order', id],
    queryFn: () => purchaseOrdersApi.get(id),
    enabled: ready && !!id,
  });

  const receive = useMutation({
    mutationFn: () => purchaseOrdersApi.receive(id),
    onSuccess: () => {
      toast.success('Purchase order received — stock updated');
      qc.invalidateQueries({ queryKey: ['purchase-order', id] });
      qc.invalidateQueries({ queryKey: ['purchase-orders'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['stock'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to receive order'),
  });

  const cancel = useMutation({
    mutationFn: () => purchaseOrdersApi.cancel(id),
    onSuccess: () => {
      toast.success('Purchase order cancelled');
      qc.invalidateQueries({ queryKey: ['purchase-order', id] });
      qc.invalidateQueries({ queryKey: ['purchase-orders'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to cancel order'),
  });

  const remove = useMutation({
    mutationFn: () => purchaseOrdersApi.remove(id),
    onSuccess: () => {
      toast.success('Purchase order removed');
      qc.invalidateQueries({ queryKey: ['purchase-orders'] });
      router.push('/purchasing/purchase-orders');
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to remove order'),
  });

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

  if (isError || !po) {
    return (
      <AppShell>
        <button
          onClick={() => router.push('/purchasing/purchase-orders')}
          className="flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-4"
        >
          <ArrowLeft size={15} /> Back to Purchase Orders
        </button>
        <p className="text-red-600 text-sm">
          {(error as any)?.response?.data?.message || 'Purchase order not found'}
        </p>
      </AppShell>
    );
  }

  const canMutate = po.status !== 'RECEIVED' && po.status !== 'CANCELLED';
  const canRemove = po.status !== 'RECEIVED';
  const canReceive = po.status === 'DRAFT';

  const handleCancel = () => {
    if (!confirm(`Cancel purchase order ${po.poNumber}?`)) return;
    cancel.mutate();
  };

  const handleRemove = () => {
    if (!confirm(`Remove purchase order ${po.poNumber}? This cannot be undone.`)) return;
    remove.mutate();
  };

  return (
    <AppShell>
      <div className="mb-4 flex items-center justify-between gap-2">
        <button
          onClick={() => router.push('/purchasing/purchase-orders')}
          className="flex items-center gap-1.5 text-sm text-muted hover:text-ink"
        >
          <ArrowLeft size={15} /> Back to Purchase Orders
        </button>
        <RefreshButton iconOnly />
      </div>

      <div className="flex items-start justify-between mb-6 gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-ink">{po.poNumber}</h1>
            <span className={`badge ${STATUS_COLORS[po.status]}`}>{po.status}</span>
          </div>
          <p className="text-sm text-muted mt-1">
            Created {formatDate(po.createdAt)}
            {po.createdBy?.fullName ? ` · Recorded by ${po.createdBy.fullName}` : ''}
            {po.receivedAt && ` · Received ${formatDate(po.receivedAt)}`}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <PdfButton onExport={() => exportPurchaseOrderPdf(po)} label="Download PDF" />
          {canMutate && (
            <>
              <Link href={`/purchasing/purchase-orders/${id}/edit`} className="btn-outline">
                <Pencil size={16} /> Edit
              </Link>
              <button onClick={handleCancel} disabled={cancel.isPending} className="btn-outline">
                <XCircle size={16} /> Cancel
              </button>
            </>
          )}
          {canRemove && (
            <button
              onClick={handleRemove}
              disabled={remove.isPending}
              className="btn-outline text-red-600 hover:border-red-300"
            >
              <Trash2 size={16} /> Remove
            </button>
          )}
          {canReceive && (
            <button onClick={() => receive.mutate()} disabled={receive.isPending} className="btn-accent">
              <CheckCircle2 size={16} /> {receive.isPending ? 'Receiving…' : 'Receive Order'}
            </button>
          )}
        </div>
      </div>

      <div className="card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div>
          <div className="text-xs text-muted mb-0.5">Supplier</div>
          <div className="text-sm font-medium">{po.supplier?.name || '—'}</div>
        </div>
        <div>
          <div className="text-xs text-muted mb-0.5">Total Amount</div>
          <div className="text-sm font-medium">{formatCurrency(po.totalAmount)}</div>
        </div>
        <div className="sm:col-span-2">
          <div className="text-xs text-muted mb-0.5">Remarks</div>
          <div className="text-sm font-medium text-muted">{po.remarks || '—'}</div>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <div className="px-5 pt-5 pb-3">
          <h2 className="text-sm font-semibold">Line Items</h2>
        </div>
        <table className="table-shell">
          <thead>
            <tr>
              <th>Product</th>
              <th>Unit</th>
              <th className="text-right">Qty</th>
              <th className="text-right">Unit Cost</th>
              <th className="text-right">Line Total</th>
            </tr>
          </thead>
          <tbody>
            {po.items.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="font-medium">{item.product?.name || '—'}</div>
                  {item.product?.sku && (
                    <div className="text-xs text-muted">{item.product.sku}</div>
                  )}
                </td>
                <td className="text-muted">{item.unit?.unitName || '—'}</td>
                <td className="text-right text-muted">{formatNumber(item.quantity)}</td>
                <td className="text-right text-muted">{formatCurrency(item.unitCost)}</td>
                <td className="text-right font-medium">{formatCurrency(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4} className="text-right font-semibold text-sm pt-3 pb-4 px-4">
                Total
              </td>
              <td className="text-right font-semibold text-sm pt-3 pb-4 px-4">
                {formatCurrency(po.totalAmount)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {po.status === 'RECEIVED' && (
        <p className="text-xs text-muted mt-3">
          Receiving this order posted a PURCHASE stock movement for each line item, converted into the product&apos;s
          base unit and added to on-hand stock. Received orders cannot be edited, cancelled, or removed.
        </p>
      )}
    </AppShell>
  );
}
