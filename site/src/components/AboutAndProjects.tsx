import { Link } from 'react-router-dom';
import { ArrowUpRight, Layers, QrCode, Users, Wallet, FileSpreadsheet } from 'lucide-react';
import { GhostFibers } from '@/components/animations/GhostFibers';
import { AnimatedContent } from '@/components/animations/AnimatedContent';
import { MouseSpotlight } from '@/components/animations/MouseSpotlight';
import { Badge } from '@/components/ui/Badge';

const ABOUT_PILLARS = [
  { icon: QrCode, label: 'QR & 10-Min Code', detail: 'Persistent company QR, ML Kit scan & rotating 8-digit code' },
  { icon: Users, label: 'People & Roles', detail: 'Admin, Employee & Operator modes with unique employee IDs' },
  { icon: Wallet, label: 'Payroll & Payslips', detail: 'Monthly, daily & hourly pay, leave sync & PDF payslips' },
  { icon: FileSpreadsheet, label: 'Reports & Audit', detail: 'Excel & PDF exports plus reason-logged corrections' },
];

export function AboutAndProjects() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-12 space-y-6" aria-labelledby="about-heading">
      <AnimatedContent distance={40} duration={0.7} stagger={0.1} className="flex flex-col gap-6">
        {/* Expanded Full-Width About TimendeX */}
        <MouseSpotlight
          id="about"
          className="relative overflow-hidden rounded-3xl border border-slate-200/85 bg-white/85 p-7 sm:p-10 dark:border-white/10 dark:bg-[#111c19]/90"
        >
          <div className="pointer-events-none absolute inset-0 opacity-25 dark:opacity-35">
            <GhostFibers
              glowColor="#10b981"
              layers={2}
              twist={1.1}
              threads={48}
              fiberStyle="dots"
              depthOfField={0.8}
              hoverEffect="focus"
              intro={true}
              mouseInteraction={true}
            />
          </div>
          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge variant="emerald">About TimendeX</Badge>
              <a
                href="https://github.com/foc-it"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300/80 bg-white/80 px-4 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-emerald-500/40 dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-100"
              >
                github.com/foc-it
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>

            <h2 id="about-heading" className="font-display mt-4 text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
              Built by foc-it for multi-company teams
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
              TimendeX is a multi-company attendance, employee/people, leave, and payroll management workspace designed for small teams. Powered by a shared web interface and Firebase services across Android and Windows, it keeps company-scoped records, role-based views, and Excel/PDF exports organized in one calm app.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {ABOUT_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.label}
                    className="rounded-2xl border border-slate-200/80 bg-white/75 p-4 dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <Icon className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                    <p className="mt-2.5 text-xs font-bold text-slate-900 dark:text-white">{pillar.label}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                      {pillar.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </MouseSpotlight>

        {/* ONLY ONE Other Project: FocusPulse */}
        <MouseSpotlight
          id="projects"
          className="rounded-3xl border border-slate-200/85 bg-white/85 p-7 dark:border-white/10 dark:bg-[#111c19]/90"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <Badge>Other Projects</Badge>
                <Layers className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                FocusPulse
              </h3>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Calm, cross-platform Pomodoro timer, 7-day habit grid, course tasks, and Zenith AI coaching workspace by foc-it for Web, Windows, and Android.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
              <Link
                to="/projects"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-500/40 dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-200"
              >
                All Studio Projects
              </Link>
              <a
                href="https://foc-it.github.io/FocusPulse/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/25 dark:text-emerald-300"
              >
                Open FocusPulse
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </MouseSpotlight>
      </AnimatedContent>
    </section>
  );
}
