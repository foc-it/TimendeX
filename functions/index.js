const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { setGlobalOptions } = require('firebase-functions/v2');
const { randomBytes, createHash } = require('node:crypto');
const { validateSalaryConfig, calculateEmployeePayroll } = require('./payroll');
const { normalizeInvitationCode, normalizeEmployeeName } = require('./invitations');

initializeApp();
const appCheckOption = process.env.FUNCTIONS_EMULATOR ? {} : { enforceAppCheck: true };
setGlobalOptions({ region: 'asia-south1', maxInstances: 20 });
const db = getFirestore();
const auth = getAuth();
const fail = (code, msg) => { throw new HttpsError(code, msg); };
const requiredText = (v, label, max = 120) => { if (typeof v !== 'string' || !v.trim() || v.length > max) fail('invalid-argument', `${label} is required.`); return v.trim(); };
const dayKey = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
const tokenHash = (token) => createHash('sha256').update(token).digest('hex');
const htmlEscape = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

async function membership(uid, companyId, roles = ['owner', 'admin']) {
  if (!uid) fail('unauthenticated', 'Sign in to continue.');
  companyId = requiredText(companyId, 'Company');
  const ref = db.doc(`companies/${companyId}/members/${uid}`);
  const snap = await ref.get();
  if (!snap.exists || !roles.includes(snap.get('role')) || snap.get('status') !== 'active') fail('permission-denied', 'You do not have access to this company.');
  return { ref, member: snap.data(), companyId };
}

exports.createCompany = onCall(async (request) => {
  if (!request.auth) fail('unauthenticated', 'Sign in to create a company.');
    const name = requiredText(request.data?.name, 'Company name');
  if (name.length > 80) fail('invalid-argument', 'Company name is too long.');
  const ownerName = requiredText(request.data?.ownerName, 'Owner name');
  const ref = db.collection('companies').doc();
  const batch = db.batch();
  const qrToken = randomBytes(32).toString('hex');
  batch.create(ref, { name, ownerUid: request.auth.uid, memberUids: [request.auth.uid], createdAt: FieldValue.serverTimestamp(), timezone: 'Asia/Kolkata', settings: { scheduledStart: '09:00', scheduledEnd: '18:00', graceMinutes: 10, breakMinutes: 60, standardMinutes: 480, workingDays: [1, 2, 3, 4, 5, 6] }, qrTokenHash: tokenHash(qrToken) });
  batch.create(ref.collection('private').doc('qr'), { token: qrToken, createdAt: FieldValue.serverTimestamp() });
  batch.create(ref.collection('members').doc(request.auth.uid), { uid: request.auth.uid, name: ownerName, email: request.auth.token.email || '', role: 'owner', status: 'active', createdAt: FieldValue.serverTimestamp() });
  await batch.commit();
  await auth.setCustomUserClaims(request.auth.uid, { role: 'owner', companyIds: [...new Set([...(request.auth.token.companyIds || []), ref.id])] });
  return { companyId: ref.id };
});

exports.inviteEmployee = onCall(appCheckOption, async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const name = requiredText(request.data?.name, 'Employee name');
  const email = requiredText(request.data?.email, 'Email address', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('invalid-argument', 'Enter a valid email address.');
  const employeeCode = typeof request.data.employeeCode === 'string' ? request.data.employeeCode.trim().slice(0, 30) : '';
  if (employeeCode && !/^[A-Za-z0-9_-]+$/.test(employeeCode)) fail('invalid-argument', 'Employee ID can use letters, numbers, hyphens and underscores.');
  const employeeCodeRef = employeeCode ? db.doc(`companies/${companyId}/employeeCodes/${encodeURIComponent(employeeCode.toLowerCase())}`) : null;
  let salaryConfig = null;
  if (request.data.salaryConfig) { try { salaryConfig = validateSalaryConfig(request.data.salaryConfig); } catch (e) { fail('invalid-argument', e.message); } }
  const inviteRef = db.doc(`companies/${companyId}/invitations/${encodeURIComponent(email)}`);
  const memberRef = db.doc(`companies/${companyId}/membersByEmail/${encodeURIComponent(email)}`);
  const invitationCode = randomBytes(8).toString('hex').toUpperCase();
  const invitationCodeHash = tokenHash(invitationCode);
  const invitationCodeRef = db.doc(`invitationCodes/${invitationCodeHash}`);
  const expiresAt = Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.runTransaction(async (tx) => {
    const existing = await tx.get(memberRef);
    const codeSnap = employeeCodeRef ? await tx.get(employeeCodeRef) : null;
    if (existing.exists) fail('already-exists', 'That email is already part of this company.');
    if (employeeCodeRef) {
      const held = codeSnap.exists && codeSnap.get('employeeUid');
      const reserved = codeSnap.exists && codeSnap.get('email') !== email && codeSnap.get('expiresAt')?.toMillis() > Date.now();
      if (held || reserved) fail('already-exists', 'That employee ID is already in use.');
      tx.set(employeeCodeRef, { email, expiresAt });
    }
    const inviteRole = ['admin', 'coordinator', 'operator'].includes(request.data?.role) ? request.data.role : 'employee';
    tx.set(inviteRef, { companyId, name, email, role: inviteRole, employeeCode, salaryConfig, invitedBy: request.auth.uid, invitationCodeHash, status: 'pending', createdAt: FieldValue.serverTimestamp(), expiresAt });
    tx.create(invitationCodeRef, { companyId, inviteId: inviteRef.id, email, name, expiresAt, createdAt: FieldValue.serverTimestamp() });
  });
  const company = await db.doc(`companies/${companyId}`).get();
  const appUrl = process.env.TIMEPLUS_APP_URL || `https://${process.env.GCLOUD_PROJECT}.web.app`;
  const joinUrl = `${appUrl.replace(/\/$/, '')}/?join=${encodeURIComponent(invitationCode)}`;
  const displayCode = invitationCode.match(/.{1,4}/g).join('-');
  let emailSent = false;
  try {
    await db.collection('mail').add({ to: email, message: { subject: `You're invited to join ${company.get('name')} on TimendeX`, html: `<p>Hi ${htmlEscape(name)},</p><p>You have been invited to join ${htmlEscape(company.get('name'))} on TimendeX.</p><p>Your invitation code is <strong>${displayCode}</strong>.</p><p><a href="${joinUrl}">Open TimendeX and join your team</a></p><p>Use this code only with the invited email address. It expires in seven days.</p>` } });
    emailSent = true;
  } catch (error) {
    console.error('Invitation saved, but email delivery could not be queued.', error);
  }
  audit(companyId, request.auth.uid, 'employee.invited', { email, employeeCode });
  return { invited: true, email, invitationCode: displayCode, emailSent };
});

exports.validateInvitationCode = onCall(appCheckOption, async (request) => {
  let invitationCode;
  try { invitationCode = normalizeInvitationCode(request.data?.invitationCode); }
  catch (error) { fail('invalid-argument', error.message); }
  const invitationCodeRef = db.doc(`invitationCodes/${tokenHash(invitationCode)}`);
  const code = await invitationCodeRef.get();
  if (!code.exists || code.get('expiresAt')?.toMillis() <= Date.now()) fail('not-found', 'This invitation code is invalid, expired, or already used. Ask your admin for a new code.');
  const { companyId, inviteId, email: invitedEmail } = code.data();
  const inviteRef = db.doc(`companies/${companyId}/invitations/${inviteId}`);
  const invite = await inviteRef.get();
  if (!invite.exists || invite.get('status') !== 'pending' || invite.get('expiresAt')?.toMillis() <= Date.now() || invite.get('invitationCodeHash') !== tokenHash(invitationCode)) {
    fail('not-found', 'This invitation code is invalid, expired, or already used. Ask your admin for a new code.');
  }
  const email = typeof request.data?.email === 'string' ? request.data.email.trim().toLowerCase() : '';
  if (email && email !== invitedEmail) fail('permission-denied', 'This invitation only works with the email address your admin invited.');
  return { valid: true };
});

exports.joinCompany = onCall(async (request) => {
  if (!request.auth?.token.email) fail('unauthenticated', 'Sign in with the invited email first.');
    let invitationCode;
  try { invitationCode = normalizeInvitationCode(request.data?.invitationCode); }
  catch (error) { fail('invalid-argument', error.message); }
  const employeeName = requiredText(request.data?.name, 'Your name');
  const normalizedEmail = request.auth.token.email.toLowerCase();
  const invitationCodeRef = db.doc(`invitationCodes/${tokenHash(invitationCode)}`);
  const code = await invitationCodeRef.get();
  if (!code.exists || code.get('expiresAt')?.toMillis() <= Date.now()) fail('not-found', 'This invitation code is invalid or expired. Ask your company admin for a new invitation.');
  const { companyId, inviteId, email: invitedEmail } = code.data();
  if (normalizedEmail !== invitedEmail) fail('permission-denied', 'Sign in with the email address the company admin invited.');
  const inviteRef = db.doc(`companies/${companyId}/invitations/${inviteId}`);
  const memberRef = db.doc(`companies/${companyId}/members/${request.auth.uid}`);
  const emailRef = db.doc(`companies/${companyId}/membersByEmail/${encodeURIComponent(normalizedEmail)}`);
  const result = await db.runTransaction(async (tx) => {
    const [currentCode, invite, existingMember, existingEmail] = await Promise.all([tx.get(invitationCodeRef), tx.get(inviteRef), tx.get(memberRef), tx.get(emailRef)]);
    if (!currentCode.exists || currentCode.get('expiresAt')?.toMillis() <= Date.now() || !invite.exists || invite.get('status') !== 'pending' || invite.get('expiresAt')?.toMillis() <= Date.now()) fail('not-found', 'This invitation code is invalid, expired, or already used. Ask your company admin for a new invitation.');
    const data = invite.data();
    if (data.email !== normalizedEmail || data.invitationCodeHash !== tokenHash(invitationCode)) fail('permission-denied', 'This invitation is for a different email or has been replaced.');
    if (normalizeEmployeeName(employeeName) !== normalizeEmployeeName(data.name)) fail('permission-denied', 'Your name must match the name entered by the company admin. Contact the admin if it needs correcting.');
    if (existingMember.exists || existingEmail.exists) fail('already-exists', 'This account is already a member of the company.');
    const employeeCodeRef = data.employeeCode ? db.doc(`companies/${companyId}/employeeCodes/${encodeURIComponent(data.employeeCode.toLowerCase())}`) : null;
    const employeeCodeSnap = employeeCodeRef ? await tx.get(employeeCodeRef) : null;
    if (employeeCodeRef && (!employeeCodeSnap.exists || employeeCodeSnap.get('email') !== data.email)) fail('failed-precondition', 'The employee ID reservation is no longer valid. Ask the company admin to invite you again.');
    const joinedRole = ['admin', 'coordinator', 'operator'].includes(data.role) ? data.role : 'employee';
    tx.create(memberRef, { uid: request.auth.uid, name: data.name, email: data.email, employeeCode: data.employeeCode, salaryConfig: data.salaryConfig, role: joinedRole, status: 'active', createdAt: FieldValue.serverTimestamp() });
    tx.create(emailRef, { uid: request.auth.uid });
    if (employeeCodeRef) tx.update(employeeCodeRef, { employeeUid: request.auth.uid, expiresAt: FieldValue.delete() });
    tx.update(inviteRef, { status: 'accepted', acceptedAt: FieldValue.serverTimestamp() });
    tx.delete(invitationCodeRef);
    tx.update(db.doc(`companies/${companyId}`), { memberUids: FieldValue.arrayUnion(request.auth.uid) });
    return data;
  });
  const finalRole = ['admin', 'coordinator', 'operator'].includes(result.role) ? result.role : 'employee';
  await auth.setCustomUserClaims(request.auth.uid, { role: finalRole, companyId });
  audit(companyId, request.auth.uid, 'employee.joined', { employeeCode: result.employeeCode });
  return { companyId, name: result.name };
});

exports.updateEmployee = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const employeeUid = requiredText(request.data?.employeeUid, 'Employee');
  const ref = db.doc(`companies/${companyId}/members/${employeeUid}`);
  const name = requiredText(request.data?.name, 'Employee name');
  const employeeCode = typeof request.data?.employeeCode === 'string' ? request.data.employeeCode.trim().slice(0, 30) : '';
  if (employeeCode && !/^[A-Za-z0-9_-]+$/.test(employeeCode)) fail('invalid-argument', 'Employee ID can use letters, numbers, hyphens and underscores.');
  let salaryConfig;
  try { salaryConfig = validateSalaryConfig(request.data?.salaryConfig); } catch (e) { fail('invalid-argument', e.message); }
  let oldValues;
  await db.runTransaction(async (tx) => {
    const previous = await tx.get(ref);
    if (!previous.exists || previous.get('role') === 'owner') fail('not-found', 'Employee not found.');
    const oldCode = previous.get('employeeCode') || '';
    const oldCodeRef = oldCode ? db.doc(`companies/${companyId}/employeeCodes/${encodeURIComponent(oldCode.toLowerCase())}`) : null;
    const newCodeRef = employeeCode ? db.doc(`companies/${companyId}/employeeCodes/${encodeURIComponent(employeeCode.toLowerCase())}`) : null;
    const newCode = newCodeRef ? await tx.get(newCodeRef) : null;
    if (newCodeRef && newCode.exists && newCode.get('employeeUid') && newCode.get('employeeUid') !== employeeUid) fail('already-exists', 'That employee ID is already in use.');
    if (newCodeRef && newCode.exists && newCode.get('email') !== previous.get('email') && newCode.get('employeeUid') !== employeeUid && newCode.get('expiresAt')?.toMillis() > Date.now()) fail('already-exists', 'That employee ID is reserved by another invitation.');
    if (oldCodeRef && oldCode.toLowerCase() !== employeeCode.toLowerCase()) tx.delete(oldCodeRef);
    if (newCodeRef) tx.set(newCodeRef, { email: previous.get('email'), employeeUid });
    oldValues = { name: previous.get('name'), employeeCode: oldCode, salaryConfig: previous.get('salaryConfig') || null };
    const nextRole = ['admin', 'coordinator', 'operator', 'employee'].includes(request.data?.role) ? request.data.role : previous.get('role');
    tx.update(ref, { name, role: nextRole, employeeCode, salaryConfig, updatedAt: FieldValue.serverTimestamp() });
  });
  audit(companyId, request.auth.uid, 'employee.updated', { employeeUid, previous: oldValues, next: { name, employeeCode, salaryConfig } });
  return { updated: true };
});

exports.deactivateEmployee = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const employeeUid = requiredText(request.data?.employeeUid, 'Employee');
  if (employeeUid === request.auth.uid) fail('failed-precondition', 'You cannot deactivate your own account.');
  const companyRef = db.doc(`companies/${companyId}`); const memberRef = db.doc(`companies/${companyId}/members/${employeeUid}`);
  await db.runTransaction(async (tx) => {
    const [, member] = await Promise.all([tx.get(companyRef), tx.get(memberRef)]);
    if (!member.exists || member.get('role') !== 'employee') fail('not-found', 'Employee not found.');
    if (member.get('status') === 'inactive') fail('failed-precondition', 'This employee is already inactive.');
    tx.update(memberRef, { status: 'inactive', deactivatedAt: FieldValue.serverTimestamp(), deactivatedBy: request.auth.uid });
    tx.update(companyRef, { memberUids: FieldValue.arrayRemove(employeeUid) });
  });
  audit(companyId, request.auth.uid, 'employee.deactivated', { employeeUid });
  return { deactivated: true };
});

exports.reactivateEmployee = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const employeeUid = requiredText(request.data?.employeeUid, 'Employee');
  const companyRef = db.doc(`companies/${companyId}`); const memberRef = db.doc(`companies/${companyId}/members/${employeeUid}`);
  await db.runTransaction(async (tx) => {
    const [, member] = await Promise.all([tx.get(companyRef), tx.get(memberRef)]);
    if (!member.exists || member.get('role') !== 'employee') fail('not-found', 'Employee not found.');
    if (member.get('status') === 'active') fail('failed-precondition', 'This employee is already active.');
    tx.update(memberRef, { status: 'active', reactivatedAt: FieldValue.serverTimestamp(), reactivatedBy: request.auth.uid });
    tx.update(companyRef, { memberUids: FieldValue.arrayUnion(employeeUid) });
  });
  audit(companyId, request.auth.uid, 'employee.reactivated', { employeeUid });
  return { reactivated: true };
});

exports.toggleHideEmployeeSalary = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const employeeUid = requiredText(request.data?.employeeUid, 'Employee');
  const hide = Boolean(request.data?.hide);
  const memberRef = db.doc(`companies/${companyId}/members/${employeeUid}`);
  await db.runTransaction(async (tx) => {
    const member = await tx.get(memberRef);
    if (!member.exists || member.get('role') !== 'employee') fail('not-found', 'Employee not found.');
    tx.update(memberRef, { hideSalary: hide, updatedAt: FieldValue.serverTimestamp() });
  });
  audit(companyId, request.auth.uid, hide ? 'employee.salary.hidden' : 'employee.salary.unhidden', { employeeUid });
  return { employeeUid, hideSalary: hide };
});

function tenMinuteSlot(date = new Date()) {
  return Math.floor(date.getTime() / (10 * 60 * 1000));
}

function deriveAttendanceCode(token, salt = '') {
  const hash = createHash('sha256').update(`${token}:${salt}`).digest('hex');
  const num = parseInt(hash.slice(0, 8), 16) % 100000000;
  return String(num).padStart(8, '0');
}
exports.deriveAttendanceCode = deriveAttendanceCode;

exports.generateCompanyQr = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId, ['owner', 'admin', 'coordinator', 'operator']);
  const [compSnap, refSnap] = await Promise.all([
    db.doc(`companies/${companyId}`).get(),
    db.doc(`companies/${companyId}/private/qr`).get()
  ]);
  if (!refSnap.exists) fail('failed-precondition', 'Company attendance QR is not configured.');
  const baseToken = refSnap.get('token');
  const qrMode = compSnap.get('settings')?.qrMode || 'ten_minute';
  const today = dayKey();
  const currentSlot = tenMinuteSlot();
  const slotRemainingMs = ((currentSlot + 1) * 10 * 60 * 1000) - Date.now();

  let token = baseToken;
  let rawCode = '';

  if (qrMode === 'ten_minute') {
    token = createHash('sha256').update(`${baseToken}:slot_${currentSlot}`).digest('hex');
    rawCode = deriveAttendanceCode(baseToken, `slot_${currentSlot}`);
  } else if (qrMode === 'dynamic') {
    token = createHash('sha256').update(`${baseToken}:${today}`).digest('hex');
    rawCode = deriveAttendanceCode(baseToken, today);
  } else {
    token = baseToken;
    rawCode = deriveAttendanceCode(baseToken, 'static');
  }

  const attendanceCode = `${rawCode.slice(0, 4)}-${rawCode.slice(4)}`;
  return {
    token,
    attendanceCode,
    qrMode,
    date: today,
    slotRemainingSeconds: Math.max(0, Math.floor(slotRemainingMs / 1000)),
    validMinutes: 10
  };
});

exports.resetCompanyQr = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId, ['owner', 'admin', 'coordinator', 'operator']);
  const qrToken = randomBytes(32).toString('hex');
  const batch = db.batch();
  batch.update(db.doc(`companies/${companyId}`), { qrTokenHash: tokenHash(qrToken), updatedAt: FieldValue.serverTimestamp() });
  batch.set(db.doc(`companies/${companyId}/private/qr`), { token: qrToken, updatedAt: FieldValue.serverTimestamp() });
  await batch.commit();
  audit(companyId, request.auth.uid, 'company.qr.reset', {});
  return { reset: true, token: qrToken };
});

exports.adminClock = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId, ['owner', 'admin']);
  const action = request.data?.action === 'out' ? 'out' : 'in';
  const employeeUid = request.auth.uid;
  const date = dayKey();
  const attendanceRef = db.doc(`companies/${companyId}/attendance/${employeeUid}_${date}`);
  const companyRef = db.doc(`companies/${companyId}`);
  let result;
  await db.runTransaction(async (tx) => {
    const [company, current] = await Promise.all([tx.get(companyRef), tx.get(attendanceRef)]);
    const now = Timestamp.now();
    if (action === 'in') {
      if (current.exists) {
        if (!current.get('checkOut')) fail('already-exists', 'You are already clocked in.');
        tx.update(attendanceRef, { checkOut: null, updatedAt: now });
        result = { action: 'CHECK_IN_AGAIN', at: now.toDate().toISOString() };
      } else {
        const settings = company.get('settings') || {};
        const [h, m] = (settings.scheduledStart || '09:00').split(':').map(Number);
        const scheduled = new Date(`${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+05:30`);
        const lateMinutes = Math.max(0, Math.floor((now.toMillis() - scheduled.getTime()) / 60000) - (settings.graceMinutes || 0));
        tx.create(attendanceRef, {
          companyId, employeeUid, attendanceDate: date, checkIn: now, checkOut: null,
          workingMinutes: 0, lateMinutes, overtimeMinutes: 0, status: lateMinutes ? 'LATE' : 'PRESENT',
          createdAt: now, updatedAt: now
        });
        result = { action: 'CHECK_IN', at: now.toDate().toISOString(), lateMinutes };
      }
    } else {
      if (!current.exists) fail('failed-precondition', 'Clock in before clocking out.');
      const start = current.get('checkIn').toMillis();
      if (now.toMillis() <= start) fail('failed-precondition', 'Clock-out must be after check-in.');
      const settings = company.get('settings') || {};
      const workingMinutes = Math.max(0, Math.floor((now.toMillis() - start) / 60000) - (settings.breakMinutes || 0));
      const overtimeMinutes = Math.max(0, workingMinutes - (settings.standardMinutes || 480));
      const status = workingMinutes < Math.floor((settings.standardMinutes || 480) / 2) ? 'HALF_DAY' : current.get('lateMinutes') > 0 ? 'LATE' : 'PRESENT';
      tx.update(attendanceRef, { checkOut: now, workingMinutes, overtimeMinutes, status, updatedAt: now });
      result = { action: 'CHECK_OUT', at: now.toDate().toISOString(), workingMinutes, overtimeMinutes };
    }
  });
  audit(companyId, employeeUid, `attendance.admin_clock_${action}`, { attendanceDate: date });
  return result;
});

exports.kioskClock = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId, ['owner', 'admin', 'coordinator', 'operator']);
  const action = request.data?.action === 'out' ? 'out' : 'in';
  const employeeUid = requiredText(request.data?.employeeUid, 'Employee');
  const targetMember = await db.doc(`companies/${companyId}/members/${employeeUid}`).get();
  if (!targetMember.exists || targetMember.get('status') !== 'active') fail('not-found', 'Selected employee is not an active workspace member.');
  const date = dayKey();
  const attendanceRef = db.doc(`companies/${companyId}/attendance/${employeeUid}_${date}`);
  const companyRef = db.doc(`companies/${companyId}`);
  let result;
  await db.runTransaction(async (tx) => {
    const [company, current] = await Promise.all([tx.get(companyRef), tx.get(attendanceRef)]);
    const now = Timestamp.now();
    if (action === 'in') {
      if (current.exists) {
        if (!current.get('checkOut')) fail('already-exists', 'Employee is already clocked in.');
        tx.update(attendanceRef, { checkOut: null, updatedAt: now, markedBy: request.auth.uid });
        result = { action: 'CHECK_IN_AGAIN', employeeUid, at: now.toDate().toISOString() };
      } else {
        const settings = company.get('settings') || {};
        const [h, m] = (settings.scheduledStart || '09:00').split(':').map(Number);
        const scheduled = new Date(`${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+05:30`);
        const lateMinutes = Math.max(0, Math.floor((now.toMillis() - scheduled.getTime()) / 60000) - (settings.graceMinutes || 0));
        tx.create(attendanceRef, {
          companyId, employeeUid, attendanceDate: date, checkIn: now, checkOut: null,
          workingMinutes: 0, lateMinutes, overtimeMinutes: 0, status: lateMinutes ? 'LATE' : 'PRESENT',
          method: 'kiosk', markedBy: request.auth.uid, createdAt: now, updatedAt: now
        });
        result = { action: 'CHECK_IN', employeeUid, at: now.toDate().toISOString(), lateMinutes };
      }
    } else {
      if (!current.exists || current.get('checkOut')) fail('failed-precondition', 'Employee has no open session to clock out.');
      const start = current.get('checkIn').toMillis();
      if (now.toMillis() <= start) fail('failed-precondition', 'Clock-out must be after check-in.');
      const settings = company.get('settings') || {};
      const workingMinutes = Math.max(0, Math.floor((now.toMillis() - start) / 60000) - (settings.breakMinutes || 0));
      const overtimeMinutes = Math.max(0, workingMinutes - (settings.standardMinutes || 480));
      const status = workingMinutes < Math.floor((settings.standardMinutes || 480) / 2) ? 'HALF_DAY' : current.get('lateMinutes') > 0 ? 'LATE' : 'PRESENT';
      tx.update(attendanceRef, { checkOut: now, workingMinutes, overtimeMinutes, status, updatedAt: now, checkedOutBy: request.auth.uid });
      result = { action: 'CHECK_OUT', employeeUid, at: now.toDate().toISOString(), workingMinutes, overtimeMinutes };
    }
  });
  audit(companyId, employeeUid, `attendance.kiosk_clock_${action}`, { attendanceDate: date, operatorUid: request.auth.uid });
  return { ...result, employeeName: targetMember.get('name') || 'Employee' };
});

exports.getAdminDashboard = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId, ['owner', 'admin', 'coordinator', 'operator']);
  const todayDate = dayKey();
  const [membersSnap, attendanceSnap, leavesSnap, compSnap] = await Promise.all([
    db.collection(`companies/${companyId}/members`).where('status', '==', 'active').get(),
    db.collection(`companies/${companyId}/attendance`).where('attendanceDate', '==', todayDate).get(),
    db.collection(`companies/${companyId}/leaveRequests`).where('status', '==', 'pending').get(),
    db.doc(`companies/${companyId}`).get(),
  ]);
  const members = membersSnap.docs.map((x) => ({ uid: x.id, ...x.data() }));
  const memberMap = Object.fromEntries(members.map((m) => [m.uid, m]));
  const today = attendanceSnap.docs.map((x) => {
    const a = x.data();
    const m = memberMap[a.employeeUid] || {};
    const isMe = a.employeeUid === request.auth.uid;
    return {
      id: x.id,
      employeeUid: a.employeeUid,
      name: isMe ? `${m.name || 'Admin'} (You)` : (m.name || 'Team member'),
      email: m.email || '',
      role: m.role || 'employee',
      isMe,
      checkIn: a.checkIn?.toDate().toISOString() || null,
      checkOut: a.checkOut?.toDate().toISOString() || null,
      workingMinutes: a.workingMinutes || 0,
      lateMinutes: a.lateMinutes || 0,
      status: a.status
    };
  });
  const myToday = today.find((r) => r.isMe) || null;
  return {
    employeeCount: members.filter((m) => m.role === 'employee').length,
    presentCount: today.length,
    workingCount: today.filter((a) => !a.checkOut).length,
    lateCount: today.filter((a) => a.lateMinutes > 0).length,
    pendingLeaveCount: leavesSnap.size,
    today,
    employees: members,
    myToday,
    qrMode: compSnap.get('settings')?.qrMode || 'static'
  };
});

exports.getEmployeeDashboard = onCall(async (request) => {
  if (!request.auth) fail('unauthenticated', 'Sign in first.');
  const companyId = requiredText(request.data?.companyId, 'Company');
  const member = await db.doc(`companies/${companyId}/members/${request.auth.uid}`).get();
  if (!member.exists || member.get('role') !== 'employee' || member.get('status') !== 'active') fail('permission-denied', 'Active employee access is required.');
  const todayKey = dayKey(); const month = todayKey.slice(0, 7);
  const payrollId = `${month}_${encodeURIComponent(request.auth.uid)}`;
  const [today, history, leaves, payrollDoc] = await Promise.all([
    db.doc(`companies/${companyId}/attendance/${request.auth.uid}_${todayKey}`).get(),
    db.collection(`companies/${companyId}/attendance`).where('employeeUid', '==', request.auth.uid).where('attendanceDate', '>=', `${month}-01`).get(),
    db.collection(`companies/${companyId}/leaveRequests`).where('employeeUid', '==', request.auth.uid).orderBy('createdAt', 'desc').limit(100).get(),
    db.doc(`companies/${companyId}/payroll/${payrollId}`).get().catch(() => null)
  ]);
  const attendance = history.docs.map((x) => ({ id: x.id, ...x.data(), checkIn: x.get('checkIn')?.toDate().toISOString() || null, checkOut: x.get('checkOut')?.toDate().toISOString() || null }));
  const current = today.exists ? { ...today.data(), checkIn: today.get('checkIn')?.toDate().toISOString() || null, checkOut: today.get('checkOut')?.toDate().toISOString() || null } : null;
  const payroll = payrollDoc && payrollDoc.exists ? { id: payrollDoc.id, ...payrollDoc.data() } : null;
  return {
    employee: { uid: request.auth.uid, name: member.get('name'), email: member.get('email'), companyId, hideSalary: Boolean(member.get('hideSalary')) },
    salaryConfig: member.get('salaryConfig') || null,
    payroll,
    today: current,
    attendance,
    totalDays: new Set(attendance.map((a) => a.attendanceDate)).size,
    totalOvertimeMinutes: attendance.reduce((sum, a) => sum + (a.overtimeMinutes || 0), 0),
    leaves: leaves.docs.map((x) => { const { createdAt, ...data } = x.data(); return { id: x.id, ...data }; })
  };
});

exports.updateCompanySettings = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const s = request.data?.settings || {};
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!time.test(s.scheduledStart || '') || !time.test(s.scheduledEnd || '') || !Number.isInteger(s.graceMinutes) || s.graceMinutes < 0 || s.graceMinutes > 120 || !Number.isInteger(s.breakMinutes) || s.breakMinutes < 0 || s.breakMinutes > 240 || !Number.isInteger(s.standardMinutes) || s.standardMinutes < 60 || s.standardMinutes > 960) fail('invalid-argument', 'Check the schedule values and try again.');
  const qrMode = ['dynamic', 'static', 'ten_minute'].includes(s.qrMode) ? s.qrMode : 'ten_minute';
  await db.doc(`companies/${companyId}`).update({
    settings: {
      scheduledStart: s.scheduledStart,
      scheduledEnd: s.scheduledEnd,
      graceMinutes: s.graceMinutes,
      breakMinutes: s.breakMinutes,
      standardMinutes: s.standardMinutes,
      qrMode
    },
    updatedAt: FieldValue.serverTimestamp()
  });
  audit(companyId, request.auth.uid, 'company.settings.updated', { settings: { ...s, qrMode } });
  return { updated: true, qrMode };
});

exports.getAttendanceReport = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const date = request.data?.date;
  const startDate = request.data?.startDate || date;
  const endDate = request.data?.endDate || date;
  if ((startDate && !validDate(startDate)) || (endDate && !validDate(endDate))) {
    fail('invalid-argument', 'Invalid report date filter.');
  }

  let q = db.collection(`companies/${companyId}/attendance`);
  if (startDate && endDate) {
    if (startDate === endDate) {
      q = q.where('attendanceDate', '==', startDate);
    } else {
      q = q.where('attendanceDate', '>=', startDate).where('attendanceDate', '<=', endDate);
    }
  } else if (date) {
    q = q.where('attendanceDate', '==', date);
  }

  const [rows, members] = await Promise.all([q.get(), db.collection(`companies/${companyId}/members`).get()]);
  const names = Object.fromEntries(members.docs.map((x) => [x.id, x.get('name')]));
  const records = rows.docs.map((x) => {
    const a = x.data();
    return {
      id: x.id,
      attendanceDate: a.attendanceDate,
      name: names[a.employeeUid] || 'Team member',
      checkIn: a.checkIn?.toDate().toISOString() || null,
      checkOut: a.checkOut?.toDate().toISOString() || null,
      workingMinutes: a.workingMinutes || 0,
      lateMinutes: a.lateMinutes || 0,
      overtimeMinutes: a.overtimeMinutes || 0,
      status: a.status
    };
  });
  records.sort((x, y) => (y.attendanceDate || '').localeCompare(x.attendanceDate || '') || (x.name || '').localeCompare(y.name || ''));
  return { records };
});

exports.checkIn = onCall(appCheckOption, async (request) => attendanceAction(request, 'in'));
exports.checkOut = onCall(appCheckOption, async (request) => attendanceAction(request, 'out'));
async function attendanceAction(request, action) {
  if (!request.auth) fail('unauthenticated', 'Sign in first.');
  const companyId = requiredText(request.data?.companyId, 'Company');
  const employeeUid = request.auth.uid;
  const token = typeof request.data?.qrToken === 'string' ? request.data.qrToken.trim() : '';
  const attendanceCodeInput = typeof request.data?.attendanceCode === 'string' ? request.data.attendanceCode.replace(/[\s-]/g, '').trim() : '';
  if (action === 'in' && !token && !attendanceCodeInput) fail('invalid-argument', 'Scan attendance QR or enter 8-digit attendance code.');

  const memberRef = db.doc(`companies/${companyId}/members/${employeeUid}`);
  const companyRef = db.doc(`companies/${companyId}`);
  const privateQrRef = db.doc(`companies/${companyId}/private/qr`);
  const date = dayKey();
  const attendanceRef = db.doc(`companies/${companyId}/attendance/${employeeUid}_${date}`);
  let result;
  await db.runTransaction(async (tx) => {
    const [member, company, current, privateQr] = await Promise.all([
      tx.get(memberRef),
      tx.get(companyRef),
      tx.get(attendanceRef),
      tx.get(privateQrRef)
    ]);
    if (!member.exists || member.get('status') !== 'active') fail('permission-denied', 'Active company membership is required.');

    if (action === 'in') {
      if (!privateQr.exists) fail('failed-precondition', 'Company attendance QR is not configured.');
      const baseToken = privateQr.get('token');
      const qrMode = company.get('settings')?.qrMode || 'static';
      const expectedToken = qrMode === 'dynamic'
        ? createHash('sha256').update(`${baseToken}:${date}`).digest('hex')
        : baseToken;
      const expectedRawCode = deriveAttendanceCode(baseToken, qrMode === 'dynamic' ? date : 'static');

      const currentSlot = tenMinuteSlot();
      const prevSlot = currentSlot - 1;
      const validCodes = [
        deriveAttendanceCode(baseToken, `slot_${currentSlot}`),
        deriveAttendanceCode(baseToken, `slot_${prevSlot}`),
        deriveAttendanceCode(baseToken, date),
        deriveAttendanceCode(baseToken, 'static')
      ];
      const validTokens = [
        createHash('sha256').update(`${baseToken}:slot_${currentSlot}`).digest('hex'),
        createHash('sha256').update(`${baseToken}:slot_${prevSlot}`).digest('hex'),
        createHash('sha256').update(`${baseToken}:${date}`).digest('hex'),
        baseToken
      ];

      if (attendanceCodeInput) {
        if (!validCodes.includes(attendanceCodeInput)) {
          fail('permission-denied', 'Invalid or expired 8-digit attendance code. Please check the current 10-minute code from your admin.');
        }
      } else if (token) {
        if (!validTokens.includes(token) && company.get('qrTokenHash') !== tokenHash(token)) {
          fail('permission-denied', 'This QR code is invalid or has expired.');
        }
      } else {
        fail('permission-denied', 'Attendance QR or 8-digit code is required to check in.');
      }
    }

    const now = Timestamp.now();
    if (action === 'in') {
      if (current.exists && !current.get('checkOut')) fail('already-exists', 'You are currently checked in. Please check out before checking in again.');
      const settings = company.get('settings') || {};
      const [h, m] = (settings.scheduledStart || '09:00').split(':').map(Number);
      const scheduled = new Date(`${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+05:30`);
      let lateMinutes = 0;
      if (!current.exists) {
        lateMinutes = Math.max(0, Math.floor((now.toMillis() - scheduled.getTime()) / 60000) - (settings.graceMinutes || 0));
      }

      const targetRef = current.exists
        ? db.doc(`companies/${companyId}/attendance/${employeeUid}_${date}_${Date.now()}`)
        : attendanceRef;

      tx.create(targetRef, {
        companyId, employeeUid, attendanceDate: date, checkIn: now, checkOut: null,
        workingMinutes: 0, lateMinutes, overtimeMinutes: 0, status: lateMinutes ? 'LATE' : 'PRESENT',
        method: attendanceCodeInput ? 'code' : 'qr',
        createdAt: now, updatedAt: now
      });
      result = { action: 'CHECK_IN', at: now.toDate().toISOString(), lateMinutes };
    } else {
      let targetRef = attendanceRef;
      let startDoc = current;
      if (!current.exists || current.get('checkOut')) {
        // Check if there is a later active session doc
        const openSessions = await db.collection(`companies/${companyId}/attendance`)
          .where('employeeUid', '==', employeeUid)
          .where('attendanceDate', '==', date)
          .where('checkOut', '==', null)
          .limit(1)
          .get();
        if (openSessions.empty) fail('failed-precondition', 'There is no open attendance session to check out.');
        startDoc = openSessions.docs[0];
        targetRef = startDoc.ref;
      }
      const start = startDoc.get('checkIn').toMillis();
      if (now.toMillis() <= start) fail('failed-precondition', 'Check-out must be after check-in.');
      const settings = company.get('settings') || {};
      const workingMinutes = Math.max(0, Math.floor((now.toMillis() - start) / 60000) - (settings.breakMinutes || 0));
      const overtimeMinutes = Math.max(0, workingMinutes - (settings.standardMinutes || 480));
      const status = workingMinutes < Math.floor((settings.standardMinutes || 480) / 2) ? 'HALF_DAY' : startDoc.get('lateMinutes') > 0 ? 'LATE' : 'PRESENT';
      tx.update(targetRef, { checkOut: now, workingMinutes, overtimeMinutes, status, updatedAt: now });
      result = { action: 'CHECK_OUT', at: now.toDate().toISOString(), workingMinutes, overtimeMinutes };
    }
  });
  audit(companyId, employeeUid, `attendance.checked_${action}`, { attendanceDate: date, method: attendanceCodeInput ? 'code' : token ? 'qr' : 'direct' });
  return result;
}

exports.correctAttendance = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const attendanceId = requiredText(request.data?.attendanceId, 'Attendance record');
  const reason = requiredText(request.data?.reason, 'Correction reason', 500);
  const checkInMs = Date.parse(request.data?.checkIn || '');
  const checkOutMs = request.data?.checkOut == null || request.data?.checkOut === '' ? null : Date.parse(request.data.checkOut);
  if (!Number.isFinite(checkInMs) || (checkOutMs != null && !Number.isFinite(checkOutMs)) || (checkOutMs != null && checkOutMs <= checkInMs)) fail('invalid-argument', 'Check the corrected times.');
  const ref = db.doc(`companies/${companyId}/attendance/${attendanceId}`); const companyRef = db.doc(`companies/${companyId}`);
  let before; let after;
  await db.runTransaction(async (tx) => {
    const [snap, company] = await Promise.all([tx.get(ref), tx.get(companyRef)]);
    if (!snap.exists) fail('not-found', 'Attendance record not found.');
    before = snap.data();
    const checkIn = Timestamp.fromMillis(checkInMs); const checkOut = checkOutMs == null ? null : Timestamp.fromMillis(checkOutMs);
    if (dayKey(checkIn.toDate()) !== before.attendanceDate || (checkOut && dayKey(checkOut.toDate()) !== before.attendanceDate)) fail('invalid-argument', 'Corrected times must stay on the recorded attendance date in Asia/Kolkata.');
    const settings = company.get('settings') || {}; const [h, m] = (settings.scheduledStart || '09:00').split(':').map(Number);
    const scheduled = new Date(`${before.attendanceDate}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+05:30`);
    const lateMinutes = Math.max(0, Math.floor((checkInMs - scheduled.getTime()) / 60000) - (settings.graceMinutes || 0));
    const workingMinutes = checkOut ? Math.max(0, Math.floor((checkOutMs - checkInMs) / 60000) - (settings.breakMinutes || 0)) : 0;
    const overtimeMinutes = Math.max(0, workingMinutes - (settings.standardMinutes || 480));
    const status = !checkOut ? 'INCOMPLETE' : workingMinutes < Math.floor((settings.standardMinutes || 480) / 2) ? 'HALF_DAY' : lateMinutes ? 'LATE' : 'PRESENT';
    after = { checkIn, checkOut, lateMinutes, workingMinutes, overtimeMinutes, status };
    tx.update(ref, { ...after, updatedAt: FieldValue.serverTimestamp(), lastCorrectionReason: reason, lastCorrectedBy: request.auth.uid });
    const correctionRef = db.collection(`companies/${companyId}/attendanceCorrections`).doc();
    tx.create(correctionRef, { companyId, attendanceId, employeeUid: before.employeeUid, previous: before, next: after, reason, correctedBy: request.auth.uid, createdAt: FieldValue.serverTimestamp() });
  });
  audit(companyId, request.auth.uid, 'attendance.corrected', { attendanceId, employeeUid: before.employeeUid, reason, previous: before, next: after });
  return { corrected: true };
});

exports.getLeaveRequests = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const rows = await db.collection(`companies/${companyId}/leaveRequests`).orderBy('createdAt', 'desc').limit(100).get();
  return { requests: rows.docs.map((x) => { const { createdAt, ...data } = x.data(); return { id: x.id, ...data }; }) };
});
exports.submitLeaveRequest = onCall(async (request) => {
  if (!request.auth) fail('unauthenticated', 'Sign in to request leave.');
  const companyId = requiredText(request.data?.companyId, 'Company');
  const member = await db.doc(`companies/${companyId}/members/${request.auth.uid}`).get();
  if (!member.exists || member.get('role') !== 'employee' || member.get('status') !== 'active') fail('permission-denied', 'Active employee access is required.');
  const { startDate, endDate, type, reason } = request.data;
  if (!validDate(startDate) || !validDate(endDate) || endDate < startDate || !['casual', 'sick', 'paid', 'unpaid', 'other'].includes(type) || typeof reason !== 'string' || reason.length > 500) fail('invalid-argument', 'Check the leave request details.');
  const duplicate = await db.collection(`companies/${companyId}/leaveRequests`).where('employeeUid', '==', request.auth.uid).where('status', 'in', ['pending', 'approved']).get();
  if (duplicate.docs.some((x) => x.get('startDate') <= endDate && x.get('endDate') >= startDate)) fail('already-exists', 'This request overlaps another pending or approved leave.');
  const ref = db.collection(`companies/${companyId}/leaveRequests`).doc();
  await ref.create({ companyId, employeeUid: request.auth.uid, employeeName: member.get('name'), type, startDate, endDate, reason, status: 'pending', createdAt: FieldValue.serverTimestamp() });
  return { requestId: ref.id };
});
exports.cancelLeaveRequest = onCall(async (request) => {
  if (!request.auth) fail('unauthenticated', 'Sign in first.');
  const companyId = requiredText(request.data?.companyId, 'Company'); const requestId = requiredText(request.data?.requestId, 'Leave request');
  const ref = db.doc(`companies/${companyId}/leaveRequests/${requestId}`);
  await db.runTransaction(async (tx) => { const [member, leave] = await Promise.all([tx.get(db.doc(`companies/${companyId}/members/${request.auth.uid}`)), tx.get(ref)]); if (!member.exists || member.get('status') !== 'active' || !leave.exists || leave.get('employeeUid') !== request.auth.uid) fail('permission-denied', 'You can only cancel your own leave request.'); if (leave.get('status') !== 'pending') fail('failed-precondition', 'Only pending leave requests can be cancelled.'); tx.update(ref, { status: 'cancelled', cancelledAt: FieldValue.serverTimestamp() }); });
  audit(companyId, request.auth.uid, 'leave.cancelled', { requestId }); return { cancelled: true };
});
exports.approveLeaveRequest = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const requestId = requiredText(request.data?.requestId, 'Request');
  const ref = db.doc(`companies/${companyId}/leaveRequests/${requestId}`);
  const note = typeof request.data?.adminNote === 'string' ? request.data.adminNote.trim().slice(0, 500) : '';

  const snap = await ref.get();
  if (!snap.exists || snap.get('status') !== 'pending') fail('failed-precondition', 'This request is no longer pending.');

  const employeeUid = snap.get('employeeUid');
  const startDate = snap.get('startDate');
  const endDate = snap.get('endDate');

  const otherApproved = await db.collection(`companies/${companyId}/leaveRequests`)
    .where('employeeUid', '==', employeeUid)
    .where('status', '==', 'approved')
    .get();

  if (otherApproved.docs.some((row) => row.id !== snap.id && row.get('startDate') <= endDate && row.get('endDate') >= startDate)) {
    fail('already-exists', 'This approval overlaps an already approved leave.');
  }

  await ref.update({
    status: 'approved',
    adminNote: note,
    reviewedBy: request.auth.uid,
    reviewedAt: FieldValue.serverTimestamp()
  });

  audit(companyId, request.auth.uid, 'leave.approved', { requestId: ref.id, adminNote: note });
  return { status: 'approved' };
});

const handleRejectLeave = async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const requestId = requiredText(request.data?.requestId, 'Request');
  const ref = db.doc(`companies/${companyId}/leaveRequests/${requestId}`);
  const note = typeof request.data?.adminNote === 'string' ? request.data.adminNote.trim().slice(0, 500) : '';

  const snap = await ref.get();
  if (!snap.exists || snap.get('status') !== 'pending') fail('failed-precondition', 'This request is no longer pending.');

  await ref.update({
    status: 'rejected',
    adminNote: note,
    reviewedBy: request.auth.uid,
    reviewedAt: FieldValue.serverTimestamp()
  });

  audit(companyId, request.auth.uid, 'leave.rejected', { requestId: ref.id, adminNote: note });
  return { status: 'rejected' };
};

exports.rejectLeaveRequest = onCall(handleRejectLeave);
exports.declineLeaveRequest = onCall(handleRejectLeave);

exports.calculatePayroll = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const month = requiredText(request.data?.month, 'Month');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) fail('invalid-argument', 'Choose a valid payroll month.');
  if (month > dayKey().slice(0, 7)) fail('failed-precondition', 'Payroll can only be calculated for the current or a previous month.');
  const [company, members, attendance, leaves, adjustments] = await Promise.all([
    db.doc(`companies/${companyId}`).get(),
    db.collection(`companies/${companyId}/members`).where('role', '==', 'employee').where('status', '==', 'active').get(),
    db.collection(`companies/${companyId}/attendance`).where('attendanceDate', '>=', `${month}-01`).where('attendanceDate', '<', `${month}-32`).get(),
    db.collection(`companies/${companyId}/leaveRequests`).where('status', '==', 'approved').get(),
    db.collection(`companies/${companyId}/salaryAdjustments`).where('month', '==', month).get(),
  ]);
  const byEmployee = (rows, uid) => rows.filter((row) => row.get('employeeUid') === uid).map((row) => row.data());
  const result = [];
  for (const memberDoc of members.docs) {
    const member = memberDoc.data();
    if (!member.salaryConfig) fail('failed-precondition', `Set a salary for ${member.name} before calculating payroll.`);
    let calculations;
    try { calculations = calculateEmployeePayroll({ salaryConfig: member.salaryConfig, attendance: byEmployee(attendance.docs, memberDoc.id), approvedLeaves: byEmployee(leaves.docs, memberDoc.id), adjustments: byEmployee(adjustments.docs, memberDoc.id), month, workingDays: company.get('settings')?.workingDays || [1, 2, 3, 4, 5, 6], standardMinutes: company.get('settings')?.standardMinutes || 480 }); }
    catch (e) { fail('failed-precondition', `${member.name}: ${e.message}`); }
    const payrollId = `${month}_${encodeURIComponent(memberDoc.id)}`;
    const ref = db.doc(`companies/${companyId}/payroll/${payrollId}`);
    const saved = await db.runTransaction(async (tx) => {
      const old = await tx.get(ref);
      if (old.exists && old.get('status') === 'paid' && !request.data?.force) return { ...old.data(), id: old.id, locked: true };
      const record = { companyId, employeeUid: memberDoc.id, employeeName: member.name, month, ...calculations, status: 'review', calculatedBy: request.auth.uid, calculatedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() };
      tx.set(ref, record); return { ...record, calculatedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), id: payrollId, locked: false };
    });
    result.push(saved);
  }
  audit(companyId, request.auth.uid, 'payroll.calculated', { month, employees: result.length });
  return { payroll: result, month, policyVersion: '2026-1' };
});

exports.getPayroll = onCall(async (request) => {
  if (!request.auth) fail('unauthenticated', 'Sign in first.');
  const companyId = requiredText(request.data?.companyId, 'Company'); const month = requiredText(request.data?.month, 'Month');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) fail('invalid-argument', 'Choose a valid month.');
  const member = await db.doc(`companies/${companyId}/members/${request.auth.uid}`).get();
  if (!member.exists || member.get('status') !== 'active') fail('permission-denied', 'You do not have access to this company.');
  const adminUser = ['owner', 'admin'].includes(member.get('role'));
  if (!adminUser) fail('permission-denied', 'Wage and salary details are confidential and only accessible to company admins.');
  const rows = await db.collection(`companies/${companyId}/payroll`).where('month', '==', month).get();
  return { payroll: rows.docs.map((x) => ({ id: x.id, ...x.data() })), admin: true };
});

exports.approvePayroll = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const payrollId = requiredText(request.data?.payrollId, 'Payroll record'); const ref = db.doc(`companies/${companyId}/payroll/${payrollId}`);
  await db.runTransaction(async (tx) => { const snap = await tx.get(ref); if (!snap.exists || snap.get('status') !== 'review') fail('failed-precondition', 'Only a payroll in review can be approved.'); tx.update(ref, { status: 'approved', approvedBy: request.auth.uid, approvedAt: FieldValue.serverTimestamp() }); });
  audit(companyId, request.auth.uid, 'payroll.approved', { payrollId }); return { approved: true };
});

exports.markPayrollPaid = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const payrollId = requiredText(request.data?.payrollId, 'Payroll record'); const ref = db.doc(`companies/${companyId}/payroll/${payrollId}`);
  const paymentReference = typeof request.data?.paymentReference === 'string' ? request.data.paymentReference.trim().slice(0, 100) : '';
  await db.runTransaction(async (tx) => { const snap = await tx.get(ref); if (!snap.exists || snap.get('status') !== 'approved') fail('failed-precondition', 'Approve payroll before marking it as paid.'); tx.update(ref, { status: 'paid', paidBy: request.auth.uid, paidAt: FieldValue.serverTimestamp(), paymentReference }); });
  audit(companyId, request.auth.uid, 'payroll.paid', { payrollId, paymentReference }); return { paid: true };
});

exports.createSalaryAdjustment = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const employeeUid = requiredText(request.data?.employeeUid, 'Employee'); const month = requiredText(request.data?.month, 'Month');
  const type = request.data?.type; const amountPaise = request.data?.amountPaise; const reason = requiredText(request.data?.reason, 'Reason', 500);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !['bonus', 'deduction', 'advance'].includes(type) || !Number.isSafeInteger(amountPaise) || amountPaise <= 0) fail('invalid-argument', 'Check the adjustment details.');
  const payrollId = `${month}_${encodeURIComponent(employeeUid)}`;
  const payrollRef = db.doc(`companies/${companyId}/payroll/${payrollId}`); const memberRef = db.doc(`companies/${companyId}/members/${employeeUid}`); const ref = db.collection(`companies/${companyId}/salaryAdjustments`).doc();
  await db.runTransaction(async (tx) => { const [payroll, member] = await Promise.all([tx.get(payrollRef), tx.get(memberRef)]); if (!member.exists || member.get('role') !== 'employee' || member.get('status') !== 'active') fail('not-found', 'Active employee not found.'); if (payroll.exists && payroll.get('status') === 'paid') fail('failed-precondition', 'That payroll is already paid. Add the adjustment to a later month.'); tx.create(ref, { companyId, employeeUid, employeeName: member.get('name'), month, type, amountPaise, reason, createdBy: request.auth.uid, createdAt: FieldValue.serverTimestamp() }); });
  audit(companyId, request.auth.uid, 'salary.adjustment.created', { adjustmentId: ref.id, employeeUid, month, type, amountPaise, reason }); return { adjustmentId: ref.id };
});

exports.exportReport = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const kind = request.data?.kind; const month = requiredText(request.data?.month, 'Month');
  if (!['attendance', 'payroll', 'leave'].includes(kind) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) fail('invalid-argument', 'Invalid report selection.');
  let rows;
  if (kind === 'payroll') {
    const snap = await db.collection(`companies/${companyId}/payroll`).where('month', '==', month).get(); rows = snap.docs.map((x) => x.data());
  } else if (kind === 'leave') {
    const [year, monthNumber] = month.split('-').map(Number); const lastDay = `${month}-${String(new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()).padStart(2, '0')}`;
    const snap = await db.collection(`companies/${companyId}/leaveRequests`).where('startDate', '<=', lastDay).limit(1000).get();
    rows = snap.docs.map((x) => x.data()).filter((x) => x.endDate >= `${month}-01`);
  } else {
    const snap = await db.collection(`companies/${companyId}/attendance`).where('attendanceDate', '>=', `${month}-01`).where('attendanceDate', '<', `${month}-32`).get();
    const members = await db.collection(`companies/${companyId}/members`).get(); const names = Object.fromEntries(members.docs.map((m) => [m.id, m.get('name')]));
    rows = snap.docs.map((x) => ({ ...x.data(), employeeName: names[x.get('employeeUid')] || 'Team member' }));
  }
  return { rows };
});

exports.getAuditLogs = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const snap = await db.collection(`companies/${companyId}/auditLogs`).orderBy('createdAt', 'desc').limit(100).get();
  return { logs: snap.docs.map((x) => { const row = x.data(); return { id: x.id, actorUid: row.actorUid, action: row.action, details: row.details, createdAt: row.createdAt?.toDate().toISOString() || null }; }) };
});

function audit(companyId, uid, action, details) { try { return db.collection(`companies/${companyId}/auditLogs`).add({ actorUid: uid, action, details, createdAt: FieldValue.serverTimestamp() }).catch((err) => console.error("Audit write error:", err)); } catch (e) { console.error("Audit queue error:", e); } }

exports.getEmployees = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const [membersSnap, invitesSnap] = await Promise.all([
    db.collection(`companies/${companyId}/members`).get(),
    db.collection(`companies/${companyId}/invitations`).where('status', '==', 'pending').get()
  ]);
  const members = membersSnap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  const pendingInvites = invitesSnap.docs.map((d) => {
    const data = d.data();
    return {
      uid: `invite_${d.id}`,
      inviteId: d.id,
      name: data.name,
      email: data.email,
      employeeCode: data.employeeCode || '',
      salaryConfig: data.salaryConfig || null,
      role: data.role || 'employee',
      status: 'pending',
      isInvite: true,
      createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : null
    };
  });
  return { employees: [...members, ...pendingInvites] };
});

exports.cancelInvitation = onCall(async (request) => {
  const { companyId } = await membership(request.auth?.uid, request.data?.companyId);
  const email = requiredText(request.data?.email, 'Email').toLowerCase();
  const inviteRef = db.doc(`companies/${companyId}/invitations/${encodeURIComponent(email)}`);
  await db.runTransaction(async (tx) => {
    const invite = await tx.get(inviteRef);
    if (!invite.exists || invite.get('status') !== 'pending') fail('not-found', 'Invitation not found or not pending.');
    const codeHash = invite.get('invitationCodeHash');
    if (codeHash) tx.delete(db.doc(`invitationCodes/${codeHash}`));
    const employeeCode = invite.get('employeeCode');
    if (employeeCode) tx.delete(db.doc(`companies/${companyId}/employeeCodes/${encodeURIComponent(employeeCode.toLowerCase())}`));
    tx.delete(inviteRef);
  });
  audit(companyId, request.auth.uid, 'invitation.cancelled', { email });
  return { cancelled: true };
});

exports.updateProfileName = onCall(async (request) => {
  if (!request.auth) fail('unauthenticated', 'Sign in first.');
  const name = requiredText(request.data?.name, 'Name');
  const companyId = request.data?.companyId;
  if (companyId) {
    const memberRef = db.doc(`companies/${companyId}/members/${request.auth.uid}`);
    const snap = await memberRef.get();
    if (snap.exists) {
      await memberRef.update({ name, updatedAt: FieldValue.serverTimestamp() });
    }
  }
  await auth.updateUser(request.auth.uid, { displayName: name });
  return { updated: true, name };
});


exports.getAdminsFromOtherCompanies = onCall(async (request) => {
  if (!request.auth) fail('unauthenticated', 'Sign in first.');
  const currentCompanyId = request.data?.companyId;
  const uid = request.auth.uid;

  const compSnap = await db.collection('companies').where('memberUids', 'array-contains', uid).get();
  const results = [];

  for (const compDoc of compSnap.docs) {
    if (compDoc.id === currentCompanyId) continue;
    const compName = compDoc.get('name') || 'Company';

    const myMemberSnap = await db.doc(`companies/${compDoc.id}/members/${uid}`).get();
    if (!myMemberSnap.exists || !['owner', 'admin'].includes(myMemberSnap.get('role'))) continue;

    const adminsSnap = await db.collection(`companies/${compDoc.id}/members`)
      .where('role', 'in', ['owner', 'admin'])
      .where('status', '==', 'active')
      .get();

    adminsSnap.docs.forEach((d) => {
      const adm = d.data();
      if (d.id !== uid && adm.email && adm.email !== request.auth.token.email) {
        results.push({
          uid: d.id,
          name: adm.name || 'Admin',
          email: adm.email,
          role: adm.role,
          companyId: compDoc.id,
          companyName: compName
        });
      }
    });
  }
  return { admins: results };
});

exports.deleteAccount = onCall(async (request) => {
  if (!request.auth) fail('unauthenticated', 'Sign in first.');
  const uid = request.auth.uid;
  const email = (request.auth.token.email || '').toLowerCase().trim();

  try {
    const compSnap = await db.collection('companies').where('memberUids', 'array-contains', uid).get();
    for (const compDoc of compSnap.docs) {
      const companyId = compDoc.id;
      const memberRef = db.doc(`companies/${companyId}/members/${uid}`);
      const memberSnap = await memberRef.get();
      const employeeCode = memberSnap.exists ? memberSnap.get('employeeCode') : null;

      await db.runTransaction(async (tx) => {
        tx.update(compDoc.ref, {
          memberUids: FieldValue.arrayRemove(uid)
        });
        tx.delete(memberRef);
        if (email) {
          tx.delete(db.doc(`companies/${companyId}/membersByEmail/${encodeURIComponent(email)}`));
        }
        if (employeeCode) {
          tx.delete(db.doc(`companies/${companyId}/employeeCodes/${encodeURIComponent(employeeCode.toLowerCase())}`));
        }
      });
    }
  } catch (err) {
    console.warn('deleteAccount membership cleanup warning:', err);
  }

  try {
    await auth.deleteUser(uid);
  } catch (authErr) {
    console.warn('deleteAccount auth.deleteUser warning:', authErr);
  }

  return { success: true };
});
