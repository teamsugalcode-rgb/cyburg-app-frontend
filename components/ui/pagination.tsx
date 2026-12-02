'use client';

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

/** Page numbers to show around the current page, with `null` as an ellipsis. */
function pageWindow(page: number, totalPages: number): Array<number | null> {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = Array.from(pages).filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out: Array<number | null> = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(null);
    out.push(p);
  });
  return out;
}

/** Footer bar for a paginated table: range summary, page size, page navigation. */
export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  loading,
  className,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  loading?: boolean;
  className?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const navBtn =
    'inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-sm text-muted transition-colors hover:bg-canvas hover:text-ink disabled:pointer-events-none disabled:opacity-40';

  return (
    <div
      className={cn(
        'flex flex-col gap-3 border-t border-border-soft px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex items-center gap-3 text-muted">
        <span>
          {total === 0 ? 'No records' : `Showing ${from}–${to} of ${total}`}
        </span>
        {loading && <Loader2 size={14} className="animate-spin text-brand-500" aria-label="Loading page" />}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {onPageSizeChange && (
          <label className="flex items-center gap-2 text-muted">
            <span className="text-xs">Rows</span>
            <select
              className="input !w-auto !py-1"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
            >
              {PAGE_SIZE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}

        <nav className="flex items-center gap-0.5" aria-label="Pagination">
          <button className={navBtn} onClick={() => onPageChange(1)} disabled={page <= 1} title="First page">
            <ChevronsLeft size={15} />
          </button>
          <button className={navBtn} onClick={() => onPageChange(page - 1)} disabled={page <= 1} title="Previous page">
            <ChevronLeft size={15} />
          </button>
          {pageWindow(page, totalPages).map((p, i) =>
            p === null ? (
              <span key={`gap-${i}`} className="px-1 text-muted">
                …
              </span>
            ) : (
              <button
                key={p}
                onClick={() => onPageChange(p)}
                aria-current={p === page ? 'page' : undefined}
                className={cn(navBtn, p === page && 'bg-accent font-medium text-accent-ink hover:bg-accent hover:text-accent-ink')}
              >
                {p}
              </button>
            ),
          )}
          <button
            className={navBtn}
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            title="Next page"
          >
            <ChevronRight size={15} />
          </button>
          <button
            className={navBtn}
            onClick={() => onPageChange(totalPages)}
            disabled={page >= totalPages}
            title="Last page"
          >
            <ChevronsRight size={15} />
          </button>
        </nav>
      </div>
    </div>
  );
}
