'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { reportsApi } from '@/lib/resources';
import { cn, formatCurrency, formatDate, formatNumber } from '@/lib/utils';

const TABS = [
  { key: 'stock-valuation', label: 'Stock Valuation' },
  { key: 'sales', label: 'Sales' },
  { key: 'purchases', label: 'Purchases' },
  { key: 'expenses', label: 'Expenses' },
] as const;

export default function ReportsPage() {
  const { ready } = useRequireAuth();
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('stock-valuation');

  if (!ready) {
    return <AuthLoadingShell />;
  }

  return (
    <AppShell>
      <PageHeader title="Reports" description="Stock valuation, sales, purchasing, and expense summaries." />

      <div className="flex gap-1 mb-5 border-b border-border overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap',
              tab === t.key ? 'border-brand-500 text-ink' : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'stock-valuation' && <StockValuationReport />}
      {tab === 'sales' && <SalesReport />}
      {tab === 'purchases' && <PurchasesReport />}
      {tab === 'expenses' && <ExpensesReport />}
    </AppShell>
  );
}

function StockValuationReport() {
  const { data, isLoading } = useQuery({ queryKey: ['report-stock-valuation'], queryFn: reportsApi.stockValuation });
  const totalValue = data?.reduce((sum: number, row: any) => sum + row.value, 0) || 0;

  return (
    <div className="card overflow-x-auto">
      <table className="table-shell">
        <thead>
          <tr>
            <th>SKU</th>
            <th>Product</th>
            <th>On Hand</th>
            <th>Cost Price</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          {isLoading && <LoadingTableRow colSpan={5} />}
          {data?.map((row: any) => (
            <tr key={row.productId}>
              <td className="font-mono text-xs text-muted">{row.sku}</td>
              <td className="font-medium">{row.name}</td>
              <td className="text-muted">{formatNumber(row.onHand)} {row.unit}</td>
              <td className="text-muted">{formatCurrency(row.costPrice)}</td>
              <td className="text-muted">{formatCurrency(row.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex justify-end px-4 py-3 border-t border-border">
        <div className="text-sm">
          <span className="text-muted mr-2">Total Stock Value</span>
          <span className="font-semibold text-base">{formatCurrency(totalValue)}</span>
        </div>
      </div>
    </div>
  );
}

function SalesReport() {
  const { data, isLoading } = useQuery({ queryKey: ['report-sales'], queryFn: () => reportsApi.sales() });

  return (
    <div>
      <div className="card p-5 mb-4 flex gap-8">
        <div>
          <div className="text-xs text-muted uppercase tracking-wide mb-1">Total Revenue</div>
          <div className="text-xl font-semibold">{formatCurrency(data?.totalRevenue || 0)}</div>
        </div>
        <div>
          <div className="text-xs text-muted uppercase tracking-wide mb-1">Completed Sales</div>
          <div className="text-xl font-semibold">{data?.count || 0}</div>
        </div>
      </div>
      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Sale No.</th>
              <th>Customer</th>
              <th>Date</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={4} />}
            {data?.sales?.map((s: any) => (
              <tr key={s.id}>
                <td className="font-medium">{s.saleNumber}</td>
                <td className="text-muted">{s.customerName || 'Walk-in'}</td>
                <td className="text-muted text-xs">{formatDate(s.createdAt)}</td>
                <td className="text-muted">{formatCurrency(s.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PurchasesReport() {
  const { data, isLoading } = useQuery({ queryKey: ['report-purchases'], queryFn: () => reportsApi.purchases() });

  return (
    <div>
      <div className="card p-5 mb-4 flex gap-8">
        <div>
          <div className="text-xs text-muted uppercase tracking-wide mb-1">Total Spend</div>
          <div className="text-xl font-semibold">{formatCurrency(data?.totalSpend || 0)}</div>
        </div>
        <div>
          <div className="text-xs text-muted uppercase tracking-wide mb-1">Received Orders</div>
          <div className="text-xl font-semibold">{data?.count || 0}</div>
        </div>
      </div>
      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>PO Number</th>
              <th>Supplier</th>
              <th>Date</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={4} />}
            {data?.purchases?.map((p: any) => (
              <tr key={p.id}>
                <td className="font-medium">{p.poNumber}</td>
                <td className="text-muted">{p.supplier?.name}</td>
                <td className="text-muted text-xs">{formatDate(p.createdAt)}</td>
                <td className="text-muted">{formatCurrency(p.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  RENT: 'Rent',
  UTILITIES: 'Utilities',
  SALARIES: 'Salaries',
  TRANSPORT: 'Transport',
  OFFICE: 'Office',
  SUPPLIES: 'Supplies',
  MAINTENANCE: 'Maintenance',
  MISC: 'Misc',
};

function ExpensesReport() {
  const { data, isLoading } = useQuery({ queryKey: ['report-expenses'], queryFn: () => reportsApi.expenses() });
  const byCategory = data?.byCategory
    ? Object.entries(data.byCategory as Record<string, number>).sort((a, b) => b[1] - a[1])
    : [];

  return (
    <div>
      <div className="card p-5 mb-4 flex flex-wrap gap-8">
        <div>
          <div className="text-xs text-muted uppercase tracking-wide mb-1">Total Expenses</div>
          <div className="text-xl font-semibold">{formatCurrency(data?.totalSpend || 0)}</div>
        </div>
        <div>
          <div className="text-xs text-muted uppercase tracking-wide mb-1">Recorded</div>
          <div className="text-xl font-semibold">{data?.count || 0}</div>
        </div>
      </div>

      {byCategory.length > 0 && (
        <div className="card p-5 mb-4">
          <div className="text-xs text-muted uppercase tracking-wide mb-3">By Category</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {byCategory.map(([category, amount]) => (
              <div key={category}>
                <div className="text-xs text-muted">{EXPENSE_CATEGORY_LABELS[category] || category}</div>
                <div className="text-sm font-semibold">{formatCurrency(amount)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Expense No.</th>
              <th>Category</th>
              <th>Date</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={4} />}
            {data?.expenses?.map((e: any) => (
              <tr key={e.id}>
                <td className="font-medium">{e.expenseNumber}</td>
                <td className="text-muted">{EXPENSE_CATEGORY_LABELS[e.category] || e.category}</td>
                <td className="text-muted text-xs">{formatDate(e.expenseDate)}</td>
                <td className="text-muted">{formatCurrency(e.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
