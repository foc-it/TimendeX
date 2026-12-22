const VALID_TYPES = new Set(['monthly', 'daily', 'hourly', 'none']);

function validateSalaryConfig(config) {
  if (!config || config.type === 'none' || config.disabled === true) {
    return { type: 'none', disabled: true };
  }
  if (!VALID_TYPES.has(config.type)) throw new Error('Choose a valid salary type.');
  const names = { monthly: 'monthlyAmountPaise', daily: 'dailyRatePaise', hourly: 'hourlyRatePaise' };
  const key = names[config.type];
  if (!Number.isSafeInteger(config[key]) || config[key] <= 0) throw new Error('Enter a positive salary amount.');
  const multiplier = config.overtimeMultiplier ?? 1;
  if (![1, 1.5, 2].includes(multiplier)) throw new Error('Choose an overtime multiplier of 1.0x, 1.5x or 2.0x.');
  if (config.type === 'daily' && config.halfDayRatePaise != null && (!Number.isSafeInteger(config.halfDayRatePaise) || config.halfDayRatePaise < 0)) throw new Error('Enter a valid half-day rate.');
  return { ...config, overtimeMultiplier: multiplier, attendanceProration: config.type === 'monthly' && config.attendanceProration === true };
}

function daysInMonth(month) {
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error('Month must use YYYY-MM.');
  const [year, m] = month.split('-').map(Number);
  if (m < 1 || m > 12) throw new Error('Month is invalid.');
  return new Date(Date.UTC(year, m, 0)).getUTCDate();
}

function dateIsWorkingDay(date, weekdaySet) {
  return weekdaySet.has(new Date(`${date}T00:00:00Z`).getUTCDay());
}

function countWorkdays(month, weekdaySet) {
  const n = daysInMonth(month);
  let count = 0;
  for (let day = 1; day <= n; day++) {
    const date = `${month}-${String(day).padStart(2, '0')}`;
    if (dateIsWorkingDay(date, weekdaySet)) count++;
  }
  return count;
}

function leaveDaysInMonth(leave, month, weekdaySet) {
  let count = 0;
  for (let day = 1; day <= daysInMonth(month); day++) {
    const date = `${month}-${String(day).padStart(2, '0')}`;
    if (date >= leave.startDate && date <= leave.endDate && dateIsWorkingDay(date, weekdaySet)) count++;
  }
  return count;
}

function calculateEmployeePayroll({ salaryConfig, attendance = [], approvedLeaves = [], adjustments = [], month, workingDays = [1, 2, 3, 4, 5, 6], standardMinutes = 480 }) {
  const config = validateSalaryConfig(salaryConfig);
  const weekdaySet = new Set(workingDays);
  const scheduledDays = countWorkdays(month, weekdaySet);

  if (config.type === 'none') {
    return {
      calculationPolicyVersion: '2026-1', month, salaryType: 'none', scheduledDays,
      presentUnits: 0, paidLeaveDays: 0, unpaidLeaveDays: 0, ordinaryMinutes: 0, totalMinutes: 0, overtimeMinutes: 0,
      baseEarningsPaise: 0, overtimeEarningsPaise: 0, bonusPaise: 0, deductionsPaise: 0, advancesPaise: 0, netPayPaise: 0,
      adjustmentReasons: [],
    };
  }

  const monthAttendance = attendance.filter((a) => a.attendanceDate?.startsWith(month));
  const presentUnits = monthAttendance.reduce((sum, a) => {
    if (!dateIsWorkingDay(a.attendanceDate, weekdaySet)) return sum;
    if ((a.workingMinutes || 0) <= 0) return sum;
    return sum + (a.status === 'HALF_DAY' ? 0.5 : 1);
  }, 0);
  const paidLeaveDays = approvedLeaves.filter((l) => l.type === 'paid').reduce((n, l) => n + leaveDaysInMonth(l, month, weekdaySet), 0);
  const unpaidLeaveDays = approvedLeaves.filter((l) => l.type === 'unpaid').reduce((n, l) => n + leaveDaysInMonth(l, month, weekdaySet), 0);
  const totalMinutes = monthAttendance.reduce((n, a) => n + (a.workingMinutes || 0), 0);
  const overtimeMinutes = monthAttendance.reduce((n, a) => n + (a.overtimeMinutes || 0), 0);
  const ordinaryMinutes = monthAttendance.reduce((n, a) => n + Math.max(0, (a.workingMinutes || 0) - (a.overtimeMinutes || 0)), 0);
  let baseEarningsPaise = 0;
  let overtimeEarningsPaise = 0;
  if (config.type === 'monthly') {
    const monthly = config.monthlyAmountPaise;
    const dailyEquivalent = Math.round(monthly / Math.max(1, scheduledDays));
    baseEarningsPaise = config.attendanceProration
      ? Math.round(monthly * Math.min(scheduledDays, presentUnits + paidLeaveDays) / Math.max(1, scheduledDays))
      : Math.max(0, monthly - dailyEquivalent * unpaidLeaveDays);
  } else if (config.type === 'daily') {
    const fullRate = config.dailyRatePaise;
    const halfRate = config.halfDayRatePaise ?? Math.round(fullRate / 2);
    const dayEarnings = monthAttendance.reduce((sum, a) => {
      if ((a.workingMinutes || 0) <= 0 || !dateIsWorkingDay(a.attendanceDate, weekdaySet)) return sum;
      return sum + (a.status === 'HALF_DAY' ? halfRate : fullRate);
    }, 0);
    baseEarningsPaise = dayEarnings + paidLeaveDays * fullRate;
    overtimeEarningsPaise = Math.round(overtimeMinutes * fullRate * config.overtimeMultiplier / Math.max(1, standardMinutes));
  } else {
    const rate = config.hourlyRatePaise;
    baseEarningsPaise = Math.round(ordinaryMinutes * rate / 60);
    overtimeEarningsPaise = Math.round(overtimeMinutes * rate * config.overtimeMultiplier / 60);
  }
  if (config.type === 'monthly') {
    const hourlyEquivalent = Math.round(config.monthlyAmountPaise / Math.max(1, scheduledDays * standardMinutes) * 60);
    overtimeEarningsPaise = Math.round(overtimeMinutes * hourlyEquivalent * config.overtimeMultiplier / 60);
  }
  const bonusPaise = adjustments.filter((a) => a.type === 'bonus').reduce((n, a) => n + a.amountPaise, 0);
  const deductionsPaise = adjustments.filter((a) => a.type === 'deduction').reduce((n, a) => n + a.amountPaise, 0);
  const advancesPaise = adjustments.filter((a) => a.type === 'advance').reduce((n, a) => n + a.amountPaise, 0);
  const netPayPaise = Math.max(0, baseEarningsPaise + overtimeEarningsPaise + bonusPaise - deductionsPaise - advancesPaise);
  return {
    calculationPolicyVersion: '2026-1', month, salaryType: config.type, scheduledDays,
    presentUnits, paidLeaveDays, unpaidLeaveDays, ordinaryMinutes, totalMinutes, overtimeMinutes,
    baseEarningsPaise, overtimeEarningsPaise, bonusPaise, deductionsPaise, advancesPaise, netPayPaise,
    adjustmentReasons: adjustments.map(({ type, amountPaise, reason }) => ({ type, amountPaise, reason })),
  };
}

module.exports = { validateSalaryConfig, calculateEmployeePayroll, countWorkdays };
