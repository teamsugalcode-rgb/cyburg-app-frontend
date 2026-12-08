import type { Customer, DeliveryReceipt, DeliverySummary, Product, PurchaseOrder, Quotation, Sale } from '@/types';
import { exportDocumentPdf, exportReportPdf, fileStamp, pdfDate, pdfMoney, pdfNumber } from './pdf';
import { formatPercent, LOW_THRESHOLD, STOCK_LEVEL_LABELS, toStockLevelRows, type StockLevel, type StockLevelRow } from './stock-levels';

const QUOTE_STATUS: Record<Quotation['status'], string> = {
  DRAFT: 'Draft',
  SENT: 'Sent',
  ACCEPTED: 'Accepted',
  CONVERTED: 'Converted',
  CANCELLED: 'Cancelled',
};

const DR_STATUS: Record<DeliveryReceipt['status'], string> = {
  PENDING: 'Pending',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

/** Groups quantities per unit name, e.g. "12 pcs, 3 box". */
function qtyByUnit(lines: Array<{ quantity: number | string; unit?: { unitName: string } | null }>) {
  const totals = new Map<string, number>();
  for (const l of lines) {
    const unit = l.unit?.unitName ?? 'unit';
    totals.set(unit, (totals.get(unit) ?? 0) + Number(l.quantity));
  }
  return Array.from(totals.entries()).map(([u, q]) => `${pdfNumber(q)} ${u}`).join(', ');
}

// ---------- Quotation ----------

/** The single-quotation PDF follows the company's paper form; see pdf-quotation.ts. */
export { exportQuotationPdf } from './pdf-quotation';

export function exportQuotationsSummaryPdf(quotes: Quotation[]) {
  const byStatus = (s: Quotation['status']) => quotes.filter((q) => q.status === s);
  const sum = (list: Quotation[]) => list.reduce((t, q) => t + Number(q.totalAmount), 0);
  const open = quotes.filter((q) => q.status === 'DRAFT' || q.status === 'SENT' || q.status === 'ACCEPTED');

  return exportReportPdf({
    title: 'Quotation Summary',
    subtitle: `${quotes.length} quotations`,
    filename: `quotation-summary-${fileStamp()}`,
    sections: [
      {
        heading: 'Overview',
        stats: [
          { label: 'Quotations', value: String(quotes.length) },
          { label: 'Open value', value: pdfMoney(sum(open)) },
          { label: 'Converted', value: `${byStatus('CONVERTED').length} | ${pdfMoney(sum(byStatus('CONVERTED')))}` },
          { label: 'Cancelled', value: String(byStatus('CANCELLED').length) },
        ],
        columns: [
          { header: 'Status' },
          { header: 'Count', align: 'right' },
          { header: 'Total value', align: 'right' },
        ],
        rows: (Object.keys(QUOTE_STATUS) as Quotation['status'][]).map((s) => [
          QUOTE_STATUS[s],
          byStatus(s).length,
          pdfMoney(sum(byStatus(s))),
        ]),
        foot: ['All', quotes.length, pdfMoney(sum(quotes))],
      },
      {
        heading: 'Quotations',
        columns: [
          { header: 'Quote no.', width: 34 },
          { header: 'Customer' },
          { header: 'Date', width: 28 },
          { header: 'Valid until', width: 28 },
          { header: 'Status', width: 22 },
          { header: 'Items', align: 'right', width: 14 },
          { header: 'Total', align: 'right', width: 32 },
        ],
        rows: quotes.map((q) => [
          q.quoteNumber,
          q.customer?.name,
          pdfDate(q.createdAt),
          q.validUntil ? pdfDate(q.validUntil) : '-',
          QUOTE_STATUS[q.status],
          q.items?.length ?? 0,
          pdfMoney(q.totalAmount),
        ]),
        foot: ['', '', '', '', '', 'Total', pdfMoney(sum(quotes))],
      },
    ],
  });
}

// ---------- Delivery receipts ----------

export function exportDeliveryReceiptPdf(dr: DeliveryReceipt) {
  const c = dr.customer;
  const totalQty = dr.items.reduce((s, i) => s + Number(i.quantity), 0);

  return exportDocumentPdf({
    title: 'Delivery Receipt',
    number: dr.drNumber,
    date: pdfDate(dr.deliveryDate),
    filename: dr.drNumber,
    blocks: [
      {
        heading: 'Deliver to',
        lines: [
          { label: 'Customer', value: c?.name ?? dr.customerName ?? 'Walk-in' },
          { label: 'Contact', value: c?.contactPerson ?? '' },
          { label: 'Phone', value: c?.phone ?? '' },
          { label: 'Address', value: dr.deliveryAddress ?? c?.address ?? '' },
        ],
      },
      {
        heading: 'Delivery details',
        lines: [
          { label: 'DR no.', value: dr.drNumber },
          { label: 'Sale ref.', value: dr.sale?.saleNumber ?? '' },
          { label: 'Delivery date', value: pdfDate(dr.deliveryDate) },
          { label: 'Vehicle no.', value: dr.vehicleNo ?? '' },
          { label: 'Status', value: DR_STATUS[dr.status] },
        ],
      },
    ],
    items: {
      heading: 'Items delivered',
      columns: [
        { header: '#', align: 'center', width: 9 },
        { header: 'SKU', width: 32 },
        { header: 'Description' },
        { header: 'Unit', width: 22 },
        { header: 'Quantity', align: 'right', width: 24 },
      ],
      rows: dr.items.map((i, idx) => [idx + 1, i.product?.sku, i.product?.name, i.unit?.unitName, pdfNumber(i.quantity)]),
      foot: ['', '', 'Total quantity', '', pdfNumber(totalQty)],
    },
    extraSections: [
      {
        heading: 'Summary of items',
        stats: [
          { label: 'Line items', value: String(dr.items.length) },
          { label: 'Total quantity', value: qtyByUnit(dr.items) || '0' },
          { label: 'Status', value: DR_STATUS[dr.status] },
        ],
        columns: [{ header: 'Unit' }, { header: 'Lines', align: 'right' }, { header: 'Quantity', align: 'right' }],
        rows: Object.entries(
          dr.items.reduce<Record<string, { lines: number; qty: number }>>((acc, i) => {
            const u = i.unit?.unitName ?? 'unit';
            acc[u] = acc[u] ?? { lines: 0, qty: 0 };
            acc[u].lines += 1;
            acc[u].qty += Number(i.quantity);
            return acc;
          }, {}),
        ).map(([unit, v]) => [unit, v.lines, pdfNumber(v.qty)]),
      },
    ],
    notes: [
      { label: 'Remarks', text: dr.remarks },
      { label: 'Acknowledgement', text: 'Received the above items in good order and condition.' },
    ],
    signatures: [
      { label: 'Prepared by', name: dr.createdBy?.fullName },
      { label: 'Delivered by', name: dr.deliveredBy },
      { label: 'Received by (signature over printed name)', name: dr.receivedBy },
    ],
  });
}

export function exportDeliverySummaryPdf(
  summary: DeliverySummary,
  filters: { from?: string; to?: string; status?: string },
) {
  const range =
    filters.from || filters.to
      ? `${filters.from ? pdfDate(filters.from) : 'Start'} to ${filters.to ? pdfDate(filters.to) : 'today'}`
      : 'All dates';
  const statusLabel = filters.status ? DR_STATUS[filters.status as DeliveryReceipt['status']] : 'Pending + delivered';

  return exportReportPdf({
    title: 'Delivery Items Summary',
    subtitle: range,
    filename: `delivery-summary-${fileStamp()}`,
    sections: [
      {
        heading: 'Summary of items delivered',
        description: `Period: ${range}. Status: ${statusLabel}. Cancelled delivery receipts are excluded.`,
        stats: [
          { label: 'Delivery receipts', value: String(summary.receiptCount) },
          { label: 'Delivered', value: String(summary.deliveredCount) },
          { label: 'Pending', value: String(summary.pendingCount) },
          { label: 'Products', value: String(summary.lineCount) },
        ],
        columns: [
          { header: 'SKU', width: 32 },
          { header: 'Product' },
          { header: 'Unit', width: 20 },
          { header: 'DRs', align: 'right', width: 14 },
          { header: 'Delivered', align: 'right', width: 24 },
          { header: 'Pending', align: 'right', width: 22 },
          { header: 'Total qty', align: 'right', width: 24 },
        ],
        rows: summary.items.map((r) => [
          r.sku,
          r.name,
          r.unit,
          r.receiptCount,
          pdfNumber(r.deliveredQuantity),
          pdfNumber(r.pendingQuantity),
          pdfNumber(r.quantity),
        ]),
        foot: [
          '',
          'Total',
          '',
          '',
          pdfNumber(summary.items.reduce((s, r) => s + r.deliveredQuantity, 0)),
          pdfNumber(summary.items.reduce((s, r) => s + r.pendingQuantity, 0)),
          pdfNumber(summary.totalQuantity),
        ],
        emptyText: 'No delivered items in this period.',
      },
    ],
  });
}

// ---------- Sales monitoring ----------

type DateRange = { from?: string; to?: string };

function rangeText(range: DateRange) {
  if (!range.from && !range.to) return 'All dates';
  return `${range.from ? pdfDate(range.from) : 'Start'} to ${range.to ? pdfDate(range.to) : 'today'}`;
}

/** Local calendar day, e.g. "2026-12-08", used to group sales per day. */
function dayKey(value: string) {
  const d = new Date(value);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Keeps sales whose date falls inside [from, to] (both inclusive, local days). */
export function filterSalesByRange(sales: Sale[], range: DateRange) {
  return sales.filter((s) => {
    const day = dayKey(s.createdAt);
    return (!range.from || day >= range.from) && (!range.to || day <= range.to);
  });
}

export function exportSalesMonitoringPdf(allSales: Sale[], range: DateRange = {}) {
  const sales = filterSalesByRange(allSales, range).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const completed = sales.filter((s) => s.status === 'COMPLETED');
  const cancelled = sales.filter((s) => s.status === 'CANCELLED');
  const sum = (list: Sale[]) => list.reduce((t, s) => t + Number(s.totalAmount), 0);
  const revenue = sum(completed);
  const period = rangeText(range);

  const days = new Map<string, { completed: number; cancelled: number; revenue: number }>();
  for (const s of sales) {
    const k = dayKey(s.createdAt);
    const d = days.get(k) ?? { completed: 0, cancelled: 0, revenue: 0 };
    if (s.status === 'COMPLETED') {
      d.completed += 1;
      d.revenue += Number(s.totalAmount);
    } else {
      d.cancelled += 1;
    }
    days.set(k, d);
  }

  const customers = new Map<string, { count: number; revenue: number }>();
  for (const s of completed) {
    const name = s.customer?.name || s.customerName || 'Walk-in';
    const c = customers.get(name) ?? { count: 0, revenue: 0 };
    c.count += 1;
    c.revenue += Number(s.totalAmount);
    customers.set(name, c);
  }
  const topCustomers = Array.from(customers.entries()).sort((a, b) => b[1].revenue - a[1].revenue);

  return exportReportPdf({
    title: 'Sales Monitoring Summary',
    subtitle: period,
    filename: `sales-monitoring-${fileStamp()}`,
    sections: [
      {
        heading: 'Overview',
        description: `Period: ${period}. Revenue counts completed sales only.`,
        stats: [
          { label: 'Completed sales', value: String(completed.length) },
          { label: 'Revenue', value: pdfMoney(revenue) },
          { label: 'Average sale', value: pdfMoney(completed.length ? revenue / completed.length : 0) },
          { label: 'Cancelled', value: `${cancelled.length} | ${pdfMoney(sum(cancelled))}` },
        ],
        columns: [
          { header: 'Date' },
          { header: 'Completed', align: 'right', width: 26 },
          { header: 'Cancelled', align: 'right', width: 26 },
          { header: 'Revenue', align: 'right', width: 40 },
        ],
        rows: Array.from(days.entries())
          .sort((a, b) => b[0].localeCompare(a[0]))
          .map(([day, d]) => [pdfDate(`${day}T00:00:00`), d.completed, d.cancelled, pdfMoney(d.revenue)]),
        foot: ['Total', completed.length, cancelled.length, pdfMoney(revenue)],
        emptyText: 'No sales in this period.',
      },
      {
        heading: 'Sales by customer',
        columns: [
          { header: 'Customer' },
          { header: 'Sales', align: 'right', width: 20 },
          { header: 'Share', align: 'right', width: 22 },
          { header: 'Revenue', align: 'right', width: 40 },
        ],
        rows: topCustomers.map(([name, c]) => [
          name,
          c.count,
          revenue ? `${((c.revenue / revenue) * 100).toFixed(1)}%` : '-',
          pdfMoney(c.revenue),
        ]),
        foot: ['Total', completed.length, revenue ? '100%' : '-', pdfMoney(revenue)],
        emptyText: 'No completed sales in this period.',
      },
      {
        heading: 'Sales transactions',
        columns: [
          { header: 'Sale no.', width: 32 },
          { header: 'Customer' },
          { header: 'Date', width: 38 },
          { header: 'Status', width: 24 },
          { header: 'Items', align: 'right', width: 14 },
          { header: 'Total', align: 'right', width: 32 },
        ],
        rows: sales.map((s) => [
          s.saleNumber,
          s.customer?.name || s.customerName || 'Walk-in',
          pdfDate(s.createdAt, true),
          s.status === 'COMPLETED' ? 'Completed' : 'Cancelled',
          s.items?.length ?? 0,
          pdfMoney(s.totalAmount),
        ]),
        foot: ['', '', '', '', 'Completed', pdfMoney(revenue)],
        emptyText: 'No sales in this period.',
      },
    ],
  });
}

// ---------- Inventory ----------

export function exportInventoryPdf(products: Product[]) {
  const levels = new Map(toStockLevelRows(products).map((r) => [r.productId, r]));
  const sorted = [...products].sort((a, b) => a.name.localeCompare(b.name));
  const value = (p: Product) => Number(p.stock?.baseOnHand ?? 0) * Number(p.costPrice);
  const totalValue = sorted.reduce((t, p) => t + value(p), 0);
  const rowsAll = Array.from(levels.values());

  return exportReportPdf({
    title: 'Inventory Report',
    subtitle: `${products.length} products`,
    filename: `inventory-${fileStamp()}`,
    orientation: 'landscape',
    sections: [
      {
        heading: 'Inventory on hand',
        description:
          'On-hand quantity in each product\'s base unit, valued at cost. Stock % = on hand / minimum stock; at or below 100% needs re-ordering.',
        stats: [
          { label: 'Products', value: `${products.length} (${rowsAll.length} active)` },
          { label: 'Stock value', value: pdfMoney(totalValue) },
          { label: 'Needs ordering', value: String(rowsAll.filter((r) => r.needsOrder).length) },
          { label: 'Out of stock', value: String(rowsAll.filter((r) => r.level === 'OUT').length) },
        ],
        columns: [
          { header: 'SKU', width: 28 },
          { header: 'Product' },
          { header: 'Category', width: 28 },
          { header: 'Brand', width: 26 },
          { header: 'On hand', align: 'right', width: 26 },
          { header: 'Min', align: 'right', width: 16 },
          { header: 'Stock %', align: 'right', width: 18 },
          { header: 'Cost', align: 'right', width: 28 },
          { header: 'Stock value', align: 'right', width: 32 },
          { header: 'Status', width: 26 },
        ],
        rows: sorted.map((p) => {
          const lvl = levels.get(p.id);
          return [
            p.sku,
            p.name,
            p.category?.name ?? '-',
            p.brand?.name ?? '-',
            `${pdfNumber(p.stock?.baseOnHand ?? 0)} ${p.baseUnit?.unitName ?? ''}`,
            pdfNumber(p.minimumStock),
            lvl ? formatPercent(lvl.percent) : '-',
            pdfMoney(p.costPrice),
            pdfMoney(value(p)),
            lvl ? STOCK_LEVEL_LABELS[lvl.level] : 'Inactive',
          ];
        }),
        foot: ['', 'Total', '', '', '', '', '', '', pdfMoney(totalValue), ''],
        emptyText: 'No products.',
      },
    ],
  });
}

// ---------- Stock percentage ----------

export function exportStockLevelsPdf(rows: StockLevelRow[], filterLabel = 'All products') {
  const count = (l: StockLevel) => rows.filter((r) => r.level === l).length;
  const needsOrder = rows.filter((r) => r.needsOrder);

  return exportReportPdf({
    title: 'Stock Percentage',
    subtitle: filterLabel,
    filename: `stock-percentage-${fileStamp()}`,
    orientation: 'landscape',
    sections: [
      {
        heading: 'Stock level by product',
        description: `Stock % = on hand / minimum stock x 100. Critical: 100% or below (order now). Low: up to ${LOW_THRESHOLD}%. Showing: ${filterLabel}.`,
        stats: [
          { label: 'Needs ordering', value: String(needsOrder.length) },
          { label: 'Out of stock', value: String(count('OUT')) },
          { label: `Low (<= ${LOW_THRESHOLD}%)`, value: String(count('LOW')) },
          { label: 'Healthy', value: String(count('HEALTHY')) },
        ],
        columns: [
          { header: 'SKU', width: 30 },
          { header: 'Product' },
          { header: 'Category', width: 30 },
          { header: 'Unit', width: 18 },
          { header: 'On hand', align: 'right', width: 22 },
          { header: 'Minimum', align: 'right', width: 22 },
          { header: 'Stock %', align: 'right', width: 20 },
          { header: 'Short by', align: 'right', width: 22 },
          { header: 'Status', width: 30 },
        ],
        rows: rows.map((r) => [
          r.sku,
          r.name,
          r.category ?? '-',
          r.unit ?? '',
          pdfNumber(r.onHand),
          pdfNumber(r.minimumStock),
          formatPercent(r.percent),
          r.shortfall > 0 ? pdfNumber(r.shortfall) : '-',
          STOCK_LEVEL_LABELS[r.level],
        ]),
        emptyText: 'No products match this filter.',
      },
    ],
  });
}

// ---------- Customers ----------

export function exportCustomerListPdf(customers: Customer[]) {
  const sorted = [...customers].sort((a, b) => a.name.localeCompare(b.name));
  const active = sorted.filter((c) => c.isActive).length;

  return exportReportPdf({
    title: 'Customer List',
    subtitle: `${customers.length} customers`,
    filename: `customer-list-${fileStamp()}`,
    orientation: 'landscape',
    sections: [
      {
        heading: 'Customers',
        stats: [
          { label: 'Customers', value: String(sorted.length) },
          { label: 'Active', value: String(active) },
          { label: 'Inactive', value: String(sorted.length - active) },
        ],
        columns: [
          { header: '#', align: 'center', width: 10 },
          { header: 'Customer', width: 50 },
          { header: 'Contact person', width: 38 },
          { header: 'Phone', width: 32 },
          { header: 'Email', width: 50 },
          { header: 'Address' },
          { header: 'Status', width: 20 },
        ],
        rows: sorted.map((c, i) => [
          i + 1,
          c.name,
          c.contactPerson ?? '-',
          c.phone ?? '-',
          c.email ?? '-',
          c.address ?? '-',
          c.isActive ? 'Active' : 'Inactive',
        ]),
        emptyText: 'No customers.',
      },
    ],
  });
}

// ---------- Purchase orders ----------

const PO_STATUS: Record<PurchaseOrder['status'], string> = {
  DRAFT: 'Draft',
  RECEIVED: 'Received',
  CANCELLED: 'Cancelled',
};

export function exportPurchaseOrderPdf(po: PurchaseOrder) {
  const s = po.supplier;
  return exportDocumentPdf({
    title: 'Purchase Order',
    number: po.poNumber,
    date: pdfDate(po.createdAt),
    filename: po.poNumber,
    blocks: [
      {
        heading: 'Supplier',
        lines: [
          { label: 'Name', value: s?.name ?? '' },
          { label: 'Contact', value: s?.contactPerson ?? '' },
          { label: 'Phone', value: s?.phone ?? '' },
          { label: 'Email', value: s?.email ?? '' },
          { label: 'Address', value: s?.address ?? '' },
        ],
      },
      {
        heading: 'Order details',
        lines: [
          { label: 'PO no.', value: po.poNumber },
          { label: 'Order date', value: pdfDate(po.createdAt) },
          { label: 'Status', value: PO_STATUS[po.status] },
          { label: 'Received', value: po.receivedAt ? pdfDate(po.receivedAt) : '-' },
          { label: 'Prepared by', value: po.createdBy?.fullName ?? '' },
        ],
      },
    ],
    items: {
      heading: 'Items ordered',
      columns: [
        { header: '#', align: 'center', width: 9 },
        { header: 'SKU', width: 28 },
        { header: 'Description' },
        { header: 'Unit', width: 18 },
        { header: 'Qty', align: 'right', width: 18 },
        { header: 'Unit cost', align: 'right', width: 30 },
        { header: 'Amount', align: 'right', width: 32 },
      ],
      rows: po.items.map((i, idx) => [
        idx + 1,
        i.product?.sku,
        i.product?.name,
        i.unit?.unitName,
        pdfNumber(i.quantity),
        pdfMoney(i.unitCost),
        pdfMoney(i.lineTotal),
      ]),
    },
    totals: [
      { label: 'Line items', value: String(po.items.length) },
      { label: 'Total quantity', value: qtyByUnit(po.items) || '0' },
      { label: 'TOTAL', value: pdfMoney(po.totalAmount) },
    ],
    notes: [{ label: 'Remarks', text: po.remarks }],
    signatures: [
      { label: 'Prepared by', name: po.createdBy?.fullName },
      { label: 'Approved by' },
      { label: "Supplier's conforme (signature over printed name)" },
    ],
  });
}

export function exportPurchaseOrdersSummaryPdf(pos: PurchaseOrder[]) {
  const byStatus = (st: PurchaseOrder['status']) => pos.filter((p) => p.status === st);
  const sum = (list: PurchaseOrder[]) => list.reduce((t, p) => t + Number(p.totalAmount), 0);
  const sorted = [...pos].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return exportReportPdf({
    title: 'Purchase Order Summary',
    subtitle: `${pos.length} purchase orders`,
    filename: `purchase-order-summary-${fileStamp()}`,
    sections: [
      {
        heading: 'Overview',
        stats: [
          { label: 'Purchase orders', value: String(pos.length) },
          { label: 'Open (draft)', value: `${byStatus('DRAFT').length} | ${pdfMoney(sum(byStatus('DRAFT')))}` },
          { label: 'Received', value: `${byStatus('RECEIVED').length} | ${pdfMoney(sum(byStatus('RECEIVED')))}` },
          { label: 'Cancelled', value: String(byStatus('CANCELLED').length) },
        ],
        columns: [
          { header: 'Status' },
          { header: 'Count', align: 'right' },
          { header: 'Total value', align: 'right' },
        ],
        rows: (Object.keys(PO_STATUS) as PurchaseOrder['status'][]).map((st) => [
          PO_STATUS[st],
          byStatus(st).length,
          pdfMoney(sum(byStatus(st))),
        ]),
        foot: ['All', pos.length, pdfMoney(sum(pos))],
      },
      {
        heading: 'Purchase orders',
        columns: [
          { header: 'PO no.', width: 34 },
          { header: 'Supplier' },
          { header: 'Date', width: 28 },
          { header: 'Received', width: 28 },
          { header: 'Status', width: 22 },
          { header: 'Items', align: 'right', width: 14 },
          { header: 'Total', align: 'right', width: 32 },
        ],
        rows: sorted.map((p) => [
          p.poNumber,
          p.supplier?.name,
          pdfDate(p.createdAt),
          p.receivedAt ? pdfDate(p.receivedAt) : '-',
          PO_STATUS[p.status],
          p.items?.length ?? 0,
          pdfMoney(p.totalAmount),
        ]),
        foot: ['', '', '', '', '', 'Total', pdfMoney(sum(pos))],
      },
    ],
  });
}
