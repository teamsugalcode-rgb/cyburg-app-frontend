/**
 * Branded PDF builder (navy / white / yellow) on top of jsPDF + autotable.
 *
 * jsPDF and autotable are loaded on demand, so they stay out of the main bundle.
 * The built-in Helvetica font only covers basic Latin, so every string goes
 * through `clean()` (₱ -> "PHP", em dash -> "-", and so on).
 */
import type { jsPDF as JsPDF } from 'jspdf';

export const COMPANY_NAME = 'CYBURG INDUSTRIAL EQUIPMENT TRADING';
const COMPANY_TAGLINE = 'Industrial Equipment Trading';

type RGB = [number, number, number];
const NAVY: RGB = [28, 72, 99];
const YELLOW: RGB = [247, 210, 95];
const INK: RGB = [23, 58, 82];
const MUTED: RGB = [107, 127, 142];
const SOFT: RGB = [243, 242, 237];
const LINE: RGB = [222, 228, 233];

const MARGIN = 14;

export type PdfAlign = 'left' | 'center' | 'right';
export type PdfColumn = { header: string; align?: PdfAlign; width?: number };
export type PdfCell = string | number | null | undefined;
export type PdfStat = { label: string; value: string };

export type PdfTableSection = {
  heading?: string;
  description?: string;
  stats?: PdfStat[];
  columns: PdfColumn[];
  rows: PdfCell[][];
  /** Optional totals row, rendered in the table footer. */
  foot?: PdfCell[];
  emptyText?: string;
};

// ---------- formatting ----------

export function clean(value: PdfCell): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/₱/g, 'PHP ')
    .replace(/[–—]/g, '-')
    .replace(/·/g, '|')
    .replace(/…/g, '...')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x00-\xff]/g, '');
}

export function pdfMoney(value: number | string | null | undefined) {
  const n = typeof value === 'string' ? parseFloat(value) : value ?? 0;
  return `PHP ${(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function pdfNumber(value: number | string | null | undefined, digits = 2) {
  const n = typeof value === 'string' ? parseFloat(value) : value ?? 0;
  return (n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

export function pdfDate(value: string | Date | null | undefined, withTime = false) {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(d);
}

export function fileStamp(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}`;
}

// ---------- internals ----------

let logoCache: Promise<string | null> | null = null;
function loadLogo() {
  if (!logoCache) {
    logoCache = fetch('/logo.jpg')
      .then((r) => (r.ok ? r.blob() : null))
      .then(
        (blob) =>
          blob &&
          new Promise<string | null>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          }),
      )
      .catch(() => null);
  }
  return logoCache;
}

export async function loadLibs() {
  const [{ jsPDF }, autoTableModule] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  return { jsPDF, autoTable: autoTableModule.default };
}

type AutoTable = Awaited<ReturnType<typeof loadLibs>>['autoTable'];

class PdfWriter {
  y = 0;
  constructor(
    public doc: JsPDF,
    private autoTable: AutoTable,
    private logo: string | null,
    private title: string,
    private headerRight: string[],
  ) {}

  get width() {
    return this.doc.internal.pageSize.getWidth();
  }
  get height() {
    return this.doc.internal.pageSize.getHeight();
  }
  get contentWidth() {
    return this.width - MARGIN * 2;
  }

  header() {
    const { doc } = this;
    const bandH = 26;
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, this.width, bandH, 'F');
    doc.setFillColor(...YELLOW);
    doc.rect(0, bandH, this.width, 1.6, 'F');

    let textX = MARGIN;
    if (this.logo) {
      try {
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(MARGIN, 5, 16, 16, 2, 2, 'F');
        doc.addImage(this.logo, 'JPEG', MARGIN + 1, 6, 14, 14);
        textX = MARGIN + 20;
      } catch {
        // logo is decorative; ignore failures
      }
    }

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text(COMPANY_NAME, textX, 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(200, 214, 224);
    doc.text(COMPANY_TAGLINE, textX, 17.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...YELLOW);
    doc.text(clean(this.title).toUpperCase(), this.width - MARGIN, 11.5, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    this.headerRight.slice(0, 2).forEach((line, i) => {
      doc.text(clean(line), this.width - MARGIN, 17 + i * 4.5, { align: 'right' });
    });

    this.y = bandH + 9;
  }

  footers() {
    const { doc } = this;
    const pages = doc.getNumberOfPages();
    const generated = `Generated ${pdfDate(new Date(), true)}`;
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.2);
      doc.line(MARGIN, this.height - 12, this.width - MARGIN, this.height - 12);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...MUTED);
      doc.text(clean(`${COMPANY_NAME}  |  ${generated}`), MARGIN, this.height - 7.5);
      doc.text(`Page ${i} of ${pages}`, this.width - MARGIN, this.height - 7.5, { align: 'right' });
    }
  }

  ensureSpace(h: number) {
    if (this.y + h > this.height - 18) {
      this.doc.addPage();
      this.header();
    }
  }

  newPage() {
    this.doc.addPage();
    this.header();
  }

  heading(text: string, description?: string) {
    this.ensureSpace(16);
    const { doc } = this;
    doc.setFillColor(...YELLOW);
    doc.rect(MARGIN, this.y - 3.6, 1.4, 5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...INK);
    doc.text(clean(text), MARGIN + 4, this.y);
    this.y += 5;
    if (description) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...MUTED);
      const lines = doc.splitTextToSize(clean(description), this.contentWidth);
      doc.text(lines, MARGIN, this.y);
      this.y += lines.length * 4;
    }
    this.y += 2;
  }

  stats(stats: PdfStat[]) {
    if (!stats.length) return;
    const perRow = Math.min(4, stats.length);
    const gap = 4;
    const boxW = (this.contentWidth - gap * (perRow - 1)) / perRow;
    const boxH = 15;
    const { doc } = this;
    for (let i = 0; i < stats.length; i += perRow) {
      this.ensureSpace(boxH + 4);
      stats.slice(i, i + perRow).forEach((s, j) => {
        const x = MARGIN + j * (boxW + gap);
        doc.setFillColor(...SOFT);
        doc.roundedRect(x, this.y, boxW, boxH, 2, 2, 'F');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(...MUTED);
        doc.text(clean(s.label).toUpperCase(), x + 3.5, this.y + 5.5);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(...INK);
        doc.text(clean(s.value), x + 3.5, this.y + 11.5, { maxWidth: boxW - 7 });
      });
      this.y += boxH + 4;
    }
    this.y += 1;
  }

  /** Two-column "label: value" info blocks, e.g. Bill To / Details. */
  infoBlocks(blocks: Array<{ heading: string; lines: PdfStat[] }>) {
    const { doc } = this;
    const gap = 6;
    const colW = (this.contentWidth - gap * (blocks.length - 1)) / blocks.length;
    const lineH = 4.6;
    const heights = blocks.map((b) =>
      b.lines.reduce((h, l) => {
        const wrapped = doc.splitTextToSize(clean(l.value) || '-', colW - 32);
        return h + Math.max(1, wrapped.length) * lineH;
      }, 9),
    );
    const blockH = Math.max(...heights) + 3;
    this.ensureSpace(blockH + 4);

    blocks.forEach((b, i) => {
      const x = MARGIN + i * (colW + gap);
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.3);
      doc.roundedRect(x, this.y, colW, blockH, 2, 2, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...NAVY);
      doc.text(clean(b.heading).toUpperCase(), x + 3.5, this.y + 5.5);
      let ly = this.y + 10.5;
      b.lines.forEach((l) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(...MUTED);
        doc.text(clean(l.label), x + 3.5, ly);
        doc.setTextColor(...INK);
        const wrapped = doc.splitTextToSize(clean(l.value) || '-', colW - 32);
        doc.text(wrapped, x + 28, ly);
        ly += Math.max(1, wrapped.length) * lineH;
      });
    });
    this.y += blockH + 6;
  }

  table(section: PdfTableSection) {
    const { columns, rows, foot } = section;
    const columnStyles: Record<number, { halign?: PdfAlign; cellWidth?: number }> = {};
    columns.forEach((c, i) => {
      columnStyles[i] = { halign: c.align ?? 'left', ...(c.width ? { cellWidth: c.width } : {}) };
    });

    const body = rows.length
      ? rows.map((r) => r.map(clean))
      : [[{ content: section.emptyText ?? 'No records.', colSpan: columns.length, styles: { halign: 'center' as const, textColor: MUTED } }]];

    this.ensureSpace(20);
    this.autoTable(this.doc, {
      startY: this.y,
      margin: { left: MARGIN, right: MARGIN, top: 36, bottom: 18 },
      head: [columns.map((c, i) => ({ content: clean(c.header), styles: { halign: columnStyles[i].halign } }))],
      body,
      foot: foot ? [foot.map((f, i) => ({ content: clean(f), styles: { halign: columnStyles[i]?.halign } }))] : undefined,
      showFoot: 'lastPage',
      theme: 'plain',
      styles: { font: 'helvetica', fontSize: 8.5, cellPadding: { top: 2.4, bottom: 2.4, left: 2.5, right: 2.5 }, textColor: INK, lineColor: LINE, overflow: 'linebreak' },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
      footStyles: { fillColor: SOFT, textColor: INK, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [250, 249, 246] },
      bodyStyles: { lineWidth: { bottom: 0.15 } as any },
      columnStyles,
      didDrawPage: (data) => {
        // Re-draw the branded band on continuation pages that autotable creates.
        if (data.pageNumber > 1) {
          const prevY = this.y;
          this.header();
          this.y = prevY;
        }
      },
    });
    this.y = ((this.doc as any).lastAutoTable?.finalY ?? this.y) + 7;
  }

  /** Right-aligned totals box (label / value pairs; last pair is emphasised). */
  totals(pairs: PdfStat[]) {
    const { doc } = this;
    const boxW = 80;
    const rowH = 6.5;
    const h = pairs.length * rowH + 4;
    this.ensureSpace(h + 4);
    const x = this.width - MARGIN - boxW;
    pairs.forEach((p, i) => {
      const last = i === pairs.length - 1;
      const ry = this.y + i * rowH;
      if (last) {
        doc.setFillColor(...NAVY);
        doc.roundedRect(x, ry - 1, boxW, rowH + 2, 1.5, 1.5, 'F');
      }
      doc.setFont('helvetica', last ? 'bold' : 'normal');
      doc.setFontSize(last ? 10 : 9);
      doc.setTextColor(...(last ? ([255, 255, 255] as RGB) : MUTED));
      doc.text(clean(p.label), x + 3.5, ry + 4);
      doc.setTextColor(...(last ? YELLOW : INK));
      doc.text(clean(p.value), x + boxW - 3.5, ry + 4, { align: 'right' });
    });
    this.y += h + 4;
  }

  paragraph(label: string, text: string) {
    if (!text) return;
    const { doc } = this;
    const lines = doc.splitTextToSize(clean(text), this.contentWidth);
    this.ensureSpace(lines.length * 4.2 + 10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...NAVY);
    doc.text(clean(label).toUpperCase(), MARGIN, this.y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text(lines, MARGIN, this.y + 5);
    this.y += lines.length * 4.2 + 9;
  }

  signatures(labels: Array<{ label: string; name?: string | null }>) {
    const { doc } = this;
    const gap = 10;
    const w = (this.contentWidth - gap * (labels.length - 1)) / labels.length;
    this.ensureSpace(28);
    this.y += 12;
    labels.forEach((s, i) => {
      const x = MARGIN + i * (w + gap);
      if (s.name) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(...INK);
        doc.text(clean(s.name), x + w / 2, this.y - 1.5, { align: 'center' });
      }
      doc.setDrawColor(...INK);
      doc.setLineWidth(0.3);
      doc.line(x, this.y, x + w, this.y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...MUTED);
      doc.text(clean(s.label), x + w / 2, this.y + 4.5, { align: 'center' });
    });
    this.y += 12;
  }
}

async function createWriter(opts: { title: string; headerRight?: string[]; orientation?: 'portrait' | 'landscape' }) {
  const [{ jsPDF, autoTable }, logo] = await Promise.all([loadLibs(), loadLogo()]);
  const doc = new jsPDF({ orientation: opts.orientation ?? 'portrait', unit: 'mm', format: 'a4' });
  doc.setProperties({ title: clean(opts.title), author: COMPANY_NAME, creator: COMPANY_NAME });
  const w = new PdfWriter(doc, autoTable, logo, opts.title, opts.headerRight ?? []);
  w.header();
  return w;
}

// ---------- public builders ----------

/** Tabular report: one or more sections, optionally each on its own page. */
export async function exportReportPdf(opts: {
  title: string;
  subtitle?: string;
  filename: string;
  orientation?: 'portrait' | 'landscape';
  sections: PdfTableSection[];
  pageBreakBetweenSections?: boolean;
}) {
  const w = await createWriter({
    title: opts.title,
    headerRight: [opts.subtitle ?? '', `As of ${pdfDate(new Date(), true)}`].filter(Boolean),
    orientation: opts.orientation,
  });

  opts.sections.forEach((section, i) => {
    if (i > 0 && opts.pageBreakBetweenSections) w.newPage();
    if (section.heading) w.heading(section.heading, section.description);
    if (section.stats?.length) w.stats(section.stats);
    w.table(section);
  });

  w.footers();
  w.doc.save(opts.filename.endsWith('.pdf') ? opts.filename : `${opts.filename}.pdf`);
}

/** Business document (quotation, delivery receipt): party blocks, items, totals, notes, signatures. */
export async function exportDocumentPdf(opts: {
  title: string;
  number: string;
  date: string;
  filename: string;
  blocks: Array<{ heading: string; lines: PdfStat[] }>;
  items: PdfTableSection;
  /** Extra sections after the items, e.g. a summary of items. */
  extraSections?: PdfTableSection[];
  stats?: PdfStat[];
  totals?: PdfStat[];
  notes?: Array<{ label: string; text?: string | null }>;
  signatures?: Array<{ label: string; name?: string | null }>;
}) {
  const w = await createWriter({ title: opts.title, headerRight: [opts.number, opts.date] });
  w.infoBlocks(opts.blocks);
  if (opts.stats?.length) w.stats(opts.stats);
  if (opts.items.heading) w.heading(opts.items.heading, opts.items.description);
  w.table(opts.items);
  if (opts.totals?.length) w.totals(opts.totals);
  opts.extraSections?.forEach((s) => {
    if (s.heading) w.heading(s.heading, s.description);
    if (s.stats?.length) w.stats(s.stats);
    w.table(s);
  });
  opts.notes?.forEach((n) => n.text && w.paragraph(n.label, n.text));
  if (opts.signatures?.length) w.signatures(opts.signatures);
  w.footers();
  w.doc.save(opts.filename.endsWith('.pdf') ? opts.filename : `${opts.filename}.pdf`);
}

