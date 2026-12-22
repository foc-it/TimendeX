import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Monitor,
  Smartphone,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  CATEGORIES,
  TIMENDEX_MODULES,
  type PlatformSupport,
  type TimendexCategory,
  type TimendexModule,
} from '@/data/modules';
import { ModulePreview } from '@/components/previews/ModulePreviews';
import { MouseSpotlight } from '@/components/animations/MouseSpotlight';
import { AnimatedCounter } from '@/components/animations/AnimatedCounter';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';

type SortKey = 'featured' | 'az' | 'category';
type PlatformFilter = 'All' | PlatformSupport;

export function ModuleGrid({ searchQuery }: { searchQuery: string }) {
  const [category, setCategory] = useState<TimendexCategory>('All');
  const [platform, setPlatform] = useState<PlatformFilter>('All');
  const [sortKey, setSortKey] = useState<SortKey>('featured');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [slideDir, setSlideDir] = useState<number>(1);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!selectedId) return undefined;
    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      lastFocusedRef.current?.focus?.();
    };
  }, [selectedId]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = TIMENDEX_MODULES.filter((m) => {
      const mc = category === 'All' || m.category === category;
      const mp = platform === 'All' || m.platforms.includes(platform);
      const mq =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q);
      return mc && mp && mq;
    });

    return [...list].sort((a, b) => {
      if (sortKey === 'az') return a.title.localeCompare(b.title);
      if (sortKey === 'category') return a.category.localeCompare(b.category);
      return Number(b.featured) - Number(a.featured);
    });
  }, [searchQuery, category, platform, sortKey]);

  const selected: TimendexModule | null = useMemo(
    () => TIMENDEX_MODULES.find((m) => m.id === selectedId) ?? null,
    [selectedId]
  );

  const stepModal = (dir: -1 | 1) => {
    if (!selected || filtered.length === 0) return;
    const idx = filtered.findIndex((m) => m.id === selected.id);
    const nextIdx = ((idx === -1 ? 0 : idx) + dir + filtered.length) % filtered.length;
    setSlideDir(dir);
    setSelectedId(filtered[nextIdx].id);
  };

  return (
    <section id="modules" className="mx-auto max-w-6xl px-4 py-12" aria-labelledby="modules-heading">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        {/* Category pill tabs (no native select) */}
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter modules">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <motion.button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                whileTap={{ scale: 0.95 }}
                onClick={() => setCategory(cat)}
                className={cn(
                  'relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'text-white dark:text-slate-950'
                    : 'border border-slate-200/80 bg-white/80 text-slate-600 hover:text-slate-900 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300 dark:hover:text-white'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="module-cat-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-slate-900 dark:bg-white"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </motion.button>
            );
          })}
        </div>

        {/* Platform + Sort pill groups (NO native select popup!) */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-full border border-slate-200/80 bg-white/80 p-0.5 text-xs dark:border-white/10 dark:bg-white/[0.05]">
            {(['All', 'Windows', 'Android'] as PlatformFilter[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPlatform(p)}
                className={cn(
                  'rounded-full px-3 py-1 font-medium transition-colors cursor-pointer',
                  platform === p
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                )}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-full border border-slate-200/80 bg-white/80 p-0.5 text-xs dark:border-white/10 dark:bg-white/[0.05]">
            {([
              { id: 'featured', label: 'Featured' },
              { id: 'az', label: 'A–Z' },
              { id: 'category', label: 'Category' },
            ] as const).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSortKey(s.id)}
                className={cn(
                  'relative rounded-full px-3 py-1 font-medium transition-colors cursor-pointer',
                  sortKey === s.id
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span id="modules-heading">
          Showing <strong className="text-slate-900 dark:text-white"><AnimatedCounter value={filtered.length} /></strong> TimendeX modules
        </span>
        <span>Click any card to expand details</span>
      </div>

      <motion.div layout className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {filtered.map((mod) => (
            <motion.div
              key={mod.id}
              layout
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            >
              <MouseSpotlight
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSlideDir(1);
                  setSelectedId(mod.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setSlideDir(1);
                    setSelectedId(mod.id);
                  } else if (e.key === ' ') {
                    e.preventDefault();
                  }
                }}
                onKeyUp={(e) => {
                  if (e.key === ' ') {
                    setSlideDir(1);
                    setSelectedId(mod.id);
                  }
                }}
                className="group flex h-full cursor-pointer flex-col rounded-2xl border border-slate-200/85 bg-white/85 p-3.5 shadow-sm transition hover:border-emerald-500/40 dark:border-white/10 dark:bg-[#111c19]/90"
              >
                <div className="relative h-48 overflow-hidden rounded-xl">
                  <ModulePreview previewKey={mod.previewKey} hideTopRight={Boolean(mod.featured)} />
                  {mod.featured && (
                    <span className="absolute top-3 right-3 rounded-full bg-emerald-700 px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-xs dark:bg-emerald-400/90 dark:text-slate-950">
                      Featured
                    </span>
                  )}
                </div>

                <div className="mt-3.5 flex flex-1 flex-col justify-between gap-3 px-1 pb-1">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {mod.title}
                      </h3>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 group-hover:border-emerald-500/40 group-hover:text-emerald-600 dark:border-white/10 dark:text-slate-400 dark:group-hover:text-emerald-300">
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {mod.summary}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <Badge variant="emerald">{mod.category}</Badge>
                    <div className="flex items-center gap-1.5 text-slate-400">
                      {mod.platforms.includes('Windows') && <Monitor className="h-3.5 w-3.5" />}
                      {mod.platforms.includes('Android') && <Smartphone className="h-3.5 w-3.5" />}
                    </div>
                  </div>
                </div>
              </MouseSpotlight>
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>

      {/* Expanding detail modal */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedId(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="module-modal-title"
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-2xl dark:border-white/15 dark:bg-[#111c19]"
            >
              <div className="flex items-center justify-between border-b border-slate-200/70 px-5 py-3.5 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <Badge variant="emerald">{selected.category}</Badge>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {selected.platforms.join(' · ')}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => stepModal(-1)}
                    aria-label="Previous module"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepModal(1)}
                    aria-label="Next module"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Close modal"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={selected.id}
                    initial={{ x: slideDir * 36, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: slideDir * -36, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="space-y-4"
                  >
                    <div className="h-52 overflow-hidden rounded-2xl">
                      <ModulePreview previewKey={selected.previewKey} />
                    </div>
                    <div>
                      <h3 id="module-modal-title" className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                        {selected.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {selected.description}
                      </p>
                    </div>
                    <div className="space-y-2">
                      {selected.highlights.map((h) => (
                        <div
                          key={h}
                          className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50/80 px-3.5 py-2.5 text-sm text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                          <span>{h}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Windows Desktop &amp; Android App
                      </span>
                      <Link
                        to="/downloads"
                        onClick={() => setSelectedId(null)}
                        className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
                      >
                        <Download className="h-4 w-4" />
                        Download TimendeX
                      </Link>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
