'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useClientPagination } from '@/hooks/use-pagination';
import { settingsApi } from '@/lib/resources';

export default function SettingsPage() {
  const { ready } = useRequireAuth('settings.manage');
  const qc = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: settingsApi.list,
    enabled: ready,
  });
  const { pageRows, pagination } = useClientPagination<any>(settings);

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');

  const saveMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) => settingsApi.upsert(key, value),
    onSuccess: () => {
      toast.success('Setting saved');
      qc.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to save setting'),
  });

  if (!ready) {
    return <AuthLoadingShell />;
  }

  return (
    <AppShell>
      <PageHeader title="Settings" description="System-wide configuration key/value pairs." refresh />

      <div className="card overflow-x-auto mb-6">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Key</th>
              <th>Value</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={3} />}
            {pageRows.map((s: any) => (
              <tr key={s.id}>
                <td className="font-mono text-xs text-muted">{s.key}</td>
                <td>
                  <input
                    className="input"
                    defaultValue={s.value}
                    onChange={(e) => setDrafts((d) => ({ ...d, [s.key]: e.target.value }))}
                  />
                </td>
                <td>
                  <button
                    className="btn-outline"
                    onClick={() =>
                      saveMutation.mutate({ key: s.key, value: drafts[s.key] ?? s.value })
                    }
                  >
                    <Save size={14} /> Save
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...pagination} />
      </div>

      <div className="card p-5">
        <h2 className="text-sm font-semibold mb-4">Add New Setting</h2>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="label">Key</label>
            <input className="input" value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="e.g. currency" />
          </div>
          <div className="flex-1">
            <label className="label">Value</label>
            <input className="input" value={newValue} onChange={(e) => setNewValue(e.target.value)} placeholder="e.g. PHP" />
          </div>
          <button
            className="btn-accent shrink-0 w-full sm:w-auto"
            disabled={!newKey || !newValue}
            onClick={() => {
              saveMutation.mutate({ key: newKey, value: newValue });
              setNewKey('');
              setNewValue('');
            }}
          >
            <Plus size={15} /> Add
          </button>
        </div>
      </div>
    </AppShell>
  );
}
