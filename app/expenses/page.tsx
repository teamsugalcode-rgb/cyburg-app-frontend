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
import { expensesApi } from '@/lib/resources';
import { formatCurrency, formatDate } from '@/lib/utils';

const STATUS_COLORS: Record<string, string> = {
  RECORDED: 'bg-emerald-100 text-emerald-700',
  VOIDED: 'bg-brand-50 text-muted',
};

const CATEGORY_LABELS: Record<string, string> = {
  RENT: 'Rent',
  UTILITIES: 'Utilities',
  SALARIES: 'Salaries',
  TRANSPORT: 'Transport',
  OFFICE: 'Office',
  SUPPLIES: 'Supplies',
  MAINTENANCE: 'Maintenance',
  MISC: 'Misc',
};

const PAYMENT_LABELS: Record<string, string> = {
  CASH: 'Cash',
  BANK: 'Bank',
  GCASH: 'GCash',
  CARD: 'Card',
  OTHER: 'Other',
};

export default function ExpensesPage() {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const { rows: expenses, isLoading, pagination } = usePagedQuery({
    queryKey: ['expenses'],
    queryFn: expensesApi.paged,
    enabled: ready,
  });

  const voidMutation = useMutation({
    mutationFn: (id: string) => expensesApi.void(id),
    onSuccess: () => {
      toast.success('Expense voided');
      qc.invalidateQueries({ queryKey: ['expenses'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to void expense'),
  });

  if (!ready) {
    return <AuthLoadingShell />;
  }

  return (
    <AppShell>
      <PageHeader
        title="Expenses"
        description="Log cash-out transactions such as rent, utilities, and other operating costs."
        refresh
        action={
          <Link href="/expenses/new" className="btn-accent">
            <Plus size={16} /> New Expense
          </Link>
        }
      />

      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Expense No.</th>
              <th>Date</th>
              <th>Category</th>
              <th>Payment</th>
              <th>Description</th>
              <th>Status</th>
              <th>Amount</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={8} />}
            {!isLoading && expenses.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center text-muted py-8">No expenses recorded yet.</td>
              </tr>
            )}
            {expenses.map((e) => (
              <tr
                key={e.id}
                className="hover:bg-brand-50 cursor-pointer"
                onClick={() => router.push(`/expenses/${e.id}`)}
              >
                <td className="font-medium text-ink">{e.expenseNumber}</td>
                <td className="text-muted text-xs">{formatDate(e.expenseDate)}</td>
                <td className="text-muted">{CATEGORY_LABELS[e.category] || e.category}</td>
                <td className="text-muted">{PAYMENT_LABELS[e.paymentMethod] || e.paymentMethod}</td>
                <td className="text-muted max-w-[220px] truncate">{e.description || '—'}</td>
                <td>
                  <span className={`badge ${STATUS_COLORS[e.status]}`}>{e.status}</span>
                </td>
                <td className="text-muted">{formatCurrency(e.amount)}</td>
                <td onClick={(ev) => ev.stopPropagation()}>
                  <div className="flex items-center gap-2 justify-end">
                    <Link
                      href={`/expenses/${e.id}`}
                      className="text-muted hover:text-ink"
                      title="View"
                    >
                      <Eye size={15} />
                    </Link>
                    {e.status === 'RECORDED' && (
                      <button
                        onClick={() => {
                          if (!confirm(`Void ${e.expenseNumber}?`)) return;
                          voidMutation.mutate(e.id);
                        }}
                        className="text-muted hover:text-red-600"
                        title="Void"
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
