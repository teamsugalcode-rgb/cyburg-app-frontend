'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Plus, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { Pagination } from '@/components/ui/pagination';
import { usePagedQuery } from '@/hooks/use-pagination';
import { purchaseOrdersApi } from '@/lib/resources';
import { formatCurrency, formatDate } from '@/lib/utils';
import { PdfButton } from '@/components/ui/pdf-button';
import { exportPurchaseOrdersSummaryPdf } from '@/lib/pdf-documents';

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-amber-100 text-amber-700',
  RECEIVED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-brand-50 text-muted',
};

export default function PurchaseOrdersPage() {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const { rows: pos, isLoading, pagination } = usePagedQuery({
    queryKey: ['purchase-orders'],
    queryFn: purchaseOrdersApi.paged,
    enabled: ready,
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => purchaseOrdersApi.cancel(id),
    onSuccess: () => {
      toast.success('Purchase order cancelled');
      qc.invalidateQueries({ queryKey: ['purchase-orders'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to cancel order'),
  });

  if (!ready) {
    return <AuthLoadingShell />;
  }

  const handleCancel = (id: string, poNumber: string) => {
    if (!confirm(`Cancel purchase order ${poNumber}?`)) return;
    cancelMutation.mutate(id);
  };

  return (
    <AppShell>
      <PageHeader
        title="Purchase Orders"
        description="Create draft orders, then receive them to add stock."
        refresh
        action={
          <div className="flex flex-wrap gap-2">
            <PdfButton
              label="PO summary PDF"
              disabled={pagination.total === 0}
              onExport={async () => exportPurchaseOrdersSummaryPdf(await purchaseOrdersApi.list())}
            />
            <Link href="/purchasing/purchase-orders/new" className="btn-accent">
              <Plus size={16} /> New Purchase Order
            </Link>
          </div>
        }
      />

      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>PO Number</th>
              <th>Supplier</th>
              <th>Status</th>
              <th>Total</th>
              <th>Created</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={6} />}
            {!isLoading && pos.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">No purchase orders yet.</td>
              </tr>
            )}
            {pos.map((po) => {
              const canMutate = po.status !== 'RECEIVED' && po.status !== 'CANCELLED';
              return (
                <tr
                  key={po.id}
                  className="hover:bg-brand-50 cursor-pointer"
                  onClick={() => router.push(`/purchasing/purchase-orders/${po.id}`)}
                >
                  <td className="font-medium text-ink">{po.poNumber}</td>
                  <td className="text-muted">{po.supplier?.name}</td>
                  <td>
                    <span className={`badge ${STATUS_COLORS[po.status]}`}>{po.status}</span>
                  </td>
                  <td className="text-muted">{formatCurrency(po.totalAmount)}</td>
                  <td className="text-muted text-xs">{formatDate(po.createdAt)}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center gap-2 justify-end">
                      <Link
                        href={`/purchasing/purchase-orders/${po.id}`}
                        className="text-muted hover:text-ink"
                        title="View"
                      >
                        <Eye size={15} />
                      </Link>
                      {canMutate && (
                        <>
                          <Link
                            href={`/purchasing/purchase-orders/${po.id}/edit`}
                            className="text-muted hover:text-ink"
                            title="Edit"
                          >
                            <Pencil size={15} />
                          </Link>
                          <button
                            onClick={() => handleCancel(po.id, po.poNumber)}
                            disabled={cancelMutation.isPending}
                            className="text-muted hover:text-red-600"
                            title="Cancel"
                          >
                            <XCircle size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <Pagination {...pagination} />
      </div>
    </AppShell>
  );
}
