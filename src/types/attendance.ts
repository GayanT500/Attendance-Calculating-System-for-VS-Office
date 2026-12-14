export type StaffRoleId =
  | 'veterinary_officer'
  | 'livestock_instructor'
  | 'development_officer'
  | 'management_service_officer'
  | 'driver'
  | 'kks'
  | 'labourer'
  | 'dispensary_labourer'
  | 'center_caretaker'
  | 'substitute_labourer'
  | 'substitute_caretaker';

export type StaffGroup = 'field_officer' | 'office_officer' | 'support_staff' | 'night_shift' | 'substitute';

export interface StaffRoleDefinition {
  id: StaffRoleId;
  label: string;
  sinhalaLabel: string;
  group: StaffGroup;
  isFieldOfficer: boolean;
  isCaretaker: boolean;
  isSubstitute: boolean;
  shortLeaveEligible: boolean;
  graceMinutes: number;
  canCoverLate: boolean;
  weekdayStartMins: number; // minutes from 00:00
  weekdayEndMins: number;   // minutes from 00:00 (for overnight, end is next day)
  saturdayStartMins: number;
  saturdayEndMins: number;
  scheduleSummary: string;
}

export const STAFF_ROLES: StaffRoleDefinition[] = [
  {
    id: 'veterinary_officer',
    label: 'Veterinary Surgeon',
    sinhalaLabel: 'පශු වෛද්‍ය නිලධාරී',
    group: 'field_officer',
    isFieldOfficer: true,
    isCaretaker: false,
    isSubstitute: false,
    shortLeaveEligible: false,
    graceMinutes: 30,
    canCoverLate: true,
    weekdayStartMins: 8 * 60 + 30,
    weekdayEndMins: 15 * 60 + 30,
    saturdayStartMins: 8 * 60 + 30,
    saturdayEndMins: 12 * 60 + 15,
    scheduleSummary: 'Mon–Fri 08:30–15:30 · Sat 08:30–12:15 · 30m grace · Field Officer',
  },
  {
    id: 'livestock_instructor',
    label: 'Livestock Development Instructor',
    sinhalaLabel: 'සත්ත්ව සංවර්ධන උපදේශක',
    group: 'field_officer',
    isFieldOfficer: true,
    isCaretaker: false,
    isSubstitute: false,
    shortLeaveEligible: false,
    graceMinutes: 30,
    canCoverLate: true,
    weekdayStartMins: 8 * 60 + 30,
    weekdayEndMins: 15 * 60 + 30,
    saturdayStartMins: 8 * 60 + 30,
    saturdayEndMins: 12 * 60 + 15,
    scheduleSummary: 'Mon–Fri 08:30–15:30 · Sat 08:30–12:15 · 30m grace · Field Officer',
  },
  {
    id: 'development_officer',
    label: 'Development Officer',
    sinhalaLabel: 'සංවර්ධන නිලධාරී',
    group: 'field_officer',
    isFieldOfficer: true,
    isCaretaker: false,
    isSubstitute: false,
    shortLeaveEligible: false,
    graceMinutes: 30,
    canCoverLate: true,
    weekdayStartMins: 8 * 60 + 30,
    weekdayEndMins: 15 * 60 + 30,
    saturdayStartMins: 8 * 60 + 30,
    saturdayEndMins: 12 * 60 + 15,
    scheduleSummary: 'Mon–Fri 08:30–15:30 · Sat 08:30–12:15 · 30m grace · Field Officer',
  },
  {
    id: 'management_service_officer',
    label: 'Management Service Officer',
    sinhalaLabel: 'කළමනාකරණ සේවා නිලධාරී',
    group: 'office_officer',
    isFieldOfficer: false,
    isCaretaker: false,
    isSubstitute: false,
    shortLeaveEligible: true,
    graceMinutes: 30,
    canCoverLate: true,
    weekdayStartMins: 8 * 60 + 30,
    weekdayEndMins: 15 * 60 + 30,
    saturdayStartMins: 8 * 60 + 30,
    saturdayEndMins: 12 * 60 + 15,
    scheduleSummary: 'Mon–Fri 08:30–15:30 · Sat 08:30–12:15 · 30m grace · Short Leave eligible',
  },
  {
    id: 'driver',
    label: 'Driver',
    sinhalaLabel: 'රියදුරු',
    group: 'support_staff',
    isFieldOfficer: false,
    isCaretaker: false,
    isSubstitute: false,
    shortLeaveEligible: true,
    graceMinutes: 15,
    canCoverLate: true,
    weekdayStartMins: 8 * 60,
    weekdayEndMins: 15 * 60 + 30,
    saturdayStartMins: 8 * 60,
    saturdayEndMins: 12 * 60 + 15,
    scheduleSummary: 'Mon–Fri 08:00–15:30 · Sat 08:00–12:15 · 15m grace · After 08:15 = Half-Day',
  },
  {
    id: 'kks',
    label: 'Office Assistant (KKS)',
    sinhalaLabel: 'කාර්යාල කාර්ය සහායක (කා.කා.ස)',
    group: 'support_staff',
    isFieldOfficer: false,
    isCaretaker: false,
    isSubstitute: false,
    shortLeaveEligible: true,
    graceMinutes: 15,
    canCoverLate: true,
    weekdayStartMins: 8 * 60,
    weekdayEndMins: 15 * 60 + 30,
    saturdayStartMins: 8 * 60,
    saturdayEndMins: 12 * 60 + 15,
    scheduleSummary: 'Mon–Fri 08:00–15:30 · Sat 08:00–12:15 · 15m grace · Short Leave eligible',
  },
  {
    id: 'labourer',
    label: 'Labourer',
    sinhalaLabel: 'කම්කරු',
    group: 'support_staff',
    isFieldOfficer: false,
    isCaretaker: false,
    isSubstitute: false,
    shortLeaveEligible: true,
    graceMinutes: 15,
    canCoverLate: true,
    weekdayStartMins: 8 * 60,
    weekdayEndMins: 15 * 60 + 30,
    saturdayStartMins: 8 * 60,
    saturdayEndMins: 12 * 60 + 15,
    scheduleSummary: 'Mon–Fri 08:00–15:30 · Sat 08:00–12:15 · 15m grace · Short Leave eligible',
  },
  {
    id: 'dispensary_labourer',
    label: 'Dispensary Assistant',
    sinhalaLabel: 'දිස්පැන්සරි කම්කරු',
    group: 'support_staff',
    isFieldOfficer: false,
    isCaretaker: false,
    isSubstitute: false,
    shortLeaveEligible: true,
    graceMinutes: 15,
    canCoverLate: true,
    weekdayStartMins: 8 * 60,
    weekdayEndMins: 15 * 60 + 30,
    saturdayStartMins: 8 * 60,
    saturdayEndMins: 12 * 60 + 15,
    scheduleSummary: 'Mon–Fri 08:00–15:30 · Sat 08:00–12:15 · 15m grace · Short Leave eligible',
  },
  {
    id: 'center_caretaker',
    label: 'Center Caretaker',
    sinhalaLabel: 'මධ්‍යස්ථාන භාරකරු',
    group: 'night_shift',
    isFieldOfficer: false,
    isCaretaker: true,
    isSubstitute: false,
    shortLeaveEligible: false,
    graceMinutes: 15,
    canCoverLate: true,
    weekdayStartMins: 15 * 60,
    weekdayEndMins: 8 * 60, // next day
    saturdayStartMins: 11 * 60 + 45,
    saturdayEndMins: 8 * 60, // Monday 08:00
    scheduleSummary: 'Mon–Fri 15:00–08:00 (+1d) · Sat 11:45–Mon 08:00 · 15m grace · Works holidays',
  },
  {
    id: 'substitute_labourer',
    label: 'Substitute Labourer',
    sinhalaLabel: 'ආදේශක කම්කරු',
    group: 'substitute',
    isFieldOfficer: false,
    isCaretaker: false,
    isSubstitute: true,
    shortLeaveEligible: false,
    graceMinutes: 0,
    canCoverLate: false,
    weekdayStartMins: 8 * 60,
    weekdayEndMins: 15 * 60 + 30,
    saturdayStartMins: 8 * 60,
    saturdayEndMins: 12 * 60 + 15,
    scheduleSummary: 'Mon–Fri 08:00–15:30 · Sat 08:00–12:15 · 0m grace · No cover-up / No short leave',
  },
  {
    id: 'substitute_caretaker',
    label: 'Substitute Center Caretaker',
    sinhalaLabel: 'ආදේශක මධ්‍යස්ථාන භාරකරු',
    group: 'substitute',
    isFieldOfficer: false,
    isCaretaker: true,
    isSubstitute: true,
    shortLeaveEligible: false,
    graceMinutes: 0,
    canCoverLate: false,
    weekdayStartMins: 15 * 60,
    weekdayEndMins: 8 * 60,
    saturdayStartMins: 11 * 60 + 45,
    saturdayEndMins: 8 * 60,
    scheduleSummary: 'Mon–Fri 15:00–08:00 (+1d) · Sat 11:45–Mon 08:00 · 0m grace · Works holidays',
  },
];

export const ROLE_MAP: Record<StaffRoleId, StaffRoleDefinition> = STAFF_ROLES.reduce(
  (acc, role) => {
    acc[role.id] = role;
    return acc;
  },
  Object.create(null) as Record<StaffRoleId, StaffRoleDefinition>
);

export function isValidStaffRoleId(value: string): value is StaffRoleId {
  return typeof value === 'string' && Object.hasOwn(ROLE_MAP, value);
}

export interface RawAttendanceRow {
  rowNumber: number;
  employeeId: string;
  firstName: string;
  department: string;
  date: string; // YYYY-MM-DD
  weekday: string;
  firstPunch: string; // HH:mm
  lastPunch: string; // HH:mm
  totalTime: string; // HH:mm
  ignored: boolean;
  ignoreReason?: string;
}

export interface EmployeeProfile {
  employeeId: string;
  firstName: string;
  department: string;
  roleId: StaffRoleId;
  entryCount: number;
}

export type DayStatus =
  | 'WORKED_FULL'
  | 'WORKED_SAT_HALF'
  | 'DUTY_LEAVE'
  | 'HOLIDAY'
  | 'SHIFT_CONT'
  | 'SHORT_LEAVE'
  | 'HALF_DAY_LEAVE'
  | 'FULL_DAY_LEAVE';

export interface DailyEvaluation {
  date: string; // YYYY-MM-DD
  weekday: string;
  isSaturday: boolean;
  isSunday: boolean;
  isSpecialHoliday: boolean;
  isDutyLeave: boolean;
  firstPunch: string;
  lastPunch: string;
  totalTime: string;
  workedMinutes: number | null;
  status: DayStatus;
  leaveEquivalent: number; // 0, 0.5, 1
  usedShortLeave: boolean;
  usedUncoveredLate: boolean;
  coveredLate: boolean;
  ruleApplied: string;
}

export interface EmployeeSummary {
  employeeId: string;
  firstName: string;
  department: string;
  role: StaffRoleDefinition;
  scheduledWorkingDays: number;
  fullDaysWorked: number;
  saturdayHalfDaysWorked: number;
  dutyLeaves: number;
  holidays: number;
  shortLeavesUsed: number;
  halfDayLeaves: number;
  fullDayLeaves: number;
  totalLeaveDays: number; // fullDayLeaves + halfDayLeaves * 0.5
  uncoveredLateDaysUsed: number;
  coveredLateDays: number;
  dailyEvaluations: DailyEvaluation[];
}
