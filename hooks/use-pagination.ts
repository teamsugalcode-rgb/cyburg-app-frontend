'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery, type QueryKey } from '@tanstack/react-query';
import type { Paginated, PageQuery } from '@/types';

const DEFAULT_PAGE_SIZE = 20;

/**
 * Server-side paginated query. The page resets to 1 whenever `queryKey`
 * (e.g. a search term or filter) changes. The previous page stays on screen
 * while the next one loads.
 *
 * Spread the returned `pagination` into <Pagination />.
 */
export function usePagedQuery<T>({
  queryKey,
  queryFn,
  enabled = true,
  initialPageSize = DEFAULT_PAGE_SIZE,
}: {
  queryKey: QueryKey;
  queryFn: (paging: PageQuery) => Promise<Paginated<T>>;
  enabled?: boolean;
  initialPageSize?: number;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const keyHash = JSON.stringify(queryKey);

  useEffect(() => setPage(1), [keyHash]);

  const query = useQuery({
    queryKey: [...queryKey, 'paged', { page, pageSize }],
    queryFn: () => queryFn({ page, pageSize }),
    enabled,
    placeholderData: keepPreviousData,
  });

  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // If rows were removed and the current page is now past the end, step back.
  useEffect(() => {
    if (query.data && page > totalPages) setPage(totalPages);
  }, [query.data, page, totalPages]);

  return {
    ...query,
    rows: query.data?.items ?? [],
    pagination: {
      page,
      pageSize,
      total,
      loading: query.isFetching && query.isPlaceholderData,
      onPageChange: setPage,
      onPageSizeChange: (size: number) => {
        setPageSize(size);
        setPage(1);
      },
    },
  };
}

/**
 * Client-side pagination over an array already in memory — for report tables
 * and other aggregated lists the server returns whole. The page resets to 1
 * when `resetKey` changes.
 */
export function useClientPagination<T>(rows: T[] | undefined, resetKey?: unknown, initialPageSize = DEFAULT_PAGE_SIZE) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const resetHash = JSON.stringify(resetKey ?? null);
  const total = rows?.length ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => setPage(1), [resetHash]);
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const pageRows = useMemo(
    () => (rows ?? []).slice((page - 1) * pageSize, page * pageSize),
    [rows, page, pageSize],
  );

  return {
    pageRows,
    pagination: {
      page,
      pageSize,
      total,
      onPageChange: setPage,
      onPageSizeChange: (size: number) => {
        setPageSize(size);
        setPage(1);
      },
    },
  };
}

/**
 * Infinite scroll over an in-memory array: renders `step` items, and reveals
 * the next batch when the sentinel element scrolls into view. Attach
 * `sentinelRef` to an element placed after the last rendered item.
 */
export function useInfiniteReveal<T>(items: T[], resetKey?: unknown, step = 24) {
  const [count, setCount] = useState(step);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const resetHash = JSON.stringify(resetKey ?? null);

  useEffect(() => setCount(step), [resetHash, step]);

  const hasMore = count < items.length;

  const sentinelRef = useCallback(
    (node: HTMLElement | null) => {
      observerRef.current?.disconnect();
      if (!node || !hasMore) return;
      observerRef.current = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) setCount((c) => c + step);
        },
        { rootMargin: '200px' },
      );
      observerRef.current.observe(node);
    },
    // Re-observe after every batch so a sentinel that is still on screen
    // (tall viewport) triggers the next batch too.
    [hasMore, step, count],
  );

  useEffect(() => () => observerRef.current?.disconnect(), []);

  return { visible: useMemo(() => items.slice(0, count), [items, count]), hasMore, sentinelRef, total: items.length };
}
