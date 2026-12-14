'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { PdfButton } from '@/components/ui/pdf-button';
import { Pagination } from '@/components/ui/pagination';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useClientPagination } from '@/hooks/use-pagination';
import { reportsApi } from '@/lib/resources';
import { exportReportPdf, fileStamp, pdfDate, pdfMoney, pdfNumber, type PdfTableSection } from '@/lib/pdf';
import { cn, formatCurrency, formatDate, formatNumber } from '@/lib/utils';
import { ProfitPresetBar, ProfitReportView, formatPercent, formatPeriod, presetRange } from '@/components/reports/profit-report';
import type { CustomersReport, ProductsReport, ProfitReport } from '@/types';

type TabKey = 'profit' | 'products' | 'customers' | 'stock-valuation' | 'sales' | 'purchases' | 'expenses';
type Range = { from?: string; to?: string };

const TABS: Array<{ key: TabKey; label: string; dated?: boolean }> = [
  { key: 'profit', label: 'Profit', dated: true },
  { key: 'products', label: 'Products' },
  { key: 'customers', label: 'Customers' },
  { key: 'stock-valuation', label: 'Stock Valuation' },
  { key: 'sales', label: 'Sales', dated: true },
  { key: 'purchases', label: 'Purchases', dated: true },
  { key: 'expenses', label: 'Expenses', dated: true },
];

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

/** End-of-day so a "to" date includes the whole day. */
const toEnd = (to?: string) => (to ? `${to}T23:59:59.999` : undefined);

// ---------- report definitions: query + PDF section ----------

function reportQuery(key: TabKey, range: Range) {
  switch (key) {
    case 'profit':
      return { queryKey: ['report-profit', range], queryFn: () => reportsApi.profit(range.from, range.to) };
    case 'products':
      return { queryKey: ['report-products'], queryFn: reportsApi.products };
    case 'customers':
      return { queryKey: ['report-customers'], queryFn: reportsApi.customers };
    case 'stock-valuation':
      return { queryKey: ['report-stock-valuation'], queryFn: reportsApi.stockValuation };
    case 'sales':
      return { queryKey: ['report-sales', range], queryFn: () => reportsApi.sales(range.from, toEnd(range.to)) };
    case 'purchases':
      return { queryKey: ['report-purchases', range], queryFn: () => reportsApi.purchases(range.from, toEnd(range.to)) };
    case 'expenses':
      return { queryKey: ['report-expenses', range], queryFn: () => reportsApi.expenses(range.from, range.to) };
  }
}

function rangeLabel(range: Range) {
  if (!range.from && !range.to) return 'All dates';
  return `${range.from ? pdfDate(range.from) : 'Start'} to ${range.to ? pdfDate(range.to) : 'today'}`;
}

function profitPdfSections(d: ProfitReport, range: Range): PdfTableSection[] {
  const t = d.totals;
  return [
    {
      heading: 'Profit Report',
      description: `Revenue - cost of goods sold - expenses | ${rangeLabel(range)}${
        t.estimatedLines > 0 ? ` | ${t.estimatedLines} older sale line(s) costed at current cost price` : ''
      }`,
      stats: [
        { label: 'Revenue', value: pdfMoney(t.revenue) },
        { label: 'Cost of goods sold', value: pdfMoney(t.cogs) },
        { label: `Gross profit (${formatPercent(t.grossMargin)})`, value: pdfMoney(t.grossProfit) },
        { label: 'Expenses', value: pdfMoney(t.expenses) },
        { label: `Net profit (${formatPercent(t.netMargin)})`, value: pdfMoney(t.netProfit) },
      ],
      columns: [
        { header: d.granularity === 'day' ? 'Day' : 'Month' },
        { header: 'Revenue', align: 'right', width: 32 },
        { header: 'Cost of goods', align: 'right', width: 32 },
        { header: 'Gross profit', align: 'right', width: 32 },
        { header: 'Expenses', align: 'right', width: 32 },
        { header: 'Net profit', align: 'right', width: 32 },
      ],
      rows: d.trend.map((p) => [
        formatPeriod(p.period, d.granularity),
        pdfMoney(p.revenue),
        pdfMoney(p.cogs),
        pdfMoney(p.grossProfit),
        pdfMoney(p.expenses),
        pdfMoney(p.netProfit),
      ]),
      foot: ['Total', pdfMoney(t.revenue), pdfMoney(t.cogs), pdfMoney(t.grossProfit), pdfMoney(t.expenses), pdfMoney(t.netProfit)],
      emptyText: 'No sales or expenses in this period.',
    },
    {
      heading: 'Gross Profit by Product',
      description: 'Revenue minus the cost of the items sold. Expenses are not split by product.',
      columns: [
        { header: 'SKU', width: 30 },
        { header: 'Product' },
        { header: 'Revenue', align: 'right', width: 32 },
        { header: 'Cost of goods', align: 'right', width: 32 },
        { header: 'Gross profit', align: 'right', width: 32 },
        { header: 'Margin', align: 'right', width: 20 },
      ],
      rows: d.byProduct.map((r) => [r.sku, r.name, pdfMoney(r.revenue), pdfMoney(r.cogs), pdfMoney(r.grossProfit), formatPercent(r.margin)]),
      foot: ['', 'Total', pdfMoney(t.revenue), pdfMoney(t.cogs), pdfMoney(t.grossProfit), formatPercent(t.grossMargin)],
      emptyText: 'No sales in this period.',
    },
  ];
}

function toPdfSections(key: TabKey, data: any, range: Range): PdfTableSection[] {
  return key === 'profit' ? profitPdfSections(data as ProfitReport, range) : [toPdfSection(key, data, range)];
}

function toPdfSection(key: Exclude<TabKey, 'profit'>, data: any, range: Range): PdfTableSection {
  switch (key) {
    case 'products': {
      const d = data as ProductsReport;
      return {
        heading: 'Products Report',
        description: 'Product catalogue with stock on hand, pricing, stock value and completed-sales revenue.',
        stats: [
          { label: 'Products', value: `${d.count} (${d.activeCount} active)` },
          { label: 'Low stock', value: String(d.lowStockCount) },
          { label: 'Stock value', value: pdfMoney(d.totalStockValue) },
          { label: 'Sales revenue', value: pdfMoney(d.totalSalesRevenue) },
        ],
        columns: [
          { header: 'SKU', width: 26 },
          { header: 'Product' },
          { header: 'Category', width: 26 },
          { header: 'Brand', width: 24 },
          { header: 'On hand', align: 'right', width: 22 },
          { header: 'Cost', align: 'right', width: 28 },
          { header: 'Price', align: 'right', width: 28 },
          { header: 'Stock value', align: 'right', width: 32 },
          { header: 'Revenue', align: 'right', width: 32 },
          { header: 'Status', width: 20 },
        ],
        rows: d.products.map((p) => [
          p.sku,
          p.name,
          p.category ?? '-',
          p.brand ?? '-',
          `${pdfNumber(p.onHand)} ${p.unit ?? ''}`,
          pdfMoney(p.costPrice),
          pdfMoney(p.sellingPrice),
          pdfMoney(p.stockValue),
          pdfMoney(p.salesRevenue),
          !p.isActive ? 'Inactive' : p.isLowStock ? 'Low stock' : 'OK',
        ]),
        foot: ['', 'Total', '', '', '', '', '', pdfMoney(d.totalStockValue), pdfMoney(d.totalSalesRevenue), ''],
      };
    }
    case 'customers': {
      const d = data as CustomersReport;
      return {
        heading: 'Customers Report',
        description: 'Customers ranked by completed-sales revenue, with quotation activity.',
        stats: [
          { label: 'Customers', value: String(d.count) },
          { label: 'Active', value: String(d.activeCount) },
          { label: 'Total revenue', value: pdfMoney(d.totalRevenue) },
        ],
        columns: [
          { header: 'Customer' },
          { header: 'Contact', width: 34 },
          { header: 'Phone', width: 28 },
          { header: 'Email', width: 44 },
          { header: 'Sales', align: 'right', width: 15 },
          { header: 'Quotes', align: 'right', width: 16 },
          { header: 'Last purchase', width: 28 },
          { header: 'Revenue', align: 'right', width: 32 },
        ],
        rows: d.customers.map((c) => [
          c.name + (c.isActive ? '' : ' (inactive)'),
          c.contactPerson ?? '-',
          c.phone ?? '-',
          c.email ?? '-',
          c.salesCount,
          c.quotationCount,
          c.lastPurchaseAt ? pdfDate(c.lastPurchaseAt) : '-',
          pdfMoney(c.totalRevenue),
        ]),
        foot: ['Total', '', '', '', d.customers.reduce((s, c) => s + c.salesCount, 0), '', '', pdfMoney(d.totalRevenue)],
      };
    }
    case 'stock-valuation': {
      const rows = (data ?? []) as any[];
      const total = rows.reduce((s, r) => s + r.value, 0);
      return {
        heading: 'Stock Valuation',
        description: 'On-hand quantity (base unit) valued at cost price.',
        stats: [
          { label: 'Products', value: String(rows.length) },
          { label: 'Total stock value', value: pdfMoney(total) },
        ],
        columns: [
          { header: 'SKU', width: 32 },
          { header: 'Product' },
          { header: 'On hand', align: 'right', width: 30 },
          { header: 'Cost price', align: 'right', width: 34 },
          { header: 'Value', align: 'right', width: 36 },
        ],
        rows: rows.map((r) => [r.sku, r.name, `${pdfNumber(r.onHand)} ${r.unit ?? ''}`, pdfMoney(r.costPrice), pdfMoney(r.value)]),
        foot: ['', 'Total', '', '', pdfMoney(total)],
      };
    }
    case 'sales':
      return {
        heading: 'Sales Report',
        description: `Completed sales | ${rangeLabel(range)}`,
        stats: [
          { label: 'Completed sales', value: String(data?.count ?? 0) },
          { label: 'Total revenue', value: pdfMoney(data?.totalRevenue ?? 0) },
        ],
        columns: [
          { header: 'Sale no.', width: 36 },
          { header: 'Customer' },
          { header: 'Date', width: 40 },
          { header: 'Items', align: 'right', width: 16 },
          { header: 'Total', align: 'right', width: 36 },
        ],
        rows: (data?.sales ?? []).map((s: any) => [
          s.saleNumber,
          s.customerName || 'Walk-in',
          pdfDate(s.createdAt, true),
          s.items?.length ?? 0,
          pdfMoney(s.totalAmount),
        ]),
        foot: ['', 'Total', '', '', pdfMoney(data?.totalRevenue ?? 0)],
      };
    case 'purchases':
      return {
        heading: 'Purchases Report',
        description: `Received purchase orders | ${rangeLabel(range)}`,
        stats: [
          { label: 'Received orders', value: String(data?.count ?? 0) },
          { label: 'Total spend', value: pdfMoney(data?.totalSpend ?? 0) },
        ],
        columns: [
          { header: 'PO number', width: 36 },
          { header: 'Supplier' },
          { header: 'Date', width: 40 },
          { header: 'Total', align: 'right', width: 36 },
        ],
        rows: (data?.purchases ?? []).map((p: any) => [p.poNumber, p.supplier?.name, pdfDate(p.createdAt, true), pdfMoney(p.totalAmount)]),
        foot: ['', 'Total', '', pdfMoney(data?.totalSpend ?? 0)],
      };
    case 'expenses': {
      const byCat = Object.entries((data?.byCategory ?? {}) as Record<string, number>).sort((a, b) => b[1] - a[1]);
      return {
        heading: 'Expenses Report',
        description: `Recorded expenses | ${rangeLabel(range)}`,
        stats: [
          { label: 'Recorded', value: String(data?.count ?? 0) },
          { label: 'Total expenses', value: pdfMoney(data?.totalSpend ?? 0) },
          ...byCat.slice(0, 2).map(([c, a]) => ({ label: EXPENSE_CATEGORY_LABELS[c] || c, value: pdfMoney(a) })),
        ],
        columns: [
          { header: 'Expense no.', width: 36 },
          { header: 'Category', width: 30 },
          { header: 'Description' },
          { header: 'Date', width: 30 },
          { header: 'Amount', align: 'right', width: 34 },
        ],
        rows: (data?.expenses ?? []).map((e: any) => [
          e.expenseNumber,
          EXPENSE_CATEGORY_LABELS[e.category] || e.category,
          e.description ?? '-',
          pdfDate(e.expenseDate),
          pdfMoney(e.amount),
        ]),
        foot: ['', '', 'Total', '', pdfMoney(data?.totalSpend ?? 0)],
      };
    }
  }
}

// ---------- page ----------

export default function ReportsPage() {
  const { ready } = useRequireAuth('reports.view');
  const qc = useQueryClient();
  const [tab, setTab] = useState<TabKey>('profit');
  // Profit keeps its own range (defaulting to this month); the other dated tabs share one.
  const [sharedRange, setSharedRange] = useState<Range>({});
  const [profitRange, setProfitRange] = useState<Range>(() => presetRange('this-month'));
  const rangeFor = (key: TabKey) => (key === 'profit' ? profitRange : sharedRange);
  const range = rangeFor(tab);
  const setRange = tab === 'profit' ? setProfitRange : setSharedRange;
  const current = TABS.find((t) => t.key === tab)!;

  if (!ready) {
    return <AuthLoadingShell />;
  }

  const exportCurrent = async () => {
    const data = await qc.fetchQuery(reportQuery(tab, range) as any);
    await exportReportPdf({
      title: `${current.label} Report`,
      subtitle: current.dated ? rangeLabel(range) : undefined,
      filename: `${tab}-report-${fileStamp()}`,
      orientation: tab === 'products' || tab === 'customers' ? 'landscape' : 'portrait',
      sections: toPdfSections(tab, data, range),
    });
  };

  const exportAll = async () => {
    const all = await Promise.all(TABS.map((t) => qc.fetchQuery(reportQuery(t.key, rangeFor(t.key)) as any)));
    await exportReportPdf({
      title: 'Business Reports',
      subtitle: `Profit: ${rangeLabel(profitRange)} | Other dated reports: ${rangeLabel(sharedRange)}`,
      filename: `all-reports-${fileStamp()}`,
      orientation: 'landscape',
      pageBreakBetweenSections: true,
      sections: TABS.flatMap((t, i) => toPdfSections(t.key, all[i], rangeFor(t.key))),
    });
  };

  return (
    <AppShell>
      <PageHeader
        title="Reports"
        description="Profit, products, customers, stock valuation, sales, purchasing, and expense summaries."
        refresh
        action={
          <div className="flex flex-wrap gap-2">
            <PdfButton onExport={exportCurrent} label={`Export ${current.label}`} />
            <PdfButton onExport={exportAll} label="Export all reports" variant="accent" />
          </div>
        }
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex gap-1 overflow-x-auto rounded-full border border-border bg-surface p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                'whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
                tab === t.key ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        {current.dated && (
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="label">From</label>
              <input type="date" className="input" value={range.from ?? ''} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value || undefined }))} />
            </div>
            <div>
              <label className="label">To</label>
              <input type="date" className="input" value={range.to ?? ''} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value || undefined }))} />
            </div>
            {(range.from || range.to) && (
              <button className="btn-outline" onClick={() => setRange({})}>
                Clear
              </button>
            )}
          </div>
        )}
      </div>

      {tab === 'profit' && <ProfitTab range={range} setRange={setRange} />}
      {tab === 'products' && <ProductsReportView />}
      {tab === 'customers' && <CustomersReportView />}
      {tab === 'stock-valuation' && <StockValuationReport />}
      {tab === 'sales' && <SalesReport range={range} />}
      {tab === 'purchases' && <PurchasesReport range={range} />}
      {tab === 'expenses' && <ExpensesReport range={range} />}
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="card p-5">
      <div className="mb-1 text-xs uppercase tracking-wide text-muted">{label}</div>
      <div className="text-xl font-semibold">{value}</div>
    </div>
  );
}

function ProfitTab({ range, setRange }: { range: Range; setRange: (r: Range) => void }) {
  const invalid = !!range.from && !!range.to && range.from > range.to;
  const { data, isLoading, isError } = useQuery({
    ...(reportQuery('profit', range) as { queryKey: unknown[]; queryFn: () => Promise<ProfitReport> }),
    enabled: !invalid,
  });
  return (
    <div>
      <ProfitPresetBar range={range} onChange={setRange} />
      {invalid ? (
        <div className="card p-5 text-sm text-muted">The start date must be on or before the end date.</div>
      ) : (
        <ProfitReportView data={data} isLoading={isLoading} isError={isError} />
      )}
    </div>
  );
}

function ProductsReportView() {
  const { data, isLoading } = useQuery(reportQuery('products', {}) as { queryKey: string[]; queryFn: () => Promise<ProductsReport> });
  const { pageRows, pagination } = useClientPagination(data?.products);
  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Products" value={`${data?.count ?? 0}`} />
        <Stat label="Low Stock" value={data?.lowStockCount ?? 0} />
        <Stat label="Stock Value" value={formatCurrency(data?.totalStockValue ?? 0)} />
        <Stat label="Sales Revenue" value={formatCurrency(data?.totalSalesRevenue ?? 0)} />
      </div>
      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Product</th>
              <th>Category / Brand</th>
              <th className="text-right">On Hand</th>
              <th className="text-right">Cost</th>
              <th className="text-right">Price</th>
              <th className="text-right">Stock Value</th>
              <th className="text-right">Revenue</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={9} />}
            {pageRows.map((p) => (
              <tr key={p.productId}>
                <td className="font-mono text-xs text-muted">{p.sku}</td>
                <td className="font-medium">{p.name}</td>
                <td className="text-xs text-muted">{[p.category, p.brand].filter(Boolean).join(' · ') || '—'}</td>
                <td className="text-right text-muted">{formatNumber(p.onHand)} {p.unit}</td>
                <td className="text-right text-muted">{formatCurrency(p.costPrice)}</td>
                <td className="text-right text-muted">{formatCurrency(p.sellingPrice)}</td>
                <td className="text-right">{formatCurrency(p.stockValue)}</td>
                <td className="text-right">{formatCurrency(p.salesRevenue)}</td>
                <td>
                  <span
                    className={cn(
                      'badge',
                      !p.isActive ? 'bg-brand-50 text-muted' : p.isLowStock ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700',
                    )}
                  >
                    {!p.isActive ? 'Inactive' : p.isLowStock ? 'Low stock' : 'OK'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...pagination} />
      </div>
    </div>
  );
}

function CustomersReportView() {
  const { data, isLoading } = useQuery(reportQuery('customers', {}) as { queryKey: string[]; queryFn: () => Promise<CustomersReport> });
  const { pageRows, pagination } = useClientPagination(data?.customers);
  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Customers" value={data?.count ?? 0} />
        <Stat label="Active" value={data?.activeCount ?? 0} />
        <Stat label="Total Revenue" value={formatCurrency(data?.totalRevenue ?? 0)} />
      </div>
      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Contact</th>
              <th className="text-right">Sales</th>
              <th className="text-right">Quotes</th>
              <th>Last Purchase</th>
              <th className="text-right">Revenue</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={6} />}
            {pageRows.map((c) => (
              <tr key={c.customerId}>
                <td>
                  <div className="font-medium">{c.name}</div>
                  {!c.isActive && <div className="text-xs text-muted">Inactive</div>}
                </td>
                <td className="text-xs text-muted">
                  {[c.contactPerson, c.phone, c.email].filter(Boolean).join(' · ') || '—'}
                </td>
                <td className="text-right text-muted">{c.salesCount}</td>
                <td className="text-right text-muted">{c.quotationCount}</td>
                <td className="text-xs text-muted">{c.lastPurchaseAt ? formatDate(c.lastPurchaseAt) : '—'}</td>
                <td className="text-right font-medium">{formatCurrency(c.totalRevenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...pagination} />
      </div>
    </div>
  );
}

function StockValuationReport() {
  const { data, isLoading } = useQuery(reportQuery('stock-valuation', {}) as { queryKey: string[]; queryFn: () => Promise<any[]> });
  const totalValue = data?.reduce((sum: number, row: any) => sum + row.value, 0) || 0;
  const { pageRows, pagination } = useClientPagination<any>(data);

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
          {pageRows.map((row: any) => (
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
      <Pagination {...pagination} />
      <div className="flex justify-end border-t border-border px-4 py-3">
        <div className="text-sm">
          <span className="mr-2 text-muted">Total Stock Value</span>
          <span className="text-base font-semibold">{formatCurrency(totalValue)}</span>
        </div>
      </div>
    </div>
  );
}

function SalesReport({ range }: { range: Range }) {
  const { data, isLoading } = useQuery(reportQuery('sales', range) as { queryKey: unknown[]; queryFn: () => Promise<any> });
  const { pageRows, pagination } = useClientPagination<any>(data?.sales, range);

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Stat label="Total Revenue" value={formatCurrency(data?.totalRevenue || 0)} />
        <Stat label="Completed Sales" value={data?.count || 0} />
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
            {pageRows.map((s: any) => (
              <tr key={s.id}>
                <td className="font-medium">{s.saleNumber}</td>
                <td className="text-muted">{s.customerName || 'Walk-in'}</td>
                <td className="text-xs text-muted">{formatDate(s.createdAt)}</td>
                <td className="text-muted">{formatCurrency(s.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...pagination} />
      </div>
    </div>
  );
}

function PurchasesReport({ range }: { range: Range }) {
  const { data, isLoading } = useQuery(reportQuery('purchases', range) as { queryKey: unknown[]; queryFn: () => Promise<any> });
  const { pageRows, pagination } = useClientPagination<any>(data?.purchases, range);

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Stat label="Total Spend" value={formatCurrency(data?.totalSpend || 0)} />
        <Stat label="Received Orders" value={data?.count || 0} />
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
            {pageRows.map((p: any) => (
              <tr key={p.id}>
                <td className="font-medium">{p.poNumber}</td>
                <td className="text-muted">{p.supplier?.name}</td>
                <td className="text-xs text-muted">{formatDate(p.createdAt)}</td>
                <td className="text-muted">{formatCurrency(p.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...pagination} />
      </div>
    </div>
  );
}

function ExpensesReport({ range }: { range: Range }) {
  const { data, isLoading } = useQuery(reportQuery('expenses', range) as { queryKey: unknown[]; queryFn: () => Promise<any> });
  const byCategory = data?.byCategory
    ? Object.entries(data.byCategory as Record<string, number>).sort((a, b) => b[1] - a[1])
    : [];
  const { pageRows, pagination } = useClientPagination<any>(data?.expenses, range);

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Stat label="Total Expenses" value={formatCurrency(data?.totalSpend || 0)} />
        <Stat label="Recorded" value={data?.count || 0} />
      </div>

      {byCategory.length > 0 && (
        <div className="card mb-4 p-5">
          <div className="mb-3 text-xs uppercase tracking-wide text-muted">By Category</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
            {pageRows.map((e: any) => (
              <tr key={e.id}>
                <td className="font-medium">{e.expenseNumber}</td>
                <td className="text-muted">{EXPENSE_CATEGORY_LABELS[e.category] || e.category}</td>
                <td className="text-xs text-muted">{formatDate(e.expenseDate)}</td>
                <td className="text-muted">{formatCurrency(e.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...pagination} />
      </div>
    </div>
  );
}
