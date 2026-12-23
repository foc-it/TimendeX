import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
  writeBatch,
  arrayUnion,
  arrayRemove,
  addDoc
} from 'firebase/firestore';
import { updateProfile, deleteUser, type User } from 'firebase/auth';
import { auth, db } from './firebase.ts';
import { validateSalaryConfig, calculateEmployeePayroll } from './payroll.ts';
import { resolveMemberWorkSettings, sanitizeCustomSchedule } from './time.ts';
import type { AttendanceRecord, CompanyWorkSettings } from './types.ts';

// --- Crypto & formatting helpers ---
async function sha256Hex(str: string): Promise<string> {
  const buf = new TextEncoder().encode(str);
  const hashBuf = await crypto.subtle.digest('SHA-256', buf);
  const hashArr = Array.from(new Uint8Array(hashBuf));
  return hashArr.map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomHex(bytesCount = 16): string {
  const arr = new Uint8Array(bytesCount);
  crypto.getRandomValues(arr);
  return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function dayKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
}

function tenMinuteSlot(date = new Date()): number {
  return Math.floor(date.getTime() / (10 * 60 * 1000));
}

function toMs(val: any): number {
  if (!val) return NaN;
  if (typeof val === 'number') return val;
  if (val instanceof Date) return val.getTime();
  if (typeof val?.toMillis === 'function') return val.toMillis();
  if (typeof val?.toDate === 'function') return val.toDate().getTime();
  if (typeof val?._seconds === 'number') return val._seconds * 1000;
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  return Date.parse(String(val));
}

export function computeWorkingAndLateMinutes(
  checkInVal: AttendanceRecord['checkIn'],
  checkOutVal: AttendanceRecord['checkOut'],
  settings: CompanyWorkSettings = {}
): { workingMinutes: number; lateMinutes: number; earlyMinutes: number; overtimeMinutes: number; status: string } {
  if (!checkInVal) {
    return { workingMinutes: 0, lateMinutes: 0, earlyMinutes: 0, overtimeMinutes: 0, status: 'ABSENT' };
  }
  const inMs = toMs(checkInVal);
  if (isNaN(inMs)) {
    return { workingMinutes: 0, lateMinutes: 0, earlyMinutes: 0, overtimeMinutes: 0, status: 'ABSENT' };
  }

  const inDate = new Date(inMs);
  const [h, m] = (settings.scheduledStart || '09:00').split(':').map(Number);
  const scheduledTime = new Date(inDate);
  scheduledTime.setHours(h, m, 0, 0);

  let scheduledEndTime: Date | null = null;
  if (settings.scheduledEnd) {
    const [endH, endM] = settings.scheduledEnd.split(':').map(Number);
    scheduledEndTime = new Date(inDate);
    scheduledEndTime.setHours(endH, endM, 0, 0);
  }

  const isCheckedInAfterSchedule = Boolean(scheduledEndTime && inMs >= scheduledEndTime.getTime());
  const grace = Number(settings.graceMinutes) || 0;

  let lateMinutes = 0;
  let earlyMinutes = 0;
  if (!isCheckedInAfterSchedule) {
    lateMinutes = Math.max(0, Math.floor((inMs - scheduledTime.getTime()) / 60000) - grace);
    earlyMinutes = inMs < scheduledTime.getTime() ? Math.max(0, Math.floor((scheduledTime.getTime() - inMs) / 60000)) : 0;
  }

  if (!checkOutVal) {
    return {
      workingMinutes: 0,
      lateMinutes,
      earlyMinutes,
      overtimeMinutes: 0,
      status: isCheckedInAfterSchedule ? 'PRESENT' : (lateMinutes > 0 ? 'LATE' : 'PRESENT')
    };
  }

  let outMs = toMs(checkOutVal);
  if (isNaN(outMs)) {
    return {
      workingMinutes: 0,
      lateMinutes,
      earlyMinutes,
      overtimeMinutes: 0,
      status: isCheckedInAfterSchedule ? 'PRESENT' : (lateMinutes > 0 ? 'LATE' : 'PRESENT')
    };
  }

  // Auto-correct AM/PM rollover: e.g. checked in 9:00 AM, entered checkOut 6:00 (interpreted as 6:00 AM)
  if (outMs < inMs) {
    if (outMs + 12 * 3600 * 1000 > inMs) {
      outMs += 12 * 3600 * 1000;
    } else {
      outMs += 24 * 3600 * 1000;
    }
  }

  const rawMinutes = Math.max(0, Math.floor((outMs - inMs) / 60000));
  // Calculate worked duration directly from check-in to check-out
  const workingMinutes = rawMinutes;

  const standardMinutes = Number(settings.standardMinutes) || 480;
  
  // Overtime:
  // If checked in AFTER working schedule ended, calculate overtime directly from check-in time!
  let overtimeByShiftEnd = 0;
  if (scheduledEndTime) {
    if (isCheckedInAfterSchedule) {
      // Checked in after scheduledEnd -> overtime starts counting from checkIn time!
      overtimeByShiftEnd = workingMinutes;
    } else {
      // Checked in during or before shift -> overtime is time stayed AFTER scheduledEnd
      overtimeByShiftEnd = Math.max(0, Math.floor((outMs - scheduledEndTime.getTime()) / 60000));
    }
  }
  const overtimeByHours = Math.max(0, (workingMinutes - earlyMinutes) - standardMinutes);
  let overtimeMinutes = Math.max(overtimeByHours, overtimeByShiftEnd);
  if (overtimeMinutes > workingMinutes) {
    overtimeMinutes = workingMinutes;
  }

  // Determine status
  let status = 'PRESENT';
  if (isCheckedInAfterSchedule) {
    status = 'PRESENT';
  } else {
    const isCoveringSchedule = (rawMinutes + grace >= standardMinutes) || (workingMinutes + grace >= Math.floor(standardMinutes * 0.7));
    if (isCoveringSchedule || workingMinutes >= Math.floor(standardMinutes / 2)) {
      status = lateMinutes > 0 ? 'LATE' : 'PRESENT';
    } else {
      status = 'HALF_DAY';
    }
  }

  return {
    workingMinutes,
    lateMinutes,
    earlyMinutes,
    overtimeMinutes,
    status
  };
}

async function deriveAttendanceCode(token: string, salt = ''): Promise<string> {
  const hash = await sha256Hex(`${token}:${salt}`);
  const num = parseInt(hash.slice(0, 8), 16) % 100000000;
  return String(num).padStart(8, '0');
}

function normalizeInvitationCode(value: unknown): string {
  const code = typeof value === 'string' ? value.replace(/[\s-]/g, '').toUpperCase() : '';
  if (!/^[A-F0-9]{16}$/.test(code)) throw new Error('Enter the 16-character invitation code from your company.');
  return code;
}

function normalizeEmployeeName(value: unknown): string {
  return typeof value === 'string'
    ? value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US')
    : '';
}

function validDate(value: string | undefined): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

function requireValidCompanyId(companyId: unknown): string {
  if (typeof companyId !== 'string' || !companyId.trim() || companyId.includes('/')) {
    throw new Error('Valid company ID is required.');
  }
  return companyId.trim();
}

async function requireCompanyRole(
  companyId: unknown,
  user: User | null,
  allowedRoles: string[] = ['owner', 'admin']
): Promise<{ companyId: string; compSnap: any; member: any; role: string }> {
  if (!user) throw new Error('Sign in first.');
  const cid = requireValidCompanyId(companyId);
  const [compSnap, memberSnap] = await Promise.all([
    getDoc(doc(db, `companies/${cid}`)),
    getDoc(doc(db, `companies/${cid}/members/${user.uid}`))
  ]);
  if (!compSnap.exists()) throw new Error('Company not found.');
  const isOwnerFallback = compSnap.data()?.ownerUid === user.uid;
  const member = memberSnap.exists() ? memberSnap.data() : null;
  const effectiveRole = member ? member.role : (isOwnerFallback ? 'owner' : '');
  const isActive = member ? member.status === 'active' : isOwnerFallback;
  if (!isActive || !allowedRoles.includes(effectiveRole)) {
    throw new Error('Permission denied: you do not have access to perform this action.');
  }
  return { companyId: cid, compSnap, member: member || { uid: user.uid, role: 'owner', status: 'active' }, role: effectiveRole };
}

async function logAudit(companyId, uid, action, details) {
  try {
    await addDoc(collection(db, `companies/${companyId}/auditLogs`), {
      actorUid: uid,
      action,
      details: details || {},
      createdAt: serverTimestamp()
    });
  } catch (err) {
    console.warn('Audit log write error:', err);
  }
}

async function clockMemberAttendance({ companyId, employeeUid, action, method = 'admin', markedByUid = null }: { companyId: string; employeeUid: string; action: string; method?: string; markedByUid?: string | null }) {
  const date = dayKey();
  const attCol = collection(db, `companies/${companyId}/attendance`);
  const todayQuery = query(attCol, where('employeeUid', '==', employeeUid), where('attendanceDate', '==', date));
  const [companySnap, memberSnap, todaySnap] = await Promise.all([
    getDoc(doc(db, `companies/${companyId}`)),
    getDoc(doc(db, `companies/${companyId}/members/${employeeUid}`)),
    getDocs(todayQuery)
  ]);
  const settings = resolveMemberWorkSettings(
    companySnap.data()?.settings,
    memberSnap.exists() ? (memberSnap.data() as any) : null
  );
  const now = Timestamp.now();

  if (action === 'in') {
    const activeDoc = todaySnap.docs.find((d) => !d.data().checkOut);
    if (activeDoc) throw new Error('Employee is currently clocked in. Please clock out before clocking in again.');

    const [h, m] = (settings.scheduledStart || '09:00').split(':').map(Number);
    const scheduled = new Date(`${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+05:30`);
    let scheduledEndTime = null;
    if (settings.scheduledEnd) {
      const [endH, endM] = settings.scheduledEnd.split(':').map(Number);
      scheduledEndTime = new Date(`${date}T${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}:00+05:30`);
    }
    const isCheckedInAfterSchedule = Boolean(scheduledEndTime && now.toMillis() >= scheduledEndTime.getTime());
    const grace = Number(settings.graceMinutes) || 0;
    let lateMinutes = 0;
    if (!isCheckedInAfterSchedule && todaySnap.empty) {
      lateMinutes = Math.max(0, Math.floor((now.toMillis() - scheduled.getTime()) / 60000) - grace);
    }

    const docId = todaySnap.empty
      ? `${employeeUid}_${date}`
      : `${employeeUid}_${date}_${todaySnap.size + 1}_${Date.now()}`;
    const targetRef = doc(db, `companies/${companyId}/attendance/${docId}`);

    const payload: Record<string, any> = {
      companyId,
      employeeUid,
      attendanceDate: date,
      sessionIndex: todaySnap.size + 1,
      checkIn: now,
      checkOut: null,
      workingMinutes: 0,
      lateMinutes,
      earlyMinutes: 0,
      overtimeMinutes: 0,
      status: isCheckedInAfterSchedule ? 'PRESENT' : (lateMinutes ? 'LATE' : 'PRESENT'),
      method,
      createdAt: now,
      updatedAt: now
    };
    if (markedByUid && markedByUid !== employeeUid) payload.markedBy = markedByUid;

    await setDoc(targetRef, payload);
    return { action: 'CHECK_IN', employeeUid, at: now.toDate().toISOString(), lateMinutes };
  }

  const activeDoc = todaySnap.docs.find((d) => !d.data().checkOut);
  if (!activeDoc) throw new Error('Employee has no open attendance session to clock out.');
  const start = activeDoc.data().checkIn;
  const calc = computeWorkingAndLateMinutes(start, now, settings);
  const updates: Record<string, any> = {
    checkOut: now,
    workingMinutes: calc.workingMinutes,
    earlyMinutes: calc.earlyMinutes,
    overtimeMinutes: calc.overtimeMinutes,
    status: calc.status,
    updatedAt: now
  };
  if (markedByUid && markedByUid !== employeeUid) updates.checkedOutBy = markedByUid;
  await updateDoc(activeDoc.ref, updates);
  return {
    action: 'CHECK_OUT',
    employeeUid,
    at: now.toDate().toISOString(),
    workingMinutes: calc.workingMinutes,
    earlyMinutes: calc.earlyMinutes,
    overtimeMinutes: calc.overtimeMinutes
  };
}

// --- Main Client Firestore Dispatcher ---
export async function handleClientFirestoreCall(name: string, data: Record<string, any> = {}): Promise<any> {
  if (!auth || !db) throw new Error('Firebase is not initialized.');
  const user = auth.currentUser;

  switch (name) {
    case 'createCompany': {
      if (!user) throw new Error('Sign in to create a company.');
      const compName = (data.name || '').trim();
      if (!compName) throw new Error('Company name is required.');
      if (compName.length > 80) throw new Error('Company name is too long.');
      const ownerName = (data.ownerName || '').trim() || user.displayName || 'Owner';

      const compRef = doc(collection(db, 'companies'));
      const qrToken = randomHex(32);
      const qrTokenHash = await sha256Hex(qrToken);

      const batch = writeBatch(db);
      batch.set(compRef, {
        name: compName,
        ownerUid: user.uid,
        memberUids: [user.uid],
        createdAt: serverTimestamp(),
        timezone: 'Asia/Kolkata',
        settings: {
          scheduledStart: '09:00',
          scheduledEnd: '18:00',
          graceMinutes: 10,
          breakMinutes: 60,
          standardMinutes: 480,
          workingDays: [1, 2, 3, 4, 5, 6],
          qrMode: 'ten_minute'
        },
        qrTokenHash
      });

      batch.set(doc(db, `companies/${compRef.id}/private/qr`), {
        token: qrToken,
        createdAt: serverTimestamp()
      });

      batch.set(doc(db, `companies/${compRef.id}/members/${user.uid}`), {
        uid: user.uid,
        name: ownerName,
        email: user.email || '',
        role: 'owner',
        status: 'active',
        createdAt: serverTimestamp()
      });

      await batch.commit();
      return { companyId: compRef.id };
    }

    case 'inviteEmployee': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const name = (data.name || '').trim();
      if (!name || name.length > 120) throw new Error('Employee name is required.');
      const email = (data.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
      const employeeCode = typeof data.employeeCode === 'string' ? data.employeeCode.trim().slice(0, 30) : '';
      if (employeeCode && !/^[A-Za-z0-9_-]+$/.test(employeeCode)) throw new Error('Employee ID can only use letters, numbers, hyphens and underscores.');

      let salaryConfig = null;
      if (data.salaryConfig) {
        salaryConfig = validateSalaryConfig(data.salaryConfig);
      }

      const inviteRole = ['admin', 'coordinator', 'operator'].includes(data.role) ? data.role : 'employee';
      const customSchedule = inviteRole === 'employee' ? sanitizeCustomSchedule(data.customSchedule) : null;
      const invitationCode = randomHex(8).toUpperCase();
      const invitationCodeHash = await sha256Hex(invitationCode);
      const expiresAt = Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000);

      const batch = writeBatch(db);
      const inviteRef = doc(db, `companies/${companyId}/invitations/${encodeURIComponent(email)}`);
      batch.set(inviteRef, {
        companyId,
        name,
        email,
        role: inviteRole,
        employeeCode,
        salaryConfig,
        customSchedule,
        invitedBy: user.uid,
        invitationCodeHash,
        status: 'pending',
        createdAt: serverTimestamp(),
        expiresAt
      });

      const invitationCodeRef = doc(db, `invitationCodes/${invitationCodeHash}`);
      batch.set(invitationCodeRef, {
        companyId,
        inviteId: encodeURIComponent(email),
        email,
        name,
        expiresAt,
        createdAt: serverTimestamp()
      });

      if (employeeCode) {
        const employeeCodeRef = doc(db, `companies/${companyId}/employeeCodes/${encodeURIComponent(employeeCode.toLowerCase())}`);
        batch.set(employeeCodeRef, { email, expiresAt });
      }

      await batch.commit();
      logAudit(companyId, user.uid, 'employee.invited', { email, employeeCode });

      const displayCode = invitationCode.match(/.{1,4}/g).join('-');
      return { invited: true, email, invitationCode: displayCode, emailSent: false };
    }

    case 'validateInvitationCode': {
      const invitationCode = normalizeInvitationCode(data.invitationCode);
      const hash = await sha256Hex(invitationCode);
      const codeRef = doc(db, `invitationCodes/${hash}`);
      const codeSnap = await getDoc(codeRef);
      if (!codeSnap.exists()) {
        throw new Error('This invitation code is invalid, expired, or already used. Ask your admin for a new code.');
      }
      const codeData = codeSnap.data();
      if (codeData.expiresAt?.toMillis && codeData.expiresAt.toMillis() <= Date.now()) {
        throw new Error('This invitation code has expired. Ask your admin for a new code.');
      }
      const emailInput = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
      if (emailInput && codeData.email && emailInput !== String(codeData.email).toLowerCase()) {
        throw new Error('This invitation only works with the email address your admin invited.');
      }
      return { valid: true };
    }

    case 'joinCompany': {
      if (!user) throw new Error('Sign in with the invited email first.');
      const invitationCode = normalizeInvitationCode(data.invitationCode);
      const employeeName = (data.name || '').trim();
      if (!employeeName) throw new Error('Your name is required.');
      const normalizedEmail = (user.email || '').toLowerCase();
      const hash = await sha256Hex(invitationCode);

      const codeRef = doc(db, `invitationCodes/${hash}`);
      const codeSnap = await getDoc(codeRef);
      if (!codeSnap.exists()) {
        throw new Error('This invitation code is invalid or expired. Ask your company admin for a new invitation.');
      }
      const codeData = codeSnap.data();
      if (codeData.expiresAt?.toMillis && codeData.expiresAt.toMillis() <= Date.now()) {
        throw new Error('This invitation code has expired. Ask your company admin for a new invitation.');
      }
      const { companyId, inviteId } = codeData;

      const inviteRef = doc(db, `companies/${companyId}/invitations/${inviteId}`);
      const memberRef = doc(db, `companies/${companyId}/members/${user.uid}`);
      const [inviteSnap, existingMemberSnap] = await Promise.all([getDoc(inviteRef), getDoc(memberRef)]);
      if (!inviteSnap.exists() || inviteSnap.data().status !== 'pending') {
        throw new Error('This invitation is no longer pending or has been accepted.');
      }
      if (existingMemberSnap.exists()) {
        throw new Error('This account is already a member of the company.');
      }
      const invite = inviteSnap.data();
      if (invite.expiresAt?.toMillis && invite.expiresAt.toMillis() <= Date.now()) {
        throw new Error('This invitation code has expired. Ask your company admin for a new invitation.');
      }
      if (invite.email.toLowerCase() !== normalizedEmail) {
        throw new Error('This invitation was sent to a different email address.');
      }
      if (normalizeEmployeeName(employeeName) !== normalizeEmployeeName(invite.name)) {
        throw new Error('Your name must match the name entered by the company admin.');
      }

      const joinedRole = ['admin', 'coordinator', 'operator'].includes(invite.role) ? invite.role : 'employee';
      const batch = writeBatch(db);
      batch.set(memberRef, {
        uid: user.uid,
        name: invite.name,
        email: normalizedEmail,
        employeeCode: invite.employeeCode || '',
        salaryConfig: invite.salaryConfig || null,
        customSchedule: invite.customSchedule || null,
        role: joinedRole,
        status: 'active',
        createdAt: serverTimestamp()
      });

      const emailRef = doc(db, `companies/${companyId}/membersByEmail/${encodeURIComponent(normalizedEmail)}`);
      batch.set(emailRef, { uid: user.uid });

      if (invite.employeeCode) {
        const empCodeRef = doc(db, `companies/${companyId}/employeeCodes/${encodeURIComponent(invite.employeeCode.toLowerCase())}`);
        batch.set(empCodeRef, { employeeUid: user.uid }, { merge: true });
      }

      batch.update(inviteRef, { status: 'accepted', acceptedAt: serverTimestamp() });
      batch.delete(codeRef);
      batch.update(doc(db, `companies/${companyId}`), { memberUids: arrayUnion(user.uid) });

      await batch.commit();
      logAudit(companyId, user.uid, 'employee.joined', { employeeCode: invite.employeeCode });
      return { companyId, name: invite.name };
    }

    case 'updateEmployee': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const employeeUid = requireValidCompanyId(data.employeeUid);
      const name = (data.name || '').trim();
      if (!name || name.length > 120) throw new Error('Employee name is required.');
      const employeeCode = typeof data.employeeCode === 'string' ? data.employeeCode.trim().slice(0, 30) : '';
      if (employeeCode && !/^[A-Za-z0-9_-]+$/.test(employeeCode)) throw new Error('Employee ID can only use letters, numbers, hyphens and underscores.');
      let salaryConfig = null;
      if (data.salaryConfig) {
        salaryConfig = validateSalaryConfig(data.salaryConfig);
      }

      const memberRef = doc(db, `companies/${companyId}/members/${employeeUid}`);
      const prevSnap = await getDoc(memberRef);
      if (!prevSnap.exists()) throw new Error('Employee not found.');
      if (prevSnap.data().role === 'owner' && employeeUid !== user.uid) {
        throw new Error('Workspace owner account cannot be modified by another admin.');
      }
      const role = prevSnap.data().role === 'owner'
        ? 'owner'
        : (['admin', 'coordinator', 'operator', 'employee'].includes(data.role) ? data.role : 'employee');
      const customSchedule = role === 'coordinator' ? null : sanitizeCustomSchedule(data.customSchedule);

      await updateDoc(memberRef, {
        name,
        role,
        employeeCode,
        salaryConfig,
        customSchedule,
        updatedAt: serverTimestamp()
      });

      if (employeeCode) {
        const empCodeRef = doc(db, `companies/${companyId}/employeeCodes/${encodeURIComponent(employeeCode.toLowerCase())}`);
        await setDoc(empCodeRef, { employeeUid }, { merge: true });
      }
      logAudit(companyId, user.uid, 'employee.updated', { employeeUid, name, employeeCode });
      return { updated: true };
    }

    case 'deactivateEmployee': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const employeeUid = requireValidCompanyId(data.employeeUid);
      if (employeeUid === user.uid) throw new Error('You cannot deactivate your own account.');
      const targetSnap = await getDoc(doc(db, `companies/${companyId}/members/${employeeUid}`));
      if (!targetSnap.exists() || targetSnap.data().role === 'owner') {
        throw new Error('Cannot deactivate this member.');
      }

      const batch = writeBatch(db);
      batch.update(doc(db, `companies/${companyId}/members/${employeeUid}`), {
        status: 'inactive',
        deactivatedAt: serverTimestamp(),
        deactivatedBy: user.uid
      });
      batch.update(doc(db, `companies/${companyId}`), {
        memberUids: arrayRemove(employeeUid)
      });
      await batch.commit();
      logAudit(companyId, user.uid, 'employee.deactivated', { employeeUid });
      return { deactivated: true };
    }

    case 'reactivateEmployee': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const employeeUid = requireValidCompanyId(data.employeeUid);

      const batch = writeBatch(db);
      batch.update(doc(db, `companies/${companyId}/members/${employeeUid}`), {
        status: 'active',
        reactivatedAt: serverTimestamp(),
        reactivatedBy: user.uid
      });
      batch.update(doc(db, `companies/${companyId}`), {
        memberUids: arrayUnion(employeeUid)
      });
      await batch.commit();
      logAudit(companyId, user.uid, 'employee.reactivated', { employeeUid });
      return { reactivated: true };
    }

    case 'deleteEmployee': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const employeeUid = requireValidCompanyId(data.employeeUid);
      if (employeeUid === user.uid) throw new Error('You cannot delete your own account.');

      const memberRef = doc(db, `companies/${companyId}/members/${employeeUid}`);
      const mSnap = await getDoc(memberRef);
      const mData = mSnap.exists() ? mSnap.data() : null;
      if (mData?.role === 'owner') throw new Error('Workspace owner cannot be deleted.');

      const batch = writeBatch(db);
      batch.delete(memberRef);
      batch.update(doc(db, `companies/${companyId}`), {
        memberUids: arrayRemove(employeeUid)
      });
      if (mData?.employeeCode) {
        batch.delete(doc(db, `companies/${companyId}/employeeCodes/${encodeURIComponent(mData.employeeCode.toLowerCase())}`));
      }
      await batch.commit();
      logAudit(companyId, user.uid, 'employee.deleted', { employeeUid, name: mData?.name, email: mData?.email });
      return { deleted: true };
    }

    case 'toggleHideEmployeeSalary': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const employeeUid = requireValidCompanyId(data.employeeUid);
      const hide = data.hide;
      await updateDoc(doc(db, `companies/${companyId}/members/${employeeUid}`), {
        hideSalary: Boolean(hide),
        updatedAt: serverTimestamp()
      });
      return { employeeUid, hideSalary: Boolean(hide) };
    }

    case 'generateCompanyQr': {
      const { companyId, compSnap } = await requireCompanyRole(data.companyId, user, ['owner', 'admin', 'coordinator', 'operator']);
      let qrSnap = await getDoc(doc(db, `companies/${companyId}/private/qr`));

      let baseToken = qrSnap.exists() ? qrSnap.data().token : null;
      if (!baseToken) {
        baseToken = randomHex(32);
        await setDoc(doc(db, `companies/${companyId}/private/qr`), {
          token: baseToken,
          createdAt: serverTimestamp()
        });
        await updateDoc(doc(db, `companies/${companyId}`), {
          qrTokenHash: await sha256Hex(baseToken)
        });
      }

      const qrMode = compSnap.data()?.settings?.qrMode || 'ten_minute';
      const today = dayKey();
      const currentSlot = tenMinuteSlot();
      const slotRemainingMs = ((currentSlot + 1) * 10 * 60 * 1000) - Date.now();

      let token = baseToken;
      let rawCode = '';

      if (qrMode === 'ten_minute') {
        token = await sha256Hex(`${baseToken}:slot_${currentSlot}`);
        rawCode = await deriveAttendanceCode(baseToken, `slot_${currentSlot}`);
      } else if (qrMode === 'dynamic') {
        token = await sha256Hex(`${baseToken}:${today}`);
        rawCode = await deriveAttendanceCode(baseToken, today);
      } else {
        token = baseToken;
        rawCode = await deriveAttendanceCode(baseToken, 'static');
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
    }

    case 'resetCompanyQr': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin', 'coordinator', 'operator']);
      const qrToken = randomHex(32);
      const batch = writeBatch(db);
      batch.update(doc(db, `companies/${companyId}`), {
        qrTokenHash: await sha256Hex(qrToken),
        updatedAt: serverTimestamp()
      });
      batch.set(doc(db, `companies/${companyId}/private/qr`), {
        token: qrToken,
        updatedAt: serverTimestamp()
      });
      await batch.commit();
      logAudit(companyId, user.uid, 'company.qr.reset', {});
      return { reset: true, token: qrToken };
    }

    case 'adminClock': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const action = data.action === 'out' ? 'out' : 'in';
      const employeeUid = user.uid;
      const result = await clockMemberAttendance({ companyId, employeeUid, action, method: 'admin' });
      logAudit(companyId, employeeUid, `attendance.admin_clock_${action}`, { attendanceDate: dayKey() });
      return result;
    }

    case 'kioskClock': {
      if (!user) throw new Error('Sign in first.');
      const { companyId, employeeUid } = data;
      if (!companyId || !employeeUid) throw new Error('Company and employee are required.');
      const action = data.action === 'out' ? 'out' : 'in';

      const [callerSnap, targetSnap, compSnap] = await Promise.all([
        getDoc(doc(db, `companies/${companyId}/members/${user.uid}`)),
        getDoc(doc(db, `companies/${companyId}/members/${employeeUid}`)),
        getDoc(doc(db, `companies/${companyId}`))
      ]);
      const callerRole = callerSnap.exists() ? callerSnap.data().role : (compSnap.data()?.ownerUid === user.uid ? 'owner' : '');
      const callerActive = callerSnap.exists() ? callerSnap.data().status === 'active' : compSnap.data()?.ownerUid === user.uid;
      if (!callerActive || !['coordinator', 'operator', 'admin', 'owner'].includes(callerRole)) {
        throw new Error('Only authorized kiosk operators can record direct kiosk attendance.');
      }
      if (!targetSnap.exists() || targetSnap.data().status !== 'active') {
        throw new Error('Selected employee is not an active workspace member.');
      }

      const result = await clockMemberAttendance({
        companyId,
        employeeUid,
        action,
        method: 'kiosk',
        markedByUid: user.uid
      });
      logAudit(companyId, employeeUid, `attendance.kiosk_clock_${action}`, { attendanceDate: dayKey(), operatorUid: user.uid });
      return { ...result, employeeName: targetSnap.data().name || 'Employee' };
    }

    case 'getAdminDashboard': {
      const { companyId, compSnap, role: callerRole } = await requireCompanyRole(
        data.companyId,
        user,
        ['owner', 'admin', 'coordinator', 'operator']
      );
      const isKioskRole = ['coordinator', 'operator'].includes(callerRole);
      const todayDate = dayKey();

      const [membersSnap, attendanceSnap, leavesSnap] = await Promise.all([
        getDocs(query(collection(db, `companies/${companyId}/members`), where('status', '==', 'active'))),
        getDocs(query(collection(db, `companies/${companyId}/attendance`), where('attendanceDate', '==', todayDate))),
        isKioskRole
          ? Promise.resolve({ size: 0 })
          : getDocs(query(collection(db, `companies/${companyId}/leaveRequests`), where('status', '==', 'pending')))
      ]);

      const rawMembers: Array<Record<string, any>> = membersSnap.docs.map((x) => ({ uid: x.id, ...(x.data() as Record<string, any>) }));
      const members: Array<Record<string, any>> = isKioskRole
        ? rawMembers.map((m) => ({
            uid: m.uid,
            name: m.name,
            email: m.email || '',
            role: m.role,
            status: m.status,
            employeeCode: m.employeeCode || '',
            customSchedule: m.customSchedule || null
          }))
        : rawMembers;
      const memberMap: Record<string, Record<string, any>> = Object.fromEntries(members.map((m) => [m.uid, m]));
      const settings = compSnap.data()?.settings || {};

      const today = attendanceSnap.docs.map((x) => {
        const a = x.data();
        const m = memberMap[a.employeeUid] || {};
        const isMe = a.employeeUid === user.uid;
        let workingMinutes = Number(a.workingMinutes) || 0;
        let lateMinutes = Number(a.lateMinutes) || 0;
        let earlyMinutes = Number(a.earlyMinutes) || 0;
        let overtimeMinutes = Number(a.overtimeMinutes) || 0;
        let status = a.status;

        if (a.checkIn && a.checkOut) {
          const calc = computeWorkingAndLateMinutes(a.checkIn, a.checkOut, resolveMemberWorkSettings(settings, m as any));
          workingMinutes = calc.workingMinutes;
          lateMinutes = calc.lateMinutes;
          earlyMinutes = calc.earlyMinutes;
          overtimeMinutes = calc.overtimeMinutes;
          status = calc.status;
        }

        return {
          id: x.id,
          employeeUid: a.employeeUid,
          name: isMe ? `${m.name || 'Admin'} (You)` : (m.name || 'Team member'),
          email: m.email || '',
          role: m.role || 'employee',
          isMe,
          checkIn: a.checkIn?.toDate ? a.checkIn.toDate().toISOString() : (typeof a.checkIn === 'string' ? a.checkIn : null),
          checkOut: a.checkOut?.toDate ? a.checkOut.toDate().toISOString() : (typeof a.checkOut === 'string' ? a.checkOut : null),
          workingMinutes,
          lateMinutes,
          earlyMinutes,
          overtimeMinutes,
          status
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
        qrMode: compSnap.data()?.settings?.qrMode || 'static'
      };
    }

    case 'getEmployeeDashboard': {
      const { companyId, member } = await requireCompanyRole(
        data.companyId,
        user,
        ['employee', 'owner', 'admin', 'coordinator', 'operator']
      );

      const todayKey = dayKey();
      const month = todayKey.slice(0, 7);

      const [historySnap, leavesSnap] = await Promise.all([
        getDocs(query(collection(db, `companies/${companyId}/attendance`), where('employeeUid', '==', user.uid), where('attendanceDate', '>=', `${month}-01`))),
        getDocs(query(collection(db, `companies/${companyId}/leaveRequests`), where('employeeUid', '==', user.uid), orderBy('createdAt', 'desc'), limit(100)))
      ]);

      const attendance: Array<Record<string, any>> = historySnap.docs.map((x) => {
        const d = x.data() as Record<string, any>;
        return {
          id: x.id,
          ...d,
          checkIn: d.checkIn?.toDate ? d.checkIn.toDate().toISOString() : (typeof d.checkIn === 'string' ? d.checkIn : null),
          checkOut: d.checkOut?.toDate ? d.checkOut.toDate().toISOString() : (typeof d.checkOut === 'string' ? d.checkOut : null)
        };
      });

      // Sort all attendance records newest first
      attendance.sort((a, b) => (b.attendanceDate || '').localeCompare(a.attendanceDate || '') || (b.checkIn || '').localeCompare(a.checkIn || ''));

      // Filter all sessions for today
      const todaySessions = attendance.filter((a) => a.attendanceDate === todayKey);
      todaySessions.sort((a, b) => (a.checkIn || '').localeCompare(b.checkIn || ''));

      // Active session is one without checkOut
      const activeSession = todaySessions.find((a) => !a.checkOut) || null;
      // Latest completed session if all are checked out
      const latestSession = todaySessions.length ? todaySessions[todaySessions.length - 1] : null;
      const current = activeSession || latestSession;

      // Fetch stored payroll record or calculate current estimated payroll so it is visible to employee
      let payroll = null;
      try {
        const payrollDoc = await getDoc(doc(db, `companies/${companyId}/payroll/${month}_${encodeURIComponent(user.uid)}`));
        if (payrollDoc.exists()) {
          payroll = { id: payrollDoc.id, ...payrollDoc.data() };
        } else {
          const recentSnap = await getDocs(query(collection(db, `companies/${companyId}/payroll`), where('employeeUid', '==', user.uid), limit(1)));
          if (!recentSnap.empty) {
            payroll = { id: recentSnap.docs[0].id, ...recentSnap.docs[0].data() };
          }
        }
      } catch (err) {
        console.warn('Could not fetch payroll doc for employee:', err);
      }

      if (!payroll && member.salaryConfig && member.salaryConfig.type !== 'none') {
        try {
          const compSnap = await getDoc(doc(db, `companies/${companyId}`));
          const settings = compSnap.data()?.settings || {};
          const calculations = calculateEmployeePayroll({
            salaryConfig: member.salaryConfig,
            attendance,
            approvedLeaves: leavesSnap.docs.map((x) => x.data() as any).filter((l) => l.status === 'approved'),
            adjustments: [],
            month,
            workingDays: settings.workingDays || [1, 2, 3, 4, 5, 6],
            standardMinutes: settings.standardMinutes || 480
          });
          payroll = {
            id: `est_${month}_${user.uid}`,
            companyId,
            employeeUid: user.uid,
            employeeName: member.name,
            month,
            ...calculations,
            status: 'estimated'
          };
        } catch (e) {}
      }

      return {
        employee: { uid: user.uid, name: member.name, email: member.email, companyId, hideSalary: Boolean(member.hideSalary) },
        salaryConfig: member.salaryConfig || null,
        payroll,
        today: current,
        todaySessions,
        attendance,
        totalDays: new Set(attendance.map((a) => a.attendanceDate)).size,
        totalOvertimeMinutes: attendance.reduce((sum, a) => sum + (a.overtimeMinutes || 0), 0),
        leaves: leavesSnap.docs.map((x) => {
          const { createdAt, ...d } = x.data();
          return { id: x.id, ...d };
        })
      };
    }

    case 'updateCompanySettings': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const s = data.settings || {};
      const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/;
      const scheduledStart = timeRe.test(s.scheduledStart || '') ? s.scheduledStart : '09:00';
      const scheduledEnd = timeRe.test(s.scheduledEnd || '') ? s.scheduledEnd : '18:00';
      const graceMinutes = Math.min(120, Math.max(0, Number.isFinite(Number(s.graceMinutes)) ? Math.round(Number(s.graceMinutes)) : 10));
      const breakMinutes = Math.min(240, Math.max(0, Number.isFinite(Number(s.breakMinutes)) ? Math.round(Number(s.breakMinutes)) : 60));
      const qrMode = ['dynamic', 'static', 'ten_minute'].includes(s.qrMode) ? s.qrMode : 'ten_minute';
      let rawStandard = Number(s.standardMinutes ?? s.standardHours) || 480;
      if (rawStandard <= 24) {
        rawStandard = Math.round(rawStandard * 60);
      }
      rawStandard = Math.min(960, Math.max(60, Math.round(rawStandard)));

      await updateDoc(doc(db, `companies/${companyId}`), {
        settings: {
          scheduledStart,
          scheduledEnd,
          graceMinutes,
          breakMinutes,
          standardMinutes: rawStandard,
          qrMode
        },
        updatedAt: serverTimestamp()
      });
      logAudit(companyId, user.uid, 'company.settings.updated', { settings: { ...s, standardMinutes: rawStandard, qrMode } });
      return { updated: true, qrMode };
    }

    case 'getAttendanceReport': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const { date, startDate, endDate } = data;
      const sDate = startDate || date;
      const eDate = endDate || date;

      let q;
      const attCol = collection(db, `companies/${companyId}/attendance`);
      if (sDate && eDate) {
        if (sDate === eDate) {
          q = query(attCol, where('attendanceDate', '==', sDate));
        } else {
          q = query(attCol, where('attendanceDate', '>=', sDate), where('attendanceDate', '<=', eDate));
        }
      } else if (date) {
        q = query(attCol, where('attendanceDate', '==', date));
      } else {
        q = query(attCol);
      }

      const [rowsSnap, membersSnap, compSnap] = await Promise.all([
        getDocs(q),
        getDocs(collection(db, `companies/${companyId}/members`)),
        getDoc(doc(db, `companies/${companyId}`))
      ]);
      const memberMap = Object.fromEntries(membersSnap.docs.map((x) => [x.id, x.data() as any]));
      const names = Object.fromEntries(membersSnap.docs.map((x) => [x.id, x.data().name]));
      const settings = compSnap.data()?.settings || {};

      let records = rowsSnap.docs.map((x) => {
        const a = x.data() as Record<string, any>;
        let workingMinutes = Number(a.workingMinutes) || 0;
        let lateMinutes = Number(a.lateMinutes) || 0;
        let earlyMinutes = Number(a.earlyMinutes) || 0;
        let overtimeMinutes = Number(a.overtimeMinutes) || 0;
        let status = a.status || 'PRESENT';

        if (a.checkIn && a.checkOut) {
          const calc = computeWorkingAndLateMinutes(a.checkIn, a.checkOut, resolveMemberWorkSettings(settings, memberMap[a.employeeUid]));
          workingMinutes = calc.workingMinutes;
          lateMinutes = calc.lateMinutes;
          earlyMinutes = calc.earlyMinutes;
          overtimeMinutes = calc.overtimeMinutes;
          status = calc.status;
        }

        return {
          id: x.id,
          attendanceDate: a.attendanceDate,
          name: names[a.employeeUid] || 'Team member',
          checkIn: a.checkIn?.toDate ? a.checkIn.toDate().toISOString() : (typeof a.checkIn === 'string' ? a.checkIn : null),
          checkOut: a.checkOut?.toDate ? a.checkOut.toDate().toISOString() : (typeof a.checkOut === 'string' ? a.checkOut : null),
          workingMinutes,
          lateMinutes,
          earlyMinutes,
          overtimeMinutes,
          status
        };
      });

      // Sort newest dates first, then by member name
      records.sort((x, y) => (y.attendanceDate || '').localeCompare(x.attendanceDate || '') || (x.name || '').localeCompare(y.name || ''));

      return { records };
    }

    case 'in':
    case 'checkIn':
    case 'out':
    case 'checkOut': {
      const action = (name === 'checkIn' || name === 'in') ? 'in' : 'out';
      const { companyId, compSnap, member } = await requireCompanyRole(
        data.companyId,
        user,
        ['employee', 'owner', 'admin', 'coordinator', 'operator']
      );
      const employeeUid = user.uid;
      const token = typeof data.qrToken === 'string' ? data.qrToken.trim() : '';
      const attendanceCodeInput = typeof data.attendanceCode === 'string' ? data.attendanceCode.replace(/[\s-]/g, '').trim() : '';

      if (action === 'in' && !token && !attendanceCodeInput) {
        throw new Error('Scan attendance QR or enter 8-digit attendance code.');
      }

      const date = dayKey();

      if (action === 'in') {
        const privateQrSnap = await getDoc(doc(db, `companies/${companyId}/private/qr`));
        const baseToken = privateQrSnap.exists() ? privateQrSnap.data().token : null;
        if (!baseToken) {
          throw new Error('Company attendance QR is not configured yet. Ask your admin to open Show QR first.');
        }

        const currentSlot = tenMinuteSlot();
        const prevSlot = currentSlot - 1;
        const nextSlot = currentSlot + 1;

        const validCodes = [
          await deriveAttendanceCode(baseToken, `slot_${currentSlot}`),
          await deriveAttendanceCode(baseToken, `slot_${prevSlot}`),
          await deriveAttendanceCode(baseToken, `slot_${nextSlot}`),
          await deriveAttendanceCode(baseToken, date),
          await deriveAttendanceCode(baseToken, 'static')
        ];

        const validTokens = [
          await sha256Hex(`${baseToken}:slot_${currentSlot}`),
          await sha256Hex(`${baseToken}:slot_${prevSlot}`),
          await sha256Hex(`${baseToken}:slot_${nextSlot}`),
          await sha256Hex(`${baseToken}:${date}`),
          baseToken
        ];

        if (attendanceCodeInput) {
          if (!validCodes.includes(attendanceCodeInput)) {
            throw new Error('Invalid or expired 8-digit attendance code. Please check the current 10-minute code from your admin.');
          }
        } else if (token) {
          const compHash = compSnap.data()?.qrTokenHash;
          const tokenHashVal = await sha256Hex(token);
          const isDirectMatch = validTokens.includes(token);
          const isHashMatch = compHash && (compHash === tokenHashVal);
          if (!isDirectMatch && !isHashMatch) {
            throw new Error('This QR code is invalid or has expired. Please ask your admin to refresh the QR code.');
          }
        }
      }

      const attCol = collection(db, `companies/${companyId}/attendance`);
      const todayQuery = query(attCol, where('employeeUid', '==', employeeUid), where('attendanceDate', '==', date));
      const todaySnap = await getDocs(todayQuery);
      const now = Timestamp.now();

      if (action === 'in') {
        const activeDoc = todaySnap.docs.find((d) => !d.data().checkOut);
        if (activeDoc) {
          throw new Error('You are currently checked in. Please check out before checking in again.');
        }

        const settings = resolveMemberWorkSettings(compSnap.data()?.settings, member);
        const [h, m] = (settings.scheduledStart || '09:00').split(':').map(Number);
        const scheduled = new Date(`${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+05:30`);
        let scheduledEndTime = null;
        if (settings.scheduledEnd) {
          const [endH, endM] = settings.scheduledEnd.split(':').map(Number);
          scheduledEndTime = new Date(`${date}T${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}:00+05:30`);
        }
        const isCheckedInAfterSchedule = Boolean(scheduledEndTime && now.toMillis() >= scheduledEndTime.getTime());
        const grace = Number(settings.graceMinutes) || 0;
        let lateMinutes = 0;
        if (!isCheckedInAfterSchedule && todaySnap.empty) {
          // Only the first session of the workday can be marked late against the morning schedule
          lateMinutes = Math.max(0, Math.floor((now.toMillis() - scheduled.getTime()) / 60000) - grace);
        }

        const docId = todaySnap.empty
          ? `${employeeUid}_${date}`
          : `${employeeUid}_${date}_${todaySnap.size + 1}_${Date.now()}`;
        const newAttendanceRef = doc(db, `companies/${companyId}/attendance/${docId}`);

        await setDoc(newAttendanceRef, {
          companyId,
          employeeUid,
          attendanceDate: date,
          sessionIndex: todaySnap.size + 1,
          checkIn: now,
          checkOut: null,
          workingMinutes: 0,
          lateMinutes,
          earlyMinutes: 0,
          overtimeMinutes: 0,
          status: isCheckedInAfterSchedule ? 'PRESENT' : (lateMinutes ? 'LATE' : 'PRESENT'),
          method: attendanceCodeInput ? 'code' : 'qr',
          createdAt: now,
          updatedAt: now
        });

        logAudit(companyId, employeeUid, 'attendance.checked_in', { attendanceDate: date, session: todaySnap.size + 1, method: attendanceCodeInput ? 'code' : 'qr' });
        return { action: 'CHECK_IN', at: now.toDate().toISOString(), lateMinutes };
      } else {
        const activeDoc = todaySnap.docs.find((d) => !d.data().checkOut);
        if (!activeDoc) {
          throw new Error('There is no open attendance session to check out.');
        }

        const start = activeDoc.data().checkIn;
        const settings = resolveMemberWorkSettings(compSnap.data()?.settings, member);
        const calc = computeWorkingAndLateMinutes(start, now, settings);

        await updateDoc(activeDoc.ref, {
          checkOut: now,
          workingMinutes: calc.workingMinutes,
          overtimeMinutes: calc.overtimeMinutes,
          status: calc.status,
          updatedAt: now
        });

        logAudit(companyId, employeeUid, 'attendance.checked_out', { attendanceDate: date, attendanceId: activeDoc.id });
        return { action: 'CHECK_OUT', at: now.toDate().toISOString(), workingMinutes: calc.workingMinutes, overtimeMinutes: calc.overtimeMinutes };
      }
    }

    case 'correctAttendance': {
      const { companyId, compSnap } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const attendanceId = requireValidCompanyId(data.attendanceId);
      const reason = typeof data.reason === 'string' ? data.reason.trim().slice(0, 500) : '';
      if (!reason) throw new Error('Correction reason is required.');

      const ref = doc(db, `companies/${companyId}/attendance/${attendanceId}`);
      const snap = await getDoc(ref);
      if (!snap.exists()) throw new Error('Attendance record not found.');
      const before = snap.data();

      const memberSnap = await getDoc(doc(db, `companies/${companyId}/members/${before.employeeUid}`));
      const settings = resolveMemberWorkSettings(compSnap.data()?.settings, memberSnap.exists() ? (memberSnap.data() as any) : null);
      const calc = computeWorkingAndLateMinutes(data.checkIn, data.checkOut, settings);
      const checkInMs = Date.parse(data.checkIn || '');
      let checkOutMs = data.checkOut ? Date.parse(data.checkOut) : null;
      if (checkInMs && checkOutMs && checkOutMs < checkInMs) {
        checkOutMs = (checkOutMs + 12 * 3600 * 1000 > checkInMs) ? (checkOutMs + 12 * 3600 * 1000) : (checkOutMs + 24 * 3600 * 1000);
      }

      const after = {
        checkIn: checkInMs ? Timestamp.fromMillis(checkInMs) : null,
        checkOut: checkOutMs ? Timestamp.fromMillis(checkOutMs) : null,
        lateMinutes: calc.lateMinutes,
        earlyMinutes: calc.earlyMinutes,
        workingMinutes: calc.workingMinutes,
        overtimeMinutes: calc.overtimeMinutes,
        status: !data.checkOut ? 'INCOMPLETE' : calc.status,
        lastCorrectionReason: reason,
        lastCorrectedBy: user.uid,
        updatedAt: serverTimestamp()
      };

      await updateDoc(ref, after);
      await addDoc(collection(db, `companies/${companyId}/attendanceCorrections`), {
        companyId,
        attendanceId,
        employeeUid: before.employeeUid,
        previous: before,
        next: after,
        reason,
        correctedBy: user.uid,
        createdAt: serverTimestamp()
      });

      logAudit(companyId, user.uid, 'attendance.corrected', { attendanceId, reason });
      return { corrected: true };
    }

    case 'getLeaveRequests': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const snap = await getDocs(query(collection(db, `companies/${companyId}/leaveRequests`), orderBy('createdAt', 'desc'), limit(100)));
      return {
        requests: snap.docs.map((x) => {
          const { createdAt, ...d } = x.data();
          return { id: x.id, ...d };
        })
      };
    }

    case 'submitLeaveRequest': {
      const { companyId, member } = await requireCompanyRole(
        data.companyId,
        user,
        ['employee', 'owner', 'admin', 'coordinator', 'operator']
      );
      const { startDate, endDate, type, reason } = data;
      if (!validDate(startDate) || !validDate(endDate) || endDate < startDate) {
        throw new Error('Choose a valid leave start and end date.');
      }
      if (!['casual', 'sick', 'paid', 'unpaid', 'other'].includes(type)) {
        throw new Error('Invalid leave type.');
      }
      const cleanReason = typeof reason === 'string' ? reason.trim().slice(0, 500) : '';
      if (typeof reason !== 'string' || reason.length > 500) {
        throw new Error('Leave reason is too long.');
      }
      const dupSnap = await getDocs(query(
        collection(db, `companies/${companyId}/leaveRequests`),
        where('employeeUid', '==', user.uid),
        where('status', 'in', ['pending', 'approved'])
      ));
      if (dupSnap.docs.some((x) => x.data().startDate <= endDate && x.data().endDate >= startDate)) {
        throw new Error('This request overlaps another pending or approved leave.');
      }
      const memberName = member.name || user.displayName || 'Employee';

      const ref = await addDoc(collection(db, `companies/${companyId}/leaveRequests`), {
        companyId,
        employeeUid: user.uid,
        employeeName: memberName,
        type,
        startDate,
        endDate,
        reason: cleanReason,
        status: 'pending',
        createdAt: serverTimestamp()
      });
      return { requestId: ref.id };
    }

    case 'cancelLeaveRequest': {
      const { companyId } = await requireCompanyRole(
        data.companyId,
        user,
        ['employee', 'owner', 'admin', 'coordinator', 'operator']
      );
      const requestId = requireValidCompanyId(data.requestId);
      const leaveRef = doc(db, `companies/${companyId}/leaveRequests/${requestId}`);
      const leaveSnap = await getDoc(leaveRef);
      if (!leaveSnap.exists() || leaveSnap.data().employeeUid !== user.uid) {
        throw new Error('You can only cancel your own leave request.');
      }
      if (leaveSnap.data().status !== 'pending') {
        throw new Error('Only pending leave requests can be cancelled.');
      }
      await updateDoc(leaveRef, {
        status: 'cancelled',
        cancelledAt: serverTimestamp()
      });
      return { cancelled: true };
    }

    case 'approveLeaveRequest': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const requestId = requireValidCompanyId(data.requestId);
      const adminNote = typeof data.adminNote === 'string' ? data.adminNote.trim().slice(0, 500) : '';
      const leaveRef = doc(db, `companies/${companyId}/leaveRequests/${requestId}`);
      const leaveSnap = await getDoc(leaveRef);
      if (!leaveSnap.exists() || leaveSnap.data().status !== 'pending') {
        throw new Error('This leave request is no longer pending.');
      }
      const { employeeUid, startDate, endDate } = leaveSnap.data();
      const otherApproved = await getDocs(query(
        collection(db, `companies/${companyId}/leaveRequests`),
        where('employeeUid', '==', employeeUid),
        where('status', '==', 'approved')
      ));
      if (otherApproved.docs.some((row) => row.id !== leaveSnap.id && row.data().startDate <= endDate && row.data().endDate >= startDate)) {
        throw new Error('This approval overlaps an already approved leave.');
      }
      await updateDoc(leaveRef, {
        status: 'approved',
        adminNote,
        reviewedBy: user.uid,
        reviewedAt: serverTimestamp()
      });
      logAudit(companyId, user.uid, 'leave.approved', { requestId });
      return { status: 'approved' };
    }

    case 'rejectLeaveRequest':
    case 'declineLeaveRequest': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const requestId = requireValidCompanyId(data.requestId);
      const adminNote = typeof data.adminNote === 'string' ? data.adminNote.trim().slice(0, 500) : '';
      const leaveRef = doc(db, `companies/${companyId}/leaveRequests/${requestId}`);
      const leaveSnap = await getDoc(leaveRef);
      if (!leaveSnap.exists() || leaveSnap.data().status !== 'pending') {
        throw new Error('This leave request is no longer pending.');
      }
      await updateDoc(leaveRef, {
        status: 'rejected',
        adminNote,
        reviewedBy: user.uid,
        reviewedAt: serverTimestamp()
      });
      logAudit(companyId, user.uid, 'leave.rejected', { requestId });
      return { status: 'rejected' };
    }

    case 'calculatePayroll': {
      const { companyId, compSnap } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const month = typeof data.month === 'string' ? data.month.trim() : '';
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Choose a valid payroll month.');
      const [, membersSnap, attSnap, leavesSnap, adjSnap] = await Promise.all([
        Promise.resolve(compSnap),
        getDocs(query(collection(db, `companies/${companyId}/members`), where('status', '==', 'active'))),
        getDocs(query(collection(db, `companies/${companyId}/attendance`), where('attendanceDate', '>=', `${month}-01`), where('attendanceDate', '<', `${month}-32`))),
        getDocs(query(collection(db, `companies/${companyId}/leaveRequests`), where('status', '==', 'approved'))),
        getDocs(query(collection(db, `companies/${companyId}/salaryAdjustments`), where('month', '==', month)))
      ]);

      const settings = compSnap.data()?.settings || {};
      const byEmployee = (rows, uid, memberData) => rows.filter((r) => r.data().employeeUid === uid).map((r) => {
        const a = r.data();
        let workingMinutes = Number(a.workingMinutes) || 0;
        let lateMinutes = Number(a.lateMinutes) || 0;
        let overtimeMinutes = Number(a.overtimeMinutes) || 0;
        let status = a.status || 'PRESENT';

        if (a.checkIn && a.checkOut) {
          const calc = computeWorkingAndLateMinutes(a.checkIn, a.checkOut, resolveMemberWorkSettings(settings, memberData));
          workingMinutes = calc.workingMinutes;
          lateMinutes = calc.lateMinutes;
          overtimeMinutes = calc.overtimeMinutes;
          status = calc.status;
        }
        return { ...a, workingMinutes, lateMinutes, overtimeMinutes, status };
      });
      const result = [];

      for (const memberDoc of membersSnap.docs) {
        const member = memberDoc.data();
        if (!member.salaryConfig || member.salaryConfig.type === 'none') continue;
        const calculations = calculateEmployeePayroll({
          salaryConfig: member.salaryConfig,
          attendance: byEmployee(attSnap.docs, memberDoc.id, member),
          approvedLeaves: leavesSnap.docs.filter((l) => l.data().employeeUid === memberDoc.id).map((l) => l.data() as any),
          adjustments: adjSnap.docs.filter((a) => a.data().employeeUid === memberDoc.id).map((a) => a.data() as any),
          month,
          workingDays: settings.workingDays || [1, 2, 3, 4, 5, 6],
          standardMinutes: settings.standardMinutes || 480
        });

        const payrollId = `${month}_${encodeURIComponent(memberDoc.id)}`;
        const record = {
          companyId,
          employeeUid: memberDoc.id,
          employeeName: member.name,
          month,
          ...calculations,
          status: 'review',
          calculatedBy: user.uid,
          calculatedAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };

        await setDoc(doc(db, `companies/${companyId}/payroll/${payrollId}`), record);
        result.push({ ...record, id: payrollId });
      }

      logAudit(companyId, user.uid, 'payroll.calculated', { month, count: result.length });
      return { payroll: result, month, policyVersion: '2026-1' };
    }

    case 'getPayroll': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const month = typeof data.month === 'string' ? data.month.trim() : '';
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Choose a valid month.');
      const rows = await getDocs(query(collection(db, `companies/${companyId}/payroll`), where('month', '==', month)));
      return {
        payroll: rows.docs.map((x) => ({ id: x.id, ...x.data() })),
        admin: true
      };
    }

    case 'approvePayroll': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const payrollId = requireValidCompanyId(data.payrollId);
      const ref = doc(db, `companies/${companyId}/payroll/${payrollId}`);
      const snap = await getDoc(ref);
      if (!snap.exists() || snap.data().status !== 'review') throw new Error('Only a payroll in review can be approved.');
      await updateDoc(ref, {
        status: 'approved',
        approvedBy: user.uid,
        approvedAt: serverTimestamp()
      });
      logAudit(companyId, user.uid, 'payroll.approved', { payrollId });
      return { approved: true };
    }

    case 'markPayrollPaid': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const payrollId = requireValidCompanyId(data.payrollId);
      const paymentReference = typeof data.paymentReference === 'string' ? data.paymentReference.trim().slice(0, 100) : '';
      const ref = doc(db, `companies/${companyId}/payroll/${payrollId}`);
      const snap = await getDoc(ref);
      if (!snap.exists() || snap.data().status !== 'approved') throw new Error('Approve payroll before marking it as paid.');
      await updateDoc(ref, {
        status: 'paid',
        paidBy: user.uid,
        paidAt: serverTimestamp(),
        paymentReference
      });
      logAudit(companyId, user.uid, 'payroll.paid', { payrollId });
      return { paid: true };
    }

    case 'updatePayroll': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const payrollId = requireValidCompanyId(data.payrollId);
      const { netPayPaise, baseEarningsPaise, overtimeEarningsPaise, reason } = data;
      const ref = doc(db, `companies/${companyId}/payroll/${payrollId}`);
      const snap = await getDoc(ref);
      if (!snap.exists()) throw new Error('Payroll record not found.');
      if (snap.data().status === 'paid') throw new Error('Paid payroll records are locked and cannot be edited.');

      const updates: Record<string, any> = {
        updatedAt: serverTimestamp(),
        lastEditedBy: user.uid,
        lastEditReason: typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 500) : 'Manual adjustment by admin'
      };
      if (typeof netPayPaise === 'number' && Number.isFinite(netPayPaise) && netPayPaise >= 0) updates.netPayPaise = Math.round(netPayPaise);
      if (typeof baseEarningsPaise === 'number' && Number.isFinite(baseEarningsPaise) && baseEarningsPaise >= 0) updates.baseEarningsPaise = Math.round(baseEarningsPaise);
      if (typeof overtimeEarningsPaise === 'number' && Number.isFinite(overtimeEarningsPaise) && overtimeEarningsPaise >= 0) updates.overtimeEarningsPaise = Math.round(overtimeEarningsPaise);

      await updateDoc(ref, updates);
      logAudit(companyId, user.uid, 'payroll.edited', { payrollId, netPayPaise: updates.netPayPaise, reason: updates.lastEditReason });
      return { updated: true };
    }

    case 'createSalaryAdjustment': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const employeeUid = requireValidCompanyId(data.employeeUid);
      const month = typeof data.month === 'string' ? data.month.trim() : '';
      const type = data.type;
      const amountPaise = Number(data.amountPaise);
      const reason = typeof data.reason === 'string' ? data.reason.trim().slice(0, 500) : '';
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !['bonus', 'deduction', 'advance'].includes(type) || !Number.isSafeInteger(amountPaise) || amountPaise <= 0 || !reason) {
        throw new Error('Check the salary adjustment details.');
      }
      const payrollSnap = await getDoc(doc(db, `companies/${companyId}/payroll/${month}_${encodeURIComponent(employeeUid)}`));
      if (payrollSnap.exists() && payrollSnap.data().status === 'paid') {
        throw new Error('That payroll is already paid. Add the adjustment to a later month.');
      }
      const memberSnap = await getDoc(doc(db, `companies/${companyId}/members/${employeeUid}`));
      if (!memberSnap.exists() || memberSnap.data().status !== 'active') throw new Error('Active employee not found.');
      const memberName = memberSnap.data().name || 'Employee';

      const ref = await addDoc(collection(db, `companies/${companyId}/salaryAdjustments`), {
        companyId,
        employeeUid,
        employeeName: memberName,
        month,
        type,
        amountPaise,
        reason,
        createdBy: user.uid,
        createdAt: serverTimestamp()
      });
      return { adjustmentId: ref.id };
    }

    case 'exportReport': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const { kind, month } = data;
      if (!['attendance', 'payroll', 'leave'].includes(kind) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month || '')) {
        throw new Error('Invalid report selection.');
      }
      let rows = [];
      if (kind === 'payroll') {
        const snap = await getDocs(query(collection(db, `companies/${companyId}/payroll`), where('month', '==', month)));
        rows = snap.docs.map((x) => x.data());
      } else if (kind === 'leave') {
        const snap = await getDocs(collection(db, `companies/${companyId}/leaveRequests`));
        rows = snap.docs.map((x) => x.data()).filter((x) => (x.startDate || '').startsWith(month) || (x.endDate || '').startsWith(month));
      } else {
        const [snap, members, comp] = await Promise.all([
          getDocs(query(collection(db, `companies/${companyId}/attendance`), where('attendanceDate', '>=', `${month}-01`), where('attendanceDate', '<', `${month}-32`))),
          getDocs(collection(db, `companies/${companyId}/members`)),
          getDoc(doc(db, `companies/${companyId}`))
        ]);
        const membersMap = Object.fromEntries(members.docs.map((m) => [m.id, m.data() as any]));
        const settings = comp.data()?.settings || {};
        rows = snap.docs.map((x) => {
          const a = x.data();
          let workingMinutes = Number(a.workingMinutes) || 0;
          let lateMinutes = Number(a.lateMinutes) || 0;
          let earlyMinutes = Number(a.earlyMinutes) || 0;
          let overtimeMinutes = Number(a.overtimeMinutes) || 0;
          let status = a.status || 'PRESENT';
          if (a.checkIn && a.checkOut) {
            const calc = computeWorkingAndLateMinutes(a.checkIn, a.checkOut, resolveMemberWorkSettings(settings, membersMap[a.employeeUid]));
            workingMinutes = calc.workingMinutes;
            lateMinutes = calc.lateMinutes;
            earlyMinutes = calc.earlyMinutes;
            overtimeMinutes = calc.overtimeMinutes;
            status = calc.status;
          }
          return {
            ...a,
            employeeName: membersMap[a.employeeUid]?.name || 'Team member',
            workingMinutes,
            lateMinutes,
            earlyMinutes,
            overtimeMinutes,
            status
          };
        });
      }
      return { rows };
    }

    case 'getAuditLogs': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const snap = await getDocs(query(collection(db, `companies/${companyId}/auditLogs`), orderBy('createdAt', 'desc'), limit(100)));
      return {
        logs: snap.docs.map((x) => {
          const row = x.data();
          return {
            id: x.id,
            actorUid: row.actorUid,
            action: row.action,
            details: row.details,
            createdAt: row.createdAt?.toDate ? row.createdAt.toDate().toISOString() : null
          };
        })
      };
    }

    case 'getEmployees': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const [membersSnap, invitesSnap] = await Promise.all([
        getDocs(collection(db, `companies/${companyId}/members`)),
        getDocs(query(collection(db, `companies/${companyId}/invitations`), where('status', '==', 'pending')))
      ]);

      const members = membersSnap.docs.map((d) => ({ uid: d.id, ...d.data() }));
      const pendingInvites = invitesSnap.docs.map((d) => {
        const inviteData = d.data();
        return {
          uid: `invite_${d.id}`,
          inviteId: d.id,
          name: inviteData.name,
          email: inviteData.email,
          employeeCode: inviteData.employeeCode || '',
          salaryConfig: inviteData.salaryConfig || null,
          customSchedule: inviteData.customSchedule || null,
          role: inviteData.role || 'employee',
          status: 'pending',
          isInvite: true,
          createdAt: inviteData.createdAt?.toDate ? inviteData.createdAt.toDate().toISOString() : null
        };
      });
      return { employees: [...members, ...pendingInvites] };
    }

    case 'cancelInvitation': {
      const { companyId } = await requireCompanyRole(data.companyId, user, ['owner', 'admin']);
      const { email } = data;
      const normEmail = (email || '').trim().toLowerCase();
      const inviteRef = doc(db, `companies/${companyId}/invitations/${encodeURIComponent(normEmail)}`);
      const inviteSnap = await getDoc(inviteRef);
      if (inviteSnap.exists()) {
        const invite = inviteSnap.data();
        if (invite.invitationCodeHash) {
          await deleteDoc(doc(db, `invitationCodes/${invite.invitationCodeHash}`));
        }
        if (invite.employeeCode) {
          await deleteDoc(doc(db, `companies/${companyId}/employeeCodes/${encodeURIComponent(invite.employeeCode.toLowerCase())}`));
        }
        await deleteDoc(inviteRef);
      }
      return { cancelled: true };
    }

    case 'updateProfileName': {
      if (!user) throw new Error('Sign in first.');
      const name = (data.name || '').trim();
      if (!name) throw new Error('Name is required.');
      await updateProfile(user, { displayName: name });
      if (data.companyId) {
        await updateDoc(doc(db, `companies/${data.companyId}/members/${user.uid}`), {
          name,
          updatedAt: serverTimestamp()
        });
      }
      return { updated: true, name };
    }

    case 'getAdminsFromOtherCompanies': {
      if (!user) throw new Error('Sign in first.');
      const currentCompanyId = data.companyId;
      const compSnap = await getDocs(query(collection(db, 'companies'), where('memberUids', 'array-contains', user.uid)));
      const results = [];

      for (const compDoc of compSnap.docs) {
        if (compDoc.id === currentCompanyId) continue;
        const compName = compDoc.data().name || 'Company';

        const myMemberSnap = await getDoc(doc(db, `companies/${compDoc.id}/members/${user.uid}`));
        if (!myMemberSnap.exists() || !['owner', 'admin'].includes(myMemberSnap.data().role)) continue;

        const adminsSnap = await getDocs(query(collection(db, `companies/${compDoc.id}/members`), where('role', 'in', ['owner', 'admin']), where('status', '==', 'active')));
        adminsSnap.docs.forEach((d) => {
          const adm = d.data();
          if (d.id !== user.uid && adm.email && adm.email !== user.email) {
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
    }

    case 'deleteAccount': {
      if (!user) throw new Error('Sign in first.');
      const uid = user.uid;
      const email = (user.email || '').toLowerCase().trim();

      try {
        const compSnap = await getDocs(query(collection(db, 'companies'), where('memberUids', 'array-contains', uid)));
        for (const compDoc of compSnap.docs) {
          const companyId = compDoc.id;
          const memberRef = doc(db, `companies/${companyId}/members/${uid}`);
          const memberSnap = await getDoc(memberRef);
          const employeeCode = memberSnap.exists() ? memberSnap.data().employeeCode : null;

          await updateDoc(doc(db, `companies/${companyId}`), {
            memberUids: arrayRemove(uid)
          });
          await deleteDoc(memberRef);
          if (email) {
            await deleteDoc(doc(db, `companies/${companyId}/membersByEmail/${encodeURIComponent(email)}`));
          }
          if (employeeCode) {
            await deleteDoc(doc(db, `companies/${companyId}/employeeCodes/${encodeURIComponent(employeeCode.toLowerCase())}`));
          }
        }
      } catch (err) {
        console.warn('deleteAccount membership cleanup warning:', err);
      }

      await deleteUser(user);
      return { success: true };
    }

    default:
      throw new Error(`Unknown client function: ${name}`);
  }
}
