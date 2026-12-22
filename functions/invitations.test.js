const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeInvitationCode, normalizeEmployeeName } = require('./invitations');

test('invitation codes normalize separators and case', () => {
  assert.equal(normalizeInvitationCode('1a2b-3c4d 5e6f-7788'), '1A2B3C4D5E6F7788');
});

test('invitation codes reject short and non-hex values', () => {
  assert.throws(() => normalizeInvitationCode('ABC123'), /16-character/);
  assert.throws(() => normalizeInvitationCode('12345678901234XZ'), /16-character/);
});

test('employee name matching ignores repeated whitespace and case', () => {
  assert.equal(normalizeEmployeeName('  Sana    Khan '), normalizeEmployeeName('sana khan'));
});
