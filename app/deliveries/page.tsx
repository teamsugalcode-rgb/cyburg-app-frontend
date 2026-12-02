'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { PdfButton } from '@/components/ui/pdf-button';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { Pagination } from '@/components/ui/pagination';
import { useClientPagination, usePagedQuery } from '@/hooks/use-pagination';
import { deliveryReceiptsApi } from '@/lib/resources';
import { exportDeliverySummaryPdf } from '@/lib/pdf-documents';
import { cn, DR_STATUS_COLORS, formatDateOnly, formatNumber } from '@/lib/utils';


type Tab = 'receipts' | 'summary';

export default function DeliveriesPage() {
  const { ready } = useRequireAuth('sales.manage');
  const [tab, setTab] = useState<Tab>('receipts');

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell>
      <PageHeader
        title="Delivery Receipts"
        description="Record goods delivered to customers against completed sales."
        refresh
        action={
          <Link href="/deliveries/new" className="btn-accent">
            <Plus size={16} /> New Delivery Receipt
          </Link>
        }
      />

      <div className="mb-5 inline-flex gap-1 rounded-full border border-border bg-surface p-1">
        {(
          [
            ['receipts', 'Receipts'],
            ['summary', 'Items Summary'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              'rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
              tab === key ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'receipts' ? <ReceiptsList /> : <ItemsSummary />}
    </AppShell>
  );
}

function ReceiptsList() {
  const router = useRouter();
  const { rows: data, isLoading, pagination } = usePagedQuery({
    queryKey: ['delivery-receipts'],
    queryFn: deliveryReceiptsApi.paged,
  });

  return (
    <div className="card overflow-x-auto">
      <table className="table-shell">
        <thead>
          <tr>
            <th>DR No.</th>
            <th>Sale</th>
            <th>Customer</th>
            <th>Delivery Date</th>
            <th className="text-right">Items</th>
            <th className="text-right">Total Qty</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {isLoading && <LoadingTableRow colSpan={7} />}
          {!isLoading && data.length === 0 && (
            <tr>
              <td colSpan={7} className="py-10 text-center text-sm text-muted">
                No delivery receipts yet. Create one from a completed sale.
              </td>
            </tr>
          )}
          {data.map((dr) => (
            <tr key={dr.id} className="cursor-pointer hover:bg-brand-50" onClick={() => router.push(`/deliveries/${dr.id}`)}>
              <td className="font-medium text-ink">{dr.drNumber}</td>
              <td className="text-muted">{dr.sale?.saleNumber}</td>
              <td className="text-muted">{dr.customer?.name || dr.customerName || 'Walk-in'}</td>
              <td className="text-xs text-muted">{formatDateOnly(dr.deliveryDate)}</td>
              <td className="text-right text-muted">{dr.items.length}</td>
              <td className="text-right text-muted">
                {formatNumber(dr.items.reduce((s, i) => s + Number(i.quantity), 0))}
              </td>
              <td>
                <span className={`badge ${DR_STATUS_COLORS[dr.status]}`}>{dr.status}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination {...pagination} />
    </div>
  );
}

function ItemsSummary() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [status, setStatus] = useState<'' | 'PENDING' | 'DELIVERED'>('');
  const params = { from: from || undefined, to: to || undefined, status: status || undefined };

  const { data, isLoading } = useQuery({
    queryKey: ['delivery-summary', params],
    queryFn: () => deliveryReceiptsApi.summary(params),
  });
  const { pageRows, pagination } = useClientPagination(data?.items, params);

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="label">From</label>
            <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="label">To</label>
            <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="">Pending + delivered</option>
              <option value="DELIVERED">Delivered only</option>
              <option value="PENDING">Pending only</option>
            </select>
          </div>
        </div>
        <PdfButton
          label="Export summary PDF"
          variant="accent"
          disabled={!data}
          onExport={() => exportDeliverySummaryPdf(data!, params)}
        />
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Delivery Receipts', data?.receiptCount ?? 0],
          ['Delivered', data?.deliveredCount ?? 0],
          ['Pending', data?.pendingCount ?? 0],
          ['Products', data?.lineCount ?? 0],
        ].map(([label, value]) => (
          <div key={label} className="card p-5">
            <div className="mb-1 text-xs uppercase tracking-wide text-muted">{label}</div>
            <div className="text-2xl font-semibold">{value}</div>
          </div>
        ))}
      </div>

      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Product</th>
              <th>Unit</th>
              <th className="text-right">DRs</th>
              <th className="text-right">Delivered</th>
              <th className="text-right">Pending</th>
              <th className="text-right">Total Qty</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={7} />}
            {!isLoading && data?.items.length === 0 && (
              <tr>
                <td colSpan={7} className="py-10 text-center text-sm text-muted">
                  No delivered items in this period.
                </td>
              </tr>
            )}
            {pageRows.map((r) => (
              <tr key={`${r.productId}-${r.unit}`}>
                <td className="font-mono text-xs text-muted">{r.sku}</td>
                <td className="font-medium">{r.name}</td>
                <td className="text-muted">{r.unit}</td>
                <td className="text-right text-muted">{r.receiptCount}</td>
                <td className="text-right text-muted">{formatNumber(r.deliveredQuantity)}</td>
                <td className="text-right text-muted">{formatNumber(r.pendingQuantity)}</td>
                <td className="text-right font-semibold">{formatNumber(r.quantity)}</td>
              </tr>
            ))}
          </tbody>
          {data && data.items.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={6} className="px-4 pb-4 pt-3 text-right text-sm font-semibold">
                  Total quantity
                </td>
                <td className="px-4 pb-4 pt-3 text-right text-sm font-semibold">{formatNumber(data.totalQuantity)}</td>
              </tr>
            </tfoot>
          )}
        </table>
        <Pagination {...pagination} />
      </div>
    </div>
  );
}
