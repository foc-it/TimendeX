import test from 'node:test';
import assert from 'node:assert/strict';
import { isStrongPassword, normalizeInvitationCodeInput, isInvitationCodeInputValid } from './auth-validation.ts';

test('strong passwords require length, a letter, a number, and a symbol', () => {
  assert.equal(isStrongPassword('TimePlus9!'), true);
  assert.equal(isStrongPassword('short9!'), false);
  assert.equal(isStrongPassword('lettersOnly!'), false);
  assert.equal(isStrongPassword('letters123'), false);
});

test('invitation code input accepts separated upper or lowercase hex', () => {
  assert.equal(normalizeInvitationCodeInput('1a2b-3c4d 5e6f-7788'), '1A2B3C4D5E6F7788');
  assert.equal(isInvitationCodeInputValid('1a2b-3c4d 5e6f-7788'), true);
  assert.equal(isInvitationCodeInputValid('12345678901234XZ'), false);
});
