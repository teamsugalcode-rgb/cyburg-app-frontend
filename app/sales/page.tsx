'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, Plus, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { Pagination } from '@/components/ui/pagination';
import { usePagedQuery } from '@/hooks/use-pagination';
import { salesApi } from '@/lib/resources';
import { formatCurrency, formatDate } from '@/lib/utils';

const STATUS_COLORS: Record<string, string> = {
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-brand-50 text-muted',
};

export default function SalesPage() {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const { rows: sales, isLoading, pagination } = usePagedQuery({
    queryKey: ['sales'],
    queryFn: salesApi.paged,
    enabled: ready,
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => salesApi.cancel(id),
    onSuccess: () => {
      toast.success('Sale cancelled — stock returned');
      qc.invalidateQueries({ queryKey: ['sales'] });
      qc.invalidateQueries({ queryKey: ['stock'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to cancel sale'),
  });

  if (!ready) {
    return <AuthLoadingShell />;
  }

  return (
    <AppShell>
      <PageHeader
        title="Sales"
        description="Point-of-sale transactions. Stock is deducted immediately on sale."
        refresh
        action={
          <div className="flex gap-2">
            <Link href="/sales/quotations" className="btn-outline">
              Quotations
            </Link>
            <Link href="/sales/new" className="btn-accent">
              <Plus size={16} /> New Sale
            </Link>
          </div>
        }
      />

      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Sale No.</th>
              <th>Customer</th>
              <th>Status</th>
              <th>Total</th>
              <th>Date</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={6} />}
            {!isLoading && sales.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">No sales yet.</td>
              </tr>
            )}
            {sales.map((s) => (
              <tr
                key={s.id}
                className="hover:bg-brand-50 cursor-pointer"
                onClick={() => router.push(`/sales/${s.id}`)}
              >
                <td className="font-medium text-ink">{s.saleNumber}</td>
                <td className="text-muted">{s.customerName || 'Walk-in'}</td>
                <td>
                  <span className={`badge ${STATUS_COLORS[s.status]}`}>{s.status}</span>
                </td>
                <td className="text-muted">{formatCurrency(s.totalAmount)}</td>
                <td className="text-muted text-xs">{formatDate(s.createdAt)}</td>
                <td onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-2 justify-end">
                    <Link
                      href={`/sales/${s.id}`}
                      className="text-muted hover:text-ink"
                      title="View"
                    >
                      <Eye size={15} />
                    </Link>
                    {s.status === 'COMPLETED' && (
                      <button
                        onClick={() => cancelMutation.mutate(s.id)}
                        className="text-muted hover:text-red-600"
                        title="Cancel"
                      >
                        <XCircle size={15} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...pagination} />
      </div>
    </AppShell>
  );
}
