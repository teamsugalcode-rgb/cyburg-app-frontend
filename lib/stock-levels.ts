import type { Product } from '@/types';

/**
 * Stock percentage = on hand ÷ minimum stock × 100.
 * 100% means the product is exactly at its minimum, so anything at or below
 * 100% needs to be re-ordered (same rule as the low-stock bell and dashboard).
 */
export type StockLevel = 'OUT' | 'CRITICAL' | 'LOW' | 'HEALTHY' | 'NO_MIN';

/** Up to this percentage of minimum (exclusive of CRITICAL) a product is "Low". */
export const LOW_THRESHOLD = 150;

export const STOCK_LEVEL_LABELS: Record<StockLevel, string> = {
  OUT: 'Out of stock',
  CRITICAL: 'Critical',
  LOW: 'Low',
  HEALTHY: 'Healthy',
  NO_MIN: 'No minimum set',
};

export const STOCK_LEVEL_HINTS: Record<StockLevel, string> = {
  OUT: 'Nothing on hand - order now',
  CRITICAL: `At or below minimum (0-100%) - order now`,
  LOW: `101-${LOW_THRESHOLD}% of minimum - order soon`,
  HEALTHY: `Above ${LOW_THRESHOLD}% of minimum`,
  NO_MIN: 'Set a minimum stock on the product to track it',
};

export const STOCK_LEVEL_BADGE: Record<StockLevel, string> = {
  OUT: 'bg-red-100 text-red-700',
  CRITICAL: 'bg-red-100 text-red-700',
  LOW: 'bg-amber-100 text-amber-700',
  HEALTHY: 'bg-emerald-100 text-emerald-700',
  NO_MIN: 'bg-brand-50 text-muted',
};

export const STOCK_LEVEL_BAR: Record<StockLevel, string> = {
  OUT: 'bg-red-500',
  CRITICAL: 'bg-red-500',
  LOW: 'bg-amber-400',
  HEALTHY: 'bg-emerald-500',
  NO_MIN: 'bg-brand-200',
};

/** Order the list from most to least urgent. */
const LEVEL_RANK: Record<StockLevel, number> = { OUT: 0, CRITICAL: 1, LOW: 2, HEALTHY: 3, NO_MIN: 4 };

export type StockLevelRow = {
  productId: string;
  sku: string;
  name: string;
  category: string | null;
  brand: string | null;
  unit: string | null;
  onHand: number;
  minimumStock: number;
  /** null when no minimum is set. */
  percent: number | null;
  level: StockLevel;
  /** Quantity needed to get back up to the minimum (0 when at or above it). */
  shortfall: number;
  needsOrder: boolean;
};

export function stockLevelOf(onHand: number, minimumStock: number): StockLevel {
  if (minimumStock <= 0) return onHand <= 0 ? 'OUT' : 'NO_MIN';
  if (onHand <= 0) return 'OUT';
  const percent = (onHand / minimumStock) * 100;
  if (percent <= 100) return 'CRITICAL';
  if (percent <= LOW_THRESHOLD) return 'LOW';
  return 'HEALTHY';
}

export function toStockLevelRows(products: Product[]): StockLevelRow[] {
  return products
    .filter((p) => p.isActive)
    .map((p) => {
      const onHand = Number(p.stock?.baseOnHand ?? 0) || 0;
      const minimumStock = Number(p.minimumStock) || 0;
      const level = stockLevelOf(onHand, minimumStock);
      return {
        productId: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category?.name ?? null,
        brand: p.brand?.name ?? null,
        unit: p.baseUnit?.unitName ?? null,
        onHand,
        minimumStock,
        percent: minimumStock > 0 ? (onHand / minimumStock) * 100 : null,
        level,
        shortfall: Math.max(0, minimumStock - onHand),
        needsOrder: level === 'OUT' || level === 'CRITICAL',
      };
    })
    .sort(
      (a, b) =>
        LEVEL_RANK[a.level] - LEVEL_RANK[b.level] ||
        (a.percent ?? Infinity) - (b.percent ?? Infinity) ||
        a.name.localeCompare(b.name),
    );
}

export function formatPercent(percent: number | null) {
  if (percent === null) return '-';
  return `${percent.toLocaleString('en-US', { maximumFractionDigits: percent < 10 ? 1 : 0 })}%`;
}
