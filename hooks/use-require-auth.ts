'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { authApi } from '@/lib/resources';

export function useRequireAuth(requiredPermission?: string) {
  const router = useRouter();
  const { accessToken, user, setUser, clearSession, hasPermission, _hasHydrated } = useAuthStore();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!_hasHydrated) return;

    let cancelled = false;

    const run = async () => {
      if (!accessToken) {
        router.replace('/login');
        return;
      }

      try {
        const profile = await authApi.me();
        if (cancelled) return;
        setUser({
          id: profile.id,
          username: profile.username,
          email: profile.email,
          fullName: profile.fullName,
          roles: profile.roles ?? [],
          permissions: profile.permissions ?? [],
        });

        if (requiredPermission && !(profile.permissions ?? []).includes(requiredPermission)) {
          router.replace('/dashboard');
          return;
        }

        setChecked(true);
      } catch {
        if (cancelled) return;
        clearSession();
        router.replace('/login');
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, requiredPermission, _hasHydrated]);

  return {
    ready: checked,
    user,
    hasPermission,
  };
}
