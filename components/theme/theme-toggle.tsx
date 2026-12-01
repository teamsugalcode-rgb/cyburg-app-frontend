'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/components/theme/theme-provider';
import { cn } from '@/lib/utils';

/** Sun / moon pill — the active mode is highlighted in yellow. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';

  const segment = (active: boolean) =>
    cn(
      'inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors',
      active ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink',
    );

  return (
    <div
      role="group"
      aria-label="Color theme"
      className={cn('inline-flex items-center gap-0.5 rounded-full border border-border bg-surface p-1', className)}
    >
      <button type="button" aria-label="Light mode" aria-pressed={!isDark} onClick={() => setTheme('light')} className={segment(!isDark)}>
        <Sun size={16} strokeWidth={1.75} />
      </button>
      <button type="button" aria-label="Dark mode" aria-pressed={isDark} onClick={() => setTheme('dark')} className={segment(isDark)}>
        <Moon size={16} strokeWidth={1.75} />
      </button>
    </div>
  );
}
