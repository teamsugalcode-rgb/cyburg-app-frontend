import type { QueryKey } from '@tanstack/react-query';
import { RefreshButton } from '@/components/ui/refresh-button';

export function PageHeader({
  title,
  description,
  action,
  refresh,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  /**
   * Show a Refresh button. `true` refetches every query on the page;
   * an array of query keys refetches only those.
   */
  refresh?: boolean | QueryKey[];
}) {
  const refreshButton = refresh ? (
    <RefreshButton queryKeys={Array.isArray(refresh) ? refresh : undefined} />
  ) : null;

  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {description && <p className="text-sm text-muted mt-1">{description}</p>}
      </div>
      {(action || refreshButton) && (
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          {refreshButton}
          {action && <div className="flex-1 sm:flex-none [&>*]:w-full sm:[&>*]:w-auto">{action}</div>}
        </div>
      )}
    </div>
  );
}
