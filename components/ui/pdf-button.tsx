'use client';

import { useState } from 'react';
import { FileDown, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';

/** Button that runs an async PDF export and shows progress / errors. */
export function PdfButton({
  onExport,
  label = 'Export PDF',
  variant = 'outline',
  className,
  disabled,
}: {
  onExport: () => Promise<unknown>;
  label?: string;
  variant?: 'outline' | 'accent' | 'primary';
  className?: string;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      await onExport();
    } catch (e: any) {
      console.error(e);
      toast.error(e?.response?.data?.message || 'Could not generate the PDF');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={run}
      disabled={busy || disabled}
      className={cn(variant === 'accent' ? 'btn-accent' : variant === 'primary' ? 'btn-primary' : 'btn-outline', className)}
    >
      {busy ? <Loader2 size={15} className="animate-spin" /> : <FileDown size={15} />}
      {busy ? 'Preparing…' : label}
    </button>
  );
}
