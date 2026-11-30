'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { expensesApi } from '@/lib/resources';
import type { ExpenseCategory, ExpensePaymentMethod } from '@/types';

const CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'RENT', label: 'Rent' },
  { value: 'UTILITIES', label: 'Utilities' },
  { value: 'SALARIES', label: 'Salaries' },
  { value: 'TRANSPORT', label: 'Transport' },
  { value: 'OFFICE', label: 'Office' },
  { value: 'SUPPLIES', label: 'Supplies' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
  { value: 'MISC', label: 'Misc' },
];

const PAYMENT_METHODS: { value: ExpensePaymentMethod; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'BANK', label: 'Bank' },
  { value: 'GCASH', label: 'GCash' },
  { value: 'CARD', label: 'Card' },
  { value: 'OTHER', label: 'Other' },
];

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export default function NewExpensePage() {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const [form, setForm] = useState({
    expenseDate: todayIsoDate(),
    category: 'MISC' as ExpenseCategory,
    amount: '',
    paymentMethod: 'CASH' as ExpensePaymentMethod,
    description: '',
    reference: '',
    remarks: '',
  });

  const createMutation = useMutation({
    mutationFn: () =>
      expensesApi.create({
        expenseDate: form.expenseDate,
        category: form.category,
        amount: Number(form.amount),
        paymentMethod: form.paymentMethod,
        description: form.description || undefined,
        reference: form.reference || undefined,
        remarks: form.remarks || undefined,
      }),
    onSuccess: (expense) => {
      toast.success('Expense recorded');
      router.push(`/expenses/${expense.id}`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to record expense'),
  });

  if (!ready) {
    return <AuthLoadingShell />;
  }

  return (
    <AppShell>
      <button
        onClick={() => router.push('/expenses')}
        className="flex items-center gap-1.5 text-sm text-muted hover:text-ink mb-4"
      >
        <ArrowLeft size={15} /> Back to Expenses
      </button>

      <PageHeader
        title="New Expense"
        description="Record a cash-out for operating costs."
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.amount || Number(form.amount) <= 0) {
            toast.error('Enter a valid amount');
            return;
          }
          createMutation.mutate();
        }}
        className="card p-5 max-w-xl space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Date</label>
            <input
              type="date"
              className="input"
              value={form.expenseDate}
              onChange={(e) => setForm((f) => ({ ...f, expenseDate: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="label">Amount</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              className="input"
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              placeholder="0.00"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Category</label>
            <select
              className="input"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as ExpenseCategory }))}
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Payment Method</label>
            <select
              className="input"
              value={form.paymentMethod}
              onChange={(e) =>
                setForm((f) => ({ ...f, paymentMethod: e.target.value as ExpensePaymentMethod }))
              }
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label">Description</label>
          <input
            className="input"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="e.g. Electric bill for March"
          />
        </div>

        <div>
          <label className="label">Reference (receipt / invoice no.)</label>
          <input
            className="input"
            value={form.reference}
            onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))}
            placeholder="Optional"
          />
        </div>

        <div>
          <label className="label">Remarks</label>
          <input
            className="input"
            value={form.remarks}
            onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))}
            placeholder="Optional"
          />
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2">
          <button type="button" onClick={() => router.push('/expenses')} className="btn-outline">
            Cancel
          </button>
          <button type="submit" disabled={createMutation.isPending} className="btn-accent">
            {createMutation.isPending ? 'Saving…' : 'Record Expense'}
          </button>
        </div>
      </form>
    </AppShell>
  );
}
