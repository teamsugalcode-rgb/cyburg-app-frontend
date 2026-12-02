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
import { quotationsApi } from '@/lib/resources';
import { formatCurrency, formatDate } from '@/lib/utils';
import { PdfButton } from '@/components/ui/pdf-button';
import { exportQuotationsSummaryPdf } from '@/lib/pdf-documents';

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-brand-50 text-muted',
  SENT: 'bg-amber-100 text-amber-700',
  ACCEPTED: 'bg-emerald-100 text-emerald-700',
  CONVERTED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-brand-50 text-muted',
};

export default function QuotationsPage() {
  const { ready } = useRequireAuth('quotations.manage');
  const router = useRouter();
  const qc = useQueryClient();
  const { rows: quotes, isLoading, pagination } = usePagedQuery({
    queryKey: ['quotations'],
    queryFn: quotationsApi.paged,
    enabled: ready,
  });

  const cancelMutation = useMutation({
    mutationFn: quotationsApi.cancel,
    onSuccess: () => {
      toast.success('Quotation cancelled');
      qc.invalidateQueries({ queryKey: ['quotations'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to cancel'),
  });

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell>
      <PageHeader
        title="Quotations"
        description="Quote a customer, then convert the quote into a sale."
        refresh
        action={
          <div className="flex flex-wrap gap-2">
            <PdfButton
              label="Quotation summary PDF"
              disabled={pagination.total === 0}
              onExport={async () => exportQuotationsSummaryPdf(await quotationsApi.list())}
            />
            <Link href="/sales/quotations/new" className="btn-accent">
              <Plus size={16} /> New Quotation
            </Link>
          </div>
        }
      />
      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Quote No.</th>
              <th>Customer</th>
              <th>Status</th>
              <th>Total</th>
              <th>Created</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={6} />}
            {!isLoading && quotes.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">No quotations yet.</td>
              </tr>
            )}
            {quotes.map((q) => {
              const canCancel = q.status !== 'CONVERTED' && q.status !== 'CANCELLED';
              return (
                <tr
                  key={q.id}
                  className="cursor-pointer hover:bg-brand-50"
                  onClick={() => router.push(`/sales/quotations/${q.id}`)}
                >
                  <td className="font-medium text-ink">{q.quoteNumber}</td>
                  <td className="text-muted">{q.customer?.name}</td>
                  <td>
                    <span className={`badge ${STATUS_COLORS[q.status]}`}>{q.status}</span>
                  </td>
                  <td className="text-muted">{formatCurrency(q.totalAmount)}</td>
                  <td className="text-xs text-muted">{formatDate(q.createdAt)}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center gap-2">
                      <Link href={`/sales/quotations/${q.id}`} className="text-muted hover:text-ink">
                        <Eye size={15} />
                      </Link>
                      {canCancel && (
                        <button
                          onClick={() => {
                            if (confirm(`Cancel ${q.quoteNumber}?`)) cancelMutation.mutate(q.id);
                          }}
                          className="text-muted hover:text-red-600"
                        >
                          <XCircle size={15} />
                        </button>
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
