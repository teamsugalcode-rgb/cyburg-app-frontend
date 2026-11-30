'use client';

import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { salesApi } from '@/lib/resources';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';

const STATUS_COLORS: Record<string, string> = {
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-brand-50 text-muted',
};

export default function SaleDetailPage() {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const params = useParams();
  const saleId = params.id as string;
  const qc = useQueryClient();

  const { data: sale, isLoading, isError, error } = useQuery({
    queryKey: ['sale', saleId],
    queryFn: () => salesApi.get(saleId),
    enabled: ready && !!saleId,
  });

  const cancelMutation = useMutation({
    mutationFn: () => salesApi.cancel(saleId),
    onSuccess: () => {
      toast.success('Sale cancelled — stock returned');
      qc.invalidateQueries({ queryKey: ['sale', saleId] });
      qc.invalidateQueries({ queryKey: ['sales'] });
      qc.invalidateQueries({ queryKey: ['stock'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to cancel sale'),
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

  if (isError || !sale) {
    return (
      <AppShell>
        <button onClick={() => router.push('/sales')} className="flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-4">
          <ArrowLeft size={15} /> Back to Sales
        </button>
        <p className="text-red-600 text-sm">{(error as any)?.response?.data?.message || 'Sale not found'}</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <button onClick={() => router.push('/sales')} className="flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-4">
        <ArrowLeft size={15} /> Back to Sales
      </button>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-ink">{sale.saleNumber}</h1>
            <span className={`badge ${STATUS_COLORS[sale.status]}`}>{sale.status}</span>
          </div>
          <p className="text-sm text-muted mt-1">
            {formatDate(sale.createdAt)}
            {sale.createdBy?.fullName ? ` · Recorded by ${sale.createdBy.fullName}` : ''}
          </p>
        </div>
        {sale.status === 'COMPLETED' && (
          <button
            onClick={() => cancelMutation.mutate()}
            disabled={cancelMutation.isPending}
            className="btn-outline w-full text-red-600 hover:border-red-300 sm:w-auto"
          >
            <XCircle size={15} /> Cancel Sale
          </button>
        )}
      </div>

      <div className="card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div>
          <div className="text-xs text-muted mb-0.5">Customer</div>
          <div className="text-sm font-medium">{sale.customer?.name || sale.customerName || 'Walk-in'}</div>
        </div>
        <div>
          <div className="text-xs text-muted mb-0.5">Total Amount</div>
          <div className="text-sm font-medium">{formatCurrency(sale.totalAmount)}</div>
        </div>
        <div className="sm:col-span-2">
          <div className="text-xs text-muted mb-0.5">Remarks</div>
          <div className="text-sm font-medium text-muted">{sale.remarks || '—'}</div>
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
              <th className="text-right">Unit Price</th>
              <th className="text-right">Line Total</th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="font-medium">{item.product?.name || '—'}</div>
                  {item.product?.sku && (
                    <div className="text-xs text-muted">{item.product.sku}</div>
                  )}
                  {item.serials && item.serials.length > 0 && (
                    <div className="text-xs text-muted">S/N: {item.serials.map((s) => s.serialNumber).join(', ')}</div>
                  )}
                </td>
                <td className="text-muted">{item.unit?.unitName || '—'}</td>
                <td className="text-right text-muted">{formatNumber(item.quantity)}</td>
                <td className="text-right text-muted">{formatCurrency(item.unitPrice)}</td>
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
                {formatCurrency(sale.totalAmount)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </AppShell>
  );
}
