import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowUpRight, Download, ExternalLink, Globe, Monitor, Smartphone } from 'lucide-react';
import { DocumentHead } from '@/components/DocumentHead';
import { DownloadErrorToast } from '@/components/DownloadErrorToast';
import { MouseSpotlight } from '@/components/animations/MouseSpotlight';
import { Badge } from '@/components/ui/Badge';
import { GITHUB_RELEASE_PAGE, triggerDirectDownload, useLatestRelease } from '@/hooks/useLatestRelease';

export function DownloadPage() {
  const { version, exeName, exeUrl, apkName, apkUrl } = useLatestRelease();
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const handleDownload = (url: string | null, name: string, platformLabel: string) => {
    if (!url) {
      setToastMsg(`No ${platformLabel} installer asset was attached to the latest release yet.`);
      return;
    }
    triggerDirectDownload(url, name);
  };

  return (
    <>
      <DocumentHead
        title={`Download TimendeX v${version} — Windows & Android`}
        description="Download TimendeX for Windows (.exe) and Android (.apk) directly from the latest GitHub release."
      />

      <section className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/80 px-4 py-2 text-xs font-medium text-slate-700 hover:border-emerald-500/40 dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to TimendeX
          </Link>

          <a
            href={GITHUB_RELEASE_PAGE}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            Open in GitHub Release
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-10 text-center"
        >
          <Badge variant="emerald">Latest Release · v{version}</Badge>
          <h1 className="font-display mt-3 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
            Download TimendeX
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-600 sm:text-base dark:text-slate-300">
            Select your platform below to download the installer directly from our latest GitHub release.
          </p>
        </motion.div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <MouseSpotlight className="flex flex-col justify-between rounded-3xl border border-slate-200/85 bg-white/85 p-7 dark:border-white/10 dark:bg-[#111c19]/90">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  <Monitor className="h-6 w-6" />
                </span>
                <Badge variant="outline">Windows Desktop (x64)</Badge>
              </div>
              <h2 className="font-display mt-5 text-2xl font-bold text-slate-900 dark:text-white">
                Windows Desktop
              </h2>
              <p className="mt-1 font-mono text-xs text-emerald-600 dark:text-emerald-400">{exeName}</p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Windows desktop app with admin, employee, and kiosk operator views, Excel &amp; PDF exports, and payroll management.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleDownload(exeUrl, exeName, 'Windows')}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download Windows (.exe)
            </button>
          </MouseSpotlight>

          <MouseSpotlight className="flex flex-col justify-between rounded-3xl border border-slate-200/85 bg-white/85 p-7 dark:border-white/10 dark:bg-[#111c19]/90">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  <Smartphone className="h-6 w-6" />
                </span>
                <Badge variant="outline">Android App (APK)</Badge>
              </div>
              <h2 className="font-display mt-5 text-2xl font-bold text-slate-900 dark:text-white">
                Android App
              </h2>
              <p className="mt-1 font-mono text-xs text-emerald-600 dark:text-emerald-400">{apkName}</p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Android app with ML Kit QR scanning, 8-digit 10-minute attendance codes, leave requests, and payslip PDFs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleDownload(apkUrl, apkName, 'Android')}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download Android (.apk)
            </button>
          </MouseSpotlight>
        </div>

        <MouseSpotlight className="mt-6 flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/85 bg-white/85 p-6 sm:flex-row sm:items-center dark:border-white/10 dark:bg-[#111c19]/90">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
              <Globe className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Use TimendeX in Your Browser
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Launch the live Firebase web app directly with deep-linked dashboard sections — no install needed.
              </p>
            </div>
          </div>
          <a
            href="./Dashboard/"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-5 py-2.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/25 dark:text-emerald-300"
          >
            Open Live Web App
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </MouseSpotlight>
      </section>
      <DownloadErrorToast message={toastMsg} onClose={() => setToastMsg(null)} />
    </>
  );
}
