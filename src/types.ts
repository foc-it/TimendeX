export type PerfTier = 'low' | 'standard' | 'high';

export interface DeviceProfile {
  tier: PerfTier;
  totalRamMb: number;
  availRamMb: number;
  isLowRamDevice: boolean;
  cpuCores: number;
  sdkInt: number;
  recommendedDprCap: number;
  enablePreRaster: boolean;
}

export type SalaryType = 'monthly' | 'daily' | 'hourly' | 'none';

export interface SalaryConfig {
  type: SalaryType;
  disabled?: boolean;
  monthlyAmountPaise?: number;
  dailyRatePaise?: number;
  hourlyRatePaise?: number;
  halfDayRatePaise?: number | null;
  overtimeMultiplier?: 1 | 1.5 | 2 | number;
  attendanceProration?: boolean;
}

export interface TimestampLike {
  toMillis?: () => number;
  toDate?: () => Date;
  _seconds?: number;
  seconds?: number;
}

export interface AttendanceRecord {
  id?: string;
  attendanceDate?: string;
  checkIn?: TimestampLike | string | Date | number | null;
  checkOut?: TimestampLike | string | Date | number | null;
  workingMinutes?: number;
  lateMinutes?: number;
  earlyMinutes?: number;
  overtimeMinutes?: number;
  status?: string;
  [key: string]: unknown;
}

export interface LeaveRequest {
  id?: string;
  type: 'paid' | 'unpaid' | string;
  startDate: string;
  endDate: string;
  status?: string;
  [key: string]: unknown;
}

export interface PayrollAdjustment {
  type: 'bonus' | 'deduction' | 'advance' | string;
  amountPaise: number;
  reason?: string;
}

export interface PayrollResult {
  calculationPolicyVersion: string;
  month: string;
  salaryType: SalaryType;
  scheduledDays: number;
  presentUnits: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  ordinaryMinutes: number;
  totalMinutes: number;
  overtimeMinutes: number;
  baseEarningsPaise: number;
  overtimeEarningsPaise: number;
  bonusPaise: number;
  deductionsPaise: number;
  advancesPaise: number;
  netPayPaise: number;
  adjustmentReasons: Array<{ type: string; amountPaise: number; reason?: string }>;
}

export interface EmployeeCustomSchedule {
  enabled: boolean;
  scheduledStart: string;
  scheduledEnd: string;
}

export interface CompanyWorkSettings {
  scheduledStart?: string;
  scheduledEnd?: string;
  graceMinutes?: number;
  standardMinutes?: number;
  workingDays?: number[];
  timezone?: string;
  qrExpiryMinutes?: number;
}

export interface NativePayslipPayload {
  companyName: string;
  employeeName: string;
  month: string;
  salaryType: string;
  status: string;
  generatedAt: string;
  calculationPolicyVersion: string;
  presentUnits: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  baseMinutes: number;
  overtimeMinutes: number;
  baseEarningsPaise: number;
  overtimeEarningsPaise: number;
  bonusPaise: number;
  deductionsPaise: number;
  advancesPaise: number;
  netPayPaise: number;
}

export interface NativeReportPayload {
  companyName: string;
  title: string;
  month: string;
  generatedAt: string;
  headers: string[];
  rows: string[][];
}

export interface AndroidNativeBridgeApi {
  getDeviceProfile?: () => string;
  isNetworkOnline?: () => boolean;
  isNetworkMetered?: () => boolean;
  openPdf?: (base64Data: string, filename: string) => void;
  saveFile?: (base64Data: string, filename: string, mimeType: string) => void;
  generatePayslipPdf?: (payloadJson: string, mode: 'open' | 'download' | 'share' | 'print', filename: string) => void;
  generateReportPdf?: (payloadJson: string, mode: 'open' | 'download' | 'share' | 'print', filename: string) => void;
  exportCsvToDownloads?: (payloadJson: string, filename: string) => void;
  haptic?: (kind: 'tap' | 'switch' | 'success' | 'error' | 'tick') => void;
  setKeepScreenOn?: (enabled: boolean) => void;
  vaultPut?: (namespace: string, key: string, payloadJson: string) => boolean;
  vaultGet?: (namespace: string, key: string) => string;
  vaultClear?: (namespace: string) => void;
  clearNativeCache?: () => number;
}
