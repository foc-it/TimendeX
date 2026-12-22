import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { Heatwave } from '@/components/animations/Heatwave';
import { DotGrid } from '@/components/animations/DotGrid';
import { SpecularButton } from '@/components/animations/SpecularButton';
import { FadeContent } from '@/components/animations/FadeContent';
import { Input } from '@/components/ui/Input';
import { useLatestRelease } from '@/hooks/useLatestRelease';

interface HeroProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
}

export function Hero({ searchQuery, onSearchChange }: HeroProps) {
  const { version } = useLatestRelease();

  return (
    <section
      id="features"
      className="relative isolate overflow-hidden pt-16 pb-16 sm:pt-24 sm:pb-24"
      aria-labelledby="hero-heading"
    >
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="absolute inset-0 opacity-60 dark:opacity-75"
          style={{
            background:
              'radial-gradient(60% 50% at 20% 20%, rgba(16,185,129,0.18), transparent 70%), radial-gradient(50% 45% at 80% 15%, rgba(20,184,166,0.20), transparent 70%), radial-gradient(45% 45% at 50% 80%, rgba(6,95,70,0.22), transparent 75%)',
          }}
        />
        <Heatwave
          colors={['#064e3b', '#10b981', '#0d9488', '#6ee7b7', '#eef4f2']}
          source="bottom"
          spacing={1.1}
          spread={1.15}
          heat={0.9}
          speed={0.85}
          opacity={0.36}
          fade={0.55}
          grain={0.14}
          mouseInteraction={true}
          clickWave={true}
        />
        <DotGrid
          dotSize={1.5}
          gap={28}
          baseColor="rgba(148, 163, 184, 0.16)"
          activeColor="rgba(16, 185, 129, 0.72)"
          proximity={130}
        />
      </div>

      <div className="mx-auto max-w-4xl px-4 text-center">
        <FadeContent effect="mist" duration={1.1} stagger={0.08} trigger="mount">
          <div className="mb-5 flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              Multi-Company Workspace · TimendeX v{version}
            </span>
          </div>

          <h1
            id="hero-heading"
            className="font-display mx-auto max-w-2xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl dark:text-white"
          >
            Your team, running smoothly.
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
            Multi-company attendance, people, leave, and payroll in one workspace—with QR &amp; 10-minute codes, payslip PDFs, and Excel/PDF exports for Windows &amp; Android.
          </p>
        </FadeContent>

        <div className="mx-auto mt-8 flex max-w-2xl flex-col items-center gap-3 sm:flex-row">
          <div className="relative w-full flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search QR code, leave, payroll, PDF, audit..."
              aria-label="Search TimendeX modules"
              className="pl-10 pr-4"
            />
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-center gap-2.5">
            <Link to="/downloads" className="shrink-0">
              <SpecularButton
                size="md"
                radius={999}
                tint="#10b981"
                tintOpacity={0.18}
                textColor="#ecfdf5"
                lineColor="#34d399"
                baseColor="#065f46"
                intensity={1}
                idleIntensity={0.4}
                shineSize={12}
                shineFade={34}
                thickness={1.2}
                glow={1}
                followMouse
                proximity={240}
              >
                <span>Get TimendeX</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </SpecularButton>
            </Link>
            <a
              href="./Dashboard/"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-300/80 bg-white/85 px-4 text-xs font-semibold text-slate-800 transition hover:border-emerald-500/50 hover:text-emerald-700 dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-100 dark:hover:border-emerald-400/40 dark:hover:text-emerald-300"
            >
              Open Web App
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
