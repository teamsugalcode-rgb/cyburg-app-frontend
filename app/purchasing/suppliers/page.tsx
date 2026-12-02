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
import { suppliersApi } from '@/lib/resources';
import type { Supplier } from '@/types';

export default function SuppliersPage() {
  const { ready } = useRequireAuth();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);

  const { rows: suppliers, isLoading, pagination } = usePagedQuery({
    queryKey: ['suppliers'],
    queryFn: (paging) => suppliersApi.paged(paging),
    enabled: ready,
  });

  const createMutation = useMutation({
    mutationFn: suppliersApi.create,
    onSuccess: () => {
      toast.success('Supplier created');
      qc.invalidateQueries({ queryKey: ['suppliers'] });
      setModalOpen(false);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to create supplier'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Supplier> }) => suppliersApi.update(id, data),
    onSuccess: () => {
      toast.success('Supplier updated');
      qc.invalidateQueries({ queryKey: ['suppliers'] });
      setEditing(null);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to update supplier'),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => suppliersApi.remove(id),
    onSuccess: (result: { deactivated?: boolean }) => {
      toast.success(result?.deactivated ? 'Supplier deactivated (has purchase orders)' : 'Supplier removed');
      qc.invalidateQueries({ queryKey: ['suppliers'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to remove supplier'),
  });

  const handleRemove = (s: Supplier) => {
    if (!confirm(`Remove "${s.name}"?`)) return;
    removeMutation.mutate(s.id);
  };

  if (!ready) {
    return <AuthLoadingShell />;
  }

  return (
    <AppShell>
      <PageHeader
        title="Suppliers"
        description="Vendors you purchase inventory from."
        refresh
        action={
          <button className="btn-accent" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> New Supplier
          </button>
        }
      />

      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Name</th>
              <th>Contact Person</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Status</th>
              <th className="w-24">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={6} />}
            {!isLoading && suppliers.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center text-muted py-8">No suppliers found.</td>
              </tr>
            )}
            {suppliers.map((s) => (
              <tr key={s.id}>
                <td className="font-medium">{s.name}</td>
                <td className="text-muted">{s.contactPerson || '—'}</td>
                <td className="text-muted">{s.phone || '—'}</td>
                <td className="text-muted">{s.email || '—'}</td>
                <td>
                  <span className={`badge ${s.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-50 text-muted'}`}>
                    {s.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setEditing(s)}
                      className="text-muted hover:text-ink"
                      title="Edit"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => handleRemove(s)}
                      disabled={removeMutation.isPending}
                      className="text-muted hover:text-red-600"
                      title="Remove"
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Supplier">
        <SupplierForm onSubmit={(d) => createMutation.mutate(d)} submitting={createMutation.isPending} />
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Edit Supplier">
        {editing && (
          <SupplierForm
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

function SupplierForm({
  onSubmit,
  submitting,
  initial,
  submitLabel = 'Create Supplier',
}: {
  onSubmit: (d: any) => void;
  submitting: boolean;
  initial?: Supplier;
  submitLabel?: string;
}) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    contactPerson: initial?.contactPerson || '',
    phone: initial?.phone || '',
    email: initial?.email || '',
    address: initial?.address || '',
    isActive: initial?.isActive ?? true,
  });
  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          name: form.name,
          contactPerson: form.contactPerson || undefined,
          phone: form.phone || undefined,
          email: form.email || undefined,
          address: form.address || undefined,
          ...(initial ? { isActive: form.isActive } : {}),
        });
      }}
      className="space-y-4"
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
