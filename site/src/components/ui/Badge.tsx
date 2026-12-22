import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'emerald' | 'indigo' | 'outline';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors',
        variant === 'default' &&
          'border border-slate-300/70 bg-slate-900/5 text-slate-700 dark:border-white/12 dark:bg-white/[0.06] dark:text-slate-200',
        (variant === 'emerald' || variant === 'indigo') &&
          'border border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
        variant === 'outline' &&
          'border border-slate-300/80 text-slate-600 dark:border-white/15 dark:text-slate-300',
        className
      )}
      {...props}
    />
  );
}
