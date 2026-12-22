import { useEffect, useState } from 'react';
import { AnimatePresence, Reorder, motion } from 'motion/react';
import { GripVertical, RotateCcw, SlidersHorizontal, Trash2, Undo2 } from 'lucide-react';
import { INITIAL_KIOSK_WIDGETS, type KioskWidget } from '@/data/modules';
import { Badge } from '@/components/ui/Badge';

interface DeletedWidget {
  item: KioskWidget;
  index: number;
}

export function KioskBoard() {
  const [widgets, setWidgets] = useState<KioskWidget[]>(INITIAL_KIOSK_WIDGETS);
  const [compact, setCompact] = useState(false);
  const [lastDeleted, setLastDeleted] = useState<DeletedWidget | null>(null);

  useEffect(() => {
    if (!lastDeleted) return undefined;
    const t = setTimeout(() => setLastDeleted(null), 5000);
    return () => clearTimeout(t);
  }, [lastDeleted]);

  const dismiss = (id: string) => {
    const idx = widgets.findIndex((w) => w.id === id);
    if (idx === -1) return;
    const removed = widgets[idx];
    setWidgets((prev) => prev.filter((w) => w.id !== id));
    setLastDeleted({ item: removed, index: idx });
  };

  const undo = () => {
    if (!lastDeleted) return;
    setWidgets((prev) => {
      const next = [...prev];
      next.splice(Math.min(lastDeleted.index, next.length), 0, lastDeleted.item);
      return next;
    });
    setLastDeleted(null);
  };

  return (
    <section id="board" className="mx-auto max-w-6xl px-4 py-12">
      <div className="rounded-3xl border border-slate-200/85 bg-white/85 p-6 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-[#111c19]/90 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="emerald">Interactive Kiosk Layout</Badge>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Drag to reorder · Dismiss &amp; Undo
              </span>
            </div>
            <h2 className="font-display mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              Customize your TimendeX operator board
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Rearrange Attendance Kiosk widgets, toggle compact density mid-animation, or remove any card and restore it with animated undo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => setCompact((v) => !v)}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-200 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-500" />
              {compact ? 'Expanded Density' : 'Compact Density'}
            </motion.button>
            {widgets.length < INITIAL_KIOSK_WIDGETS.length && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  setWidgets(INITIAL_KIOSK_WIDGETS);
                  setLastDeleted(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-200 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </motion.button>
            )}
          </div>
        </div>

        <Reorder.Group axis="y" values={widgets} onReorder={setWidgets} className="mt-6 space-y-2.5">
          <AnimatePresence initial={false}>
            {widgets.map((widget) => (
              <Reorder.Item
                key={widget.id}
                value={widget}
                layout
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: -30, scale: 0.96 }}
                whileDrag={{ scale: 1.02 }}
                transition={{ type: 'spring', stiffness: 340, damping: 26 }}
                className={`flex cursor-grab items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/95 active:cursor-grabbing dark:border-white/10 dark:bg-white/[0.04] ${
                  compact ? 'px-4 py-2.5' : 'px-5 py-4'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <GripVertical className="h-4 w-4 shrink-0 text-slate-400" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {widget.title}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${widget.accent}`}>
                        {widget.status}
                      </span>
                    </div>
                    {!compact && (
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {widget.description}
                      </p>
                    )}
                  </div>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => dismiss(widget.id)}
                  aria-label={`Remove ${widget.title}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </motion.button>
              </Reorder.Item>
            ))}
          </AnimatePresence>
        </Reorder.Group>
      </div>

      <AnimatePresence>
        {lastDeleted && (
          <motion.div
            key={lastDeleted.item.id}
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="fixed right-5 bottom-5 z-50 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-2xl backdrop-blur-xl dark:border-white/15 dark:bg-[#142420]/95"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                  Removed &ldquo;{lastDeleted.item.title}&rdquo;
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Restores to its previous slot
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={undo}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </motion.button>
            </div>
            <motion.div
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 5, ease: 'linear' }}
              style={{ transformOrigin: 'left' }}
              className="mt-2.5 h-0.5 w-full rounded-full bg-emerald-500"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
