'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, CircleSlash, PackageX, Plus, Search, TrendingDown } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { PdfButton } from '@/components/ui/pdf-button';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useClientPagination } from '@/hooks/use-pagination';
import { exportStockLevelsPdf } from '@/lib/pdf-documents';
import { productsApi } from '@/lib/resources';
import {
  formatPercent,
  LOW_THRESHOLD,
  STOCK_LEVEL_BADGE,
  STOCK_LEVEL_BAR,
  STOCK_LEVEL_LABELS,
  toStockLevelRows,
  type StockLevelRow,
} from '@/lib/stock-levels';
import { cn, formatNumber } from '@/lib/utils';
import { useAuthStore } from '@/store/auth-store';

type View = 'all' | 'reorder' | 'out' | 'low' | 'healthy' | 'nomin';

const VIEWS: Array<{
  key: View;
  label: string;
  hint: string;
  icon: typeof AlertTriangle;
  tone: string;
  match: (r: StockLevelRow) => boolean;
}> = [
  {
    key: 'reorder',
    label: 'Needs ordering',
    hint: 'Critical: 100% of minimum or below',
    icon: AlertTriangle,
    tone: 'text-red-600',
    match: (r) => r.needsOrder,
  },
  {
    key: 'out',
    label: 'Out of stock',
    hint: 'Nothing on hand',
    icon: PackageX,
    tone: 'text-red-600',
    match: (r) => r.level === 'OUT',
  },
  {
    key: 'low',
    label: 'Low',
    hint: `101–${LOW_THRESHOLD}% of minimum`,
    icon: TrendingDown,
    tone: 'text-amber-600',
    match: (r) => r.level === 'LOW',
  },
  {
    key: 'healthy',
    label: 'Healthy',
    hint: `Above ${LOW_THRESHOLD}% of minimum`,
    icon: CheckCircle2,
    tone: 'text-emerald-600',
    match: (r) => r.level === 'HEALTHY',
  },
  {
    key: 'nomin',
    label: 'No minimum set',
    hint: 'Set a minimum to track',
    icon: CircleSlash,
    tone: 'text-muted',
    match: (r) => r.level === 'NO_MIN',
  },
];

const ALL_VIEW = { key: 'all' as const, label: 'All products', match: () => true };

function viewFromUrl(): View {
  if (typeof window === 'undefined') return 'all';
  const v = new URLSearchParams(window.location.search).get('view');
  return VIEWS.some((x) => x.key === v) ? (v as View) : 'all';
}

/** 0–200% scale; the tick in the middle marks 100% (the minimum). */
function PercentBar({ row }: { row: StockLevelRow }) {
  if (row.percent === null) return <span className="text-xs text-muted">—</span>;
  const width = Math.min(row.percent, 200) / 2;
  return (
    <div className="flex min-w-[9rem] items-center gap-2">
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-brand-50">
        <div className={cn('h-full rounded-full', STOCK_LEVEL_BAR[row.level])} style={{ width: `${width}%` }} />
        <div className="absolute inset-y-0 left-1/2 w-px bg-ink/40" title="Minimum stock (100%)" />
      </div>
      <span className="w-12 text-right text-sm font-semibold tabular-nums text-ink">{formatPercent(row.percent)}</span>
    </div>
  );
}

export default function StockLevelsPage() {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const canOrder = useAuthStore((s) => s.hasPermission('purchase_orders.manage'));
  const [view, setView] = useState<View>('all');
  const [search, setSearch] = useState('');

  useEffect(() => setView(viewFromUrl()), []);

  const selectView = (v: View) => {
    const next = v === view ? 'all' : v;
    setView(next);
    const url = next === 'all' ? window.location.pathname : `${window.location.pathname}?view=${next}`;
    window.history.replaceState(null, '', url);
  };

  const { data: products, isLoading } = useQuery({
    queryKey: ['products', 'stock-levels'],
    queryFn: () => productsApi.list(),
    enabled: ready,
  });

  const rows = useMemo(() => toStockLevelRows(products ?? []), [products]);
  const current = VIEWS.find((v) => v.key === view) ?? ALL_VIEW;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        current.match(r) &&
        (!q ||
          r.name.toLowerCase().includes(q) ||
          r.sku.toLowerCase().includes(q) ||
          (r.category ?? '').toLowerCase().includes(q) ||
          (r.brand ?? '').toLowerCase().includes(q)),
    );
  }, [rows, current, search]);

  const { pageRows, pagination } = useClientPagination(filtered, [view, search]);

  if (!ready) return <AuthLoadingShell />;

  const pdfLabel = `${current.label}${search.trim() ? ` matching "${search.trim()}"` : ''}`;

  return (
    <AppShell>
      <PageHeader
        title="Stock Percentage"
        description="On hand as a percentage of each product's minimum stock. 100% or below is critical and needs to be ordered."
        refresh
        action={
          <div className="flex flex-wrap gap-2">
            <PdfButton
              label="Stock percentage PDF"
              disabled={isLoading || filtered.length === 0}
              onExport={() => exportStockLevelsPdf(filtered, pdfLabel)}
            />
            {canOrder && (
              <Link href="/purchasing/purchase-orders/new" className="btn-accent">
                <Plus size={16} /> New Purchase Order
              </Link>
            )}
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {VIEWS.map((v) => {
          const count = rows.filter(v.match).length;
          const active = view === v.key;
          const Icon = v.icon;
          return (
            <button
              key={v.key}
              type="button"
              onClick={() => selectView(v.key)}
              aria-pressed={active}
              className={cn(
                'card min-w-0 p-4 text-left transition-colors hover:border-accent',
                active && 'border-accent ring-2 ring-accent',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-medium uppercase leading-tight tracking-wide text-muted">{v.label}</span>
                <Icon size={16} className={v.tone} />
              </div>
              <div className={cn('mt-2 text-2xl font-semibold', count > 0 ? v.tone : 'text-ink')}>
                {isLoading ? '…' : count}
              </div>
              <div className="mt-0.5 truncate text-xs text-muted" title={v.hint}>
                {v.hint}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            className="input pl-9"
            placeholder="Search by name, SKU, category, or brand…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 text-sm text-muted">
          Showing <span className="font-medium text-ink">{current.label}</span>
          {view !== 'all' && (
            <button type="button" className="text-xs font-medium text-brand-600 hover:text-brand-700" onClick={() => selectView(view)}>
              Show all
            </button>
          )}
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th className="text-right">On Hand</th>
              <th className="text-right">Minimum</th>
              <th>Stock %</th>
              <th className="text-right">Short By</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={7} />}
            {!isLoading && filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-muted">
                  {rows.length === 0 ? 'No active products.' : 'No products match this filter.'}
                </td>
              </tr>
            )}
            {pageRows.map((r) => (
              <tr
                key={r.productId}
                className="cursor-pointer hover:bg-brand-50"
                onClick={() => router.push(`/inventory/products/${r.productId}`)}
              >
                <td>
                  <div className="font-medium text-ink">{r.name}</div>
                  <div className="font-mono text-xs text-muted">{r.sku}</div>
                </td>
                <td className="text-muted">{r.category ?? '—'}</td>
                <td className="text-right tabular-nums">
                  {formatNumber(r.onHand)} <span className="text-xs text-muted">{r.unit ?? ''}</span>
                </td>
                <td className="text-right tabular-nums text-muted">{r.minimumStock > 0 ? formatNumber(r.minimumStock) : '—'}</td>
                <td>
                  <PercentBar row={r} />
                </td>
                <td className={cn('text-right tabular-nums', r.shortfall > 0 ? 'font-medium text-red-600' : 'text-muted')}>
                  {r.shortfall > 0 ? formatNumber(r.shortfall) : '—'}
                </td>
                <td>
                  <span className={`badge ${STOCK_LEVEL_BADGE[r.level]}`}>{STOCK_LEVEL_LABELS[r.level]}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...pagination} />
      </div>

      <p className="mt-3 text-xs text-muted">
        Stock % = on hand ÷ minimum stock × 100, in each product&apos;s base unit. The bar runs from 0 to 200%; the tick marks
        the minimum (100%). &ldquo;Short by&rdquo; is how much is needed to get back up to the minimum. Inactive products are
        not listed.
      </p>
    </AppShell>
  );
}
