import { Link } from 'react-router-dom';
import { ArrowUpRight, Download, ExternalLink, Monitor, Smartphone } from 'lucide-react';
import { useLatestRelease, GITHUB_RELEASE_PAGE, triggerDirectDownload } from '@/hooks/useLatestRelease';
import { Badge } from '@/components/ui/Badge';

export function DownloadBanner() {
  const { version, exeName, exeUrl, apkName, apkUrl } = useLatestRelease();

  return (
    <section id="downloads" className="mx-auto max-w-6xl px-4 py-10">
      <div className="relative overflow-hidden rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-[#06382b] via-[#0b2720] to-[#0d1412] p-7 text-white shadow-xl sm:p-10">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <Badge className="border-emerald-400/30 bg-emerald-400/15 text-emerald-300">
              Latest Release · v{version}
            </Badge>
            <h2 className="font-display mt-3 text-3xl font-bold tracking-tight">
              Download TimendeX for your team
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-emerald-100/80">
              Open the dedicated Windows &amp; Android download screen or grab the installer straight from GitHub Releases.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                to="/downloads"
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-50"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Open Download Screen
              </Link>
              <a
                href="./Dashboard/"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-4 py-2.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-400/25"
              >
                Launch Web App
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <a
                href={GITHUB_RELEASE_PAGE}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/15"
              >
                Open in GitHub Release
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:w-[440px]">
            <button
              type="button"
              onClick={() => exeUrl && triggerDirectDownload(exeUrl, exeName)}
              className="group rounded-2xl border border-white/15 bg-white/[0.07] p-4 text-left transition hover:border-emerald-400/50 hover:bg-white/[0.12] cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <Monitor className="h-5 w-5 text-emerald-300" />
                <ArrowUpRight className="h-4 w-4 text-white/50 group-hover:text-white" />
              </div>
              <p className="mt-3 text-sm font-semibold">Windows Desktop</p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-emerald-200/80">{exeName}</p>
            </button>

            <button
              type="button"
              onClick={() => apkUrl && triggerDirectDownload(apkUrl, apkName)}
              className="group rounded-2xl border border-white/15 bg-white/[0.07] p-4 text-left transition hover:border-emerald-400/50 hover:bg-white/[0.12] cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <Smartphone className="h-5 w-5 text-emerald-300" />
                <ArrowUpRight className="h-4 w-4 text-white/50 group-hover:text-white" />
              </div>
              <p className="mt-3 text-sm font-semibold">Android App</p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-emerald-200/80">{apkName}</p>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
