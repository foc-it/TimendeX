import type { CompanyWorkSettings, EmployeeCustomSchedule } from './types.ts';

const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function calculateLateMinutes(actualCheckIn: number, scheduledCheckIn: number, graceMinutes = 0): number {
  return Math.max(0, Math.floor((actualCheckIn - scheduledCheckIn) / 60_000) - graceMinutes);
}

export function calculateWorkingMinutes(checkIn: number, checkOut: number, unpaidBreakMinutes = 0): number {
  if (checkOut <= checkIn) throw new RangeError('Check-out must be after check-in');
  return Math.max(0, Math.floor((checkOut - checkIn) / 60_000) - unpaidBreakMinutes);
}

export function calculateOvertimeMinutes(workingMinutes: number, standardMinutes: number): number {
  return Math.max(0, workingMinutes - standardMinutes);
}

export function sanitizeCustomSchedule(raw: any): EmployeeCustomSchedule | null {
  if (!raw || raw.enabled !== true) return null;
  const start = typeof raw.scheduledStart === 'string' ? raw.scheduledStart.trim() : '';
  const end = typeof raw.scheduledEnd === 'string' ? raw.scheduledEnd.trim() : '';
  if (!HHMM_RE.test(start) || !HHMM_RE.test(end)) {
    throw new Error('Enter valid HH:MM check-in and check-out times for the custom schedule.');
  }
  return { enabled: true, scheduledStart: start, scheduledEnd: end };
}

export function resolveMemberWorkSettings(
  companySettings: CompanyWorkSettings | null | undefined,
  member: { customSchedule?: EmployeeCustomSchedule | null } | null | undefined
): CompanyWorkSettings {
  const base = companySettings || {};
  const custom = member?.customSchedule;
  if (!custom || custom.enabled !== true) return base;
  const scheduledStart = HHMM_RE.test(custom.scheduledStart || '') ? custom.scheduledStart : base.scheduledStart;
  const scheduledEnd = HHMM_RE.test(custom.scheduledEnd || '') ? custom.scheduledEnd : base.scheduledEnd;
  return {
    ...base,
    scheduledStart,
    scheduledEnd,
  };
}
