function normalizeInvitationCode(value) {
  const code = typeof value === 'string' ? value.replace(/[\s-]/g, '').toUpperCase() : '';
  if (!/^[A-F0-9]{16}$/.test(code)) throw new Error('Enter the 16-character invitation code from your company.');
  return code;
}

function normalizeEmployeeName(value) {
  return typeof value === 'string'
    ? value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US')
    : '';
}

module.exports = { normalizeInvitationCode, normalizeEmployeeName };
