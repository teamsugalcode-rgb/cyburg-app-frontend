/**
 * Sales quotation PDF, laid out like the company's own quotation form
 * (docs/CIET-05022025- Rikio Southeast Asia.pdf): company letterhead on the left,
 * "SALES QUOTATION" with date / validity / reference boxes on the right, customer
 * block beside a Project Description box, a ruled item table, then Special Notes
 * beside the totals, and a "Prepared by" signature.
 */
import type { jsPDF as JsPDF } from 'jspdf';
import type { Quotation } from '@/types';
import { clean, COMPANY_NAME, loadLibs, pdfMoney, pdfNumber } from './pdf';

const COMPANY_LINES = [
  '194-C Tres de Abril St. Labangon Cebu City',
  'Email: cyburg.industrial@gmail.com',
  'NON-VAT TIN NO: 266-377-429-000',
];

type RGB = [number, number, number];
const NAVY: RGB = [31, 56, 100];
const TITLE: RGB = [31, 78, 121];
const BLACK: RGB = [0, 0, 0];
const SHADE: RGB = [242, 242, 242];

const M = 12; // page margin
const LINE_W = 0.25;

/** "February 5, 2025" */
function longDate(value: string | Date | null | undefined) {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric' }).format(d);
}

function font(doc: JsPDF, size: number, style: 'normal' | 'bold' = 'normal', color: RGB = BLACK) {
  doc.setFont('helvetica', style);
  doc.setFontSize(size);
  doc.setTextColor(...color);
}

function box(doc: JsPDF, x: number, y: number, w: number, h: number, fill?: RGB) {
  doc.setDrawColor(...BLACK);
  doc.setLineWidth(LINE_W);
  if (fill) {
    doc.setFillColor(...fill);
    doc.rect(x, y, w, h, 'FD');
  } else {
    doc.rect(x, y, w, h, 'S');
  }
}

export async function exportQuotationPdf(quote: Quotation) {
  const { jsPDF, autoTable } = await loadLibs();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setProperties({ title: clean(`Sales Quotation ${quote.quoteNumber}`), author: COMPANY_NAME, creator: COMPANY_NAME });

  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const right = W - M;
  const c = quote.customer;

  // ---------- letterhead ----------
  font(doc, 12, 'bold', NAVY);
  doc.text(COMPANY_NAME, M + 2, 16);
  const headCenter = M + 2 + doc.getTextWidth(COMPANY_NAME) / 2;
  font(doc, 7.5, 'bold', NAVY);
  doc.text(COMPANY_LINES[0], headCenter, 22, { align: 'center' });
  doc.text(COMPANY_LINES[1], headCenter, 26.5, { align: 'center' });
  font(doc, 5.5, 'bold', NAVY);
  doc.text(COMPANY_LINES[2], headCenter, 30.5, { align: 'center' });

  font(doc, 16, 'bold', TITLE);
  doc.text('SALES QUOTATION', right - 1, 17, { align: 'right' });

  // Date / validity / reference: right-aligned labels beside bordered value boxes.
  const metaW = 30;
  const metaH = 5;
  const metaX = right - metaW;
  const meta: Array<[string, string]> = [
    ['Date:', longDate(quote.createdAt)],
    ['Quotation Valid Until:', quote.validUntil ? longDate(quote.validUntil) : 'Upon confirmation'],
    ['Reference Quote #:', quote.quoteNumber],
  ];
  meta.forEach(([label, value], i) => {
    const y = 22 + i * metaH;
    box(doc, metaX, y, metaW, metaH);
    font(doc, 7);
    doc.text(label, metaX - 3, y + 3.5, { align: 'right' });
    doc.text(clean(value), metaX + metaW / 2, y + 3.5, { align: 'center', maxWidth: metaW - 2 });
  });

  // ---------- customer block + project description ----------
  const blockY = 44;
  const projX = M + 103;
  const projW = right - projX;
  const custValueX = M + 23;
  const custValueW = projX - custValueX - 4;
  let cy = blockY + 3;
  const custRows: Array<[string, string, number]> = [
    ['Company', c?.name ?? '-', 8.5],
    ['Address', c?.address ?? '', 8.5],
    ['Telephone No.', c?.phone ?? '', 7.5],
    ['Attention to', c?.contactPerson ?? '', 8.5],
  ];
  custRows.forEach(([label, value, size]) => {
    font(doc, 7);
    doc.text(label, M, cy);
    font(doc, size, 'bold');
    const lines = doc.splitTextToSize(`: ${clean(value)}`, custValueW);
    doc.text(lines, custValueX, cy);
    cy += Math.max(1, lines.length) * 4.6;
  });

  font(doc, 9, 'bold');
  const projLines = doc.splitTextToSize(clean(quote.projectDescription ?? ''), projW - 8);
  const projH = Math.max(cy - blockY - 1, 7 + projLines.length * 4.2 + 6, 22);
  box(doc, projX, blockY - 1, projW, projH);
  doc.setLineWidth(LINE_W);
  doc.line(projX, blockY + 5, projX + projW, blockY + 5);
  font(doc, 7.5, 'bold');
  doc.text('Project Description', projX + projW / 2, blockY + 3, { align: 'center' });
  font(doc, 9, 'bold');
  const projTextTop = blockY + 5 + (projH - 6 - projLines.length * 4.2) / 2 + 3;
  doc.text(projLines, projX + projW / 2, projTextTop, { align: 'center' });

  // ---------- salutation ----------
  let y = Math.max(cy, blockY - 1 + projH) + 6;
  font(doc, 7.5);
  doc.text("Dear Sir/Ma'am,", M + 4, y);
  doc.text('We are pleased to quote as follows.', M + 16, y + 5);
  y += 9;

  // ---------- items ----------
  const columns = [
    { header: 'ITEM NO.', width: 15, align: 'center' as const },
    { header: 'Part Number', width: 25, align: 'center' as const },
    { header: 'Specification', width: 0, align: 'left' as const },
    { header: 'QTY', width: 10, align: 'center' as const },
    { header: 'UNIT', width: 11, align: 'center' as const },
    { header: 'AVAILABILITY', width: 18, align: 'center' as const },
    { header: 'UNIT PRICE', width: 24, align: 'center' as const },
    { header: 'TOTAL PRICE', width: 24, align: 'center' as const },
  ];
  const fixed = columns.reduce((s, col) => s + col.width, 0);
  columns[2].width = W - M * 2 - fixed;

  const body = quote.items.map((item, idx) => [
    `${idx + 1}.0`,
    item.product?.sku || '-',
    [item.product?.name ?? '', item.description ?? ''].filter(Boolean).join('\n'),
    pdfNumber(item.quantity),
    item.unit?.unitName ?? '',
    item.availability ?? '',
    pdfMoney(item.unitPrice),
    pdfMoney(item.lineTotal),
  ].map(clean));

  // Leave room under the table for the notes/totals block, the disclaimer and the signature.
  const bottomBlockH = 95;
  const minTableBottom = Math.min(y + 85, H - M - bottomBlockH);
  const pageEnds: Array<{ page: number; y: number }> = [];

  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M, top: M, bottom: 16 },
    head: [columns.map((col) => ({ content: col.header, styles: { halign: 'center' as const } }))],
    body,
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 6.5,
      textColor: BLACK,
      lineColor: BLACK,
      cellPadding: { top: 0.6, bottom: 0.6, left: 1, right: 1 },
      overflow: 'linebreak',
      valign: 'top',
    },
    headStyles: { fontStyle: 'bold', fontSize: 6.5, lineWidth: LINE_W, cellPadding: 1, valign: 'middle' },
    // Body cells only carry side rules, so the columns read as one ruled block like the paper form.
    bodyStyles: { lineWidth: { left: LINE_W, right: LINE_W, top: 0, bottom: 0 } as any },
    columnStyles: Object.fromEntries(
      columns.map((col, i) => [
        i,
        {
          cellWidth: col.width,
          halign: col.align,
          ...(i === 1 || i === 2 ? { fontStyle: 'bold' as const } : {}),
        },
      ]),
    ),
    didDrawPage: (data) => {
      pageEnds.push({ page: doc.getCurrentPageInfo().pageNumber, y: data.cursor?.y ?? 0 });
    },
  });

  // Close the ruled block on every page the table touches. On the last page, stretch the
  // column rules down to a minimum height first, as on the paper form.
  const last = (doc as any).lastAutoTable;
  const colXs: number[] = [M];
  for (const col of last.columns) colXs.push(colXs[colXs.length - 1] + col.width);
  const tableRight = colXs[colXs.length - 1];
  let tableEnd: number = last.finalY;
  doc.setDrawColor(...BLACK);
  doc.setLineWidth(LINE_W);
  pageEnds.forEach(({ page, y: pageEnd }, i) => {
    let endY = pageEnd;
    doc.setPage(page);
    const isLast = i === pageEnds.length - 1;
    if (isLast && pageEnds.length === 1 && endY < minTableBottom) {
      for (const x of colXs) doc.line(x, endY, x, minTableBottom);
      endY = minTableBottom;
      tableEnd = minTableBottom;
    }
    doc.line(M, endY, tableRight, endY);
  });

  // ---------- notes + totals ----------
  y = tableEnd + 3;
  if (y + bottomBlockH > H - M) {
    doc.addPage();
    y = M + 4;
  }

  const notesW = 109;
  const legendX = M + notesW;
  const legendW = 25;
  const valueW = 28;
  const valueX = right - valueW;

  const terms: Array<[string, string | null | undefined]> = [
    ['Delivery Leadtime', quote.deliveryLeadtime],
    ['Payment terms', quote.paymentTerms],
    ['Inclusions', quote.inclusions],
    ['Others', quote.otherTerms],
  ];

  // Measure the notes box first so the border can be drawn before the text.
  const termValueX = M + 23;
  const termValueW = notesW - (termValueX - M) - 3;
  font(doc, 7.5, 'bold');
  const termLines = terms.map(([, v]) => (v ? doc.splitTextToSize(`: ${clean(v)}`, termValueW) : [':']));
  font(doc, 6.5);
  const noteLines = quote.remarks ? doc.splitTextToSize(clean(quote.remarks), notesW - 14) : [];
  const termsH = termLines.reduce((s, l) => s + l.length * 4, 0);
  const notesH = Math.max(52, 6 + 6 + termsH + 8 + noteLines.length * 3.5 + 6);

  box(doc, M, y, notesW, notesH);
  doc.line(M, y + 5, M + notesW, y + 5);
  font(doc, 7.5, 'bold');
  doc.text('Special Notes and Instructions', M + notesW / 2, y + 3.6, { align: 'center' });

  let ty = y + 12;
  terms.forEach(([label], i) => {
    font(doc, 7);
    doc.text(label, M + 1.5, ty);
    font(doc, 7.5, 'bold');
    doc.text(termLines[i], termValueX, ty);
    ty += termLines[i].length * 4;
  });

  const noteY = Math.max(ty + 8, y + notesH - 6 - noteLines.length * 3.5 - 4);
  font(doc, 7, 'bold');
  doc.text('Note:', M + 1.5, noteY);
  if (noteLines.length) {
    font(doc, 6.5);
    doc.text(noteLines, M + 7, noteY + 4.5);
  }

  // Availability legend between the notes and the totals.
  box(doc, legendX, y + 5, legendW, 9);
  font(doc, 4.8);
  doc.text(['Note:', '*S = Stock', '*N/A= Not Available'], legendX + 0.8, y + 6.8);

  const subtotal = quote.items.reduce((s, i) => s + Number(i.lineTotal), 0);
  const totals: Array<[string, string, boolean, RGB | undefined]> = [
    ['SUB TOTAL', pdfMoney(subtotal), false, undefined],
    ['DISCOUNT', pdfMoney(quote.discount ?? 0), false, SHADE],
    ['TOTAL', pdfMoney(quote.totalAmount), true, undefined],
  ];
  totals.forEach(([label, value, strong, fill], i) => {
    const ry = y + i * 5;
    box(doc, valueX, ry, valueW, 5, fill);
    font(doc, 7.5, strong ? 'bold' : 'normal');
    doc.text(label, valueX - 1, ry + 3.6, { align: 'right' });
    font(doc, 7, strong ? 'bold' : 'normal');
    doc.text(clean(value), valueX + valueW / 2, ry + 3.6, { align: 'center' });
  });

  // ---------- disclaimer, signature, thanks ----------
  y += notesH + 9;
  font(doc, 5.5);
  doc.text('Above information is not an invoice and only an estimate of goods described above.', W / 2, y, {
    align: 'center',
  });

  y += 10;
  font(doc, 5.5);
  doc.text('Prepared by:', M, y);
  y += 16;
  doc.setDrawColor(...BLACK);
  doc.setLineWidth(0.15);
  doc.line(M, y, M + 58, y);
  if (quote.createdBy?.fullName) {
    font(doc, 7);
    doc.text(clean(quote.createdBy.fullName), M + 29, y + 4, { align: 'center' });
  }

  y += 16;
  font(doc, 9, 'bold');
  doc.text('Thank you for your business!', W / 2, y, { align: 'center' });

  const pages = doc.getNumberOfPages();
  if (pages > 1) {
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      font(doc, 6);
      doc.text(`${quote.quoteNumber}  |  Page ${p} of ${pages}`, right, H - 6, { align: 'right' });
    }
  }

  doc.save(`${clean(quote.quoteNumber)}.pdf`);
}
