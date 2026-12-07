'use client';

import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { QuotationForm } from '@/components/quotations/quotation-form';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { customersApi, productsApi, quotationsApi } from '@/lib/resources';

export default function NewQuotationPage() {
  const { ready } = useRequireAuth('quotations.manage');
  const router = useRouter();
  const { data: products, isLoading: productsLoading } = useQuery({
    queryKey: ['products'],
    queryFn: () => productsApi.list(),
    enabled: ready,
  });
  const { data: customers, isLoading: customersLoading } = useQuery({
    queryKey: ['customers'],
    queryFn: () => customersApi.list(),
    enabled: ready,
  });

  const createMutation = useMutation({
    mutationFn: quotationsApi.create,
    onSuccess: (quote) => {
      toast.success(`Quotation ${quote.quoteNumber} created`);
      router.push(`/sales/quotations/${quote.id}`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to create quotation'),
  });

  if (!ready) return <AuthLoadingShell />;
  if (productsLoading || customersLoading) {
    return (
      <AppShell>
        <LoadingPanel />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <button onClick={() => router.push('/sales/quotations')} className="mb-4 flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={15} /> Back to Quotations
      </button>
      <h1 className="mb-6 text-xl font-semibold text-ink">New Quotation</h1>
      <QuotationForm
        products={products ?? []}
        customers={customers ?? []}
        submitting={createMutation.isPending}
        submitLabel="Save Quotation"
        onSubmit={(v) =>
          createMutation.mutate({
            ...v,
            validUntil: v.validUntil ?? undefined,
            discount: v.discount || undefined,
          })
        }
      />
    </AppShell>
  );
}
