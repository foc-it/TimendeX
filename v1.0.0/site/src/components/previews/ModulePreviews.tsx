import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  QrCode,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import type { PreviewKey } from '@/data/modules';

interface ModulePreviewProps {
  previewKey: PreviewKey;
  hideTopRight?: boolean;
}

export function ModulePreview({ previewKey, hideTopRight = false }: ModulePreviewProps) {
  if (previewKey === 'qr') {
    return (
      <div className="flex h-full min-h-[190px] w-full flex-col justify-between rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-teal-50/70 to-white p-4 text-left dark:border-emerald-500/20 dark:from-emerald-500/20 dark:via-teal-500/10 dark:to-slate-950/60">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
            Live Attendance Code
          </span>
          {!hideTopRight && (
            <span className="font-mono text-[10px] font-medium text-emerald-800/80 dark:text-emerald-200/75">
              10 min
            </span>
          )}
        </div>
        <div className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-white/95 p-3 shadow-xs backdrop-blur-md dark:border-white/10 dark:bg-slate-950/65 dark:shadow-none">
          <div>
            <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">8-Digit Rotating Code</p>
            <p className="mt-0.5 font-mono text-lg font-bold tracking-widest text-emerald-700 dark:text-emerald-300">
              8391 · 4027
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            <QrCode className="h-6 w-6" />
          </div>
        </div>
        <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <span>Persistent Company QR{hideTopRight ? ' · 10 min' : ''}</span>
          <span className="text-emerald-700 dark:text-emerald-300">ML Kit Ready</span>
        </div>
      </div>
    );
  }

  if (previewKey === 'workspace') {
    return (
      <div className="flex h-full min-h-[190px] w-full flex-col justify-between rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50 via-emerald-50/65 to-white p-4 text-left dark:border-teal-500/20 dark:from-teal-500/20 dark:via-emerald-500/10 dark:to-slate-950/60">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-2.5 py-0.5 text-[10px] font-semibold text-teal-800 dark:bg-teal-500/20 dark:text-teal-200">
            <ShieldCheck className="h-3 w-3" />
            Company-Scoped
          </span>
          {!hideTopRight && (
            <span className="font-mono text-[10px] font-medium text-slate-600 dark:text-slate-300">
              7-Day Invite
            </span>
          )}
        </div>
        <div className="space-y-2 rounded-xl border border-slate-200/90 bg-white/95 p-3 shadow-xs backdrop-blur-md dark:border-white/10 dark:bg-slate-950/65 dark:shadow-none">
          <div className="flex items-center justify-between text-xs text-slate-900 dark:text-white">
            <span className="font-semibold">Email Verification</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
            <span>Hashed One-Time Code</span>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
              {hideTopRight ? '7-Day Invite' : 'Active'}
            </span>
          </div>
        </div>
        <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
          Exact email &amp; normalized name matching
        </p>
      </div>
    );
  }

  if (previewKey === 'calculations') {
    return (
      <div className="flex h-full min-h-[190px] w-full flex-col justify-between rounded-2xl border border-cyan-200/80 bg-gradient-to-br from-cyan-50 via-emerald-50/60 to-white p-4 text-left dark:border-cyan-500/20 dark:from-cyan-500/20 dark:via-emerald-500/10 dark:to-slate-950/60">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-100 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-900 dark:bg-cyan-500/20 dark:text-cyan-200">
            <Clock className="h-3 w-3" />
            Asia/Kolkata
          </span>
          {!hideTopRight && (
            <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300">Audit Logged</span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-emerald-600 p-2.5 text-white shadow-xs dark:bg-emerald-600/80">
            <p className="text-[10px] opacity-90">Working</p>
            <p className="mt-1 font-mono text-xs font-bold">480m</p>
          </div>
          <div className="rounded-xl border border-slate-200/90 bg-white/95 p-2.5 text-slate-900 shadow-xs dark:border-white/10 dark:bg-slate-950/65 dark:text-white dark:shadow-none">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Late</p>
            <p className="mt-1 font-mono text-xs font-bold">12m</p>
          </div>
          <div className="rounded-xl border border-slate-200/90 bg-white/95 p-2.5 text-emerald-700 shadow-xs dark:border-white/10 dark:bg-slate-950/65 dark:text-emerald-300 dark:shadow-none">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Overtime</p>
            <p className="mt-1 font-mono text-xs font-bold">+45m</p>
          </div>
        </div>
        <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
          Before/after values saved on admin edits{hideTopRight ? ' · Audit Logged' : ''}
        </p>
      </div>
    );
  }

  if (previewKey === 'people') {
    return (
      <div className="flex h-full min-h-[190px] w-full flex-col justify-between rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50 via-teal-50/60 to-white p-4 text-left dark:border-sky-500/20 dark:from-sky-500/20 dark:via-teal-500/10 dark:to-slate-950/60">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-semibold text-sky-900 dark:bg-sky-500/20 dark:text-sky-200">
            <Users className="h-3 w-3" />
            Employee Directory
          </span>
          {!hideTopRight && (
            <span className="font-mono text-[10px] font-medium text-slate-600 dark:text-slate-300">
              Unique IDs
            </span>
          )}
        </div>
        <div className="space-y-1.5 rounded-xl border border-slate-200/90 bg-white/95 p-3 shadow-xs dark:border-white/10 dark:bg-slate-950/65 dark:shadow-none">
          {['EMP-01 · Admin Owner', 'EMP-02 · Coordinator', 'EMP-03 · Team Member'].map((row) => (
            <div key={row} className="flex items-center justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
              <span>{row}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
            </div>
          ))}
        </div>
        <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
          History retained on deactivate/reactivate
        </p>
      </div>
    );
  }

  if (previewKey === 'leave') {
    return (
      <div className="flex h-full min-h-[190px] w-full flex-col justify-between rounded-2xl border border-violet-200/80 bg-gradient-to-br from-emerald-50 via-violet-50/70 to-white p-4 text-left dark:border-violet-500/20 dark:from-emerald-500/15 dark:via-violet-500/15 dark:to-slate-950/60">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
            <CalendarCheck className="h-3 w-3" />
            Leave Requests
          </span>
          {!hideTopRight && (
            <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300">Overlap Check</span>
          )}
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white/95 p-3 shadow-xs dark:border-white/10 dark:bg-slate-950/65 dark:shadow-none">
          <p className="text-xs font-semibold text-slate-900 dark:text-white">Paid &amp; Unpaid Leave Flow</p>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
            Date validation · Admin notes · Cancel pending
          </p>
        </div>
        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
          Approved leave syncs to payroll
        </p>
      </div>
    );
  }

  if (previewKey === 'payroll') {
    return (
      <div className="flex h-full min-h-[190px] w-full flex-col justify-between rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-teal-50/70 to-white p-4 text-left dark:border-emerald-500/20 dark:from-emerald-600/20 dark:via-teal-500/10 dark:to-slate-950/60">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
            <Wallet className="h-3 w-3" />
            Payroll Engine
          </span>
          {!hideTopRight && (
            <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300">PDF Payslip</span>
          )}
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white/95 p-3 shadow-xs dark:border-white/10 dark:bg-slate-950/65 dark:shadow-none">
          <p className="text-xs font-bold text-slate-900 dark:text-white">Review → Approve/Lock → Paid</p>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
            Monthly · Daily · Hourly · Proration · Overtime
          </p>
        </div>
        <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
          Bonuses, deductions &amp; advances{hideTopRight ? ' · PDF Payslip' : ' included'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-[190px] w-full flex-col justify-between rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 via-emerald-50/50 to-white p-4 text-left dark:border-amber-500/20 dark:from-amber-500/20 dark:via-emerald-500/10 dark:to-slate-950/60">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-500/20 dark:text-amber-200">
          <FileSpreadsheet className="h-3 w-3" />
          Exports &amp; Audit
        </span>
        {!hideTopRight && (
          <span className="font-mono text-[10px] font-medium text-slate-600 dark:text-slate-300">
            .xlsx / .pdf
          </span>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        {['Attendance', 'Payroll', 'Leave'].map((label) => (
          <div
            key={label}
            className="rounded-xl border border-slate-200/90 bg-white/95 py-2.5 text-[11px] font-semibold text-slate-900 shadow-xs dark:border-white/10 dark:bg-slate-950/65 dark:text-white dark:shadow-none"
          >
            {label}
          </div>
        ))}
      </div>
      <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
        Admin action &amp; correction history
      </p>
    </div>
  );
}
