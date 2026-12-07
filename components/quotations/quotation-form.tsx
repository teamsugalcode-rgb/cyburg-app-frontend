'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import type { Customer, Product, Quotation } from '@/types';
import type { QuotationItemInput, QuotationTermsInput } from '@/lib/resources';
import { formatCurrency } from '@/lib/utils';

interface Line {
  productId: string;
  unitId: string;
  quantity: string;
  unitPrice: string;
  description: string;
  availability: string;
}

const EMPTY_LINE: Line = { productId: '', unitId: '', quantity: '', unitPrice: '', description: '', availability: '' };

/** Common availability codes; the field also accepts free text such as "2-3 weeks". */
const AVAILABILITY_OPTIONS = ['S', 'N/A'];

/**
 * Everything the form submits. Text fields are always sent, as '' when blank, so an
 * edit can clear a field; the backend stores '' as null.
 */
export type QuotationFormValues = Required<Omit<QuotationTermsInput, 'discount'>> & {
  customerId: string;
  validUntil: string | null;
  discount: number;
  items: QuotationItemInput[];
};

/** "2025-03-05T00:00:00.000Z" -> "2025-03-05" for a date input. */
function dateInput(value?: string | null) {
  return value ? value.slice(0, 10) : '';
}

export function QuotationForm({
  products,
  customers,
  initial,
  submitting,
  submitLabel,
  onSubmit,
}: {
  products: Product[];
  customers: Customer[];
  /** The quotation being edited; omit for a new one. */
  initial?: Quotation;
  submitting: boolean;
  submitLabel: string;
  onSubmit: (values: QuotationFormValues) => void;
}) {
  const [customerId, setCustomerId] = useState(initial?.customerId ?? '');
  const [validUntil, setValidUntil] = useState(dateInput(initial?.validUntil));
  const [projectDescription, setProjectDescription] = useState(initial?.projectDescription ?? '');
  const [deliveryLeadtime, setDeliveryLeadtime] = useState(initial?.deliveryLeadtime ?? '');
  const [paymentTerms, setPaymentTerms] = useState(initial?.paymentTerms ?? '');
  const [inclusions, setInclusions] = useState(initial?.inclusions ?? '');
  const [otherTerms, setOtherTerms] = useState(initial?.otherTerms ?? '');
  const [remarks, setRemarks] = useState(initial?.remarks ?? '');
  const [discount, setDiscount] = useState(initial && Number(initial.discount) ? String(Number(initial.discount)) : '');
  const [lines, setLines] = useState<Line[]>(
    initial?.items.length
      ? initial.items.map((i) => ({
          productId: i.productId,
          unitId: i.unitId,
          quantity: String(Number(i.quantity)),
          unitPrice: String(Number(i.unitPrice)),
          description: i.description ?? '',
          availability: i.availability ?? '',
        }))
      : [{ ...EMPTY_LINE }],
  );

  // An edited quotation's customer may since have been deactivated; keep it selectable.
  const customerOptions = customers.filter((c) => c.isActive || c.id === initial?.customerId);

  const updateLine = (idx: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, i) => (i === idx ? { ...l, ...patch } : l)));

  const onProductChange = (idx: number, productId: string) => {
    const product = products.find((p) => p.id === productId);
    updateLine(idx, {
      productId,
      unitId: product?.baseUnitId || '',
      unitPrice: product?.sellingPrice || '',
    });
  };

  const subtotal = lines.reduce((sum, l) => sum + (parseFloat(l.quantity) || 0) * (parseFloat(l.unitPrice) || 0), 0);
  const discountValue = parseFloat(discount) || 0;
  const total = subtotal - discountValue;

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (discountValue > subtotal) {
          toast.error('Discount cannot be more than the subtotal');
          return;
        }
        onSubmit({
          customerId,
          validUntil: validUntil || null,
          projectDescription,
          deliveryLeadtime,
          paymentTerms,
          inclusions,
          otherTerms,
          remarks,
          discount: discountValue,
          items: lines.map((l) => ({
            productId: l.productId,
            unitId: l.unitId,
            quantity: parseFloat(l.quantity),
            unitPrice: parseFloat(l.unitPrice),
            description: l.description || undefined,
            availability: l.availability || undefined,
          })),
        });
      }}
    >
      <div className="card grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
        <div>
          <label className="label">Customer</label>
          <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
            <option value="">Select…</option>
            {customerOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Valid until</label>
          <input className="input" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
        </div>
        <div>
          <label className="label">Project description</label>
          <input
            className="input"
            placeholder="e.g. Parts of Air Compressor (GA45A)"
            value={projectDescription}
            onChange={(e) => setProjectDescription(e.target.value)}
          />
        </div>
      </div>

      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Line Items</h2>
          <button type="button" className="btn-outline" onClick={() => setLines((ls) => [...ls, { ...EMPTY_LINE }])}>
            <Plus size={15} /> Add Line
          </button>
        </div>
        <datalist id="availability-options">
          {AVAILABILITY_OPTIONS.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
        <div className="space-y-4">
          {lines.map((line, idx) => {
            const product = products.find((p) => p.id === line.productId);
            return (
              <div key={idx} className="grid grid-cols-1 gap-3 border-b border-border pb-4 sm:grid-cols-12 sm:items-end">
                <div className="sm:col-span-4">
                  <label className="label">Product</label>
                  <select className="input" value={line.productId} onChange={(e) => onProductChange(idx, e.target.value)} required>
                    <option value="">Select…</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Unit</label>
                  <select className="input" value={line.unitId} onChange={(e) => updateLine(idx, { unitId: e.target.value })} required>
                    <option value="">Select…</option>
                    {product?.units?.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.unitName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-1">
                  <label className="label">Qty</label>
                  <input className="input" type="number" step="0.01" value={line.quantity} onChange={(e) => updateLine(idx, { quantity: e.target.value })} required />
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Unit Price</label>
                  <input className="input" type="number" step="0.01" value={line.unitPrice} onChange={(e) => updateLine(idx, { unitPrice: e.target.value })} required />
                </div>
                <div className="sm:col-span-1">
                  <label className="label">Availability</label>
                  <input
                    className="input"
                    list="availability-options"
                    maxLength={40}
                    placeholder="S / N/A"
                    value={line.availability}
                    onChange={(e) => updateLine(idx, { availability: e.target.value })}
                  />
                </div>
                <div className="flex items-center justify-between sm:col-span-2 sm:justify-end sm:gap-3 sm:pb-2">
                  <span className="text-sm text-muted">
                    {formatCurrency((parseFloat(line.quantity) || 0) * (parseFloat(line.unitPrice) || 0))}
                  </span>
                  {lines.length > 1 && (
                    <button type="button" onClick={() => setLines((ls) => ls.filter((_, i) => i !== idx))} className="text-muted hover:text-red-600">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
                <div className="sm:col-span-12">
                  <label className="label">Specification details (optional, one per line)</label>
                  <textarea
                    className="input min-h-[2.5rem]"
                    rows={2}
                    placeholder={'*cleaning of air compressor (inside and out)\n*change oil'}
                    value={line.description}
                    onChange={(e) => updateLine(idx, { description: e.target.value })}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex flex-col items-end gap-2 pt-2 text-sm">
          <div className="flex items-center gap-3">
            <span className="text-muted">Subtotal</span>
            <span className="w-36 text-right">{formatCurrency(subtotal)}</span>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-muted" htmlFor="discount">
              Discount
            </label>
            <input
              id="discount"
              className="input w-36 text-right"
              type="number"
              step="0.01"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3 border-t border-border pt-2">
            <span className="text-muted">Total</span>
            <span className="w-36 text-right text-lg font-semibold">{formatCurrency(total)}</span>
          </div>
        </div>
      </div>

      <div className="card grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
        <h2 className="text-sm font-semibold sm:col-span-2">Special Notes and Instructions</h2>
        <div>
          <label className="label">Delivery leadtime</label>
          <input className="input" placeholder="e.g. 4-6 weeks" value={deliveryLeadtime} onChange={(e) => setDeliveryLeadtime(e.target.value)} />
        </div>
        <div>
          <label className="label">Payment terms</label>
          <input
            className="input"
            placeholder="e.g. 20% Downpayment; 80% is 30 days upon Delivery"
            value={paymentTerms}
            onChange={(e) => setPaymentTerms(e.target.value)}
          />
        </div>
        <div>
          <label className="label">Inclusions</label>
          <input className="input" placeholder="e.g. Delivery to Site" value={inclusions} onChange={(e) => setInclusions(e.target.value)} />
        </div>
        <div>
          <label className="label">Others</label>
          <input
            className="input"
            placeholder="e.g. Test run and commissioning included"
            value={otherTerms}
            onChange={(e) => setOtherTerms(e.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Note</label>
          <textarea className="input" rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
        </div>
      </div>

      <button type="submit" disabled={submitting} className="btn-accent">
        {submitting ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}
