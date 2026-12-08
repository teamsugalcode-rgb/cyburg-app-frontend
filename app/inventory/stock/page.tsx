'use client';

import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { Pagination } from '@/components/ui/pagination';
import { usePagedQuery } from '@/hooks/use-pagination';
import Link from 'next/link';
import { Percent } from 'lucide-react';
import { PdfButton } from '@/components/ui/pdf-button';
import { exportInventoryPdf } from '@/lib/pdf-documents';
import { productsApi, stockApi, stockMovementsApi } from '@/lib/resources';
import { formatDate, formatNumber } from '@/lib/utils';

const TYPE_COLORS: Record<string, string> = {
  PURCHASE: 'bg-emerald-100 text-emerald-700',
  SALE: 'bg-red-100 text-red-700',
  ADJUSTMENT_IN: 'bg-blue-100 text-blue-700',
  ADJUSTMENT_OUT: 'bg-orange-100 text-orange-700',
  RETURN_IN: 'bg-teal-100 text-teal-700',
  RETURN_OUT: 'bg-purple-100 text-purple-700',
};

export default function StockPage() {
  const { ready } = useRequireAuth();

  const {
    rows: stocks,
    isLoading: loadingStocks,
    pagination: stockPagination,
  } = usePagedQuery({
    queryKey: ['stock'],
    queryFn: stockApi.paged,
    enabled: ready,
  });

  const {
    rows: movements,
    isLoading: loadingMovements,
    pagination: movementPagination,
  } = usePagedQuery({
    queryKey: ['stock-movements'],
    queryFn: (paging) => stockMovementsApi.paged(paging),
    enabled: ready,
  });

  if (!ready) {
    return <AuthLoadingShell />;
  }

  return (
    <AppShell>
      <PageHeader
        title="Stock"
        description="Current on-hand levels and the inventory movement ledger."
        refresh
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/inventory/stock-levels" className="btn-outline">
              <Percent size={15} /> Stock Percentage
            </Link>
            <PdfButton label="Inventory PDF" onExport={async () => exportInventoryPdf(await productsApi.list())} />
          </div>
        }
      />

      <div className="card overflow-x-auto mb-8">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Product</th>
              <th>SKU</th>
              <th>Base Unit</th>
              <th>On Hand</th>
            </tr>
          </thead>
          <tbody>
            {loadingStocks && <LoadingTableRow colSpan={4} />}
            {!loadingStocks && stocks.length === 0 && (
              <tr>
                <td colSpan={4} className="py-8 text-center text-muted">No stock records.</td>
              </tr>
            )}
            {stocks.map((s: any) => (
              <tr key={s.id}>
                <td className="font-medium">{s.product.name}</td>
                <td className="font-mono text-xs text-muted">{s.product.sku}</td>
                <td className="text-muted">{s.product.baseUnit?.unitName}</td>
                <td className="text-muted">{formatNumber(s.baseOnHand)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...stockPagination} />
      </div>

      <h2 className="text-sm font-semibold mb-3">Movement Ledger</h2>
      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Date</th>
              <th>Product</th>
              <th>Type</th>
              <th>Quantity</th>
              <th>Base Qty</th>
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {loadingMovements && <LoadingTableRow colSpan={6} />}
            {!loadingMovements && movements.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">No stock movements yet.</td>
              </tr>
            )}
            {movements.map((m) => (
              <tr key={m.id}>
                <td className="text-muted text-xs">{formatDate(m.createdAt)}</td>
                <td className="font-medium">{m.product?.name}</td>
                <td>
                  <span className={`badge ${TYPE_COLORS[m.movementType]}`}>{m.movementType}</span>
                </td>
                <td className="text-muted">
                  {formatNumber(m.quantity)} {m.unit?.unitName}
                </td>
                <td className={Number(m.baseQuantity) >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                  {Number(m.baseQuantity) >= 0 ? '+' : ''}
                  {formatNumber(m.baseQuantity)}
                </td>
                <td className="text-muted text-xs">{m.remarks || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...movementPagination} />
      </div>
    </AppShell>
  );
}
