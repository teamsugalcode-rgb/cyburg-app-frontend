'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Boxes, PackageSearch, PiggyBank, Store, TrendingUp } from 'lucide-react';
import { formatPercent, presetRange } from '@/components/reports/profit-report';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { Pagination } from '@/components/ui/pagination';
import { RefreshButton } from '@/components/ui/refresh-button';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useClientPagination } from '@/hooks/use-pagination';
import { dashboardApi, productsApi, reportsApi } from '@/lib/resources';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';
import type { Product } from '@/types';

function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'default',
  href,
  hint,
  className = '',
}: {
  label: string;
  value: string;
  icon: any;
  tone?: 'default' | 'warning' | 'danger';
  className?: string;
  /** Makes the whole card a link. */
  href?: string;
  hint?: string;
}) {
  const body = (
    <>
      <div className="mb-2 flex items-start justify-between gap-2 sm:mb-3">
        <span className="text-[11px] font-medium uppercase leading-tight tracking-wide text-muted sm:text-xs">{label}</span>
        <div
          className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center sm:h-10 sm:w-10 ${
            tone === 'warning'
              ? 'bg-accent-soft text-amber-600'
              : tone === 'danger'
                ? 'bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400'
                : 'border border-border text-ink'
          }`}
        >
          <Icon size={16} />
        </div>
      </div>
      <div
        className={`truncate text-lg font-semibold sm:text-2xl ${tone === 'danger' ? 'text-red-600 dark:text-red-400' : 'text-ink'}`}
        title={value}
      >
        {value}
      </div>
      {hint && <div className="mt-1 truncate text-xs font-medium text-brand-600 group-hover:text-brand-700">{hint}</div>}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className={`group card block min-w-0 p-4 transition-colors hover:border-accent focus-visible:ring-2 focus-visible:ring-accent sm:p-5 ${className}`}
      >
        {body}
      </Link>
    );
  }
  return <div className={`card min-w-0 p-4 sm:p-5 ${className}`}>{body}</div>;
}

function mapProductToRemainingStock(p: Product) {
  const onHand = p.stock?.baseOnHand ?? '0';
  return {
    productId: p.id,
    name: p.name,
    sku: p.sku,
    onHand,
    minimumStock: p.minimumStock,
    baseUnitName: p.baseUnit?.unitName ?? null,
    isLowStock: Number(onHand) <= Number(p.minimumStock),
  };
}

export default function DashboardPage() {
  const { ready, hasPermission } = useRequireAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: dashboardApi.summary,
    enabled: ready,
  });

  // Net profit for this month; only fetched (and shown) for users who can view reports.
  const canViewReports = ready && hasPermission('reports.view');
  const month = presetRange('this-month');
  const { data: profit } = useQuery({
    queryKey: ['report-profit', month],
    queryFn: () => reportsApi.profit(month.from, month.to),
    enabled: canViewReports,
    retry: false,
  });

  const needsProductsFallback = Boolean(data) && !data?.productsRemainingStock;
  const { data: productsFallback, isLoading: productsLoading } = useQuery({
    queryKey: ['products', 'dashboard-remaining-stock'],
    queryFn: () => productsApi.list(),
    enabled: ready && needsProductsFallback,
  });

  const productsRemainingStock =
    data?.productsRemainingStock ??
    (productsFallback ?? []).filter((p) => p.isActive).map(mapProductToRemainingStock);
  const { pageRows: stockRows, pagination: stockPagination } = useClientPagination(productsRemainingStock, undefined, 10);

  if (!ready) {
    return <AuthLoadingShell />;
  }

  return (
    <AppShell>
      <div className="mb-5 flex items-start justify-between gap-3 sm:mb-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-4xl">Dashboard</h1>
          <p className="mt-1 text-xs text-muted sm:text-sm">Overview of inventory, purchasing, and sales activity.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <RefreshButton iconOnly />
          <Link href="/pos" className="btn-accent">
            <Store size={16} />
            POS
          </Link>
        </div>
      </div>

      {isLoading || !data || (needsProductsFallback && productsLoading) ? (
        <LoadingPanel />
      ) : (
        <>
          <div className={`mb-6 grid grid-cols-2 gap-3 sm:mb-8 sm:gap-4 ${canViewReports ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
            {canViewReports && (
              <StatCard
                className="col-span-2 lg:col-span-1"
                label="Net Profit (This Month)"
                value={profit ? formatCurrency(profit.totals.netProfit) : '—'}
                icon={PiggyBank}
                tone={profit && profit.totals.netProfit < 0 ? 'danger' : 'default'}
                href="/reports"
                hint={profit ? `${formatPercent(profit.totals.netMargin)} of revenue · View report →` : 'View report →'}
              />
            )}
            <StatCard label="Total Products" value={formatNumber(data.totalProducts, 0)} icon={PackageSearch} />
            <StatCard label="Current Stock Value" value={formatCurrency(data.currentStockValue)} icon={TrendingUp} />
            <StatCard
              label="Low Stock Items"
              value={formatNumber(data.lowStockCount, 0)}
              icon={AlertTriangle}
              tone={data.lowStockCount > 0 ? 'warning' : 'default'}
              href="/inventory/stock-levels?view=reorder"
              hint="View stock percentage →"
            />
            <StatCard label="Recent Movements" value={formatNumber(data.recentStockMovements.length, 0)} icon={Boxes} />
          </div>

          <div className="card mb-6">
            <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
              <h2 className="min-w-0 truncate text-sm font-semibold">Products — Remaining Stock</h2>
              <Link href="/inventory/products" className="shrink-0 text-xs font-medium text-brand-600 hover:text-brand-700">
                View all
              </Link>
            </div>

            {/* Mobile: stacked list */}
            <ul className="divide-y divide-border-soft border-t border-border sm:hidden">
              {productsRemainingStock.length === 0 ? (
                <li className="py-8 text-center text-sm text-muted">No products found.</li>
              ) : (
                stockRows.map((p) => (
                  <li key={p.productId} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-ink">{p.name}</div>
                      <div className="truncate font-mono text-xs text-muted">{p.sku}</div>
                      <div className="mt-1 text-xs text-muted">
                        {formatNumber(p.onHand)} {p.baseUnitName || ''} · min {formatNumber(p.minimumStock)}
                      </div>
                    </div>
                    <span
                      className={`badge shrink-0 ${
                        p.isLowStock ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {p.isLowStock ? 'Low stock' : 'OK'}
                    </span>
                  </li>
                ))
              )}
            </ul>

            {/* Tablet & desktop: table */}
            <div className="hidden overflow-x-auto sm:block">
            <table className="table-shell">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Name</th>
                  <th>Unit</th>
                  <th>Remaining</th>
                  <th>Min Stock</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {productsRemainingStock.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center text-muted py-8">
                      No products found.
                    </td>
                  </tr>
                ) : (
                  stockRows.map((p) => (
                    <tr key={p.productId}>
                      <td className="font-mono text-xs text-muted">{p.sku}</td>
                      <td className="font-medium text-ink">{p.name}</td>
                      <td className="text-muted">{p.baseUnitName || '—'}</td>
                      <td className="text-muted">{formatNumber(p.onHand)}</td>
                      <td className="text-muted">{formatNumber(p.minimumStock)}</td>
                      <td>
                        <span
                          className={`badge ${
                            p.isLowStock ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {p.isLowStock ? 'Low stock' : 'OK'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </div>
            <Pagination {...stockPagination} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="card p-5">
              <h2 className="text-sm font-semibold mb-4">Low Stock</h2>
              {data.lowStockProducts.length === 0 ? (
                <p className="text-sm text-muted">No products are below their minimum stock level.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.lowStockProducts.map((p) => (
                    <li key={p.productId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium text-ink">{p.name}</div>
                        <div className="text-xs text-muted">{p.sku}</div>
                      </div>
                      <span className="badge bg-amber-100 text-amber-700">
                        {formatNumber(p.onHand)} on hand · min {formatNumber(p.minimumStock)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-5">
              <h2 className="text-sm font-semibold mb-4">Recent Stock Movements</h2>
              {data.recentStockMovements.length === 0 ? (
                <p className="text-sm text-muted">No movements recorded yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.recentStockMovements.slice(0, 6).map((m) => (
                    <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium text-ink">{m.product?.name}</div>
                        <div className="text-xs text-muted">{formatDate(m.createdAt)}</div>
                      </div>
                      <span
                        className={`badge ${
                          Number(m.baseQuantity) >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {Number(m.baseQuantity) >= 0 ? '+' : ''}
                        {formatNumber(m.baseQuantity)} {m.movementType}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="card p-5">
              <h2 className="text-sm font-semibold mb-4">Recent Purchases</h2>
              {data.recentPurchases.length === 0 ? (
                <p className="text-sm text-muted">No purchase orders yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.recentPurchases.slice(0, 6).map((po) => (
                    <li key={po.id} className="flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium text-ink">{po.poNumber}</div>
                        <div className="truncate text-xs text-muted">{po.supplier?.name}</div>
                      </div>
                      <span className="shrink-0 text-muted">{formatCurrency(po.totalAmount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-5">
              <h2 className="text-sm font-semibold mb-4">Recent Sales</h2>
              {data.recentSales.length === 0 ? (
                <p className="text-sm text-muted">No sales recorded yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.recentSales.slice(0, 6).map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium text-ink">{s.saleNumber}</div>
                        <div className="truncate text-xs text-muted">{s.customerName || 'Walk-in'}</div>
                      </div>
                      <span className="shrink-0 text-muted">{formatCurrency(s.totalAmount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
