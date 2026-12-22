export function calculateLateMinutes(actualCheckIn: number, scheduledCheckIn: number, graceMinutes = 0): number {
  return Math.max(0, Math.floor((actualCheckIn - scheduledCheckIn) / 60_000) - graceMinutes);
}

export function calculateWorkingMinutes(checkIn: number, checkOut: number, unpaidBreakMinutes = 0): number {
  if (checkOut <= checkIn) throw new RangeError('Check-out must be after check-in');
  return Math.max(0, Math.floor((checkOut - checkIn) / 60_000) - unpaidBreakMinutes);
}

export function calculateOvertimeMinutes(workingMinutes: number, standardMinutes: number): number {
  return Math.max(0, workingMinutes - standardMinutes);
}
