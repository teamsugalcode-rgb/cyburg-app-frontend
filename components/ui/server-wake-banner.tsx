'use client';

import { Loader2 } from 'lucide-react';
import { useServerWaking } from '@/hooks/use-server-waking';

export function ServerWakeBanner() {
  const waking = useServerWaking();

  if (!waking) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4 pt-4"
      role="status"
      aria-live="polite"
    >
      <div className="pointer-events-auto flex max-w-lg items-start gap-3 rounded-lg border border-border bg-surface px-4 py-3 shadow-lg">
        <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-ink" aria-hidden />
        <div>
          <p className="text-sm font-medium text-ink">Waking up the server</p>
          <p className="mt-0.5 text-sm text-muted">
            This may take a minute after idle time. The app will continue automatically once it is
            ready.
          </p>
        </div>
      </div>
    </div>
  );
}
