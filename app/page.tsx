'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LoadingPanel } from '@/components/ui/loading-panel';
import { useAuthStore } from '@/store/auth-store';

export default function RootPage() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);

  useEffect(() => {
    if (!hasHydrated) return;
    router.replace(accessToken ? '/dashboard' : '/login');
  }, [accessToken, hasHydrated, router]);

  // Safety net: never stay blank if persist hydration stalls.
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (!useAuthStore.getState()._hasHydrated) {
        useAuthStore.getState().setHasHydrated(true);
      }
    }, 500);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas">
      <LoadingPanel />
    </div>
  );
}
