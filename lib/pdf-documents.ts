import type { DeliveryReceipt, DeliverySummary, Quotation } from '@/types';
import { exportDocumentPdf, exportReportPdf, fileStamp, pdfDate, pdfMoney, pdfNumber } from './pdf';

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

export function exportQuotationPdf(quote: Quotation) {
  const c = quote.customer;
  const subtotal = quote.items.reduce((s, i) => s + Number(i.lineTotal), 0);

  return exportDocumentPdf({
    title: 'Quotation',
    number: quote.quoteNumber,
    date: pdfDate(quote.createdAt),
    filename: `${quote.quoteNumber}`,
    blocks: [
      {
        heading: 'Quotation for',
        lines: [
          { label: 'Customer', value: c?.name ?? '-' },
          { label: 'Contact', value: c?.contactPerson ?? '' },
          { label: 'Phone', value: c?.phone ?? '' },
          { label: 'Email', value: c?.email ?? '' },
          { label: 'Address', value: c?.address ?? '' },
        ],
      },
      {
        heading: 'Quotation details',
        lines: [
          { label: 'Quote no.', value: quote.quoteNumber },
          { label: 'Date', value: pdfDate(quote.createdAt) },
          { label: 'Valid until', value: quote.validUntil ? pdfDate(quote.validUntil) : 'Upon confirmation' },
          { label: 'Status', value: QUOTE_STATUS[quote.status] },
          { label: 'Prepared by', value: quote.createdBy?.fullName ?? '' },
        ],
      },
    ],
    stats: [
      { label: 'Line items', value: String(quote.items.length) },
      { label: 'Total quantity', value: qtyByUnit(quote.items) || '0' },
      { label: 'Quotation total', value: pdfMoney(quote.totalAmount) },
    ],
    items: {
      heading: 'Quotation summary',
      columns: [
        { header: '#', align: 'center', width: 9 },
        { header: 'Product' },
        { header: 'Unit', width: 20 },
        { header: 'Qty', align: 'right', width: 18 },
        { header: 'Unit price', align: 'right', width: 32 },
        { header: 'Amount', align: 'right', width: 34 },
      ],
      rows: quote.items.map((i, idx) => [
        idx + 1,
        [i.product?.name, i.product?.sku].filter(Boolean).join('\n'),
        i.unit?.unitName,
        pdfNumber(i.quantity),
        pdfMoney(i.unitPrice),
        pdfMoney(i.lineTotal),
      ]),
    },
    totals: [
      { label: 'Subtotal', value: pdfMoney(subtotal) },
      { label: 'Total amount', value: pdfMoney(quote.totalAmount) },
    ],
    notes: [
      { label: 'Remarks', text: quote.remarks },
      {
        label: 'Terms',
        text:
          'Prices are quoted in Philippine Peso. Stock availability is subject to confirmation at the time of order. ' +
          (quote.validUntil ? `This quotation is valid until ${pdfDate(quote.validUntil)}.` : ''),
      },
    ],
    signatures: [
      { label: 'Prepared by', name: quote.createdBy?.fullName },
      { label: 'Approved by' },
      { label: 'Customer conforme (signature)' },
    ],
  });
}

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
