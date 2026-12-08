'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { Modal } from '@/components/ui/modal';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { Pagination } from '@/components/ui/pagination';
import { usePagedQuery } from '@/hooks/use-pagination';
import { customersApi } from '@/lib/resources';
import type { Customer } from '@/types';
import { PdfButton } from '@/components/ui/pdf-button';
import { exportCustomerListPdf } from '@/lib/pdf-documents';

export default function CustomersPage() {
  const { ready } = useRequireAuth('customers.manage');
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);

  const { rows: customers, isLoading, pagination } = usePagedQuery({
    queryKey: ['customers'],
    queryFn: (paging) => customersApi.paged(paging),
    enabled: ready,
  });

  const createMutation = useMutation({
    mutationFn: customersApi.create,
    onSuccess: () => {
      toast.success('Customer created');
      qc.invalidateQueries({ queryKey: ['customers'] });
      setModalOpen(false);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to create customer'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Customer> }) => customersApi.update(id, data),
    onSuccess: () => {
      toast.success('Customer updated');
      qc.invalidateQueries({ queryKey: ['customers'] });
      setEditing(null);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to update customer'),
  });

  const removeMutation = useMutation({
    mutationFn: customersApi.remove,
    onSuccess: (result: { deactivated?: boolean }) => {
      toast.success(result?.deactivated ? 'Customer deactivated (has history)' : 'Customer removed');
      qc.invalidateQueries({ queryKey: ['customers'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to remove customer'),
  });

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell>
      <PageHeader
        title="Customers"
        description="Accounts used on quotations and sales."
        refresh
        action={
          <div className="flex flex-wrap gap-2">
            <PdfButton
              label="Customer list PDF"
              disabled={pagination.total === 0}
              onExport={async () => exportCustomerListPdf(await customersApi.list())}
            />
            <button className="btn-accent" onClick={() => setModalOpen(true)}>
              <Plus size={16} /> New Customer
            </button>
          </div>
        }
      />
      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Name</th>
              <th>Contact</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Status</th>
              <th className="w-24">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={6} />}
            {!isLoading && customers.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">
                  No customers yet.
                </td>
              </tr>
            )}
            {customers.map((c) => (
              <tr key={c.id}>
                <td className="font-medium">{c.name}</td>
                <td className="text-muted">{c.contactPerson || '—'}</td>
                <td className="text-muted">{c.phone || '—'}</td>
                <td className="text-muted">{c.email || '—'}</td>
                <td>
                  <span className={`badge ${c.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-50 text-muted'}`}>
                    {c.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setEditing(c)} className="text-muted hover:text-ink">
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Remove "${c.name}"?`)) removeMutation.mutate(c.id);
                      }}
                      className="text-muted hover:text-red-600"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...pagination} />
      </div>
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Customer">
        <CustomerForm onSubmit={(d) => createMutation.mutate(d)} submitting={createMutation.isPending} />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit Customer">
        {editing && (
          <CustomerForm
            initial={editing}
            onSubmit={(d) => updateMutation.mutate({ id: editing.id, data: d })}
            submitting={updateMutation.isPending}
            submitLabel="Save Changes"
          />
        )}
      </Modal>
    </AppShell>
  );
}

function CustomerForm({
  onSubmit,
  submitting,
  initial,
  submitLabel = 'Create Customer',
}: {
  onSubmit: (d: Partial<Customer>) => void;
  submitting: boolean;
  initial?: Customer;
  submitLabel?: string;
}) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    contactPerson: initial?.contactPerson || '',
    phone: initial?.phone || '',
    email: initial?.email || '',
    address: initial?.address || '',
    notes: initial?.notes || '',
    isActive: initial?.isActive ?? true,
  });
  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          name: form.name,
          contactPerson: form.contactPerson || undefined,
          phone: form.phone || undefined,
          email: form.email || undefined,
          address: form.address || undefined,
          notes: form.notes || undefined,
          ...(initial ? { isActive: form.isActive } : {}),
        });
      }}
    >
      <div>
        <label className="label">Name</label>
        <input className="input" value={form.name} onChange={set('name')} required />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Contact Person</label>
          <input className="input" value={form.contactPerson} onChange={set('contactPerson')} />
        </div>
        <div>
          <label className="label">Phone</label>
          <input className="input" value={form.phone} onChange={set('phone')} />
        </div>
      </div>
      <div>
        <label className="label">Email</label>
        <input className="input" type="email" value={form.email} onChange={set('email')} />
      </div>
      <div>
        <label className="label">Address</label>
        <input className="input" value={form.address} onChange={set('address')} />
      </div>
      <div>
        <label className="label">Notes</label>
        <textarea className="input" rows={2} value={form.notes} onChange={set('notes')} />
      </div>
      {initial && (
        <div>
          <label className="label">Status</label>
          <select
            className="input"
            value={form.isActive ? 'true' : 'false'}
            onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.value === 'true' }))}
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>
      )}
      <button type="submit" disabled={submitting} className="btn-accent w-full">
        {submitting ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}
