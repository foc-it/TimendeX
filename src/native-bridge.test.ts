import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasAndroidBridge,
  setKioskKeepScreenOn,
  triggerNativeHaptic,
  tryNativePayslipPdf,
  tryNativeReportPdf,
  vaultLoadJson,
  vaultSaveJson,
} from './native-bridge.ts';

test('native bridge gracefully returns false/null when running outside Android shell', () => {
  assert.equal(hasAndroidBridge(), false);
  assert.equal(
    tryNativePayslipPdf(
      {
        companyName: 'Acme',
        employeeName: 'Alice',
        month: '2026-12',
        salaryType: 'monthly',
        status: 'approved',
        generatedAt: 'now',
        calculationPolicyVersion: '2026-1',
        presentUnits: 20,
        paidLeaveDays: 0,
        unpaidLeaveDays: 0,
        baseMinutes: 9600,
        overtimeMinutes: 0,
        baseEarningsPaise: 5000000,
        overtimeEarningsPaise: 0,
        bonusPaise: 0,
        deductionsPaise: 0,
        advancesPaise: 0,
        netPayPaise: 5000000,
      },
      'open',
      'payslip.pdf'
    ),
    false
  );
  assert.equal(
    tryNativeReportPdf(
      { companyName: 'Acme', title: 'Attendance', month: '2026-12', generatedAt: 'now', headers: [], rows: [] },
      'download',
      'report.pdf'
    ),
    false
  );
  assert.equal(vaultSaveJson('u1', 'dash', { ok: true }), false);
  assert.equal(vaultLoadJson('u1', 'dash'), null);
  triggerNativeHaptic('tap');
  setKioskKeepScreenOn(false);
});
