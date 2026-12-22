export type TimendexCategory =
  | 'All'
  | 'Attendance'
  | 'Kiosk'
  | 'People'
  | 'Leave'
  | 'Payroll'
  | 'Reports'
  | 'Workspace';

export type PlatformSupport = 'Windows' | 'Android';

export type PreviewKey =
  | 'qr'
  | 'workspace'
  | 'calculations'
  | 'people'
  | 'leave'
  | 'payroll'
  | 'reports';

export interface TimendexModule {
  id: string;
  title: string;
  category: Exclude<TimendexCategory, 'All'>;
  summary: string;
  description: string;
  highlights: string[];
  platforms: PlatformSupport[];
  featured: boolean;
  badge: string;
  previewKey: PreviewKey;
}

export interface KioskWidget {
  id: string;
  title: string;
  description: string;
  status: string;
  accent: string;
}

export const CATEGORIES: TimendexCategory[] = [
  'All',
  'Attendance',
  'Kiosk',
  'People',
  'Leave',
  'Payroll',
  'Reports',
  'Workspace',
];

export const TIMENDEX_MODULES: TimendexModule[] = [
  {
    id: 'qr-live-code',
    title: 'QR, Kiosk & 10-Min Live Code',
    category: 'Kiosk',
    summary: 'Direct Kiosk check-in/out, persistent company QR, ML Kit scan & 8-digit code.',
    description:
      'Capture attendance with direct QR Kiosk employee check-in/out buttons, company-specific persistent QR codes, Android ML Kit & browser camera scanning, or an 8-digit live attendance code refreshing every 10 minutes.',
    highlights: [
      'Direct employee check-in/out roster in QR Kiosk mode',
      '8-digit live attendance code with manual copy & refresh',
      'Read-only Kiosk profile isolated from admin & payroll controls',
    ],
    platforms: ['Windows', 'Android'],
    featured: true,
    badge: 'Attendance Capture',
    previewKey: 'qr',
  },
  {
    id: 'company-workspaces',
    title: 'Workspaces & Onboarding',
    category: 'Workspace',
    summary: 'Multi-company isolation, email verification & 7-day invite codes.',
    description:
      'Verified accounts create isolated company workspaces on company-scoped Firestore paths. Admins invite staff with one-time hashed invitation codes designed to expire after 7 days.',
    highlights: [
      'Email verification required before completing company setup',
      'One-time hashed invite codes with exact email & name matching',
      'Manual copy/share invite fallback when email delivery is off',
    ],
    platforms: ['Windows', 'Android'],
    featured: true,
    badge: 'Multi-Company',
    previewKey: 'workspace',
  },
  {
    id: 'attendance-calculations',
    title: 'Calculations & Audit Trail',
    category: 'Attendance',
    summary: 'Working, late, early & overtime minutes with reason-logged fixes.',
    description:
      'Timestamps and date handling use Asia/Kolkata. Calculates working minutes, late minutes, early minutes, overtime, and status. Admin corrections require a reason and preserve before/after values.',
    highlights: [
      'Consistent Asia/Kolkata timestamp & date handling',
      'PC-only per-profile customizable dashboard widgets & grid layouts',
      'Admin corrections preserve before/after values & actor',
    ],
    platforms: ['Windows', 'Android'],
    featured: true,
    badge: 'Asia/Kolkata',
    previewKey: 'calculations',
  },
  {
    id: 'people-management',
    title: 'People & Employee IDs',
    category: 'People',
    summary: 'Unique employee codes, salary profiles & safe deactivation.',
    description:
      'Invite members by name, email, and optional employee code. Search and list members, edit profiles, employee IDs, and salary details, or deactivate accounts while retaining history.',
    highlights: [
      'Unique company employee IDs reserved in the data layer',
      'Edit profile, employee ID, and salary configurations',
      'Deactivate/reactivate without losing attendance or payroll history',
    ],
    platforms: ['Windows', 'Android'],
    featured: false,
    badge: 'Directory',
    previewKey: 'people',
  },
  {
    id: 'leave-management',
    title: 'Leave Requests & Approval',
    category: 'Leave',
    summary: 'Paid/unpaid leave with overlap checks & payroll integration.',
    description:
      'Employees submit dated paid or unpaid leave requests with overlap and date validation. Admins approve or reject with a note, and approved leave flows directly into payroll.',
    highlights: [
      'Automatic date & overlap validation on submissions',
      'Cancel pending requests or approve/reject with admin notes',
      'Approved paid & unpaid leave factored into pay runs',
    ],
    platforms: ['Windows', 'Android'],
    featured: false,
    badge: 'Time Off',
    previewKey: 'leave',
  },
  {
    id: 'payroll-payslips',
    title: 'Payroll & Payslip PDF',
    category: 'Payroll',
    summary: 'Monthly, daily & hourly pay, overtime & lock-to-paid flow.',
    description:
      'Supports monthly, daily, and hourly salary configurations, optional monthly attendance proration, half-day rates, overtime multipliers, bonuses, deductions, advances, and payslip PDFs.',
    highlights: [
      'Review → Approve / Lock → Mark-Paid payroll lifecycle',
      'Includes approved leave, overtime, bonuses & advances',
      'Downloadable employee payslip PDF views',
    ],
    platforms: ['Windows', 'Android'],
    featured: true,
    badge: 'Payroll Engine',
    previewKey: 'payroll',
  },
  {
    id: 'reports-exports',
    title: 'Excel & PDF Reports',
    category: 'Reports',
    summary: 'Attendance, payroll & leave exports plus audit history.',
    description:
      'Export attendance, payroll, and leave records to Excel and PDF, and review selected administrative actions and attendance corrections in the audit trail.',
    highlights: [
      'One-click Excel & PDF exports for attendance, leave & payroll',
      'Audit history for admin actions & attendance corrections',
      'Shared interface across Windows Desktop & Android App',
    ],
    platforms: ['Windows', 'Android'],
    featured: false,
    badge: 'Exports',
    previewKey: 'reports',
  },
];

export const INITIAL_KIOSK_WIDGETS: KioskWidget[] = [
  {
    id: 'w-clock',
    title: 'Live Workspace Clock',
    description: 'Real-time shift clock synced to Asia/Kolkata timezone.',
    status: 'Active · Synced',
    accent: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'w-pulse',
    title: 'Team Status Pulse',
    description: 'Live check-in breakdown driven by server-side state.',
    status: 'Live · Server State',
    accent: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
  },
  {
    id: 'w-code',
    title: 'Live Attendance Code',
    description: '8-digit time-based code rotating every 10 minutes.',
    status: '10 min',
    accent: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
  },
  {
    id: 'w-qr',
    title: 'Company Attendance QR',
    description: 'Persistent company QR scanned via Android ML Kit or browser.',
    status: 'QR Ready',
    accent: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
];
