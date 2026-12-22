const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateEmployeePayroll, validateSalaryConfig } = require('./payroll');

const weekdays = [1, 2, 3, 4, 5];
const rows = [{ attendanceDate: '2026-11-02', workingMinutes: 480, overtimeMinutes: 0, status: 'PRESENT' }, { attendanceDate: '2026-11-03', workingMinutes: 540, overtimeMinutes: 60, status: 'PRESENT' }];

test('monthly base salary is fixed unless attendance proration is selected', () => {
  const base = calculateEmployeePayroll({ salaryConfig: { type: 'monthly', monthlyAmountPaise: 1500000 }, attendance: rows, month: '2026-11', workingDays: weekdays });
  assert.equal(base.baseEarningsPaise, 1500000);
  const prorated = calculateEmployeePayroll({ salaryConfig: { type: 'monthly', monthlyAmountPaise: 1500000, attendanceProration: true }, attendance: rows, month: '2026-11', workingDays: weekdays });
  assert.equal(prorated.baseEarningsPaise, Math.round(1500000 * 2 / prorated.scheduledDays));
});

test('daily pay includes configurable half-day and paid leave; unpaid leave is not paid', () => {
  const attendance = [{ ...rows[0], status: 'HALF_DAY', workingMinutes: 240 }];
  const result = calculateEmployeePayroll({ salaryConfig: { type: 'daily', dailyRatePaise: 200000, halfDayRatePaise: 120000 }, attendance, approvedLeaves: [{ type: 'paid', startDate: '2026-11-04', endDate: '2026-11-04' }, { type: 'unpaid', startDate: '2026-11-05', endDate: '2026-11-05' }], month: '2026-11', workingDays: weekdays });
  assert.equal(result.baseEarningsPaise, 320000);
  assert.equal(result.paidLeaveDays, 1);
  assert.equal(result.unpaidLeaveDays, 1);
});

test('hourly overtime multiplier, bonus, deduction, and advance are transparent', () => {
  const result = calculateEmployeePayroll({ salaryConfig: { type: 'hourly', hourlyRatePaise: 10000, overtimeMultiplier: 1.5 }, attendance: rows, adjustments: [{ type: 'bonus', amountPaise: 5000, reason: 'Quality bonus' }, { type: 'deduction', amountPaise: 2000, reason: 'Employee-authorized' }, { type: 'advance', amountPaise: 1000, reason: 'Salary advance' }], month: '2026-11', workingDays: weekdays });
  assert.equal(result.baseEarningsPaise, 160000);
  assert.equal(result.overtimeEarningsPaise, 15000);
  assert.equal(result.netPayPaise, 177000);
});

test('salary configuration rejects invalid rates and multipliers', () => {
  assert.throws(() => validateSalaryConfig({ type: 'monthly', monthlyAmountPaise: 0 }));
  assert.throws(() => validateSalaryConfig({ type: 'hourly', hourlyRatePaise: 1000, overtimeMultiplier: 3 }));
});

test('salary configuration supports disabled salary without error', () => {
  const config = validateSalaryConfig({ type: 'none' });
  assert.equal(config.type, 'none');
  const result = calculateEmployeePayroll({ salaryConfig: config, attendance: rows, month: '2026-11', workingDays: weekdays });
  assert.equal(result.netPayPaise, 0);
  assert.equal(result.salaryType, 'none');
});
