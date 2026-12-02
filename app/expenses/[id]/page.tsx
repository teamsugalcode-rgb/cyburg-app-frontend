'use client';

import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { RefreshButton } from '@/components/ui/refresh-button';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { useRequireAuth } from '@/hooks/use-require-auth';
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

export default function ExpenseDetailPage() {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const params = useParams();
  const expenseId = params.id as string;
  const qc = useQueryClient();

  const { data: expense, isLoading, isError, error } = useQuery({
    queryKey: ['expense', expenseId],
    queryFn: () => expensesApi.get(expenseId),
    enabled: ready && !!expenseId,
  });

  const voidMutation = useMutation({
    mutationFn: () => expensesApi.void(expenseId),
    onSuccess: () => {
      toast.success('Expense voided');
      qc.invalidateQueries({ queryKey: ['expense', expenseId] });
      qc.invalidateQueries({ queryKey: ['expenses'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to void expense'),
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

  if (isError || !expense) {
    return (
      <AppShell>
        <button onClick={() => router.push('/expenses')} className="flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-4">
          <ArrowLeft size={15} /> Back to Expenses
        </button>
        <p className="text-red-600 text-sm">{(error as any)?.response?.data?.message || 'Expense not found'}</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mb-4 flex items-center justify-between gap-2">
        <button onClick={() => router.push('/expenses')} className="flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft size={15} /> Back to Expenses
        </button>
        <RefreshButton iconOnly />
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-ink">{expense.expenseNumber}</h1>
            <span className={`badge ${STATUS_COLORS[expense.status]}`}>{expense.status}</span>
          </div>
          <p className="text-sm text-muted mt-1">
            {formatDate(expense.expenseDate)}
            {expense.createdBy?.fullName ? ` · Recorded by ${expense.createdBy.fullName}` : ''}
          </p>
        </div>
        {expense.status === 'RECORDED' && (
          <button
            onClick={() => {
              if (!confirm(`Void ${expense.expenseNumber}?`)) return;
              voidMutation.mutate();
            }}
            disabled={voidMutation.isPending}
            className="btn-outline w-full text-red-600 hover:border-red-300 sm:w-auto"
          >
            <XCircle size={15} /> Void Expense
          </button>
        )}
      </div>

      <div className="card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <div className="text-xs text-muted mb-0.5">Amount</div>
          <div className="text-lg font-semibold">{formatCurrency(expense.amount)}</div>
        </div>
        <div>
          <div className="text-xs text-muted mb-0.5">Category</div>
          <div className="text-sm font-medium">{CATEGORY_LABELS[expense.category] || expense.category}</div>
        </div>
        <div>
          <div className="text-xs text-muted mb-0.5">Payment Method</div>
          <div className="text-sm font-medium">{PAYMENT_LABELS[expense.paymentMethod] || expense.paymentMethod}</div>
        </div>
        <div className="sm:col-span-2">
          <div className="text-xs text-muted mb-0.5">Description</div>
          <div className="text-sm font-medium text-muted">{expense.description || '—'}</div>
        </div>
        <div>
          <div className="text-xs text-muted mb-0.5">Reference</div>
          <div className="text-sm font-medium text-muted">{expense.reference || '—'}</div>
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <div className="text-xs text-muted mb-0.5">Remarks</div>
          <div className="text-sm font-medium text-muted">{expense.remarks || '—'}</div>
        </div>
      </div>
    </AppShell>
  );
}
