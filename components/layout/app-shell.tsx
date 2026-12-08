'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, Package, Boxes, Ruler, Truck, ClipboardList, ShoppingCart,
  Store, BarChart3, Users, Settings, LogOut, Menu, X, Wallet, KeyRound, ChevronDown,
  Tags, Award, Contact, FileText, PackageCheck, Percent,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/auth-store';
import { authApi } from '@/lib/resources';
import { cn } from '@/lib/utils';
import { Modal } from '@/components/ui/modal';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { LowStockBell } from '@/components/alerts/low-stock-bell';

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: string;
};

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/pos', label: 'POS', icon: Store, permission: 'sales.manage' },
  { href: '/inventory/products', label: 'Products', icon: Package, permission: 'products.manage' },
  { href: '/inventory/categories', label: 'Categories', icon: Tags, permission: 'products.manage' },
  { href: '/inventory/brands', label: 'Brands', icon: Award, permission: 'products.manage' },
  { href: '/inventory/units', label: 'Units & Conversions', icon: Ruler, permission: 'products.manage' },
  { href: '/inventory/stock', label: 'Stock', icon: Boxes, permission: 'stock.manage' },
  { href: '/inventory/stock-levels', label: 'Stock Percentage', icon: Percent },
  { href: '/purchasing/suppliers', label: 'Suppliers', icon: Truck, permission: 'suppliers.manage' },
  { href: '/purchasing/purchase-orders', label: 'Purchase Orders', icon: ClipboardList, permission: 'purchase_orders.manage' },
  { href: '/customers', label: 'Customers', icon: Contact, permission: 'customers.manage' },
  { href: '/sales/quotations', label: 'Quotations', icon: FileText, permission: 'quotations.manage' },
  { href: '/sales', label: 'Sales', icon: ShoppingCart, permission: 'sales.manage' },
  { href: '/deliveries', label: 'Delivery Receipts', icon: PackageCheck, permission: 'sales.manage' },
  { href: '/expenses', label: 'Expenses', icon: Wallet, permission: 'expenses.manage' },
  { href: '/reports', label: 'Reports', icon: BarChart3, permission: 'reports.view' },
  { href: '/users', label: 'Users', icon: Users, permission: 'users.manage' },
  { href: '/roles/permissions', label: 'Roles & Permissions', icon: Settings, permission: 'roles.manage' },
  { href: '/settings', label: 'Settings', icon: Settings, permission: 'settings.manage' },
];

function matchNavItem(pathname: string | null): NavItem | undefined {
  if (!pathname) return undefined;
  return NAV
    .filter((item) => pathname === item.href || pathname.startsWith(item.href + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const activeHref = matchNavItem(pathname)?.href;
  const router = useRouter();
  const { user, clearSession, setSession, hasPermission, _hasHydrated } = useAuthStore();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Match the SSR render (no persisted auth state) until the auth store rehydrates
  // from localStorage, otherwise the permission-filtered nav mismatches on hydration.
  const visibleNav = useMemo(
    () =>
      NAV.filter((item) => !item.permission || (_hasHydrated && hasPermission(item.permission))),
    [hasPermission, user?.permissions, _hasHydrated],
  );

  useEffect(() => {
    setMobileNavOpen(false);
    setUserMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const matched = matchNavItem(pathname);
    if (matched?.permission && !hasPermission(matched.permission)) {
      router.replace('/dashboard');
    }
  }, [pathname, user?.permissions, hasPermission, router]);

  useEffect(() => {
    if (!userMenuOpen) return;

    const onPointerDown = (e: MouseEvent) => {
      if (!userMenuRef.current?.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [userMenuOpen]);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    clearSession();
    router.replace('/login');
  };

  const resetChangePasswordForm = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const closeChangePassword = () => {
    setChangePasswordOpen(false);
    resetChangePasswordForm();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New password and confirmation do not match');
      return;
    }
    if (currentPassword === newPassword) {
      toast.error('New password must be different from the current password');
      return;
    }

    setChangingPassword(true);
    try {
      const data = await authApi.changePassword(currentPassword, newPassword);
      if (user && data?.accessToken && data?.refreshToken) {
        setSession(data.accessToken, data.refreshToken, user);
      }
      toast.success('Password changed successfully');
      closeChangePassword();
    } catch (err: any) {
      const message = err?.response?.data?.message || 'Failed to change password';
      toast.error(Array.isArray(message) ? message[0] : message);
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-canvas">
      {mobileNavOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-sidebar text-sidebar-ink transition-transform lg:sticky lg:top-0 lg:h-screen lg:z-auto lg:w-64 lg:max-w-none lg:translate-x-0 lg:pointer-events-auto',
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none lg:translate-x-0',
        )}
      >
        <div className="px-5 py-5 flex items-center gap-2.5 border-b border-white/10 lg:py-6">
          <Image
            src="/logo.jpg"
            alt="CYBURG INDUSTRIAL EQUIPMENT TRADING"
            width={40}
            height={40}
            className="shrink-0 rounded-md bg-surface"
            priority
          />
          <div>
            <div className="font-semibold leading-none text-lg tracking-tight">CYBURG</div>
            <div className="text-[11px] text-white/50 leading-none mt-1">Industrial Equipment</div>
          </div>
          <button
            type="button"
            aria-label="Close navigation menu"
            className="ml-auto rounded-md p-2 text-white/70 transition-colors hover:bg-white/5 hover:text-white lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-5 px-3 space-y-1">
          {visibleNav.map(({ href, label, icon: Icon }) => {
            const active = activeHref === href;
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-3 px-4 py-2.5 rounded-full text-sm transition-colors',
                  active ? 'bg-accent text-accent-ink font-semibold' : 'text-white/75 hover:bg-white/10 hover:text-white',
                )}
              >
                <Icon size={18} strokeWidth={1.75} />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <main className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-border-soft bg-canvas/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-8 lg:py-4">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-3">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                className="inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-surface p-2 text-ink lg:hidden"
                onClick={() => setMobileNavOpen(true)}
              >
                <Menu size={18} />
              </button>
              <div className="min-w-0 lg:hidden">
                <div className="truncate text-sm font-semibold text-ink">CYBURG</div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <LowStockBell />
              <ThemeToggle />
              <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                aria-label="Account menu"
                onClick={() => setUserMenuOpen((open) => !open)}
                className={cn(
                  'flex min-w-0 items-center gap-1.5 rounded-full border border-border py-1 pl-1 pr-2 text-left transition-colors sm:max-w-[16rem] sm:gap-2.5 sm:pr-3',
                  userMenuOpen ? 'bg-brand-50' : 'hover:bg-brand-50',
                )}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold uppercase text-accent-ink">
                  {user?.fullName?.trim().charAt(0) || 'U'}
                </span>
                <div className="hidden min-w-0 sm:block">
                  <div className="truncate text-sm font-medium text-ink">{user?.fullName}</div>
                  <div className="truncate text-xs text-muted">{user?.roles?.join(', ') || 'User'}</div>
                </div>
                <ChevronDown
                  size={14}
                  className={cn('shrink-0 text-muted transition-transform', userMenuOpen && 'rotate-180')}
                />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-2xl border border-border bg-surface py-1 shadow-lg"
                >
                  <div className="border-b border-border px-3 pb-2 pt-1 sm:hidden">
                    <div className="truncate text-sm font-medium text-ink">{user?.fullName}</div>
                    <div className="truncate text-xs text-muted">{user?.roles?.join(', ') || 'User'}</div>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-brand-50"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setChangePasswordOpen(true);
                    }}
                  >
                    <KeyRound size={15} className="text-muted" />
                    Change password
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-brand-50"
                    onClick={() => {
                      setUserMenuOpen(false);
                      void handleLogout();
                    }}
                  >
                    <LogOut size={15} className="text-muted" />
                    Log out
                  </button>
                </div>
              )}
              </div>
            </div>
          </div>
        </header>
        <div className="max-w-7xl mx-auto w-full flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">{children}</div>
      </main>

      <Modal open={changePasswordOpen} onClose={closeChangePassword} title="Change password" width="max-w-md">
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="label">Current password</label>
            <input
              className="input"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              required
              autoFocus
              autoComplete="current-password"
            />
          </div>
          <div>
            <label className="label">New password</label>
            <input
              className="input"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
              required
              minLength={6}
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className="label">Confirm new password</label>
            <input
              className="input"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              required
              minLength={6}
              autoComplete="new-password"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-outline" onClick={closeChangePassword} disabled={changingPassword}>
              Cancel
            </button>
            <button type="submit" className="btn-accent" disabled={changingPassword}>
              {changingPassword ? 'Saving…' : 'Update password'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
