export function calculateLateMinutes(actualCheckIn, scheduledCheckIn, graceMinutes = 0) {
  return Math.max(0, Math.floor((actualCheckIn - scheduledCheckIn) / 60_000) - graceMinutes);
}

export function calculateWorkingMinutes(checkIn, checkOut, unpaidBreakMinutes = 0) {
  if (checkOut <= checkIn) throw new RangeError('Check-out must be after check-in');
  return Math.max(0, Math.floor((checkOut - checkIn) / 60_000) - unpaidBreakMinutes);
}

export function calculateOvertimeMinutes(workingMinutes, standardMinutes) {
  return Math.max(0, workingMinutes - standardMinutes);
}
