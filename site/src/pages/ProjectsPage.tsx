import { DocumentHead } from '@/components/DocumentHead';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { MouseSpotlight } from '@/components/animations/MouseSpotlight';
import { Badge } from '@/components/ui/Badge';

const OTHER_PROJECTS = [
  {
    name: 'FocusPulse',
    tag: 'Productivity & Focus',
    description:
      'Calm, cross-platform Pomodoro timer, 7-day habit grid, active course tasks, and Zenith AI coaching workspace for Web, Windows, and Android.',
    url: 'https://foc-it.github.io/FocusPulse/',
  },
];

export function ProjectsPage() {
  return (
    <>
      <DocumentHead
        title="Other Projects — foc-it"
        description="Explore FocusPulse by foc-it — calm Pomodoro timer, habits, tasks, and Zenith AI."
      />

      <section className="mx-auto max-w-5xl px-4 py-14" aria-labelledby="projects-heading">
        <div className="mb-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/80 px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-emerald-500/40 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to TimendeX
          </Link>
        </div>

        <div className="mb-10 max-w-2xl">
          <Badge variant="emerald">foc-it Ecosystem</Badge>
          <h1
            id="projects-heading"
            className="font-display mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
          >
            Other Projects by foc-it
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Alongside TimendeX, foc-it builds calm desktop and mobile software for daily focus and habit tracking.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6">
          {OTHER_PROJECTS.map((proj) => (
            <MouseSpotlight
              key={proj.name}
              className="flex flex-col justify-between rounded-3xl border border-slate-200/85 bg-white/85 p-7 dark:border-white/10 dark:bg-[#111c19]/90"
            >
              <div>
                <Badge>{proj.tag}</Badge>
                <h2 className="font-display mt-4 text-xl font-bold text-slate-900 dark:text-white">
                  {proj.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {proj.description}
                </p>
              </div>
              <div className="mt-6">
                <a
                  href={proj.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/25 dark:text-emerald-300"
                >
                  Visit FocusPulse
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </MouseSpotlight>
          ))}
        </div>
      </section>
    </>
  );
}
