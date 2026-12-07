'use client';

import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { QuotationForm, type QuotationFormValues } from '@/components/quotations/quotation-form';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { customersApi, productsApi, quotationsApi } from '@/lib/resources';

export default function EditQuotationPage() {
  const { ready } = useRequireAuth('quotations.manage');
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const qc = useQueryClient();

  const { data: quote, isLoading: quoteLoading, isError, error } = useQuery({
    queryKey: ['quotation', id],
    queryFn: () => quotationsApi.get(id),
    enabled: ready && !!id,
  });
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

  const updateMutation = useMutation({
    mutationFn: (values: QuotationFormValues) => quotationsApi.update(id, values),
    onSuccess: () => {
      toast.success('Quotation updated');
      qc.invalidateQueries({ queryKey: ['quotation', id] });
      qc.invalidateQueries({ queryKey: ['quotations'] });
      router.push(`/sales/quotations/${id}`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to update quotation'),
  });

  const back = () => router.push(`/sales/quotations/${id}`);

  if (!ready) return <AuthLoadingShell />;
  if (quoteLoading || productsLoading || customersLoading) {
    return (
      <AppShell>
        <LoadingPanel />
      </AppShell>
    );
  }
  if (isError || !quote) {
    return (
      <AppShell>
        <p className="text-sm text-red-600">{(error as any)?.response?.data?.message || 'Quotation not found'}</p>
      </AppShell>
    );
  }

  const editable = quote.status !== 'CONVERTED' && quote.status !== 'CANCELLED';

  return (
    <AppShell>
      <button onClick={back} className="mb-4 flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft size={15} /> Back to {quote.quoteNumber}
      </button>
      <h1 className="mb-6 text-xl font-semibold text-ink">Edit Quotation {quote.quoteNumber}</h1>
      {editable ? (
        <QuotationForm
          products={products ?? []}
          customers={customers ?? []}
          initial={quote}
          submitting={updateMutation.isPending}
          submitLabel="Save Changes"
          onSubmit={(values) => updateMutation.mutate(values)}
        />
      ) : (
        <p className="card p-5 text-sm text-muted">
          {quote.status === 'CONVERTED' ? 'Converted' : 'Cancelled'} quotations cannot be edited.
        </p>
      )}
    </AppShell>
  );
}
