'use client';

import { useState } from 'react';
import { useIsFetching, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';

/**
 * Re-fetches data on the current page.
 * - With `queryKeys`: refetches only those queries (prefix match).
 * - Without: refetches every query currently mounted on the page.
 */
export function RefreshButton({
  queryKeys,
  label = 'Refresh',
  className,
  iconOnly = false,
}: {
  queryKeys?: QueryKey[];
  label?: string;
  className?: string;
  iconOnly?: boolean;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const fetching = useIsFetching() > 0;
  const spinning = busy || fetching;

  const refresh = async () => {
    setBusy(true);
    try {
      if (queryKeys?.length) {
        await Promise.all(queryKeys.map((queryKey) => qc.refetchQueries({ queryKey, type: 'active' })));
      } else {
        await qc.refetchQueries({ type: 'active' });
      }
    } catch {
      toast.error('Could not refresh data');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={refresh}
      disabled={busy}
      className={cn('btn-outline', className)}
      title={label}
      aria-label={label}
    >
      <RefreshCw size={15} className={cn(spinning && 'animate-spin')} />
      {!iconOnly && label}
    </button>
  );
}
