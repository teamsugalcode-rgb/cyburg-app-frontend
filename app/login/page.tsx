'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { authApi } from '@/lib/resources';
import { useAuthStore } from '@/store/auth-store';
import { useServerWaking } from '@/hooks/use-server-waking';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { AxiosError } from 'axios';

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const accessToken = useAuthStore((s) => s.accessToken);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const waking = useServerWaking();

  useEffect(() => {
    if (hasHydrated && accessToken) {
      router.replace('/dashboard');
    }
  }, [hasHydrated, accessToken, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await authApi.login(emailOrUsername, password);
      setSession(data.accessToken, data.refreshToken, {
        ...data.user,
        roles: data.user.roles ?? [],
        permissions: data.user.permissions ?? [],
      });
      router.push('/dashboard');
    } catch (err) {
      const message =
        err instanceof AxiosError ? err.response?.data?.message || 'Login failed' : 'Login failed';
      toast.error(Array.isArray(message) ? message[0] : message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-canvas px-4">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <Image
            src="/logo.jpg"
            alt="CYBURG INDUSTRIAL EQUIPMENT TRADING"
            width={96}
            height={96}
            className="mb-3 rounded-md"
            priority
          />
          <h1 className="text-center text-lg font-semibold text-ink">
            CYBURG INDUSTRIAL EQUIPMENT TRADING
          </h1>
          <p className="text-sm text-muted mt-1">Sign in to continue</p>
        </div>

        <form onSubmit={handleSubmit} className="card p-6 space-y-4">
          <div>
            <label className="label">Username or email</label>
            <input
              className="input"
              value={emailOrUsername}
              onChange={(e) => setEmailOrUsername(e.target.value)}
              placeholder="Username or email"
              required
              autoFocus
            />
          </div>
          <div>
            <label className="label">Password</label>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>
          <button type="submit" disabled={loading} className="btn-accent w-full mt-2">
            {loading && waking
              ? 'Waking up the server…'
              : loading
                ? 'Signing in…'
                : 'Sign in'}
          </button>
        </form>

        {/* Default seed login: admin@cyburg.local / Admin@12345 */}
      </div>
    </div>
  );
}
