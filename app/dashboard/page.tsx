'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Boxes, PackageSearch, Store, TrendingUp } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { dashboardApi, productsApi } from '@/lib/resources';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';
import type { Product } from '@/types';

function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: string;
  icon: any;
  tone?: 'default' | 'warning';
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-muted uppercase tracking-wide">{label}</span>
        <div
          className={`h-8 w-8 rounded-md flex items-center justify-center ${
            tone === 'warning' ? 'bg-amber-100 text-amber-600' : 'bg-brand-50 text-brand-600'
          }`}
        >
          <Icon size={16} />
        </div>
      </div>
      <div className="text-2xl font-semibold text-ink">{value}</div>
    </div>
  );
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
  const { ready } = useRequireAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: dashboardApi.summary,
    enabled: ready,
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

  if (!ready) {
    return <AuthLoadingShell />;
  }

  return (
    <AppShell>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink">Dashboard</h1>
          <p className="text-sm text-muted mt-1">Overview of inventory, purchasing, and sales activity.</p>
        </div>
        <Link href="/pos" className="btn-accent w-full sm:w-auto">
          <Store size={16} />
          POS
        </Link>
      </div>

      {isLoading || !data || (needsProductsFallback && productsLoading) ? (
        <LoadingPanel />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <StatCard label="Total Products" value={formatNumber(data.totalProducts, 0)} icon={PackageSearch} />
            <StatCard label="Current Stock Value" value={formatCurrency(data.currentStockValue)} icon={TrendingUp} />
            <StatCard
              label="Low Stock Items"
              value={formatNumber(data.lowStockCount, 0)}
              icon={AlertTriangle}
              tone={data.lowStockCount > 0 ? 'warning' : 'default'}
            />
            <StatCard label="Recent Movements" value={formatNumber(data.recentStockMovements.length, 0)} icon={Boxes} />
          </div>

          <div className="card overflow-x-auto mb-6">
            <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
              <h2 className="text-sm font-semibold">Products — Remaining Stock</h2>
              <Link href="/inventory/products" className="text-xs font-medium text-brand-600 hover:text-brand-700">
                View all
              </Link>
            </div>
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
                  productsRemainingStock.map((p) => (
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
                    <li key={po.id} className="flex items-center justify-between text-sm">
                      <div>
                        <div className="font-medium text-ink">{po.poNumber}</div>
                        <div className="text-xs text-muted">{po.supplier?.name}</div>
                      </div>
                      <span className="text-muted">{formatCurrency(po.totalAmount)}</span>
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
                    <li key={s.id} className="flex items-center justify-between text-sm">
                      <div>
                        <div className="font-medium text-ink">{s.saleNumber}</div>
                        <div className="text-xs text-muted">{s.customerName || 'Walk-in'}</div>
                      </div>
                      <span className="text-muted">{formatCurrency(s.totalAmount)}</span>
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
