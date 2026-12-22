import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowUpRight, Download, Github } from 'lucide-react';
import { ThemeToggle } from '@/components/animations/ThemeToggle';
import { MagneticButton } from '@/components/animations/MagneticButton';
import { ExpandingButton } from '@/components/motion/MotionPrimitives';
import { useLatestRelease } from '@/hooks/useLatestRelease';
import { cn } from '@/lib/utils';

interface NavbarProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

const NAV_ITEMS = [
  { id: 'features', label: 'Features', hash: '#features' },
  { id: 'modules', label: 'Modules', hash: '#modules' },
  { id: 'board', label: 'Board', hash: '#board' },
  { id: 'about', label: 'About', hash: '#about' },
  { id: 'projects', label: 'Other Projects', hash: '#projects' },
] as const;

export function Navbar({ theme, onToggleTheme }: NavbarProps) {
  const { version } = useLatestRelease();
  const location = useLocation();
  const navigate = useNavigate();
  const [activeNav, setActiveNav] = useState<string>(
    location.pathname === '/projects' ? 'projects' : 'features'
  );
  const [ghHovered, setGhHovered] = useState(false);

  useEffect(() => {
    if (location.pathname !== '/') {
      if (location.pathname === '/projects') setActiveNav('projects');
      return undefined;
    }

    const sectionIds = ['features', 'modules', 'board', 'about', 'projects'];
    const handleScroll = () => {
      const scrollY = window.scrollY + window.innerHeight * 0.32;
      let current = sectionIds[0];
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollY) {
          current = id;
        }
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 60) {
        current = 'projects';
      }
      setActiveNav(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  const scrollToHash = (hash: string) => {
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-4 z-40 mx-auto w-full max-w-5xl px-4">
      <nav
        aria-label="Primary navigation"
        className="flex items-center justify-between gap-2 rounded-full border border-slate-200/80 bg-white/80 px-3 py-2 shadow-lg shadow-slate-900/5 backdrop-blur-xl dark:border-white/5 dark:bg-black/90 dark:shadow-black/60"
      >
        <button
          type="button"
          onClick={() => {
            navigate('/');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-2.5 rounded-full px-1.5 py-1 text-sm font-bold tracking-tight text-slate-900 dark:text-white cursor-pointer"
        >
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-transparent">
            <img
              src="./assets/logo.png"
              alt="TimendeX logo"
              className="h-8 w-8 object-contain dark:brightness-95"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-xl hidden dark:block"
              style={{ boxShadow: 'inset 0 0 8px 3px rgba(0, 0, 0, 0.72)' }}
            />
          </span>
          <span className="font-display">TimendeX</span>
        </button>

        <div className="hidden items-center gap-1 md:flex" role="tablist" aria-label="Page sections">
          {NAV_ITEMS.map((item) => {
            const isActive =
              (item.id === 'projects' && location.pathname === '/projects') ||
              (location.pathname === '/' && activeNav === item.id);
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setActiveNav(item.id);
                  scrollToHash(item.hash);
                }}
                className={cn(
                  'relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  isActive
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-emerald-500/20 ring-1 ring-emerald-500/40"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />

          {/* Perfectly round GitHub button expanding on hover to show "TimendeX" */}
          <motion.a
            href="https://github.com/foc-it/timendex"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open TimendeX on GitHub"
            onHoverStart={() => setGhHovered(true)}
            onHoverEnd={() => setGhHovered(false)}
            onFocus={() => setGhHovered(true)}
            onBlur={() => setGhHovered(false)}
            whileTap={{ scale: 0.95 }}
            animate={{ width: ghHovered ? 116 : 36 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="hidden sm:inline-flex h-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-300/70 bg-white/80 text-slate-700 hover:border-emerald-500/40 hover:text-emerald-600 dark:border-white/[0.08] dark:bg-[#0f0f0f] dark:text-slate-200 dark:hover:border-emerald-400/35 dark:hover:text-emerald-300 transition-colors duration-500"
          >
            <Github className="h-4 w-4 shrink-0" aria-hidden="true" />
            <motion.span
              animate={{
                opacity: ghHovered ? 1 : 0,
                maxWidth: ghHovered ? 72 : 0,
                marginLeft: ghHovered ? 6 : 0,
              }}
              transition={{ duration: 0.82, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden whitespace-nowrap text-xs font-semibold"
            >
              TimendeX
            </motion.span>
          </motion.a>

          <a
            href="./Dashboard/"
            className="hidden lg:inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300 dark:hover:bg-emerald-400/20"
          >
            Web App
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <MagneticButton strength={0.2}>
            <button
              type="button"
              onClick={() => navigate('/downloads')}
              aria-label={`Open Download TimendeX v${version}`}
              className="cursor-pointer"
            >
              <ExpandingButton
                icon={<Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                label="Download"
                expandedText={`· v${version}`}
                className="bg-emerald-600 text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
              />
            </button>
          </MagneticButton>
        </div>
      </nav>
    </header>
  );
}
