import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateEmployeePayroll } from './payroll.js';

test('multi-session attendance on same date counts as 1 distinct day with no decimals', () => {
  const result = calculateEmployeePayroll({
    salaryConfig: { type: 'daily', dailyRatePaise: 100000, overtimeMultiplier: 1.5 },
    attendance: [
      { attendanceDate: '2026-11-01', workingMinutes: 240, checkIn: '2026-11-01T09:00:00Z', checkOut: '2026-11-01T13:00:00Z' },
      { attendanceDate: '2026-11-01', workingMinutes: 240, checkIn: '2026-11-01T14:00:00Z', checkOut: '2026-11-01T18:00:00Z' },
      { attendanceDate: '2026-11-02', workingMinutes: 480, checkIn: '2026-11-02T09:00:00Z', checkOut: '2026-11-02T18:00:00Z' }
    ],
    approvedLeaves: [],
    adjustments: [],
    month: '2026-11',
    workingDays: [1, 2, 3, 4, 5, 6],
    standardMinutes: 480
  });

  assert.equal(result.presentUnits, 2); // exactly 2 days, not 3 and not decimal
  assert.equal(Number.isInteger(result.presentUnits), true);
  assert.equal(result.baseEarningsPaise, 200000); // 2 days * 100000
});
