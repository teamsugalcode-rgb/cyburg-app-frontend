'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { LoadingPanel } from '@/components/ui/loading-panel';
import { Pagination } from '@/components/ui/pagination';
import { useClientPagination } from '@/hooks/use-pagination';
import { cn, formatCurrency } from '@/lib/utils';
import type { ProfitReport as ProfitReportData, ProfitTrendPoint } from '@/types';

// ---------- Date presets ----------

const pad = (n: number) => String(n).padStart(2, '0');
const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const PROFIT_PRESETS = [
  { key: 'this-month', label: 'This month' },
  { key: 'last-month', label: 'Last month' },
  { key: 'last-30', label: 'Last 30 days' },
  { key: 'this-year', label: 'This year' },
] as const;
export type ProfitPresetKey = (typeof PROFIT_PRESETS)[number]['key'];

export function presetRange(key: ProfitPresetKey, now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (key) {
    case 'this-month':
      return { from: isoDate(new Date(y, m, 1)), to: isoDate(now) };
    case 'last-month':
      return { from: isoDate(new Date(y, m - 1, 1)), to: isoDate(new Date(y, m, 0)) };
    case 'last-30':
      return { from: isoDate(new Date(y, m, now.getDate() - 29)), to: isoDate(now) };
    case 'this-year':
      return { from: isoDate(new Date(y, 0, 1)), to: isoDate(now) };
  }
}

export const formatPercent = (v: number | null) =>
  v === null ? '—' : new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 }).format(v);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function formatPeriod(period: string, granularity: 'day' | 'month') {
  const [y, m, d] = period.split('-').map(Number);
  return granularity === 'day' ? `${MONTHS[m - 1]} ${d}` : `${MONTHS[m - 1]} ${y}`;
}

const NEGATIVE = 'text-red-600 dark:text-red-400';

// ---------- Report ----------

export function ProfitPresetBar({
  range,
  onChange,
}: {
  range: { from?: string; to?: string };
  onChange: (range: { from: string; to: string }) => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-1">
      {PROFIT_PRESETS.map((p) => {
        const r = presetRange(p.key);
        const active = range.from === r.from && range.to === r.to;
        return (
          <button
            key={p.key}
            onClick={() => onChange(r)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              active ? 'border-accent bg-accent-soft text-ink' : 'border-border text-muted hover:text-ink',
            )}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

export function ProfitReportView({
  data,
  isLoading,
  isError,
}: {
  data?: ProfitReportData;
  isLoading: boolean;
  isError: boolean;
}) {
  if (isError) return <div className="card p-5 text-sm text-muted">Could not load the profit report.</div>;
  if (isLoading || !data) return <LoadingPanel />;

  const t = data.totals;
  return (
    <>
      {t.estimatedLines > 0 && (
        <div className="card mb-4 flex gap-3 p-4 text-sm text-muted">
          <Info size={16} className="mt-0.5 shrink-0" />
          <span>
            {t.estimatedLines} sale line{t.estimatedLines === 1 ? '' : 's'} in this period predate cost tracking, so
            their cost uses each product&apos;s current cost price. Ask an admin to run the sale-cost backfill to lock
            these figures in.
          </span>
        </div>
      )}

      <div className="card mb-4 p-5">
        <div className="mb-1 text-xs uppercase tracking-wide text-muted">Net profit</div>
        <div className={cn('text-4xl font-semibold', t.netProfit < 0 && NEGATIVE)}>{formatCurrency(t.netProfit)}</div>
        <div className="mt-1 text-sm text-muted">
          {formatPercent(t.netMargin)} of revenue · {t.salesCount} completed sale{t.salesCount === 1 ? '' : 's'}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-5 lg:grid-cols-4">
          <Figure label="Revenue" value={formatCurrency(t.revenue)} />
          <Figure label="Cost of goods sold" value={`− ${formatCurrency(t.cogs)}`} />
          <Figure label="Gross profit" value={formatCurrency(t.grossProfit)} note={`${formatPercent(t.grossMargin)} margin`} />
          <Figure label="Expenses" value={`− ${formatCurrency(t.expenses)}`} />
        </div>
      </div>

      <TrendCard trend={data.trend} granularity={data.granularity} />
      <ProductProfitTable rows={data.byProduct} />
    </>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <div className="mb-1 text-xs text-muted">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
      {note && <div className="mt-0.5 text-xs text-muted">{note}</div>}
    </div>
  );
}

// ---------- Trend ----------

const PROFIT_COLOR = '#257de0';
const LOSS_COLOR = '#ec4647';

function TrendCard({ trend, granularity }: { trend: ProfitTrendPoint[]; granularity: 'day' | 'month' }) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <div className="card mb-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-5">
        <div>
          <h2 className="text-sm font-semibold">Net profit by {granularity}</h2>
          <div className="mt-1 flex gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: PROFIT_COLOR }} /> Profit
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: LOSS_COLOR }} /> Loss
            </span>
          </div>
        </div>
        <div className="flex gap-1 rounded-md border border-border p-0.5 text-xs">
          {(['chart', 'table'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={cn(
                'rounded px-2.5 py-1 capitalize',
                view === v ? 'bg-brand-50 font-medium text-ink' : 'text-muted hover:text-ink',
              )}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      {trend.length === 0 ? (
        <div className="px-5 pb-8 pt-4 text-center text-sm text-muted">No sales or expenses in this period.</div>
      ) : view === 'chart' ? (
        <NetProfitChart trend={trend} granularity={granularity} />
      ) : (
        <TrendTable trend={trend} granularity={granularity} />
      )}
    </div>
  );
}

function niceStep(span: number, targetTicks: number) {
  const raw = span / targetTicks;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  return (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
}

const compactPeso = (n: number) =>
  Math.abs(n) >= 10_000
    ? `₱${new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)}`
    : `₱${new Intl.NumberFormat('en-US').format(n)}`;

/** Column path from the baseline: square at the baseline, 4px rounded at the data end. */
function columnPath(x: number, w: number, yBase: number, yEnd: number) {
  const h = Math.abs(yBase - yEnd);
  if (h < 0.5) return '';
  const r = Math.min(4, w / 2, h);
  if (yEnd < yBase) {
    return `M${x},${yBase}V${yEnd + r}Q${x},${yEnd} ${x + r},${yEnd}H${x + w - r}Q${x + w},${yEnd} ${x + w},${yEnd + r}V${yBase}Z`;
  }
  return `M${x},${yBase}V${yEnd - r}Q${x},${yEnd} ${x + r},${yEnd}H${x + w - r}Q${x + w},${yEnd} ${x + w},${yEnd - r}V${yBase}Z`;
}

function NetProfitChart({ trend, granularity }: { trend: ProfitTrendPoint[]; granularity: 'day' | 'month' }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const height = 240;
  const margin = { top: 12, right: 16, bottom: 28, left: 64 };
  const plotW = Math.max(0, width - margin.left - margin.right);
  const plotH = height - margin.top - margin.bottom;

  const scale = useMemo(() => {
    const values = trend.map((p) => p.netProfit);
    let lo = Math.min(0, ...values);
    let hi = Math.max(0, ...values);
    if (lo === hi) hi = 1000;
    const step = niceStep(hi - lo, 4);
    lo = Math.floor(lo / step) * step;
    hi = Math.ceil(hi / step) * step;
    const ticks: number[] = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
    const y = (v: number) => margin.top + ((hi - v) / (hi - lo)) * plotH;
    return { ticks, y };
  }, [trend, plotH, margin.top]);

  const band = trend.length ? plotW / trend.length : 0;
  const barW = Math.max(2, Math.min(24, band - 2));
  const labelEvery = Math.max(1, Math.ceil(64 / Math.max(band, 1)));
  const y0 = scale.y(0);
  const hovered = hover !== null ? trend[hover] : null;

  return (
    <div ref={wrapRef} className="relative px-1 pb-4">
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`Net profit by ${granularity}. Switch to table view for exact values.`}
          onMouseLeave={() => setHover(null)}
        >
          {scale.ticks.map((t) => (
            <g key={t}>
              <line
                x1={margin.left}
                x2={margin.left + plotW}
                y1={scale.y(t)}
                y2={scale.y(t)}
                stroke={t === 0 ? 'var(--muted)' : 'var(--border-color-soft)'}
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
              <text
                x={margin.left - 8}
                y={scale.y(t)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-muted text-[11px] tabular-nums"
              >
                {compactPeso(t)}
              </text>
            </g>
          ))}

          {trend.map((p, i) => {
            const cx = margin.left + band * i + band / 2;
            return (
              <g key={p.period}>
                <path
                  d={columnPath(cx - barW / 2, barW, y0, scale.y(p.netProfit))}
                  fill={p.netProfit < 0 ? LOSS_COLOR : PROFIT_COLOR}
                  opacity={hover === null || hover === i ? 1 : 0.45}
                />
                {i % labelEvery === 0 && (
                  <text x={cx} y={height - 8} textAnchor="middle" className="fill-muted text-[11px]">
                    {formatPeriod(p.period, granularity)}
                  </text>
                )}
                <rect
                  x={margin.left + band * i}
                  y={margin.top}
                  width={band}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                />
              </g>
            );
          })}
        </svg>
      )}

      {hovered && hover !== null && (
        <div
          className="pointer-events-none absolute top-2 z-10 w-52 rounded-md border border-border bg-surface p-3 text-xs shadow-lg"
          style={{
            left: Math.min(Math.max(margin.left + band * hover + band / 2 - 104, 0), Math.max(width - 208, 0)),
          }}
        >
          <div className="mb-1.5 font-semibold">{formatPeriod(hovered.period, granularity)}</div>
          <TooltipRow label="Revenue" value={hovered.revenue} />
          <TooltipRow label="Cost of goods" value={-hovered.cogs} />
          <TooltipRow label="Expenses" value={-hovered.expenses} />
          <div className="mt-1.5 border-t border-border pt-1.5">
            <TooltipRow label="Net profit" value={hovered.netProfit} strong />
          </div>
        </div>
      )}
    </div>
  );
}

function TooltipRow({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={cn('flex justify-between gap-3 tabular-nums', strong ? 'font-semibold text-ink' : 'text-muted')}>
      <span>{label}</span>
      <span>{formatCurrency(value)}</span>
    </div>
  );
}

function TrendTable({ trend, granularity }: { trend: ProfitTrendPoint[]; granularity: 'day' | 'month' }) {
  return (
    <div className="overflow-x-auto">
      <table className="table-shell tabular-nums">
        <thead>
          <tr>
            <th>{granularity === 'day' ? 'Day' : 'Month'}</th>
            <th className="text-right">Revenue</th>
            <th className="text-right">Cost of goods</th>
            <th className="text-right">Gross profit</th>
            <th className="text-right">Expenses</th>
            <th className="text-right">Net profit</th>
          </tr>
        </thead>
        <tbody>
          {trend.map((p) => (
            <tr key={p.period}>
              <td className="font-medium">{formatPeriod(p.period, granularity)}</td>
              <td className="text-right text-muted">{formatCurrency(p.revenue)}</td>
              <td className="text-right text-muted">{formatCurrency(p.cogs)}</td>
              <td className="text-right text-muted">{formatCurrency(p.grossProfit)}</td>
              <td className="text-right text-muted">{formatCurrency(p.expenses)}</td>
              <td className={cn('text-right font-medium', p.netProfit < 0 && NEGATIVE)}>{formatCurrency(p.netProfit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------- By product ----------

function ProductProfitTable({ rows }: { rows: ProfitReportData['byProduct'] }) {
  const { pageRows, pagination } = useClientPagination(rows);
  return (
    <div className="card overflow-x-auto">
      <div className="px-5 pb-3 pt-5">
        <h2 className="text-sm font-semibold">Gross profit by product</h2>
        <p className="mt-1 text-xs text-muted">Revenue minus the cost of the items sold. Expenses are not split by product.</p>
      </div>
      <table className="table-shell tabular-nums">
        <thead>
          <tr>
            <th>SKU</th>
            <th>Product</th>
            <th className="text-right">Revenue</th>
            <th className="text-right">Cost of goods</th>
            <th className="text-right">Gross profit</th>
            <th className="text-right">Margin</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={6} className="py-8 text-center text-muted">
                No sales in this period.
              </td>
            </tr>
          )}
          {pageRows.map((r) => (
            <tr key={r.productId}>
              <td className="font-mono text-xs text-muted">{r.sku}</td>
              <td className="font-medium">{r.name}</td>
              <td className="text-right text-muted">{formatCurrency(r.revenue)}</td>
              <td className="text-right text-muted">{formatCurrency(r.cogs)}</td>
              <td className={cn('text-right font-medium', r.grossProfit < 0 && NEGATIVE)}>{formatCurrency(r.grossProfit)}</td>
              <td className="text-right text-muted">{formatPercent(r.margin)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination {...pagination} />
    </div>
  );
}
