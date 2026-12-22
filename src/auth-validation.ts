export function isStrongPassword(value: unknown): value is string {
  return typeof value === 'string' && /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/.test(value);
}

export function normalizeInvitationCodeInput(value: unknown): string {
  return typeof value === 'string' ? value.replace(/[\s-]/g, '').toUpperCase() : '';
}

export function isInvitationCodeInputValid(value: unknown): boolean {
  return /^[A-F0-9]{16}$/.test(normalizeInvitationCodeInput(value));
}
