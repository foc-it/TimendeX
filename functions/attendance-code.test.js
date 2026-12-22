const test = require('node:test');
const assert = require('node:assert/strict');
const { deriveAttendanceCode } = require('./index');

test('deriveAttendanceCode produces 8 numeric digits deterministically', () => {
  const token = 'abcdef0123456789abcdef0123456789';
  const code1 = deriveAttendanceCode(token, 'static');
  const code2 = deriveAttendanceCode(token, 'static');
  assert.equal(code1, code2, 'Derived code should be deterministic for static mode');
  assert.match(code1, /^\d{8}$/, 'Derived code must be exactly 8 digits');

  const daily1 = deriveAttendanceCode(token, '2026-11-07');
  const daily2 = deriveAttendanceCode(token, '2026-11-08');
  assert.match(daily1, /^\d{8}$/, 'Daily code must be exactly 8 digits');
  assert.match(daily2, /^\d{8}$/, 'Daily code must be exactly 8 digits');
  assert.notEqual(daily1, daily2, 'Different days should derive different 8-digit codes');
});
