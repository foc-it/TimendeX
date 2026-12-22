import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateLateMinutes, calculateOvertimeMinutes, calculateWorkingMinutes } from './time.js';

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
