import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateLateMinutes,
  calculateOvertimeMinutes,
  calculateWorkingMinutes,
  resolveMemberWorkSettings,
  sanitizeCustomSchedule,
} from './time.ts';

test('late minutes respect grace period and never go below zero', () => {
  const start = Date.parse('2026-11-04T09:00:00+05:30');
  assert.equal(calculateLateMinutes(start + 8 * 60_000, start, 10), 0);
  assert.equal(calculateLateMinutes(start + 25 * 60_000, start, 10), 15);
});

test('working minutes subtract unpaid break and reject reversed times', () => {
  const start = 0;
  assert.equal(calculateWorkingMinutes(start, 9 * 60 * 60_000, 60), 480);
  assert.throws(() => calculateWorkingMinutes(10, 5, 0), RangeError);
});

test('overtime begins only after standard daily minutes', () => {
  assert.equal(calculateOvertimeMinutes(480, 480), 0);
  assert.equal(calculateOvertimeMinutes(515, 480), 35);
});

test('sanitizeCustomSchedule and resolveMemberWorkSettings override company hours only when enabled', () => {
  const company = { scheduledStart: '09:00', scheduledEnd: '18:00', graceMinutes: 10 };
  assert.equal(sanitizeCustomSchedule(null), null);
  assert.equal(sanitizeCustomSchedule({ enabled: false, scheduledStart: '10:00', scheduledEnd: '19:00' }), null);
  assert.throws(() => sanitizeCustomSchedule({ enabled: true, scheduledStart: '25:00', scheduledEnd: '18:00' }));

  const custom = sanitizeCustomSchedule({ enabled: true, scheduledStart: '10:30', scheduledEnd: '19:30' });
  assert.deepEqual(custom, { enabled: true, scheduledStart: '10:30', scheduledEnd: '19:30' });

  const resolved = resolveMemberWorkSettings(company, { customSchedule: custom });
  assert.equal(resolved.scheduledStart, '10:30');
  assert.equal(resolved.scheduledEnd, '19:30');
  assert.equal(resolved.graceMinutes, 10);
  assert.deepEqual(resolveMemberWorkSettings(company, { customSchedule: null }), company);
});
