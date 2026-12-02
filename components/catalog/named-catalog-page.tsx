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
import type { NamedCatalog, PageQuery, Paginated } from '@/types';

type CatalogApi = {
  paged: (paging: PageQuery) => Promise<Paginated<NamedCatalog>>;
  create: (data: Partial<NamedCatalog>) => Promise<NamedCatalog>;
  update: (id: string, data: Partial<NamedCatalog>) => Promise<NamedCatalog>;
  remove: (id: string) => Promise<{ deactivated?: boolean }>;
};

export function NamedCatalogPage({
  title,
  description,
  queryKey,
  permission,
  api,
}: {
  title: string;
  description: string;
  queryKey: string;
  permission: string;
  api: CatalogApi;
}) {
  const { ready } = useRequireAuth(permission);
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<NamedCatalog | null>(null);

  const { rows, isLoading, pagination } = usePagedQuery({
    queryKey: [queryKey],
    queryFn: api.paged,
    enabled: ready,
  });

  const createMutation = useMutation({
    mutationFn: api.create,
    onSuccess: () => {
      toast.success(`${title.slice(0, -1)} created`);
      qc.invalidateQueries({ queryKey: [queryKey] });
      setModalOpen(false);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to create'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<NamedCatalog> }) => api.update(id, data),
    onSuccess: () => {
      toast.success('Saved');
      qc.invalidateQueries({ queryKey: [queryKey] });
      setEditing(null);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to save'),
  });

  const removeMutation = useMutation({
    mutationFn: api.remove,
    onSuccess: (result) => {
      toast.success(result?.deactivated ? 'Deactivated (still in use)' : 'Removed');
      qc.invalidateQueries({ queryKey: [queryKey] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to remove'),
  });

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell>
      <PageHeader
        title={title}
        description={description}
        refresh
        action={
          <button className="btn-accent" onClick={() => setModalOpen(true)}>
            <Plus size={16} /> New
          </button>
        }
      />
      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Name</th>
              <th>Description</th>
              <th>Status</th>
              <th className="w-24">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={4} />}
            {!isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={4} className="py-8 text-center text-muted">
                  None yet.
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="font-medium">{row.name}</td>
                <td className="text-muted">{row.description || '—'}</td>
                <td>
                  <span className={`badge ${row.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-50 text-muted'}`}>
                    {row.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setEditing(row)} className="text-muted hover:text-ink">
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Remove "${row.name}"?`)) removeMutation.mutate(row.id);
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
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={`New ${title.slice(0, -1)}`}>
        <CatalogForm onSubmit={(d) => createMutation.mutate(d)} submitting={createMutation.isPending} />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={`Edit ${title.slice(0, -1)}`}>
        {editing && (
          <CatalogForm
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

function CatalogForm({
  onSubmit,
  submitting,
  initial,
  submitLabel = 'Create',
}: {
  onSubmit: (d: Partial<NamedCatalog>) => void;
  submitting: boolean;
  initial?: NamedCatalog;
  submitLabel?: string;
}) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    description: initial?.description || '',
    isActive: initial?.isActive ?? true,
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          name: form.name,
          description: form.description || undefined,
          ...(initial ? { isActive: form.isActive } : {}),
        });
      }}
    >
      <div>
        <label className="label">Name</label>
        <input className="input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
      </div>
      <div>
        <label className="label">Description</label>
        <input className="input" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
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
