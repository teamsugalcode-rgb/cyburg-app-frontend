'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Minus, Plus, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { Modal } from '@/components/ui/modal';
import { RefreshButton } from '@/components/ui/refresh-button';
import { useInfiniteReveal } from '@/hooks/use-pagination';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { customersApi, productsApi, salesApi } from '@/lib/resources';
import { cn, formatCurrency } from '@/lib/utils';
import type { Product, ProductUnitConversion } from '@/types';

interface CartLine {
  key: string;
  productId: string;
  productName: string;
  unitId: string;
  unitName: string;
  quantity: number;
  unitPrice: number;
  serialIds?: string[];
}

/** Selling price is stored per base unit; convert to the selected unit via conversion multiplier. */
function priceForUnit(product: Product, unitId: string): number {
  const basePrice = parseFloat(product.sellingPrice) || 0;
  if (!unitId || unitId === product.baseUnitId) return basePrice;

  const conversion = product.conversions?.find(
    (c: ProductUnitConversion) => c.fromUnitId === unitId && c.toUnitId === product.baseUnitId,
  );
  if (!conversion) return basePrice;
  return basePrice * (parseFloat(conversion.multiplier) || 1);
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export default function PosPage() {
  const { ready } = useRequireAuth();
  const qc = useQueryClient();

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['products'],
    queryFn: () => productsApi.list(),
    enabled: ready,
  });

  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const [modalProduct, setModalProduct] = useState<Product | null>(null);
  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => customersApi.list(),
    enabled: ready,
  });
  const [customerId, setCustomerId] = useState('');
  const [qty, setQty] = useState('1');
  const [unitId, setUnitId] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [serialIds, setSerialIds] = useState<string[]>([]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const inStock = products.filter((p) => p.isActive && Number(p.stock?.baseOnHand || 0) > 0);
    if (!q) return inStock;
    return inStock.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q),
    );
  }, [products, search]);
  const { visible: visibleProducts, hasMore, sentinelRef } = useInfiniteReveal(filtered, search);

  const selected = cart.find((l) => l.key === selectedKey) || null;
  const subtotal = cart.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);

  const createMutation = useMutation({
    mutationFn: salesApi.create,
    onSuccess: (sale) => {
      toast.success(`Sale ${sale.saleNumber} recorded`);
      setCart([]);
      setSelectedKey(null);
      qc.invalidateQueries({ queryKey: ['sales'] });
      qc.invalidateQueries({ queryKey: ['stock'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to record sale'),
  });

  const openProductModal = (product: Product) => {
    const initialUnitId = product.baseUnitId || product.units?.[0]?.id || '';
    setModalProduct(product);
    setQty('1');
    setUnitId(initialUnitId);
    setUnitPrice(String(roundMoney(priceForUnit(product, initialUnitId))));
    setSerialIds([]);
  };

  const onUnitChange = (nextUnitId: string) => {
    setUnitId(nextUnitId);
    if (!modalProduct) return;
    setUnitPrice(String(roundMoney(priceForUnit(modalProduct, nextUnitId))));
  };

  const closeProductModal = () => {
    setModalProduct(null);
    setQty('1');
    setUnitId('');
    setUnitPrice('');
    setSerialIds([]);
  };

  const addToCart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalProduct) return;

    const quantity = parseFloat(qty);
    const price = parseFloat(unitPrice);
    if (!unitId || !(quantity > 0) || Number.isNaN(price) || price < 0) {
      toast.error('Enter a valid quantity, unit, and price');
      return;
    }

    if (modalProduct.trackSerials && serialIds.length !== Math.round(quantity)) {
      toast.error(`Select ${Math.round(quantity)} serial number(s)`);
      return;
    }

    const unit = modalProduct.units?.find((u) => u.id === unitId);
    const key = `${modalProduct.id}:${unitId}:${serialIds.join(',')}`;

    setCart((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) =>
          l.key === key
            ? { ...l, quantity: l.quantity + quantity, unitPrice: price, unitName: unit?.unitName || l.unitName }
            : l,
        );
      }
      return [
        ...prev,
        {
          key,
          productId: modalProduct.id,
          productName: modalProduct.name,
          unitId,
          unitName: unit?.unitName || 'Unit',
          quantity,
          unitPrice: price,
          serialIds: serialIds.length ? serialIds : undefined,
        },
      ];
    });
    setSelectedKey(key);
    closeProductModal();
  };

  const removeLine = (key: string) => {
    setCart((prev) => prev.filter((l) => l.key !== key));
    setSelectedKey((cur) => (cur === key ? null : cur));
  };

  const adjustSelectedQty = (delta: number) => {
    if (!selectedKey) return;
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.key !== selectedKey) return l;
          const next = Math.round((l.quantity + delta) * 100) / 100;
          return { ...l, quantity: next };
        })
        .filter((l) => l.quantity > 0),
    );
  };

  const clearOrder = () => {
    setCart([]);
    setSelectedKey(null);
  };

  const checkout = (method: 'Cash' | 'Card') => {
    if (cart.length === 0) {
      toast.error('Add at least one product');
      return;
    }
    createMutation.mutate({
      customerId: customerId || undefined,
      remarks: `POS · ${method}`,
      items: cart.map((l) => ({
        productId: l.productId,
        unitId: l.unitId,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        serialIds: l.serialIds,
      })),
    });
  };

  if (!ready) {
    return <AuthLoadingShell />;
  }

  return (
    <AppShell>
      <div className="flex flex-col gap-4 lg:flex-row lg:h-[calc(100vh-8.5rem)] lg:min-h-[560px]">
        {/* Product catalog */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="mb-4 flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                className="input rounded-xl py-2.5 pl-10"
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
            </div>
            <RefreshButton iconOnly queryKeys={[['products'], ['customers']]} label="Refresh products" />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            {isLoading ? (
              <LoadingPanel label="Loading products…" compact />
            ) : filtered.length === 0 ? (
              <p className="text-sm text-muted">No products found.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-3">
                {visibleProducts.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => openProductModal(product)}
                    className="card flex flex-col items-start gap-3 p-4 text-left transition-colors hover:border-brand-400/40 hover:bg-brand-50/40"
                  >
                    <div className="text-[15px] font-semibold leading-snug text-ink">{product.name}</div>
                    <div className="mt-auto text-sm font-medium text-brand-600">
                      {formatCurrency(product.sellingPrice)}
                    </div>
                  </button>
                ))}
                {hasMore && (
                  <div ref={sentinelRef} className="col-span-full flex justify-center py-3 text-xs text-muted">
                    Loading more…
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Sales invoice / cart */}
        <aside className="w-full shrink-0 lg:w-[360px]">
          <div className="pos-receipt relative overflow-hidden bg-surface shadow-sm">
            <div className="pos-receipt-edge pos-receipt-edge-top" />

            <div className="px-5 pb-4 pt-6">
              <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Sales Invoice</div>
              <h2 className="mt-1 text-xl font-semibold text-ink">New Sale</h2>
              <select
                className="input mt-3"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">Walk-in customer</option>
                {customers.filter((c) => c.isActive).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="max-h-[42vh] min-h-[180px] overflow-y-auto px-2 lg:max-h-[calc(100vh-28rem)]">
              {cart.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-muted">Tap a product to start an order.</p>
              ) : (
                <ul className="space-y-1">
                  {cart.map((line) => {
                    const active = line.key === selectedKey;
                    return (
                      <li key={line.key}>
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedKey(line.key)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedKey(line.key);
                            }
                          }}
                          className={cn(
                            'flex w-full cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors',
                            active ? 'bg-[#F3E8D8]' : 'hover:bg-brand-50',
                          )}
                        >
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-semibold text-white">
                            {line.quantity % 1 === 0 ? line.quantity : line.quantity.toFixed(2)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-ink">{line.productName}</span>
                            <span className="block text-xs text-muted">
                              {formatCurrency(line.unitPrice)} / {line.unitName}
                            </span>
                          </span>
                          <span className="shrink-0 text-sm font-medium text-ink">
                            {formatCurrency(line.quantity * line.unitPrice)}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${line.productName}`}
                            className="mt-0.5 shrink-0 rounded p-0.5 text-muted hover:bg-brand-50 hover:text-red-600"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeLine(line.key);
                            }}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="mt-2 flex items-center justify-center gap-3 px-5 py-3">
              <span className="text-xs font-medium uppercase tracking-wide text-muted">Qty</span>
              <button
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-ink disabled:opacity-40"
                disabled={!selected}
                onClick={() => adjustSelectedQty(-1)}
                aria-label="Decrease quantity"
              >
                <Minus size={16} />
              </button>
              <span className="min-w-[2rem] text-center text-base font-semibold text-ink">
                {selected ? (selected.quantity % 1 === 0 ? selected.quantity : selected.quantity.toFixed(2)) : '—'}
              </span>
              <button
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-ink disabled:opacity-40"
                disabled={!selected}
                onClick={() => adjustSelectedQty(1)}
                aria-label="Increase quantity"
              >
                <Plus size={16} />
              </button>
            </div>

            <div className="space-y-2 px-5 pb-4">
              <div className="flex items-center justify-between border-t border-dashed border-border pt-3 text-sm">
                <span className="text-muted">Subtotal</span>
                <span className="font-medium text-ink">{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between border-t-2 border-dashed border-border pt-3">
                <span className="text-base font-semibold text-ink">Total</span>
                <span className="text-lg font-semibold text-ink">{formatCurrency(subtotal)}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 px-5 pb-3">
              <button
                type="button"
                disabled={createMutation.isPending || cart.length === 0}
                onClick={() => checkout('Cash')}
                className="btn-accent rounded-xl px-3 py-3 text-sm font-semibold"
              >
                {createMutation.isPending ? '…' : 'Checkout'}
              </button>
            </div>

            <div className="pb-6 pt-1 text-center">
              <button
                type="button"
                onClick={clearOrder}
                disabled={cart.length === 0}
                className="text-sm text-muted transition-colors hover:text-ink disabled:opacity-40"
              >
                Clear order
              </button>
            </div>

            <div className="pos-receipt-edge pos-receipt-edge-bottom" />
          </div>
        </aside>
      </div>

      <Modal
        open={!!modalProduct}
        onClose={closeProductModal}
        title={modalProduct ? `Add ${modalProduct.name}` : 'Add product'}
      >
        <form onSubmit={addToCart} className="space-y-4">
          <div>
            <label className="label">Unit</label>
            <select
              className="input"
              value={unitId}
              onChange={(e) => onUnitChange(e.target.value)}
              required
            >
              <option value="">Select…</option>
              {modalProduct?.units?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.unitName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Quantity</label>
            <input
              className="input"
              type="number"
              step="0.01"
              min="0.01"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              required
              autoFocus
            />
          </div>
          {modalProduct?.trackSerials && (
            <div>
              <label className="label">Serial numbers</label>
              <div className="flex flex-wrap gap-2">
                {(modalProduct.serials ?? []).filter((s) => s.status === 'IN_STOCK').map((s) => {
                  const on = serialIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`badge border ${on ? 'border-brand-500 bg-brand-500 text-white dark:text-black' : 'border-border'}`}
                      onClick={() =>
                        setSerialIds((ids) => (on ? ids.filter((id) => id !== s.id) : [...ids, s.id]))
                      }
                    >
                      {s.serialNumber}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div>
            <label className="label">Unit Price</label>
            <input
              className="input"
              type="number"
              step="0.01"
              min="0"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              required
            />
          </div>
          <div className="flex items-center justify-between rounded-md bg-black/[0.03] px-3 py-2 text-sm">
            <span className="text-muted">Line total</span>
            <span className="font-semibold text-ink">
              {formatCurrency((parseFloat(qty) || 0) * (parseFloat(unitPrice) || 0))}
            </span>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-outline" onClick={closeProductModal}>
              Cancel
            </button>
            <button type="submit" className="btn-accent">
              Add to order
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
