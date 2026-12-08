'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { dashboardApi } from '@/lib/resources';
import { formatNumber } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth-store';

export function LowStockBell() {
  const ready = useAuthStore((s) => s._hasHydrated && !!s.accessToken);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const { data: alerts = [] } = useQuery({
    queryKey: ['low-stock-alerts'],
    queryFn: dashboardApi.lowStockAlerts,
    enabled: ready,
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Low stock alerts"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-ink hover:bg-canvas"
      >
        <Bell size={17} strokeWidth={1.75} />
        {alerts.length > 0 && (
          <span className="absolute -right-1 -top-1 min-w-[1.1rem] rounded-full bg-accent px-1 text-center text-[10px] font-semibold leading-4 text-accent-ink">
            {alerts.length > 99 ? '99+' : alerts.length}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-border bg-surface shadow-lg">
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
            <span className="text-sm font-semibold">Low stock</span>
            <Link
              href="/inventory/stock-levels?view=reorder"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-brand-600 hover:text-brand-700"
            >
              View stock percentage
            </Link>
          </div>
          {alerts.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted">All products are above minimum stock.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto py-1">
              {alerts.map((a) => (
                <li key={a.productId}>
                  <Link
                    href={`/inventory/products/${a.productId}`}
                    onClick={() => setOpen(false)}
                    className={cn('block px-3 py-2 hover:bg-brand-50')}
                  >
                    <div className="truncate text-sm font-medium text-ink">{a.name}</div>
                    <div className="text-xs text-muted">
                      {a.sku} · {formatNumber(a.onHand)} / min {formatNumber(a.minimumStock)} {a.baseUnitName || ''}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
