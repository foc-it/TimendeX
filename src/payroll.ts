import type {
  AttendanceRecord,
  LeaveRequest,
  PayrollAdjustment,
  PayrollResult,
  SalaryConfig,
  SalaryType,
  TimestampLike,
} from './types.ts';

const VALID_TYPES = new Set<SalaryType>(['monthly', 'daily', 'hourly', 'none']);

function resolveTimestampMs(val: TimestampLike | string | Date | number | null | undefined): number {
  if (!val) return NaN;
  if (typeof val === 'number') return val;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'object') {
    if (typeof val.toMillis === 'function') return val.toMillis();
    if (typeof val.toDate === 'function') return val.toDate().getTime();
    if (typeof val._seconds === 'number') return val._seconds * 1000;
    if (typeof val.seconds === 'number') return val.seconds * 1000;
  }
  return Date.parse(String(val));
}

export function validateSalaryConfig(config?: SalaryConfig | null): SalaryConfig {
  if (!config || config.type === 'none' || config.disabled === true) {
    return { type: 'none', disabled: true };
  }
  if (!VALID_TYPES.has(config.type)) throw new Error('Choose a valid salary type.');
  const names: Record<'monthly' | 'daily' | 'hourly', keyof SalaryConfig> = {
    monthly: 'monthlyAmountPaise',
    daily: 'dailyRatePaise',
    hourly: 'hourlyRatePaise',
  };
  const key = names[config.type as 'monthly' | 'daily' | 'hourly'];
  const amount = config[key];
  if (!Number.isSafeInteger(amount) || Number(amount) <= 0) throw new Error('Enter a positive salary amount.');
  const multiplier = config.overtimeMultiplier ?? 1;
  if (![1, 1.5, 2].includes(multiplier)) throw new Error('Choose an overtime multiplier of 1.0x, 1.5x or 2.0x.');
  if (
    config.type === 'daily' &&
    config.halfDayRatePaise != null &&
    (!Number.isSafeInteger(config.halfDayRatePaise) || config.halfDayRatePaise < 0)
  ) {
    throw new Error('Enter a valid half-day rate.');
  }
  return {
    ...config,
    overtimeMultiplier: multiplier,
    attendanceProration: config.type === 'monthly' && config.attendanceProration === true,
  };
}

export function daysInMonth(month: string): number {
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error('Month must use YYYY-MM.');
  const [year, m] = month.split('-').map(Number);
  if (m < 1 || m > 12) throw new Error('Month is invalid.');
  return new Date(Date.UTC(year, m, 0)).getUTCDate();
}

export function dateIsWorkingDay(date: string, weekdaySet: Set<number>): boolean {
  return weekdaySet.has(new Date(`${date}T00:00:00Z`).getUTCDay());
}

export function countWorkdays(month: string, weekdaySet: Set<number>): number {
  const n = daysInMonth(month);
  let count = 0;
  for (let day = 1; day <= n; day++) {
    const date = `${month}-${String(day).padStart(2, '0')}`;
    if (dateIsWorkingDay(date, weekdaySet)) count++;
  }
  return count;
}

export function leaveDaysInMonth(leave: LeaveRequest, month: string, weekdaySet: Set<number>): number {
  let count = 0;
  for (let day = 1; day <= daysInMonth(month); day++) {
    const date = `${month}-${String(day).padStart(2, '0')}`;
    if (date >= leave.startDate && date <= leave.endDate && dateIsWorkingDay(date, weekdaySet)) count++;
  }
  return count;
}

export function calculateEmployeePayroll({
  salaryConfig,
  attendance = [],
  approvedLeaves = [],
  adjustments = [],
  month,
  workingDays = [1, 2, 3, 4, 5, 6],
  standardMinutes = 480,
}: {
  salaryConfig?: SalaryConfig | null;
  attendance?: AttendanceRecord[];
  approvedLeaves?: LeaveRequest[];
  adjustments?: PayrollAdjustment[];
  month: string;
  workingDays?: number[];
  standardMinutes?: number;
}): PayrollResult {
  const config = validateSalaryConfig(salaryConfig);
  const weekdaySet = new Set(workingDays);
  const scheduledDays = countWorkdays(month, weekdaySet);

  if (config.type === 'none') {
    return {
      calculationPolicyVersion: '2026-1',
      month,
      salaryType: 'none',
      scheduledDays,
      presentUnits: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      ordinaryMinutes: 0,
      totalMinutes: 0,
      overtimeMinutes: 0,
      baseEarningsPaise: 0,
      overtimeEarningsPaise: 0,
      bonusPaise: 0,
      deductionsPaise: 0,
      advancesPaise: 0,
      netPayPaise: 0,
      adjustmentReasons: [],
    };
  }

  const monthAttendance = attendance
    .filter((a) => a.attendanceDate?.startsWith(month))
    .map((a) => {
      let workingMinutes = Number(a.workingMinutes) || 0;
      let overtimeMinutes = Number(a.overtimeMinutes) || 0;
      let status = a.status || 'PRESENT';

      if (workingMinutes <= 0 && a.checkIn && a.checkOut) {
        const inMs = resolveTimestampMs(a.checkIn);
        let outMs = resolveTimestampMs(a.checkOut);
        if (!isNaN(inMs) && !isNaN(outMs)) {
          if (outMs < inMs) {
            outMs = outMs + 12 * 3600 * 1000 > inMs ? outMs + 12 * 3600 * 1000 : outMs + 24 * 3600 * 1000;
          }
          const rawMins = Math.max(0, Math.floor((outMs - inMs) / 60000));
          workingMinutes = rawMins;
          overtimeMinutes = Math.max(0, workingMinutes - standardMinutes);
          if (rawMins >= standardMinutes || workingMinutes >= Math.floor(standardMinutes / 2)) {
            status = status === 'HALF_DAY' ? 'PRESENT' : status;
          } else {
            status = 'HALF_DAY';
          }
        }
      }
      return { ...a, workingMinutes, overtimeMinutes, status };
    });

  const dateGroups = new Map<string, AttendanceRecord[]>();
  monthAttendance.forEach((a) => {
    if (!a.attendanceDate) return;
    if ((a.workingMinutes || 0) <= 0 && !a.checkIn) return;
    const existing = dateGroups.get(a.attendanceDate);
    if (existing) existing.push(a);
    else dateGroups.set(a.attendanceDate, [a]);
  });

  const presentUnits = dateGroups.size;
  const paidLeaveDays = approvedLeaves
    .filter((l) => l.type === 'paid')
    .reduce((n, l) => n + leaveDaysInMonth(l, month, weekdaySet), 0);
  const unpaidLeaveDays = approvedLeaves
    .filter((l) => l.type === 'unpaid')
    .reduce((n, l) => n + leaveDaysInMonth(l, month, weekdaySet), 0);
  const totalMinutes = monthAttendance.reduce((n, a) => n + (a.workingMinutes || 0), 0);
  const overtimeMinutes = monthAttendance.reduce((n, a) => n + (a.overtimeMinutes || 0), 0);
  const ordinaryMinutes = monthAttendance.reduce(
    (n, a) => n + Math.max(0, (a.workingMinutes || 0) - (a.overtimeMinutes || 0)),
    0
  );

  let baseEarningsPaise = 0;
  let overtimeEarningsPaise = 0;
  const mult = config.overtimeMultiplier ?? 1;

  if (config.type === 'monthly') {
    const monthly = config.monthlyAmountPaise ?? 0;
    const dailyEquivalent = Math.round(monthly / Math.max(1, scheduledDays));
    baseEarningsPaise = config.attendanceProration
      ? Math.round((monthly * Math.min(scheduledDays, presentUnits + paidLeaveDays)) / Math.max(1, scheduledDays))
      : Math.max(0, monthly - dailyEquivalent * unpaidLeaveDays);
    const hourlyEquivalent = Math.round((monthly / Math.max(1, scheduledDays * standardMinutes)) * 60);
    overtimeEarningsPaise = Math.round((overtimeMinutes * hourlyEquivalent * mult) / 60);
  } else if (config.type === 'daily') {
    const fullRate = config.dailyRatePaise ?? 0;
    baseEarningsPaise = dateGroups.size * fullRate + paidLeaveDays * fullRate;
    overtimeEarningsPaise = Math.round((overtimeMinutes * fullRate * mult) / Math.max(1, standardMinutes));
  } else {
    const rate = config.hourlyRatePaise ?? 0;
    baseEarningsPaise = Math.round((ordinaryMinutes * rate) / 60);
    overtimeEarningsPaise = Math.round((overtimeMinutes * rate * mult) / 60);
  }

  const bonusPaise = adjustments.filter((a) => a.type === 'bonus').reduce((n, a) => n + a.amountPaise, 0);
  const deductionsPaise = adjustments.filter((a) => a.type === 'deduction').reduce((n, a) => n + a.amountPaise, 0);
  const advancesPaise = adjustments.filter((a) => a.type === 'advance').reduce((n, a) => n + a.amountPaise, 0);
  const netPayPaise = Math.max(0, baseEarningsPaise + overtimeEarningsPaise + bonusPaise - deductionsPaise - advancesPaise);

  return {
    calculationPolicyVersion: '2026-1',
    month,
    salaryType: config.type,
    scheduledDays,
    presentUnits,
    paidLeaveDays,
    unpaidLeaveDays,
    ordinaryMinutes,
    totalMinutes,
    overtimeMinutes,
    baseEarningsPaise,
    overtimeEarningsPaise,
    bonusPaise,
    deductionsPaise,
    advancesPaise,
    netPayPaise,
    adjustmentReasons: adjustments.map(({ type, amountPaise, reason }) => ({ type, amountPaise, reason })),
  };
}
