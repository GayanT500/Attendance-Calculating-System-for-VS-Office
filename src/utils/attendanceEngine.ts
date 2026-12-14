import {
  DailyEvaluation,
  EmployeeProfile,
  EmployeeSummary,
  ROLE_MAP,
  RawAttendanceRow,
  StaffRoleDefinition,
} from '../types/attendance';

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function parseTimeToMinutes(timeStr: string): number | null {
  const cleaned = (timeStr || '').trim();
  if (!cleaned) return null;
  const match = cleaned.match(/^(\d{1,2})[:.](\d{2})(?::\d{2})?$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 48 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (y < 1970 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function getWeekdayIndex(dateStr: string): number {
  if (!isValidIsoDate(dateStr)) return 0;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCDay();
}

export function getWeekdayName(dateStr: string): string {
  return WEEKDAY_NAMES[getWeekdayIndex(dateStr)] || '';
}

export function addDays(dateStr: string, offset: number): string {
  if (!isValidIsoDate(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getDatesInRange(startDate: string, endDate: string): string[] {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate) || startDate > endDate) {
    return [];
  }
  const dates: string[] = [];
  let cursor = startDate;
  let guard = 0;
  while (cursor <= endDate && guard < 366) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return dates;
}

export function getMonthRangeFromRecords(rows: RawAttendanceRow[]): {
  startDate: string;
  endDate: string;
  monthLabel: string;
} {
  const validDates = rows
    .filter((r) => !r.ignored && isValidIsoDate(r.date))
    .map((r) => r.date)
    .sort();

  const fallbackToday = new Date().toISOString().slice(0, 10);
  const anchor = validDates[0] || (isValidIsoDate(fallbackToday) ? fallbackToday : '2026-01-01');
  const [y, m] = anchor.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  const dt = new Date(Date.UTC(y, m - 1, 1));
  const monthLabel = dt.toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return {
    startDate: `${y}-${mm}-01`,
    endDate: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
    monthLabel,
  };
}

function evaluateCaretakerShift(
  dateStr: string,
  rowByDate: Map<string, RawAttendanceRow>,
  role: StaffRoleDefinition,
  isSunday: boolean,
  isSaturday: boolean,
  isSpecialHoliday: boolean,
  isDutyLeave: boolean,
  uncoveredLateCount: number
): { evalItem: DailyEvaluation; nextUncoveredLate: number } {
  const roleDef = role;
  const weekday = getWeekdayName(dateStr);

  if (isDutyLeave) {
    const row = rowByDate.get(dateStr);
    return {
      evalItem: {
        date: dateStr,
        weekday,
        isSaturday,
        isSunday,
        isSpecialHoliday,
        isDutyLeave: true,
        firstPunch: row?.firstPunch || '—',
        lastPunch: row?.lastPunch || '—',
        totalTime: row?.totalTime || '—',
        workedMinutes: null,
        status: 'DUTY_LEAVE',
        leaveEquivalent: 0,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied: 'Duty Leave marked (counted as full worked shift)',
      },
      nextUncoveredLate: uncoveredLateCount,
    };
  }

  // Sunday is a continuation of Saturday 11:45 AM -> Monday 08:00 AM shift
  if (isSunday) {
    const satDate = addDays(dateStr, -1);
    const satRow = rowByDate.get(satDate);
    const sunRow = rowByDate.get(dateStr);
    return {
      evalItem: {
        date: dateStr,
        weekday,
        isSaturday: false,
        isSunday: true,
        isSpecialHoliday,
        isDutyLeave: false,
        firstPunch: sunRow?.firstPunch || '—',
        lastPunch: sunRow?.lastPunch || '—',
        totalTime: sunRow?.totalTime || '—',
        workedMinutes: null,
        status: 'SHIFT_CONT',
        leaveEquivalent: 0,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied: satRow
          ? 'Continuous Sat 11:45 AM – Mon 08:00 AM weekend shift'
          : 'Sunday part of weekend caretaker shift window',
      },
      nextUncoveredLate: uncoveredLateCount,
    };
  }

  const startRow = rowByDate.get(dateStr);
  const endDate = isSaturday ? addDays(dateStr, 2) : addDays(dateStr, 1);
  const endRow = rowByDate.get(endDate);

  if (!startRow) {
    return {
      evalItem: {
        date: dateStr,
        weekday,
        isSaturday,
        isSunday,
        isSpecialHoliday,
        isDutyLeave: false,
        firstPunch: '—',
        lastPunch: '—',
        totalTime: '—',
        workedMinutes: 0,
        status: 'FULL_DAY_LEAVE',
        leaveEquivalent: 1,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied: 'No check-in entry recorded for caretaker shift',
      },
      nextUncoveredLate: uncoveredLateCount,
    };
  }

  // Determine shift check-in on Day D:
  // If First Punch is morning (< 11:00) from previous shift checkout and Last Punch is >= 11:00, Last Punch is today's shift start.
  const firstM = parseTimeToMinutes(startRow.firstPunch);
  const lastM = parseTimeToMinutes(startRow.lastPunch);
  const shiftInMins =
    firstM !== null && lastM !== null && firstM < 11 * 60 && lastM >= 11 * 60
      ? lastM
      : firstM;

  // Determine shift check-out on Day E (D+1 or Mon for Sat shift):
  let shiftOutMins: number | null = null;
  let shiftOutLabel = '—';
  if (endRow) {
    const endFirstM = parseTimeToMinutes(endRow.firstPunch);
    const endLastM = parseTimeToMinutes(endRow.lastPunch);
    if (endFirstM !== null && endFirstM < 12 * 60) {
      shiftOutMins = endFirstM;
      shiftOutLabel = `${endRow.firstPunch} (${endDate})`;
    } else if (endLastM !== null && endLastM < 12 * 60) {
      shiftOutMins = endLastM;
      shiftOutLabel = `${endRow.lastPunch} (${endDate})`;
    }
  }

  const totalTimeMins = parseTimeToMinutes(startRow.totalTime);
  const bothPunchesInAM =
    firstM !== null && firstM < 12 * 60 && lastM !== null && lastM < 12 * 60;

  if (bothPunchesInAM && totalTimeMins === 0) {
    return {
      evalItem: {
        date: dateStr,
        weekday,
        isSaturday,
        isSunday,
        isSpecialHoliday,
        isDutyLeave: false,
        firstPunch: startRow.firstPunch,
        lastPunch: startRow.lastPunch,
        totalTime: startRow.totalTime,
        workedMinutes: 0,
        status: 'FULL_DAY_LEAVE',
        leaveEquivalent: 1,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied:
          'Caretaker First & Last Punch both in AM with Total Time 00:00 -> Full-Day Leave',
      },
      nextUncoveredLate: uncoveredLateCount,
    };
  }

  // If no paired next-day checkout and Total Time is 00:00 -> Rule 8 (Total time 00.00 = full worked day)
  if (shiftOutMins === null && totalTimeMins === 0) {
    return {
      evalItem: {
        date: dateStr,
        weekday,
        isSaturday,
        isSunday,
        isSpecialHoliday,
        isDutyLeave: false,
        firstPunch: shiftInMins !== null ? formatMinutesToHHMM(shiftInMins) : startRow.firstPunch,
        lastPunch: startRow.lastPunch,
        totalTime: startRow.totalTime,
        workedMinutes: isSaturday ? 44 * 60 + 15 : 17 * 60,
        status: 'WORKED_FULL',
        leaveEquivalent: 0,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied: 'Total Time 00:00 treated as full worked shift',
      },
      nextUncoveredLate: uncoveredLateCount,
    };
  }

  const scheduledStart = isSaturday ? roleDef.saturdayStartMins : roleDef.weekdayStartMins; // 11:45 or 15:00
  const scheduledEnd = isSaturday ? roleDef.saturdayEndMins : roleDef.weekdayEndMins; // 08:00
  const expectedDuration = isSaturday ? 44 * 60 + 15 : 17 * 60;

  if (shiftInMins === null) {
    return {
      evalItem: {
        date: dateStr,
        weekday,
        isSaturday,
        isSunday,
        isSpecialHoliday,
        isDutyLeave: false,
        firstPunch: startRow.firstPunch,
        lastPunch: shiftOutLabel,
        totalTime: startRow.totalTime,
        workedMinutes: 0,
        status: 'FULL_DAY_LEAVE',
        leaveEquivalent: 1,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied: 'Invalid punch time on shift start',
      },
      nextUncoveredLate: uncoveredLateCount,
    };
  }

  // Paired 2-date duration calculation
  const dayGapMins = (isSaturday ? 2 : 1) * 24 * 60;
  const effectiveOutMins = shiftOutMins !== null ? dayGapMins + shiftOutMins : null;
  const workedMins =
    effectiveOutMins !== null
      ? Math.max(0, effectiveOutMins - shiftInMins)
      : totalTimeMins ?? 0;

  const lateMins = Math.max(0, shiftInMins - scheduledStart);
  const targetEndWithCover =
    lateMins > 0 && roleDef.canCoverLate ? scheduledEnd + lateMins : scheduledEnd;
  const actualOutOrDefault = shiftOutMins ?? scheduledEnd;
  const coveredLate =
    lateMins > 0 &&
    lateMins <= roleDef.graceMinutes &&
    roleDef.canCoverLate &&
    actualOutOrDefault >= targetEndWithCover;

  // Substitute Center Caretaker: 0 grace, no cover-up
  if (roleDef.isSubstitute) {
    if (lateMins === 0 && actualOutOrDefault >= scheduledEnd) {
      return {
        evalItem: {
          date: dateStr,
          weekday,
          isSaturday,
          isSunday,
          isSpecialHoliday,
          isDutyLeave: false,
          firstPunch: formatMinutesToHHMM(shiftInMins),
          lastPunch: shiftOutLabel,
          totalTime: formatMinutesToHHMM(workedMins),
          workedMinutes: workedMins,
          status: 'WORKED_FULL',
          leaveEquivalent: 0,
          usedShortLeave: false,
          usedUncoveredLate: false,
          coveredLate: false,
          ruleApplied: 'Substitute caretaker completed scheduled shift on time',
        },
        nextUncoveredLate: uncoveredLateCount,
      };
    }

    const isFullLeave = workedMins < expectedDuration / 2;
    return {
      evalItem: {
        date: dateStr,
        weekday,
        isSaturday,
        isSunday,
        isSpecialHoliday,
        isDutyLeave: false,
        firstPunch: formatMinutesToHHMM(shiftInMins),
        lastPunch: shiftOutLabel,
        totalTime: formatMinutesToHHMM(workedMins),
        workedMinutes: workedMins,
        status: isFullLeave ? 'FULL_DAY_LEAVE' : 'HALF_DAY_LEAVE',
        leaveEquivalent: isFullLeave ? 1 : 0.5,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied:
          'Substitute caretaker has 0m grace & cannot cover late arrival/early departure',
      },
      nextUncoveredLate: uncoveredLateCount,
    };
  }

  // Permanent Center Caretaker
  if (lateMins === 0 && actualOutOrDefault >= scheduledEnd) {
    return {
      evalItem: {
        date: dateStr,
        weekday,
        isSaturday,
        isSunday,
        isSpecialHoliday,
        isDutyLeave: false,
        firstPunch: formatMinutesToHHMM(shiftInMins),
        lastPunch: shiftOutLabel,
        totalTime: formatMinutesToHHMM(workedMins),
        workedMinutes: workedMins,
        status: 'WORKED_FULL',
        leaveEquivalent: 0,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied: 'Full caretaker shift completed across 2 dates',
      },
      nextUncoveredLate: uncoveredLateCount,
    };
  }

  if (lateMins <= roleDef.graceMinutes && coveredLate) {
    return {
      evalItem: {
        date: dateStr,
        weekday,
        isSaturday,
        isSunday,
        isSpecialHoliday,
        isDutyLeave: false,
        firstPunch: formatMinutesToHHMM(shiftInMins),
        lastPunch: shiftOutLabel,
        totalTime: formatMinutesToHHMM(workedMins),
        workedMinutes: workedMins,
        status: 'WORKED_FULL',
        leaveEquivalent: 0,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: true,
        ruleApplied: `Arrived ${lateMins}m late (within 15m grace) & covered at morning checkout`,
      },
      nextUncoveredLate: uncoveredLateCount,
    };
  }

  if (lateMins > 0 && lateMins <= roleDef.graceMinutes && !coveredLate && actualOutOrDefault >= scheduledEnd) {
    const nextCount = uncoveredLateCount + 1;
    if (nextCount <= 2) {
      return {
        evalItem: {
          date: dateStr,
          weekday,
          isSaturday,
          isSunday,
          isSpecialHoliday,
          isDutyLeave: false,
          firstPunch: formatMinutesToHHMM(shiftInMins),
          lastPunch: shiftOutLabel,
          totalTime: formatMinutesToHHMM(workedMins),
          workedMinutes: workedMins,
          status: 'WORKED_FULL',
          leaveEquivalent: 0,
          usedShortLeave: false,
          usedUncoveredLate: true,
          coveredLate: false,
          ruleApplied: `Uncovered late arrival (${nextCount}/2 allowed) -> Counted as Worked Day`,
        },
        nextUncoveredLate: nextCount,
      };
    }

    return {
      evalItem: {
        date: dateStr,
        weekday,
        isSaturday,
        isSunday,
        isSpecialHoliday,
        isDutyLeave: false,
        firstPunch: formatMinutesToHHMM(shiftInMins),
        lastPunch: shiftOutLabel,
        totalTime: formatMinutesToHHMM(workedMins),
        workedMinutes: workedMins,
        status: 'HALF_DAY_LEAVE',
        leaveEquivalent: 0.5,
        usedShortLeave: false,
        usedUncoveredLate: true,
        coveredLate: false,
        ruleApplied: `Uncovered late arrival #${nextCount} (>2/month limit) -> Half-Day Leave`,
      },
      nextUncoveredLate: nextCount,
    };
  }

  const isFullLeave = workedMins < expectedDuration / 2;
  return {
    evalItem: {
      date: dateStr,
      weekday,
      isSaturday,
      isSunday,
      isSpecialHoliday,
      isDutyLeave: false,
      firstPunch: formatMinutesToHHMM(shiftInMins),
      lastPunch: shiftOutLabel,
      totalTime: formatMinutesToHHMM(workedMins),
      workedMinutes: workedMins,
      status: isFullLeave ? 'FULL_DAY_LEAVE' : 'HALF_DAY_LEAVE',
      leaveEquivalent: isFullLeave ? 1 : 0.5,
      usedShortLeave: false,
      usedUncoveredLate: false,
      coveredLate: false,
      ruleApplied: isFullLeave
        ? 'Worked less than half shift -> Full-Day Leave'
        : 'Exceeded grace / incomplete shift (no short leave for Caretaker) -> Half-Day Leave',
    },
    nextUncoveredLate: uncoveredLateCount,
  };
}

export function calculateEmployeeSummary(
  employee: EmployeeProfile,
  allRows: RawAttendanceRow[],
  startDate: string,
  endDate: string,
  specialHolidays: Set<string>,
  dutyLeaveDates: Set<string>
): EmployeeSummary {
  const role = Object.hasOwn(ROLE_MAP, employee.roleId)
    ? ROLE_MAP[employee.roleId]
    : ROLE_MAP.management_service_officer;
  const empRows = allRows.filter((r) => !r.ignored && r.employeeId === employee.employeeId);

  const rowByDate = new Map<string, RawAttendanceRow>();
  for (const row of empRows) {
    if (isValidIsoDate(row.date) && !rowByDate.has(row.date)) {
      rowByDate.set(row.date, row);
    }
  }

  const dates = getDatesInRange(startDate, endDate);
  const dailyEvaluations: DailyEvaluation[] = [];

  let shortLeavesUsed = 0;
  let uncoveredLateCount = 0;
  let coveredLateDays = 0;

  for (const dateStr of dates) {
    const wdIndex = getWeekdayIndex(dateStr);
    const weekday = WEEKDAY_NAMES[wdIndex];
    const isSunday = wdIndex === 0;
    const isSaturday = wdIndex === 6;
    const isSpecialHoliday = specialHolidays.has(dateStr);
    const isDutyLeave = dutyLeaveDates.has(dateStr);

    if (role.isCaretaker) {
      const { evalItem, nextUncoveredLate } = evaluateCaretakerShift(
        dateStr,
        rowByDate,
        role,
        isSunday,
        isSaturday,
        isSpecialHoliday,
        isDutyLeave,
        uncoveredLateCount
      );
      uncoveredLateCount = nextUncoveredLate;
      if (evalItem.coveredLate) coveredLateDays += 1;
      dailyEvaluations.push(evalItem);
      continue;
    }

    const row = rowByDate.get(dateStr);

    // 1. Duty Leave (counted as worked day)
    if (isDutyLeave) {
      dailyEvaluations.push({
        date: dateStr,
        weekday,
        isSaturday,
        isSunday,
        isSpecialHoliday,
        isDutyLeave: true,
        firstPunch: row?.firstPunch || '—',
        lastPunch: row?.lastPunch || '—',
        totalTime: row?.totalTime || '—',
        workedMinutes: null,
        status: 'DUTY_LEAVE',
        leaveEquivalent: 0,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied: 'Duty Leave entered (counted as worked day)',
      });
      continue;
    }

    // 2. Sundays & Special Holidays are non-working holidays for non-caretakers
    if (isSunday || isSpecialHoliday) {
      dailyEvaluations.push({
        date: dateStr,
        weekday,
        isSaturday,
        isSunday,
        isSpecialHoliday,
        isDutyLeave: false,
        firstPunch: row?.firstPunch || '—',
        lastPunch: row?.lastPunch || '—',
        totalTime: row?.totalTime || '—',
        workedMinutes: null,
        status: 'HOLIDAY',
        leaveEquivalent: 0,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied: isSunday ? 'Sunday (Weekly Holiday)' : 'Special / Public Holiday',
      });
      continue;
    }

    // 3. No entry on a scheduled working day -> Half-Day Leave on Saturday, Full-Day Leave on Weekday
    if (!row) {
      dailyEvaluations.push({
        date: dateStr,
        weekday,
        isSaturday,
        isSunday,
        isSpecialHoliday,
        isDutyLeave: false,
        firstPunch: '—',
        lastPunch: '—',
        totalTime: '—',
        workedMinutes: 0,
        status: isSaturday ? 'HALF_DAY_LEAVE' : 'FULL_DAY_LEAVE',
        leaveEquivalent: isSaturday ? 0.5 : 1,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied: isSaturday
          ? 'No attendance entry on Saturday -> Half-Day Leave'
          : 'No attendance entry on working day -> Full-Day Leave',
      });
      continue;
    }

    const firstM = parseTimeToMinutes(row.firstPunch);
    const lastM = parseTimeToMinutes(row.lastPunch);
    const totalTimeM = parseTimeToMinutes(row.totalTime);
    const isDriver = role.id === 'driver';
    const halfDayCutoffMins = isDriver ? 8 * 60 + 16 : 9 * 60 + 1;
    const lateArrivalShortLeaveMaxMins = 90;
    const allowLateShortLeave = role.shortLeaveEligible && !isDriver;

    // 4. Rule 8: Total time 00:00 -> Full worked day (or Sat half-day worked), unless past arrival cutoff
    if (totalTimeM === 0) {
      if (firstM !== null && firstM >= halfDayCutoffMins) {
        const schedStartZero = isSaturday ? role.saturdayStartMins : role.weekdayStartMins;
        const lateMinsZero = Math.max(0, firstM - schedStartZero);

        if (allowLateShortLeave && lateMinsZero <= lateArrivalShortLeaveMaxMins) {
          if (shortLeavesUsed < 2) {
            shortLeavesUsed += 1;
            dailyEvaluations.push({
              date: dateStr,
              weekday,
              isSaturday,
              isSunday,
              isSpecialHoliday,
              isDutyLeave: false,
              firstPunch: row.firstPunch,
              lastPunch: row.lastPunch,
              totalTime: row.totalTime,
              workedMinutes: isSaturday ? 225 : 420,
              status: 'SHORT_LEAVE',
              leaveEquivalent: 0,
              usedShortLeave: true,
              usedUncoveredLate: false,
              coveredLate: false,
              ruleApplied: `Late arrival of ${lateMinsZero}m (<= 1.5h, Total Time 00:00) -> Short Leave (${shortLeavesUsed}/2 monthly)`,
            });
          } else {
            dailyEvaluations.push({
              date: dateStr,
              weekday,
              isSaturday,
              isSunday,
              isSpecialHoliday,
              isDutyLeave: false,
              firstPunch: row.firstPunch,
              lastPunch: row.lastPunch,
              totalTime: row.totalTime,
              workedMinutes: isSaturday ? 225 : 420,
              status: 'HALF_DAY_LEAVE',
              leaveEquivalent: 0.5,
              usedShortLeave: false,
              usedUncoveredLate: false,
              coveredLate: false,
              ruleApplied:
                'Short Leave limit exceeded (>2/month, Total Time 00:00) -> Half-Day Leave',
            });
          }
          continue;
        }

        dailyEvaluations.push({
          date: dateStr,
          weekday,
          isSaturday,
          isSunday,
          isSpecialHoliday,
          isDutyLeave: false,
          firstPunch: row.firstPunch,
          lastPunch: row.lastPunch,
          totalTime: row.totalTime,
          workedMinutes: isSaturday ? 225 : 420,
          status: 'HALF_DAY_LEAVE',
          leaveEquivalent: 0.5,
          usedShortLeave: false,
          usedUncoveredLate: false,
          coveredLate: false,
          ruleApplied: isDriver
            ? 'Driver arrived after 08:15 AM (Total Time 00:00) -> Half-Day Leave'
            : allowLateShortLeave
              ? `Late arrival of ${lateMinsZero}m (> 1.5h limit, Total Time 00:00) -> Half-Day Leave`
              : 'Total Time 00:00 with First Punch at/after 09:01 AM -> Half-Day Leave',
        });
        continue;
      }

      dailyEvaluations.push({
        date: dateStr,
        weekday,
        isSaturday,
        isSunday,
        isSpecialHoliday,
        isDutyLeave: false,
        firstPunch: row.firstPunch,
        lastPunch: row.lastPunch,
        totalTime: row.totalTime,
        workedMinutes: isSaturday ? 225 : 420,
        status: isSaturday ? 'WORKED_SAT_HALF' : 'WORKED_FULL',
        leaveEquivalent: 0,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied: isSaturday
          ? 'Officers leave the premises on official duty -> Half-Day Worked (duty fulfilled)'
          : 'Officers leave the premises on official duty -> Full Worked Day',
      });
      continue;
    }

    const workedMins =
      totalTimeM !== null
        ? totalTimeM
        : firstM !== null && lastM !== null
          ? Math.max(0, lastM - firstM)
          : 0;

    // 5. Saturday Evaluation (3h 45m = 225 mins required)
    if (isSaturday) {
      const schedStart = role.saturdayStartMins; // 08:30 or 08:00
      const schedEnd = role.saturdayEndMins;     // 12:15
      const arrivedAt = firstM ?? schedStart;
      const departedAt = lastM ?? arrivedAt + workedMins;
      const lateMins = Math.max(0, arrivedAt - schedStart);

      if (role.isSubstitute) {
        if (lateMins === 0 && workedMins >= 225) {
          dailyEvaluations.push({
            date: dateStr,
            weekday,
            isSaturday: true,
            isSunday: false,
            isSpecialHoliday: false,
            isDutyLeave: false,
            firstPunch: row.firstPunch,
            lastPunch: row.lastPunch,
            totalTime: row.totalTime,
            workedMinutes: workedMins,
            status: 'WORKED_SAT_HALF',
            leaveEquivalent: 0,
            usedShortLeave: false,
            usedUncoveredLate: false,
            coveredLate: false,
            ruleApplied: 'Saturday 3h 45m+ completed on time -> Half-Day Worked',
          });
        } else {
          dailyEvaluations.push({
            date: dateStr,
            weekday,
            isSaturday: true,
            isSunday: false,
            isSpecialHoliday: false,
            isDutyLeave: false,
            firstPunch: row.firstPunch,
            lastPunch: row.lastPunch,
            totalTime: row.totalTime,
            workedMinutes: workedMins,
            status: 'HALF_DAY_LEAVE',
            leaveEquivalent: 0.5,
            usedShortLeave: false,
            usedUncoveredLate: false,
            coveredLate: false,
            ruleApplied:
              lateMins > 0
                ? 'Substitute arrived late on Saturday (0m grace) -> Half-Day Leave'
                : 'Saturday worked less than 3h 45m -> Half-Day Leave',
          });
        }
        continue;
      }

      // Arrived past cutoff on Saturday -> Half-Day Leave unless Short Leave covers late arrival (<= 1.5h)
      const satShortLeaveOk =
        allowLateShortLeave &&
        lateMins <= lateArrivalShortLeaveMaxMins &&
        workedMins >= 135 &&
        225 - workedMins <= lateArrivalShortLeaveMaxMins;
      if (arrivedAt >= halfDayCutoffMins && !satShortLeaveOk) {
        dailyEvaluations.push({
          date: dateStr,
          weekday,
          isSaturday: true,
          isSunday: false,
          isSpecialHoliday: false,
          isDutyLeave: false,
          firstPunch: row.firstPunch,
          lastPunch: row.lastPunch,
          totalTime: row.totalTime,
          workedMinutes: workedMins,
          status: 'HALF_DAY_LEAVE',
          leaveEquivalent: 0.5,
          usedShortLeave: false,
          usedUncoveredLate: false,
          coveredLate: false,
          ruleApplied: isDriver
            ? 'Driver arrived after 08:15 AM -> Half-Day Leave (even if Saturday duration is covered)'
            : allowLateShortLeave && lateMins > lateArrivalShortLeaveMaxMins
              ? `Late arrival of ${lateMins}m (> 1.5h limit) -> Half-Day Leave`
              : 'Arrived at/after 09:01 AM -> Half-Day Leave (even if Saturday duration is covered)',
        });
        continue;
      }

      // Saturday 3h 45m worked rule + grace cover-up
      const requiredOutWithCover =
        lateMins > 0 && lateMins <= role.graceMinutes ? schedEnd + lateMins : schedEnd;
      const covered = lateMins > 0 && lateMins <= role.graceMinutes && departedAt >= requiredOutWithCover;

      if (workedMins >= 225 && (lateMins === 0 || covered)) {
        if (covered) coveredLateDays += 1;
        dailyEvaluations.push({
          date: dateStr,
          weekday,
          isSaturday: true,
          isSunday: false,
          isSpecialHoliday: false,
          isDutyLeave: false,
          firstPunch: row.firstPunch,
          lastPunch: row.lastPunch,
          totalTime: row.totalTime,
          workedMinutes: workedMins,
          status: 'WORKED_SAT_HALF',
          leaveEquivalent: 0,
          usedShortLeave: false,
          usedUncoveredLate: false,
          coveredLate: covered,
          ruleApplied: covered
            ? `Saturday ${lateMins}m late covered & 3h 45m+ completed`
            : 'Saturday 3h 45m+ worked -> Half-Day Worked (duty fulfilled)',
        });
        continue;
      }

      // Within grace on Saturday but uncovered late
      if (lateMins > 0 && lateMins <= role.graceMinutes && !covered && departedAt >= schedEnd) {
        uncoveredLateCount += 1;
        const withinAllowance = uncoveredLateCount <= 2;
        const canFallbackToShortLeave =
          !withinAllowance &&
          role.shortLeaveEligible &&
          (!isDriver || arrivedAt < halfDayCutoffMins) &&
          lateMins <= lateArrivalShortLeaveMaxMins &&
          workedMins >= 135 &&
          225 - workedMins <= lateArrivalShortLeaveMaxMins &&
          shortLeavesUsed < 2;

        if (canFallbackToShortLeave) {
          shortLeavesUsed += 1;
          dailyEvaluations.push({
            date: dateStr,
            weekday,
            isSaturday: true,
            isSunday: false,
            isSpecialHoliday: false,
            isDutyLeave: false,
            firstPunch: row.firstPunch,
            lastPunch: row.lastPunch,
            totalTime: row.totalTime,
            workedMinutes: workedMins,
            status: 'SHORT_LEAVE',
            leaveEquivalent: 0,
            usedShortLeave: true,
            usedUncoveredLate: true,
            coveredLate: false,
            ruleApplied: `Saturday uncovered late #${uncoveredLateCount} -> Short Leave (${shortLeavesUsed}/2)`,
          });
        } else {
          dailyEvaluations.push({
            date: dateStr,
            weekday,
            isSaturday: true,
            isSunday: false,
            isSpecialHoliday: false,
            isDutyLeave: false,
            firstPunch: row.firstPunch,
            lastPunch: row.lastPunch,
            totalTime: row.totalTime,
            workedMinutes: workedMins,
            status: withinAllowance ? 'WORKED_SAT_HALF' : 'HALF_DAY_LEAVE',
            leaveEquivalent: withinAllowance ? 0 : 0.5,
            usedShortLeave: false,
            usedUncoveredLate: true,
            coveredLate: false,
            ruleApplied: withinAllowance
              ? `Saturday uncovered late (${uncoveredLateCount}/2 allowed) -> Counted as Worked`
              : `Saturday uncovered late #${uncoveredLateCount} (>2/month limit) -> Half-Day Leave`,
          });
        }
        continue;
      }

      // Otherwise Saturday worked < 3h 45m or past grace
      const missedMins = Math.max(0, 225 - workedMins);
      const satLateEligibleForShortLeave =
        allowLateShortLeave &&
        lateMins <= lateArrivalShortLeaveMaxMins &&
        missedMins <= 90 &&
        workedMins >= 135;
      if (
        role.shortLeaveEligible &&
        missedMins <= 90 &&
        workedMins >= 135 &&
        (!isDriver || arrivedAt < halfDayCutoffMins) &&
        (arrivedAt < halfDayCutoffMins || satLateEligibleForShortLeave) &&
        shortLeavesUsed < 2
      ) {
        shortLeavesUsed += 1;
        dailyEvaluations.push({
          date: dateStr,
          weekday,
          isSaturday: true,
          isSunday: false,
          isSpecialHoliday: false,
          isDutyLeave: false,
          firstPunch: row.firstPunch,
          lastPunch: row.lastPunch,
          totalTime: row.totalTime,
          workedMinutes: workedMins,
          status: 'SHORT_LEAVE',
          leaveEquivalent: 0,
          usedShortLeave: true,
          usedUncoveredLate: false,
          coveredLate: false,
          ruleApplied:
            missedMins === 0 && lateMins > role.graceMinutes
              ? `Saturday late arrival of ${lateMins}m (<= 1.5h) -> Short Leave (${shortLeavesUsed}/2)`
              : `Saturday short by ${missedMins}m (<= 1.5h) -> Short Leave (${shortLeavesUsed}/2)`,
        });
      } else {
        dailyEvaluations.push({
          date: dateStr,
          weekday,
          isSaturday: true,
          isSunday: false,
          isSpecialHoliday: false,
          isDutyLeave: false,
          firstPunch: row.firstPunch,
          lastPunch: row.lastPunch,
          totalTime: row.totalTime,
          workedMinutes: workedMins,
          status: 'HALF_DAY_LEAVE',
          leaveEquivalent: 0.5,
          usedShortLeave: false,
          usedUncoveredLate: false,
          coveredLate: false,
          ruleApplied: 'Saturday worked less than 3h 45m -> Half-Day Leave',
        });
      }
      continue;
    }

    // 6. Weekday (Monday–Friday) Evaluation
    const schedStart = role.weekdayStartMins; // 08:30 (510) or 08:00 (480)
    const schedEnd = role.weekdayEndMins;     // 15:30 (930)
    const arrivedAt = firstM ?? schedStart;
    const departedAt = lastM ?? arrivedAt + workedMins;
    const lateMins = Math.max(0, arrivedAt - schedStart);
    const earlyLeaveMins = Math.max(0, schedEnd - departedAt);

    // Substitute Labourer: 0m grace, cannot cover late arrivals, no short leaves
    if (role.isSubstitute) {
      if (lateMins === 0 && departedAt >= schedEnd && workedMins >= 420) {
        dailyEvaluations.push({
          date: dateStr,
          weekday,
          isSaturday: false,
          isSunday: false,
          isSpecialHoliday: false,
          isDutyLeave: false,
          firstPunch: row.firstPunch,
          lastPunch: row.lastPunch,
          totalTime: row.totalTime,
          workedMinutes: workedMins,
          status: 'WORKED_FULL',
          leaveEquivalent: 0,
          usedShortLeave: false,
          usedUncoveredLate: false,
          coveredLate: false,
          ruleApplied: 'Substitute arrived on time & completed full shift',
        });
      } else if (workedMins < 210) {
        dailyEvaluations.push({
          date: dateStr,
          weekday,
          isSaturday: false,
          isSunday: false,
          isSpecialHoliday: false,
          isDutyLeave: false,
          firstPunch: row.firstPunch,
          lastPunch: row.lastPunch,
          totalTime: row.totalTime,
          workedMinutes: workedMins,
          status: 'FULL_DAY_LEAVE',
          leaveEquivalent: 1,
          usedShortLeave: false,
          usedUncoveredLate: false,
          coveredLate: false,
          ruleApplied: 'Substitute worked < 3.5 hours -> Full-Day Leave',
        });
      } else {
        dailyEvaluations.push({
          date: dateStr,
          weekday,
          isSaturday: false,
          isSunday: false,
          isSpecialHoliday: false,
          isDutyLeave: false,
          firstPunch: row.firstPunch,
          lastPunch: row.lastPunch,
          totalTime: row.totalTime,
          workedMinutes: workedMins,
          status: 'HALF_DAY_LEAVE',
          leaveEquivalent: 0.5,
          usedShortLeave: false,
          usedUncoveredLate: false,
          coveredLate: false,
          ruleApplied:
            lateMins > 0
              ? 'Substitute arrived late (0m grace, cannot cover up) -> Half-Day Leave'
              : 'Substitute left before 15:30 -> Half-Day Leave',
        });
      }
      continue;
    }

    // Worked less than 3.5 hours (210 mins) on weekday -> Full-Day Leave
    if (workedMins < 210) {
      dailyEvaluations.push({
        date: dateStr,
        weekday,
        isSaturday: false,
        isSunday: false,
        isSpecialHoliday: false,
        isDutyLeave: false,
        firstPunch: row.firstPunch,
        lastPunch: row.lastPunch,
        totalTime: row.totalTime,
        workedMinutes: workedMins,
        status: 'FULL_DAY_LEAVE',
        leaveEquivalent: 1,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied: 'Worked less than 3.5 hours on weekday -> Full-Day Leave',
      });
      continue;
    }

    // Arrived past cutoff -> Half-Day Leave unless Short Leave covers late arrival (<= 1.5h)
    const weekdayShortLeaveOk =
      allowLateShortLeave &&
      lateMins <= lateArrivalShortLeaveMaxMins &&
      lateMins + earlyLeaveMins <= lateArrivalShortLeaveMaxMins;
    if (arrivedAt >= halfDayCutoffMins && !weekdayShortLeaveOk) {
      dailyEvaluations.push({
        date: dateStr,
        weekday,
        isSaturday: false,
        isSunday: false,
        isSpecialHoliday: false,
        isDutyLeave: false,
        firstPunch: row.firstPunch,
        lastPunch: row.lastPunch,
        totalTime: row.totalTime,
        workedMinutes: workedMins,
        status: 'HALF_DAY_LEAVE',
        leaveEquivalent: 0.5,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied: isDriver
          ? 'Driver arrived after 08:15 AM -> Half-Day Leave (even if 7-hour duration is covered)'
          : allowLateShortLeave && lateMins > lateArrivalShortLeaveMaxMins
            ? `Late arrival of ${lateMins}m (> 1.5h limit) -> Half-Day Leave`
            : 'Arrived at/after 09:01 AM -> Half-Day Leave (even if 7-hour duration is covered)',
      });
      continue;
    }

    // On-time or Covered Late within Grace Period
    const requiredEndWithCover =
      lateMins > 0 && lateMins <= role.graceMinutes ? schedEnd + lateMins : schedEnd;
    const isCoveredLate =
      lateMins > 0 && lateMins <= role.graceMinutes && departedAt >= requiredEndWithCover;

    if ((lateMins === 0 && earlyLeaveMins === 0) || isCoveredLate) {
      if (isCoveredLate) coveredLateDays += 1;
      dailyEvaluations.push({
        date: dateStr,
        weekday,
        isSaturday: false,
        isSunday: false,
        isSpecialHoliday: false,
        isDutyLeave: false,
        firstPunch: row.firstPunch,
        lastPunch: row.lastPunch,
        totalTime: row.totalTime,
        workedMinutes: workedMins,
        status: 'WORKED_FULL',
        leaveEquivalent: 0,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: isCoveredLate,
        ruleApplied: isCoveredLate
          ? `Arrived ${lateMins}m late (within ${role.graceMinutes}m grace) & covered until ${formatMinutesToHHMM(requiredEndWithCover)}`
          : 'Full scheduled weekday completed',
      });
      continue;
    }

    // Rule 9: Weekday 7 hours (420 mins) worked -> Full Worked Day (when not violating cutoff, and checking uncovered late)
    // Case A: Arrived within grace period, left at/after 15:30, but did not cover late minutes
    if (lateMins > 0 && lateMins <= role.graceMinutes && earlyLeaveMins === 0) {
      uncoveredLateCount += 1;
      if (uncoveredLateCount <= 2) {
        dailyEvaluations.push({
          date: dateStr,
          weekday,
          isSaturday: false,
          isSunday: false,
          isSpecialHoliday: false,
          isDutyLeave: false,
          firstPunch: row.firstPunch,
          lastPunch: row.lastPunch,
          totalTime: row.totalTime,
          workedMinutes: workedMins,
          status: 'WORKED_FULL',
          leaveEquivalent: 0,
          usedShortLeave: false,
          usedUncoveredLate: true,
          coveredLate: false,
          ruleApplied: `Uncovered late arrival (${uncoveredLateCount}/2 allowed) -> Counted as Worked Day`,
        });
      } else if (
        role.shortLeaveEligible &&
        (!isDriver || arrivedAt < halfDayCutoffMins) &&
        lateMins <= lateArrivalShortLeaveMaxMins &&
        shortLeavesUsed < 2
      ) {
        shortLeavesUsed += 1;
        dailyEvaluations.push({
          date: dateStr,
          weekday,
          isSaturday: false,
          isSunday: false,
          isSpecialHoliday: false,
          isDutyLeave: false,
          firstPunch: row.firstPunch,
          lastPunch: row.lastPunch,
          totalTime: row.totalTime,
          workedMinutes: workedMins,
          status: 'SHORT_LEAVE',
          leaveEquivalent: 0,
          usedShortLeave: true,
          usedUncoveredLate: true,
          coveredLate: false,
          ruleApplied: `Uncovered late arrival #${uncoveredLateCount} (>2/month limit) -> Short Leave (${shortLeavesUsed}/2 monthly)`,
        });
      } else {
        dailyEvaluations.push({
          date: dateStr,
          weekday,
          isSaturday: false,
          isSunday: false,
          isSpecialHoliday: false,
          isDutyLeave: false,
          firstPunch: row.firstPunch,
          lastPunch: row.lastPunch,
          totalTime: row.totalTime,
          workedMinutes: workedMins,
          status: 'HALF_DAY_LEAVE',
          leaveEquivalent: 0.5,
          usedShortLeave: false,
          usedUncoveredLate: true,
          coveredLate: false,
          ruleApplied: `Uncovered late arrival #${uncoveredLateCount} (>2/month limit) -> Half-Day Leave`,
        });
      }
      continue;
    }

    // Case B: Worked >= 7 hours (420 mins) on weekday (e.g. Support staff 8:00-15:30 is 7.5h, arriving 8:20 and staying 15:30 is 7h10m!)
    if (workedMins >= 420 && lateMins <= role.graceMinutes) {
      dailyEvaluations.push({
        date: dateStr,
        weekday,
        isSaturday: false,
        isSunday: false,
        isSpecialHoliday: false,
        isDutyLeave: false,
        firstPunch: row.firstPunch,
        lastPunch: row.lastPunch,
        totalTime: row.totalTime,
        workedMinutes: workedMins,
        status: 'WORKED_FULL',
        leaveEquivalent: 0,
        usedShortLeave: false,
        usedUncoveredLate: false,
        coveredLate: false,
        ruleApplied: 'Worked 7+ hours on weekday -> Full Worked Day',
      });
      continue;
    }

    // Case C: Short Leave vs Half-Day Leave evaluation
    // Missed minutes relative to standard shift (or shortfall from 7 hours if covered)
    const missedMins = lateMins + earlyLeaveMins;
    const isShortLeaveEligibleDuration = missedMins > 0 && missedMins <= 90; // up to 1.5 hours

    if (role.shortLeaveEligible && isShortLeaveEligibleDuration) {
      if (shortLeavesUsed < 2) {
        shortLeavesUsed += 1;
        dailyEvaluations.push({
          date: dateStr,
          weekday,
          isSaturday: false,
          isSunday: false,
          isSpecialHoliday: false,
          isDutyLeave: false,
          firstPunch: row.firstPunch,
          lastPunch: row.lastPunch,
          totalTime: row.totalTime,
          workedMinutes: workedMins,
          status: 'SHORT_LEAVE',
          leaveEquivalent: 0,
          usedShortLeave: true,
          usedUncoveredLate: false,
          coveredLate: false,
          ruleApplied:
            lateMins > role.graceMinutes && earlyLeaveMins === 0
              ? `Late arrival of ${lateMins}m (<= 1.5h) -> Short Leave (${shortLeavesUsed}/2 monthly)`
              : `Absence of ${missedMins}m (<= 1.5h) -> Short Leave (${shortLeavesUsed}/2 monthly)`,
        });
      } else {
        dailyEvaluations.push({
          date: dateStr,
          weekday,
          isSaturday: false,
          isSunday: false,
          isSpecialHoliday: false,
          isDutyLeave: false,
          firstPunch: row.firstPunch,
          lastPunch: row.lastPunch,
          totalTime: row.totalTime,
          workedMinutes: workedMins,
          status: 'HALF_DAY_LEAVE',
          leaveEquivalent: 0.5,
          usedShortLeave: false,
          usedUncoveredLate: false,
          coveredLate: false,
          ruleApplied: 'Short Leave limit exceeded (>2/month) -> Half-Day Leave',
        });
      }
      continue;
    }

    // Otherwise Half-Day Leave (e.g. >1.5h absence, or non-short-leave role)
    dailyEvaluations.push({
      date: dateStr,
      weekday,
      isSaturday: false,
      isSunday: false,
      isSpecialHoliday: false,
      isDutyLeave: false,
      firstPunch: row.firstPunch,
      lastPunch: row.lastPunch,
      totalTime: row.totalTime,
      workedMinutes: workedMins,
      status: 'HALF_DAY_LEAVE',
      leaveEquivalent: 0.5,
      usedShortLeave: false,
      usedUncoveredLate: false,
      coveredLate: false,
      ruleApplied: !role.shortLeaveEligible
        ? 'Short Leave not eligible for this role -> Half-Day Leave'
        : `Absence of ${missedMins}m (> 1.5h limit) -> Half-Day Leave`,
    });
  }

  let scheduledWorkingDays = 0;
  let fullDaysWorked = 0;
  let saturdayHalfDaysWorked = 0;
  let dutyLeaves = 0;
  let holidays = 0;
  let halfDayLeaves = 0;
  let fullDayLeaves = 0;

  for (const ev of dailyEvaluations) {
    if (ev.status !== 'HOLIDAY' && ev.status !== 'SHIFT_CONT') {
      scheduledWorkingDays += 1;
    }
    if (ev.status === 'WORKED_FULL') fullDaysWorked += 1;
    else if (ev.status === 'WORKED_SAT_HALF') saturdayHalfDaysWorked += 1;
    else if (ev.status === 'DUTY_LEAVE') dutyLeaves += 1;
    else if (ev.status === 'HOLIDAY') holidays += 1;
    else if (ev.status === 'HALF_DAY_LEAVE') halfDayLeaves += 1;
    else if (ev.status === 'FULL_DAY_LEAVE') fullDayLeaves += 1;
  }

  return {
    employeeId: employee.employeeId,
    firstName: employee.firstName,
    department: employee.department,
    role,
    scheduledWorkingDays,
    fullDaysWorked,
    saturdayHalfDaysWorked,
    dutyLeaves,
    holidays,
    shortLeavesUsed,
    halfDayLeaves,
    fullDayLeaves,
    totalLeaveDays: fullDayLeaves + halfDayLeaves * 0.5,
    uncoveredLateDaysUsed: uncoveredLateCount,
    coveredLateDays,
    dailyEvaluations,
  };
}
