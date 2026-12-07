'use client';

import { useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Pencil, ShoppingCart, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { RefreshButton } from '@/components/ui/refresh-button';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { productsApi, quotationsApi } from '@/lib/resources';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';
import { PdfButton } from '@/components/ui/pdf-button';
import { exportQuotationPdf } from '@/lib/pdf-documents';

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-brand-50 text-muted',
  SENT: 'bg-amber-100 text-amber-700',
  ACCEPTED: 'bg-emerald-100 text-emerald-700',
  CONVERTED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-brand-50 text-muted',
};

export default function QuotationDetailPage() {
  const { ready } = useRequireAuth('quotations.manage');
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const qc = useQueryClient();
  const [serials, setSerials] = useState<Record<string, string[]>>({});

  const { data: quote, isLoading, isError, error } = useQuery({
    queryKey: ['quotation', id],
    queryFn: () => quotationsApi.get(id),
    enabled: ready && !!id,
  });

  const { data: products } = useQuery({
    queryKey: ['products'],
    queryFn: () => productsApi.list(),
    enabled: ready,
  });

  const statusMutation = useMutation({
    mutationFn: (status: 'SENT' | 'ACCEPTED') => quotationsApi.update(id, { status }),
    onSuccess: () => {
      toast.success('Status updated');
      qc.invalidateQueries({ queryKey: ['quotation', id] });
      qc.invalidateQueries({ queryKey: ['quotations'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to update'),
  });

  const convertMutation = useMutation({
    mutationFn: () =>
      quotationsApi.convert(
        id,
        Object.entries(serials)
          .filter(([, ids]) => ids.length)
          .map(([productId, serialIds]) => ({ productId, serialIds })),
      ),
    onSuccess: (sale) => {
      toast.success(`Converted to ${sale.saleNumber}`);
      router.push(`/sales/${sale.id}`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Conversion failed'),
  });

  const cancelMutation = useMutation({
    mutationFn: () => quotationsApi.cancel(id),
    onSuccess: () => {
      toast.success('Quotation cancelled');
      qc.invalidateQueries({ queryKey: ['quotation', id] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to cancel'),
  });

  const serializedLines = useMemo(
    () =>
      quote?.items.filter((item) => {
        const p = products?.find((x) => x.id === item.productId);
        return p?.trackSerials;
      }) ?? [],
    [quote, products],
  );

  if (!ready) return <AuthLoadingShell />;
  if (isLoading) {
    return (
      <AppShell>
        <LoadingPanel />
      </AppShell>
    );
  }
  if (isError || !quote) {
    return (
      <AppShell>
        <p className="text-sm text-red-600">{(error as any)?.response?.data?.message || 'Quotation not found'}</p>
      </AppShell>
    );
  }

  const canAct = quote.status !== 'CONVERTED' && quote.status !== 'CANCELLED';
  const subtotal = quote.items.reduce((s, i) => s + Number(i.lineTotal), 0);
  const discount = Number(quote.discount ?? 0);
  const terms = (
    [
      ['Project description', quote.projectDescription],
      ['Delivery leadtime', quote.deliveryLeadtime],
      ['Payment terms', quote.paymentTerms],
      ['Inclusions', quote.inclusions],
      ['Others', quote.otherTerms],
      ['Note', quote.remarks],
    ] as Array<[string, string | null | undefined]>
  ).filter((t): t is [string, string] => !!t[1]);

  return (
    <AppShell>
      <div className="mb-4 flex items-center justify-between gap-2">
        <button onClick={() => router.push('/sales/quotations')} className="flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft size={15} /> Back to Quotations
        </button>
        <RefreshButton iconOnly />
      </div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-ink">{quote.quoteNumber}</h1>
            <span className={`badge ${STATUS_COLORS[quote.status]}`}>{quote.status}</span>
          </div>
          <p className="mt-1 text-sm text-muted">
            {quote.customer?.name} · {formatDate(quote.createdAt)}
            {quote.validUntil ? ` · Valid until ${formatDate(quote.validUntil)}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <PdfButton onExport={() => exportQuotationPdf(quote)} label="Download PDF" />
          {canAct && (
            <>
            <button className="btn-outline" onClick={() => router.push(`/sales/quotations/${id}/edit`)}>
              <Pencil size={15} /> Edit
            </button>
            {quote.status === 'DRAFT' && (
              <button className="btn-outline" onClick={() => statusMutation.mutate('SENT')}>
                Mark sent
              </button>
            )}
            {(quote.status === 'DRAFT' || quote.status === 'SENT') && (
              <button className="btn-outline" onClick={() => statusMutation.mutate('ACCEPTED')}>
                Mark accepted
              </button>
            )}
            <button className="btn-accent" disabled={convertMutation.isPending} onClick={() => convertMutation.mutate()}>
              <ShoppingCart size={15} /> {convertMutation.isPending ? 'Converting…' : 'Convert to sale'}
            </button>
            <button className="btn-outline text-red-600" onClick={() => cancelMutation.mutate()}>
              <XCircle size={15} /> Cancel
            </button>
            </>
          )}
        </div>
      </div>

      {quote.status === 'CONVERTED' && quote.sale && (
        <button onClick={() => router.push(`/sales/${quote.sale!.id}`)} className="card mb-6 w-full p-4 text-left text-sm">
          Converted to sale <span className="font-medium">{quote.sale.saleNumber}</span>
        </button>
      )}

      {canAct && serializedLines.length > 0 && (
        <div className="card mb-6 space-y-4 p-5">
          <h2 className="text-sm font-semibold">Select serial numbers for conversion</h2>
          {serializedLines.map((item) => {
            const product = products?.find((p) => p.id === item.productId);
            const available = product?.serials?.filter((s) => s.status === 'IN_STOCK') ?? [];
            const selected = serials[item.productId] ?? [];
            return (
              <div key={item.id}>
                <div className="mb-1 text-sm font-medium">
                  {item.product?.name} · qty {formatNumber(item.quantity)}
                </div>
                <div className="flex flex-wrap gap-2">
                  {available.map((s) => {
                    const on = selected.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        className={`badge border ${on ? 'border-brand-500 bg-brand-500 text-white dark:text-black' : 'border-border'}`}
                        onClick={() =>
                          setSerials((prev) => {
                            const cur = prev[item.productId] ?? [];
                            return {
                              ...prev,
                              [item.productId]: on ? cur.filter((id) => id !== s.id) : [...cur, s.id],
                            };
                          })
                        }
                      >
                        {s.serialNumber}
                      </button>
                    );
                  })}
                  {available.length === 0 && <span className="text-xs text-muted">No in-stock serials</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Product</th>
              <th>Availability</th>
              <th>Unit</th>
              <th className="text-right">Qty</th>
              <th className="text-right">Unit Price</th>
              <th className="text-right">Line Total</th>
            </tr>
          </thead>
          <tbody>
            {quote.items.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="font-medium">{item.product?.name}</div>
                  <div className="text-xs text-muted">{item.product?.sku}</div>
                  {item.description && <div className="mt-1 whitespace-pre-line text-xs text-muted">{item.description}</div>}
                </td>
                <td className="text-muted">{item.availability || '-'}</td>
                <td className="text-muted">{item.unit?.unitName}</td>
                <td className="text-right text-muted">{formatNumber(item.quantity)}</td>
                <td className="text-right text-muted">{formatCurrency(item.unitPrice)}</td>
                <td className="text-right font-medium">{formatCurrency(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {discount > 0 && (
              <>
                <tr>
                  <td colSpan={5} className="px-4 pt-3 text-right text-sm text-muted">
                    Subtotal
                  </td>
                  <td className="px-4 pt-3 text-right text-sm">{formatCurrency(subtotal)}</td>
                </tr>
                <tr>
                  <td colSpan={5} className="px-4 pt-1 text-right text-sm text-muted">
                    Discount
                  </td>
                  <td className="px-4 pt-1 text-right text-sm">- {formatCurrency(discount)}</td>
                </tr>
              </>
            )}
            <tr>
              <td colSpan={5} className="px-4 pb-4 pt-3 text-right text-sm font-semibold">
                Total
              </td>
              <td className="px-4 pb-4 pt-3 text-right text-sm font-semibold">{formatCurrency(quote.totalAmount)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {terms.length > 0 && (
        <div className="card mt-6 p-5">
          <h2 className="mb-3 text-sm font-semibold">Special Notes and Instructions</h2>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
            {terms.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted">{label}</dt>
                <dd className="whitespace-pre-line">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </AppShell>
  );
}
