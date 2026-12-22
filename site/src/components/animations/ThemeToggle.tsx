import { useState } from 'react';
import { motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  theme: 'dark' | 'light';
  onToggle: () => void;
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const [hovered, setHovered] = useState(false);
  const isDark = theme === 'dark';

  return (
    <motion.button
      type="button"
      onClick={onToggle}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      whileTap={{ scale: 0.95 }}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Dark mode (click for light)' : 'Light mode (click for dark)'}
      animate={{ width: hovered ? 72 : 36 }}
      transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'relative flex h-9 shrink-0 items-center overflow-hidden rounded-full border cursor-pointer transition-colors duration-500',
        isDark
          ? 'border-white/[0.08] bg-[#0f0f0f] text-slate-200 hover:border-emerald-400/35'
          : 'border-slate-300/80 bg-slate-100/90 text-slate-700 hover:border-emerald-500/40'
      )}
    >
      {/* Always-mounted thumb anchored to current theme side (no jump from left/white on hover) */}
      <span
        aria-hidden="true"
        style={{
          left: isDark ? 'calc(100% - 28px - 3px)' : '3px',
          transition:
            'left 0.65s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.55s ease, box-shadow 0.55s ease, opacity 0.45s ease',
        }}
        className={cn(
          'pointer-events-none absolute top-[3px] h-7 w-7 rounded-full',
          isDark
            ? 'bg-emerald-500/20 shadow-[inset_0_0_0_1px_rgba(52,211,153,0.35)]'
            : 'bg-white shadow-sm shadow-slate-900/10 ring-1 ring-slate-200/80',
          hovered ? 'opacity-100' : 'opacity-0'
        )}
      />

      {/* Single current-theme icon when collapsed */}
      <span
        style={{
          transition: 'opacity 0.35s ease, transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className={cn(
          'pointer-events-none absolute inset-0 flex items-center justify-center',
          hovered ? 'opacity-0 scale-75' : 'opacity-100 scale-100'
        )}
      >
        {isDark ? (
          <Moon className="h-4 w-4 text-emerald-300" aria-hidden="true" />
        ) : (
          <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" />
        )}
      </span>

      {/* Dual Sun / Moon track revealed smoothly on hover */}
      <span
        style={{
          transition: 'opacity 0.5s ease 0.12s',
        }}
        className={cn(
          'pointer-events-none relative z-10 flex h-full w-full items-center justify-between px-[10px]',
          hovered ? 'opacity-100' : 'opacity-0'
        )}
      >
        <Sun
          className={cn(
            'h-3.5 w-3.5 shrink-0 transition-colors duration-500',
            !isDark ? 'text-amber-500' : 'text-slate-500'
          )}
          aria-hidden="true"
        />
        <Moon
          className={cn(
            'h-3.5 w-3.5 shrink-0 transition-colors duration-500',
            isDark ? 'text-emerald-300' : 'text-slate-400'
          )}
          aria-hidden="true"
        />
      </span>
    </motion.button>
  );
}
