import * as XLSX from 'xlsx';
import writeXlsxFile, {
  type CellObject,
  type FileContent,
  type Row,
  type Sheet,
} from 'write-excel-file/browser';
import {
  DayStatus,
  EmployeeProfile,
  EmployeeSummary,
  RawAttendanceRow,
  StaffRoleId,
} from '../types/attendance';
import { getWeekdayName, isValidIsoDate } from './attendanceEngine';

export const MAX_UPLOAD_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
export const ALLOWED_SPREADSHEET_EXTENSIONS = ['.xlsx', '.xls', '.csv'] as const;
const MAX_PARSED_ROWS = 50_000;
const MAX_PARSED_COLUMNS = 100;
const MAX_CELL_LENGTH = 200;
const RESERVED_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isReservedObjectKey(value: string): boolean {
  return RESERVED_OBJECT_KEYS.has(value.trim().toLowerCase());
}

export function sanitizeTextInput(
  value: unknown,
  maxLen = MAX_CELL_LENGTH,
  trim = true
): string {
  const cleaned = String(value ?? '').replace(
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g,
    ''
  );
  return (trim ? cleaned.trim() : cleaned).slice(0, maxLen);
}

export function validateSpreadsheetFile(file: File): string | null {
  const lowerName = (file.name || '').trim().toLowerCase();
  const hasAllowedExt = ALLOWED_SPREADSHEET_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  );
  if (!hasAllowedExt) {
    return 'Unsupported file type. Please upload a .xlsx, .xls, or .csv file.';
  }
  if (file.size <= 0) {
    return 'The selected file is empty.';
  }
  if (file.size > MAX_UPLOAD_FILE_BYTES) {
    return 'File is too large (maximum allowed size is 15 MB).';
  }
  return null;
}

function startsWithBytes(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    if (bytes[i] !== signature[i]) return false;
  }
  return true;
}

function hasDisallowedBinaryHeader(bytes: Uint8Array): boolean {
  const disallowedSignatures: number[][] = [
    [0x4d, 0x5a], // PE/DOS executable (MZ)
    [0x7f, 0x45, 0x4c, 0x46], // ELF binary
    [0xfe, 0xed, 0xfa, 0xce], // Mach-O 32-bit BE
    [0xfe, 0xed, 0xfa, 0xcf], // Mach-O 64-bit BE
    [0xce, 0xfa, 0xed, 0xfe], // Mach-O 32-bit LE
    [0xcf, 0xfa, 0xed, 0xfe], // Mach-O 64-bit LE
    [0xca, 0xfe, 0xba, 0xbe], // Mach-O universal / Java class
    [0x25, 0x50, 0x44, 0x46, 0x2d], // %PDF-
    [0x89, 0x50, 0x4e, 0x47], // PNG
    [0xff, 0xd8, 0xff], // JPEG
    [0x47, 0x49, 0x46, 0x38], // GIF8
    [0x52, 0x61, 0x72, 0x21], // RAR
    [0x37, 0x7a, 0xbc, 0xaf], // 7z
    [0x1f, 0x8b], // GZIP
  ];
  return disallowedSignatures.some((sig) => startsWithBytes(bytes, sig));
}

function verifySpreadsheetFileSignature(fileName: string, buffer: ArrayBuffer): string | null {
  const lowerName = (fileName || '').trim().toLowerCase();
  const sample = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 512));
  if (sample.length === 0) {
    return 'The selected file is empty.';
  }

  if (hasDisallowedBinaryHeader(sample)) {
    return 'The selected file header does not match a valid spreadsheet document.';
  }

  const isZip =
    startsWithBytes(sample, [0x50, 0x4b, 0x03, 0x04]) ||
    startsWithBytes(sample, [0x50, 0x4b, 0x05, 0x06]) ||
    startsWithBytes(sample, [0x50, 0x4b, 0x07, 0x08]);

  if (lowerName.endsWith('.xlsx')) {
    if (!isZip) {
      return 'Invalid .xlsx file signature. Please upload a genuine Excel (.xlsx) workbook.';
    }
    return null;
  }

  const isOle2 = startsWithBytes(sample, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  const isUtf16Bom =
    startsWithBytes(sample, [0xff, 0xfe]) || startsWithBytes(sample, [0xfe, 0xff]);
  const hasNulByte = sample.some((b) => b === 0);

  if (lowerName.endsWith('.xls')) {
    if (!isOle2 && !isZip && !isUtf16Bom && hasNulByte) {
      return 'Invalid .xls file content detected. Please upload a genuine spreadsheet file.';
    }
    return null;
  }

  if (lowerName.endsWith('.csv')) {
    if (isZip || isOle2 || (!isUtf16Bom && hasNulByte)) {
      return 'Invalid .csv text content detected. Please upload a plain-text CSV file.';
    }
  }

  return null;
}

function cleanCellText(value: unknown, maxLen = MAX_CELL_LENGTH): string {
  return sanitizeTextInput(value, maxLen);
}

function sanitizeExcelCell(value: string | number): string | number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  const str = String(value ?? '');
  const trimmedStart = str.trimStart();
  if (/^[=+\-@\t\r\n|]/.test(str) || /^[=+\-@\t\r\n|]/.test(trimmedStart)) {
    return `'${str}`;
  }
  return str;
}

function normalizeHeader(h: string): string {
  return String(h || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ');
}

function excelSerialToDateString(serial: number): string {
  // Excel epoch starts 1899-12-30
  const utcDays = Math.floor(serial - 25569);
  const utcValue = utcDays * 86400 * 1000;
  const date = new Date(utcValue);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeDateCell(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  if (typeof value === 'number' && value > 20000 && value < 80000) {
    return excelSerialToDateString(value);
  }

  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }

  // Handle DD/MM/YYYY or MM/DD/YYYY
  const slashMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slashMatch) {
    const p1 = Number(slashMatch[1]);
    const p2 = Number(slashMatch[2]);
    const y = Number(slashMatch[3]);
    // Assume DD/MM/YYYY if first part > 12, else MM/DD/YYYY or DD/MM/YYYY (Sri Lanka standard DD/MM/YYYY)
    const day = p1 > 12 ? p1 : p2 > 12 ? p2 : p1;
    const month = p1 > 12 ? p2 : p2 > 12 ? p1 : p2;
    return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return str;
}

function normalizeTimeCell(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const h = String(value.getHours()).padStart(2, '0');
    const m = String(value.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }

  if (typeof value === 'number') {
    // Excel time fraction of 24 hours
    const fraction = value >= 1 ? value % 1 : value;
    const totalMinutes = Math.round(fraction * 24 * 60);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  const str = String(value).trim();
  const match = str.match(/^(\d{1,2})[:.](\d{2})(?::\d{2})?(?:\s*(AM|PM))?$/i);
  if (match) {
    let h = Number(match[1]);
    const m = Number(match[2]);
    const ampm = match[3]?.toUpperCase();
    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  return str;
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const cand of candidates) {
    const normCand = normalizeHeader(cand);
    const exact = headers.findIndex((h) => h === normCand);
    if (exact !== -1) return exact;
  }
  for (const cand of candidates) {
    const normCand = normalizeHeader(cand);
    const partial = headers.findIndex((h) => h.includes(normCand));
    if (partial !== -1) return partial;
  }
  return -1;
}

export async function parseAttendanceExcelFile(file: File): Promise<{
  rows: RawAttendanceRow[];
  sheetName: string;
}> {
  const validationError = validateSpreadsheetFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const buffer = await file.arrayBuffer();
  const signatureError = verifySpreadsheetFileSignature(file.name, buffer);
  if (signatureError) {
    throw new Error(signatureError);
  }

  const workbook = XLSX.read(buffer, {
    type: 'array',
    sheetRows: MAX_PARSED_ROWS + 25,
    cellDates: false,
    cellFormula: false,
    cellHTML: false,
    cellStyles: false,
  });
  const rawSheetName = workbook.SheetNames[0];
  if (!rawSheetName) {
    throw new Error('No worksheets found in the uploaded file.');
  }
  const sheetName = sanitizeTextInput(rawSheetName, 100) || 'Sheet1';

  const worksheet = workbook.Sheets[rawSheetName];
  if (!worksheet) {
    throw new Error('The primary worksheet could not be read.');
  }

  let boundedRange: XLSX.Range | undefined;
  if (worksheet['!ref']) {
    const decoded = XLSX.utils.decode_range(worksheet['!ref']);
    boundedRange = {
      s: { r: decoded.s.r, c: decoded.s.c },
      e: {
        r: Math.min(decoded.e.r, decoded.s.r + MAX_PARSED_ROWS + 24),
        c: Math.min(decoded.e.c, decoded.s.c + MAX_PARSED_COLUMNS - 1),
      },
    };
  }

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: '',
    raw: true,
    range: boundedRange,
  });

  if (matrix.length === 0) {
    throw new Error('The uploaded Excel sheet contains no data rows.');
  }

  // Scan top rows to find the actual header row (supports title rows like "First & Last" in Row 1)
  let headerRowIdx = -1;
  let colEmpId = -1;
  let colFirstName = -1;
  let colDepartment = -1;
  let colDate = -1;
  let colWeekday = -1;
  let colFirstPunch = -1;
  let colLastPunch = -1;
  let colTotalTime = -1;

  const scanLimit = Math.min(matrix.length, 20);
  for (let r = 0; r < scanLimit; r++) {
    const rowCells = (matrix[r] || []).map((cell) => normalizeHeader(String(cell ?? '')));
    const empIdx = findColumnIndex(rowCells, ['Employee ID', 'Emp ID', 'EmpID']);
    const dateIdx = findColumnIndex(rowCells, ['Date', 'Attendance Date']);
    const firstPunchIdx = findColumnIndex(rowCells, ['First Punch', 'In Time', 'Check In', 'Time In']);

    if (empIdx !== -1 && (dateIdx !== -1 || firstPunchIdx !== -1)) {
      headerRowIdx = r;
      colEmpId = empIdx;
      colFirstName = findColumnIndex(rowCells, ['First Name', 'Employee Name', 'Name']);
      colDepartment = findColumnIndex(rowCells, ['Department', 'Dept', 'Office', 'Branch']);
      colDate = dateIdx;
      colWeekday = findColumnIndex(rowCells, ['Weekday', 'Day']);
      colFirstPunch = firstPunchIdx;
      colLastPunch = findColumnIndex(rowCells, ['Last Punch', 'Out Time', 'Check Out', 'Time Out']);
      colTotalTime = findColumnIndex(rowCells, ['Total Time', 'Work Time', 'Duration', 'Hours']);
      break;
    }
  }

  if (headerRowIdx === -1 || colEmpId === -1) {
    throw new Error(
      'Could not detect the header row (expected Employee ID, Date, First Punch, Last Punch, Total Time).'
    );
  }

  const parsedRows: RawAttendanceRow[] = [];

  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    if (parsedRows.length >= MAX_PARSED_ROWS) {
      throw new Error(
        `This sheet exceeds the maximum limit of ${MAX_PARSED_ROWS.toLocaleString()} attendance rows.`
      );
    }

    const cells = matrix[r] || [];
    const rowNumber = r + 1; // 1-based Excel row number
    const rawEmpId = cleanCellText(cells[colEmpId], 64);

    if (!rawEmpId) continue;

    const firstName = colFirstName !== -1 ? cleanCellText(cells[colFirstName], 100) : '';
    const department = colDepartment !== -1 ? cleanCellText(cells[colDepartment], 100) : '';
    const date = colDate !== -1 ? normalizeDateCell(cells[colDate]) : '';
    const rawWeekday = colWeekday !== -1 ? cleanCellText(cells[colWeekday], 32) : '';
    const weekday = rawWeekday || (date && isValidIsoDate(date) ? getWeekdayName(date) : '');
    const firstPunch = colFirstPunch !== -1 ? normalizeTimeCell(cells[colFirstPunch]) : '';
    const lastPunch = colLastPunch !== -1 ? normalizeTimeCell(cells[colLastPunch]) : '';
    const totalTime = colTotalTime !== -1 ? normalizeTimeCell(cells[colTotalTime]) : '';

    const startsWithNumber = /^\d/.test(rawEmpId);
    const isReservedKey = RESERVED_OBJECT_KEYS.has(rawEmpId.toLowerCase());
    const ignored = startsWithNumber || isReservedKey;

    parsedRows.push({
      rowNumber,
      employeeId: rawEmpId,
      firstName,
      department,
      date,
      weekday,
      firstPunch,
      lastPunch,
      totalTime: totalTime || '00:00',
      ignored,
      ignoreReason: startsWithNumber
        ? 'Employee ID starts with a numeric digit'
        : isReservedKey
          ? 'Reserved identifier ignored for safety'
          : undefined,
    });
  }

  if (parsedRows.length === 0) {
    throw new Error('No attendance records found below the header row.');
  }

  return { rows: parsedRows, sheetName };
}

export function extractUniqueEmployees(
  rows: RawAttendanceRow[],
  existingProfiles?: EmployeeProfile[]
): EmployeeProfile[] {
  const existingMap = new Map<string, EmployeeProfile>();
  if (existingProfiles) {
    existingProfiles.forEach((p) => existingMap.set(p.employeeId, p));
  }

  const map = new Map<string, EmployeeProfile>();

  for (const row of rows) {
    if (row.ignored) continue;
    const prev = map.get(row.employeeId);
    if (prev) {
      prev.entryCount += 1;
      if (!prev.firstName && row.firstName) prev.firstName = row.firstName;
      if (!prev.department && row.department) prev.department = row.department;
    } else {
      const saved = existingMap.get(row.employeeId);
      map.set(row.employeeId, {
        employeeId: row.employeeId,
        firstName: row.firstName || saved?.firstName || '',
        department: row.department || saved?.department || '',
        roleId: saved?.roleId || guessRoleFromProfile(row.employeeId, row.firstName),
        entryCount: 1,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => a.employeeId.localeCompare(b.employeeId));
}

function guessRoleFromProfile(empId: string, firstName: string): StaffRoleId {
  const upperId = empId.toUpperCase();
  const upperName = (firstName || '').trim().toUpperCase();
  if (upperName.startsWith('DR') || upperId.includes('VET') || upperId.startsWith('VO')) {
    return 'veterinary_officer';
  }
  if (upperId.includes('LDI')) return 'livestock_instructor';
  if (upperId.includes('DO')) return 'development_officer';
  if (upperId.includes('MSO')) return 'management_service_officer';
  if (upperId.includes('DRV')) return 'driver';
  if (upperId.includes('KKS')) return 'kks';
  if (upperId.includes('WATCH') || upperId.includes('CT')) return 'center_caretaker';
  if (upperId.includes('SUB')) return 'substitute_labourer';
  return 'management_service_officer';
}

export interface ExportExcelOptions {
  selectedEmployeeIds?: string[];
  includeSummary?: boolean;
  auditLayout?: 'per_employee' | 'combined';
}

function formatOutcomeForExcel(status: DayStatus): string {
  switch (status) {
    case 'WORKED_FULL':
      return 'Worked (Full Day)';
    case 'WORKED_SAT_HALF':
      return 'Worked (Sat 3h 45m)';
    case 'DUTY_LEAVE':
      return 'Duty Leave (Worked)';
    case 'HOLIDAY':
      return 'Holiday';
    case 'SHIFT_CONT':
      return 'Weekend Shift Cont.';
    case 'SHORT_LEAVE':
      return 'Short Leave';
    case 'HALF_DAY_LEAVE':
      return 'Half-Day Leave';
    case 'FULL_DAY_LEAVE':
      return 'Full-Day Leave';
  }
}

interface StatusExcelTheme {
  rowBg: string;
  badgeBg: string;
  badgeText: string;
  muted?: boolean;
}

function getStatusExcelTheme(status: DayStatus, zebraBg: string): StatusExcelTheme {
  switch (status) {
    case 'WORKED_FULL':
      return { rowBg: zebraBg, badgeBg: '#DCFCE7', badgeText: '#166534' };
    case 'WORKED_SAT_HALF':
      return { rowBg: '#F0FDF4', badgeBg: '#D1FAE5', badgeText: '#065F46' };
    case 'DUTY_LEAVE':
      return { rowBg: '#F0FDFA', badgeBg: '#CCFBF1', badgeText: '#0F766E' };
    case 'HOLIDAY':
      return { rowBg: '#EEF2FF', badgeBg: '#E0E7FF', badgeText: '#4338CA', muted: true };
    case 'SHIFT_CONT':
      return { rowBg: '#F5F3FF', badgeBg: '#EDE9FE', badgeText: '#6D28D9', muted: true };
    case 'SHORT_LEAVE':
      return { rowBg: '#FFFBEB', badgeBg: '#FEF3C7', badgeText: '#B45309' };
    case 'HALF_DAY_LEAVE':
      return { rowBg: '#FFF7ED', badgeBg: '#FFEDD5', badgeText: '#C2410C' };
    case 'FULL_DAY_LEAVE':
      return { rowBg: '#FFF1F2', badgeBg: '#FFE4E6', badgeText: '#BE123C' };
  }
}

function makeUniqueSheetName(rawBase: string, usedLowerNames: Set<string>): string {
  const cleaned = rawBase.replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim() || 'Employee';
  let candidate = cleaned.slice(0, 31).trim();
  let suffixNum = 2;
  while (usedLowerNames.has(candidate.toLowerCase())) {
    const suffix = ` (${suffixNum})`;
    candidate = `${cleaned.slice(0, 31 - suffix.length).trim()}${suffix}`;
    suffixNum += 1;
  }
  usedLowerNames.add(candidate.toLowerCase());
  return candidate;
}

const BORDER_LIGHT = '#CBD5E1';
const BORDER_HEADER = '#334155';

function textCell(
  value: string,
  extra?: Partial<CellObject>
): CellObject {
  return {
    value: String(sanitizeExcelCell(value)),
    type: String,
    borderColor: BORDER_LIGHT,
    borderStyle: 'thin',
    alignVertical: 'center',
    ...extra,
  } as CellObject;
}

function numCell(
  value: number,
  format: '0' | '0.0' = '0',
  extra?: Partial<CellObject>
): CellObject {
  const safeVal = Number.isFinite(value) ? value : 0;
  return {
    value: safeVal,
    type: Number,
    format,
    align: 'right',
    alignVertical: 'center',
    borderColor: BORDER_LIGHT,
    borderStyle: 'thin',
    ...extra,
  } as CellObject;
}

function headerCell(
  value: string,
  backgroundColor: string,
  align: 'left' | 'center' | 'right' = 'left'
): CellObject {
  return {
    value,
    type: String,
    fontWeight: 'bold',
    fontSize: 10,
    textColor: '#FFFFFF',
    backgroundColor,
    align,
    alignVertical: 'center',
    wrap: true,
    height: 30,
    borderColor: BORDER_HEADER,
    borderStyle: 'thin',
  };
}

function buildBannerRow(title: string, colCount: number, backgroundColor: string): Row {
  const row: Row = [
    {
      value: String(sanitizeExcelCell(title)),
      type: String,
      columnSpan: colCount,
      fontWeight: 'bold',
      fontSize: 13,
      textColor: '#FFFFFF',
      backgroundColor,
      align: 'left',
      alignVertical: 'center',
      height: 34,
    },
  ];
  for (let i = 1; i < colCount; i++) row.push(null);
  return row;
}

function buildSubtitleRow(
  subtitle: string,
  colCount: number,
  backgroundColor = '#E0F2FE',
  textColor = '#0C4A6E',
  accentBorder = '#0284C7'
): Row {
  const row: Row = [
    {
      value: String(sanitizeExcelCell(subtitle)),
      type: String,
      columnSpan: colCount,
      fontWeight: 'bold',
      fontSize: 10,
      textColor,
      backgroundColor,
      align: 'left',
      alignVertical: 'center',
      height: 24,
      bottomBorderColor: accentBorder,
      bottomBorderStyle: 'medium',
    },
  ];
  for (let i = 1; i < colCount; i++) row.push(null);
  return row;
}

export async function exportLeaveReportXlsx(
  summaries: EmployeeSummary[],
  ignoredRows: RawAttendanceRow[],
  monthLabel: string,
  options?: ExportExcelOptions
): Promise<void> {
  const includeSummary = options?.includeSummary ?? true;
  const auditLayout = options?.auditLayout ?? 'per_employee';
  const selectedSet = options?.selectedEmployeeIds
    ? new Set(options.selectedEmployeeIds)
    : new Set(summaries.map((s) => s.employeeId));

  const auditSummaries = summaries.filter((s) => selectedSet.has(s.employeeId));
  const sheets: Sheet<FileContent>[] = [];
  const usedSheetNames = new Set<string>();

  if (includeSummary) {
    const summaryHeaders: Row = [
      headerCell('Employee ID', '#1E3A8A', 'left'),
      headerCell('First Name', '#1E3A8A', 'left'),
      headerCell('Department', '#1E3A8A', 'left'),
      headerCell('Staff Category', '#1E3A8A', 'left'),
      headerCell('Scheduled Days', '#0F766E', 'right'),
      headerCell('Full Days Worked', '#0F766E', 'right'),
      headerCell('Sat Worked (0.5)', '#0F766E', 'right'),
      headerCell('Duty Leaves', '#0F766E', 'right'),
      headerCell('Short Leaves (Max 2)', '#B45309', 'right'),
      headerCell('Half-Day Leaves', '#C2410C', 'right'),
      headerCell('Full-Day Leaves', '#BE123C', 'right'),
      headerCell('Total Leave Days', '#881337', 'right'),
      headerCell('Uncovered Late (Max 2)', '#334155', 'right'),
      headerCell('Covered Late Days', '#334155', 'right'),
    ];

    const summaryRows: Row[] = [
      buildBannerRow(
        'VETERINARY OFFICE — MONTHLY ATTENDANCE & LEAVE SUMMARY',
        14,
        '#0F766E'
      ),
      buildSubtitleRow(
        `Period: ${monthLabel}   |   Evaluated Staff: ${summaries.length}   |   Ignored Numeric-ID Rows: ${ignoredRows.length}`,
        14
      ),
      [{ value: '', type: String, height: 10 }],
      summaryHeaders,
    ];

    let totalScheduled = 0;
    let totalFullWorked = 0;
    let totalSatWorked = 0;
    let totalDuty = 0;
    let totalShort = 0;
    let totalHalf = 0;
    let totalFullLeave = 0;
    let totalLeaveDays = 0;
    let totalUncoveredLate = 0;
    let totalCoveredLate = 0;

    summaries.forEach((s, idx) => {
      totalScheduled += s.scheduledWorkingDays;
      totalFullWorked += s.fullDaysWorked;
      totalSatWorked += s.saturdayHalfDaysWorked;
      totalDuty += s.dutyLeaves;
      totalShort += s.shortLeavesUsed;
      totalHalf += s.halfDayLeaves;
      totalFullLeave += s.fullDayLeaves;
      totalLeaveDays += s.totalLeaveDays;
      totalUncoveredLate += s.uncoveredLateDaysUsed;
      totalCoveredLate += s.coveredLateDays;

      const rowBg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      const hasUncoveredPenalty = s.uncoveredLateDaysUsed > 2;

      summaryRows.push([
        textCell(s.employeeId, {
          fontWeight: 'bold',
          textColor: '#1E3A8A',
          backgroundColor: rowBg,
          height: 22,
        }),
        textCell(s.firstName || '—', {
          textColor: '#0F172A',
          backgroundColor: rowBg,
          height: 22,
        }),
        textCell(s.department || '—', {
          textColor: '#475569',
          backgroundColor: rowBg,
          height: 22,
        }),
        textCell(s.role.label, {
          textColor: '#334155',
          backgroundColor: rowBg,
          height: 22,
        }),
        numCell(s.scheduledWorkingDays, '0', {
          textColor: '#334155',
          backgroundColor: rowBg,
          height: 22,
        }),
        numCell(s.fullDaysWorked, '0', {
          fontWeight: 'bold',
          textColor: '#047857',
          backgroundColor: rowBg,
          height: 22,
        }),
        numCell(s.saturdayHalfDaysWorked, '0', {
          fontWeight: s.saturdayHalfDaysWorked > 0 ? 'bold' : undefined,
          textColor: s.saturdayHalfDaysWorked > 0 ? '#0369A1' : '#64748B',
          backgroundColor: rowBg,
          height: 22,
        }),
        numCell(s.dutyLeaves, '0', {
          fontWeight: s.dutyLeaves > 0 ? 'bold' : undefined,
          textColor: s.dutyLeaves > 0 ? '#0F766E' : '#64748B',
          backgroundColor: s.dutyLeaves > 0 ? '#F0FDFA' : rowBg,
          height: 22,
        }),
        numCell(s.shortLeavesUsed, '0', {
          fontWeight: s.shortLeavesUsed > 0 ? 'bold' : undefined,
          textColor: s.shortLeavesUsed > 0 ? '#B45309' : '#64748B',
          backgroundColor: s.shortLeavesUsed > 0 ? '#FEF3C7' : rowBg,
          height: 22,
        }),
        numCell(s.halfDayLeaves, '0', {
          fontWeight: s.halfDayLeaves > 0 ? 'bold' : undefined,
          textColor: s.halfDayLeaves > 0 ? '#C2410C' : '#64748B',
          backgroundColor: s.halfDayLeaves > 0 ? '#FFEDD5' : rowBg,
          height: 22,
        }),
        numCell(s.fullDayLeaves, '0', {
          fontWeight: s.fullDayLeaves > 0 ? 'bold' : undefined,
          textColor: s.fullDayLeaves > 0 ? '#BE123C' : '#64748B',
          backgroundColor: s.fullDayLeaves > 0 ? '#FFE4E6' : rowBg,
          height: 22,
        }),
        numCell(s.totalLeaveDays, '0.0', {
          fontWeight: 'bold',
          textColor: s.totalLeaveDays > 0 ? '#9F1239' : '#15803D',
          backgroundColor: s.totalLeaveDays > 0 ? '#FFF1F2' : '#F0FDF4',
          height: 22,
        }),
        numCell(s.uncoveredLateDaysUsed, '0', {
          fontWeight: hasUncoveredPenalty ? 'bold' : undefined,
          textColor: hasUncoveredPenalty ? '#C2410C' : '#475569',
          backgroundColor: hasUncoveredPenalty ? '#FFEDD5' : rowBg,
          height: 22,
        }),
        numCell(s.coveredLateDays, '0', {
          textColor: '#475569',
          backgroundColor: rowBg,
          height: 22,
        }),
      ]);
    });

    const totalStyle: Partial<CellObject> = {
      fontWeight: 'bold',
      backgroundColor: '#E2E8F0',
      textColor: '#0F172A',
      topBorderColor: '#64748B',
      topBorderStyle: 'thin',
      bottomBorderColor: '#0F172A',
      bottomBorderStyle: 'double',
      height: 26,
    };

    summaryRows.push([
      textCell(`OFFICE TOTALS (${summaries.length} Staff)`, {
        ...totalStyle,
        columnSpan: 4,
        align: 'left',
      }),
      null,
      null,
      null,
      numCell(totalScheduled, '0', totalStyle),
      numCell(totalFullWorked, '0', { ...totalStyle, textColor: '#065F46' }),
      numCell(totalSatWorked, '0', { ...totalStyle, textColor: '#075985' }),
      numCell(totalDuty, '0', { ...totalStyle, textColor: '#0F766E' }),
      numCell(totalShort, '0', { ...totalStyle, textColor: '#B45309' }),
      numCell(totalHalf, '0', { ...totalStyle, textColor: '#C2410C' }),
      numCell(totalFullLeave, '0', { ...totalStyle, textColor: '#BE123C' }),
      numCell(totalLeaveDays, '0.0', {
        ...totalStyle,
        backgroundColor: '#FFE4E6',
        textColor: '#881337',
      }),
      numCell(totalUncoveredLate, '0', totalStyle),
      numCell(totalCoveredLate, '0', totalStyle),
    ]);

    const summaryName = makeUniqueSheetName('Leave Summary', usedSheetNames);
    sheets.push({
      sheet: summaryName,
      data: summaryRows,
      orientation: 'landscape',
      stickyRowsCount: 4,
      autoFilter:
        summaries.length > 0
          ? {
              from: { row: 4, column: 1 },
              to: { row: 4 + summaries.length, column: 14 },
            }
          : undefined,
      columns: [
        { width: 14 },
        { width: 18 },
        { width: 20 },
        { width: 28 },
        { width: 16 },
        { width: 16 },
        { width: 16 },
        { width: 13 },
        { width: 18 },
        { width: 16 },
        { width: 16 },
        { width: 18 },
        { width: 20 },
        { width: 18 },
      ],
    });
  }

  if (auditSummaries.length > 0) {
    if (auditLayout === 'per_employee') {
      for (const s of auditSummaries) {
        const metaRow: Row = [
          textCell('Employee ID', {
            fontWeight: 'bold',
            backgroundColor: '#E0E7FF',
            textColor: '#1E3A8A',
            height: 23,
          }),
          textCell(s.employeeId, {
            fontWeight: 'bold',
            backgroundColor: '#FFFFFF',
            textColor: '#1E3A8A',
            height: 23,
          }),
          textCell('Name', {
            fontWeight: 'bold',
            backgroundColor: '#E0E7FF',
            textColor: '#1E3A8A',
            height: 23,
          }),
          textCell(s.firstName || '—', {
            fontWeight: 'bold',
            backgroundColor: '#FFFFFF',
            textColor: '#0F172A',
            height: 23,
          }),
          textCell('Staff Category', {
            fontWeight: 'bold',
            backgroundColor: '#E0E7FF',
            textColor: '#1E3A8A',
            height: 23,
          }),
          textCell(s.role.label, {
            fontWeight: 'bold',
            backgroundColor: '#FFFFFF',
            textColor: '#0F172A',
            height: 23,
          }),
          textCell('Period', {
            fontWeight: 'bold',
            backgroundColor: '#E0E7FF',
            textColor: '#1E3A8A',
            height: 23,
          }),
          textCell(monthLabel, {
            fontWeight: 'bold',
            backgroundColor: '#FFFFFF',
            textColor: '#0F172A',
            height: 23,
          }),
        ];

        const kpiRow: Row = [
          textCell('Work Days', {
            fontWeight: 'bold',
            backgroundColor: '#DCFCE7',
            textColor: '#166534',
            height: 23,
          }),
          numCell(s.fullDaysWorked, '0', {
            fontWeight: 'bold',
            backgroundColor: '#F0FDF4',
            textColor: '#15803D',
            height: 23,
          }),
          textCell('Sat Worked', {
            fontWeight: 'bold',
            backgroundColor: '#E0F2FE',
            textColor: '#075985',
            height: 23,
          }),
          numCell(s.saturdayHalfDaysWorked, '0', {
            fontWeight: 'bold',
            backgroundColor: '#F0F9FF',
            textColor: '#0369A1',
            height: 23,
          }),
          textCell('Duty Leave', {
            fontWeight: 'bold',
            backgroundColor: '#CCFBF1',
            textColor: '#115E59',
            height: 23,
          }),
          numCell(s.dutyLeaves, '0', {
            fontWeight: 'bold',
            backgroundColor: '#F0FDFA',
            textColor: '#0F766E',
            height: 23,
          }),
          textCell('Total Leave Days', {
            fontWeight: 'bold',
            backgroundColor: '#FFE4E6',
            textColor: '#9F1239',
            height: 23,
          }),
          numCell(s.totalLeaveDays, '0.0', {
            fontWeight: 'bold',
            backgroundColor: '#FFF1F2',
            textColor: '#BE123C',
            height: 23,
          }),
        ];

        const empRows: Row[] = [
          buildBannerRow(
            `DAILY ATTENDANCE AUDIT LOG — ${s.employeeId}${s.firstName ? ` (${s.firstName})` : ''}`,
            8,
            '#1E3A8A'
          ),
          metaRow,
          kpiRow,
          [{ value: '', type: String, height: 10 }],
          [
            headerCell('Date', '#0F766E', 'left'),
            headerCell('Weekday', '#0F766E', 'left'),
            headerCell('First Punch', '#0F766E', 'right'),
            headerCell('Last Punch', '#0F766E', 'right'),
            headerCell('Total Time', '#0F766E', 'right'),
            headerCell('Outcome', '#0F766E', 'left'),
            headerCell('Leave', '#881337', 'right'),
            headerCell('Rule Applied', '#1E293B', 'left'),
          ],
        ];

        s.dailyEvaluations.forEach((d, idx) => {
          const zebraBg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
          const theme = getStatusExcelTheme(d.status, zebraBg);
          const textColor = theme.muted ? '#475569' : '#0F172A';

          empRows.push([
            textCell(d.date, {
              textColor,
              backgroundColor: theme.rowBg,
              height: 22,
            }),
            textCell(d.weekday, {
              textColor,
              backgroundColor: theme.rowBg,
              height: 22,
            }),
            textCell(d.firstPunch, {
              align: 'right',
              textColor,
              backgroundColor: theme.rowBg,
              height: 22,
            }),
            textCell(d.lastPunch, {
              align: 'right',
              textColor,
              backgroundColor: theme.rowBg,
              height: 22,
            }),
            textCell(d.totalTime, {
              align: 'right',
              fontWeight: 'bold',
              textColor,
              backgroundColor: theme.rowBg,
              height: 22,
            }),
            textCell(formatOutcomeForExcel(d.status), {
              fontWeight: 'bold',
              textColor: theme.badgeText,
              backgroundColor: theme.badgeBg,
              height: 22,
            }),
            d.leaveEquivalent > 0
              ? numCell(d.leaveEquivalent, '0.0', {
                  fontWeight: 'bold',
                  textColor: theme.badgeText,
                  backgroundColor: theme.badgeBg,
                  height: 22,
                })
              : textCell('—', {
                  align: 'right',
                  textColor: '#94A3B8',
                  backgroundColor: theme.rowBg,
                  height: 22,
                }),
            textCell(d.ruleApplied, {
              textColor: theme.muted ? '#64748B' : '#334155',
              backgroundColor: theme.rowBg,
              wrap: true,
              height: 22,
            }),
          ]);
        });

        const totalStyle: Partial<CellObject> = {
          fontWeight: 'bold',
          backgroundColor: '#E2E8F0',
          textColor: '#0F172A',
          topBorderColor: '#64748B',
          topBorderStyle: 'thin',
          bottomBorderColor: '#0F172A',
          bottomBorderStyle: 'double',
          height: 26,
        };

        empRows.push([
          textCell('MONTHLY TOTAL', {
            ...totalStyle,
            columnSpan: 5,
            align: 'left',
          }),
          null,
          null,
          null,
          null,
          textCell(
            `Half: ${s.halfDayLeaves} · Full: ${s.fullDayLeaves} · Short: ${s.shortLeavesUsed}`,
            totalStyle
          ),
          numCell(s.totalLeaveDays, '0.0', {
            ...totalStyle,
            backgroundColor: '#FFE4E6',
            textColor: '#881337',
          }),
          textCell(
            `Uncovered Late: ${s.uncoveredLateDaysUsed}/2 · Covered Late: ${s.coveredLateDays}`,
            totalStyle
          ),
        ]);

        const baseTabName = s.firstName
          ? `${s.employeeId} - ${s.firstName}`
          : s.employeeId;
        const sheetName = makeUniqueSheetName(baseTabName, usedSheetNames);
        sheets.push({
          sheet: sheetName,
          data: empRows,
          orientation: 'landscape',
          stickyRowsCount: 5,
          autoFilter:
            s.dailyEvaluations.length > 0
              ? {
                  from: { row: 5, column: 1 },
                  to: { row: 5 + s.dailyEvaluations.length, column: 8 },
                }
              : undefined,
          columns: [
            { width: 14 },
            { width: 13 },
            { width: 13 },
            { width: 13 },
            { width: 13 },
            { width: 25 },
            { width: 15 },
            { width: 52 },
          ],
        });
      }
    } else {
      const combinedRows: Row[] = [
        buildBannerRow(
          `DAILY ATTENDANCE AUDIT LOG — COMBINED (${auditSummaries.length} EMPLOYEES)`,
          11,
          '#0F766E'
        ),
        buildSubtitleRow(
          `Period: ${monthLabel}   |   Employees Included: ${auditSummaries.length}`,
          11
        ),
        [{ value: '', type: String, height: 10 }],
        [
          headerCell('Employee ID', '#1E3A8A', 'left'),
          headerCell('First Name', '#1E3A8A', 'left'),
          headerCell('Staff Category', '#1E3A8A', 'left'),
          headerCell('Date', '#0F766E', 'left'),
          headerCell('Weekday', '#0F766E', 'left'),
          headerCell('First Punch', '#0F766E', 'right'),
          headerCell('Last Punch', '#0F766E', 'right'),
          headerCell('Total Time', '#0F766E', 'right'),
          headerCell('Outcome', '#0F766E', 'left'),
          headerCell('Leave', '#881337', 'right'),
          headerCell('Rule Applied', '#1E293B', 'left'),
        ],
      ];

      let dataRowCount = 0;
      auditSummaries.forEach((s, empIdx) => {
        s.dailyEvaluations.forEach((d, dayIdx) => {
          const zebraBg = dataRowCount % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
          const theme = getStatusExcelTheme(d.status, zebraBg);
          const textColor = theme.muted ? '#475569' : '#0F172A';
          const isNewEmp = empIdx > 0 && dayIdx === 0;
          const groupBorder: Partial<CellObject> = isNewEmp
            ? { topBorderColor: '#64748B', topBorderStyle: 'medium' }
            : {};

          combinedRows.push([
            textCell(s.employeeId, {
              fontWeight: 'bold',
              textColor: '#1E3A8A',
              backgroundColor: theme.rowBg,
              height: 22,
              ...groupBorder,
            }),
            textCell(s.firstName || '—', {
              textColor,
              backgroundColor: theme.rowBg,
              height: 22,
              ...groupBorder,
            }),
            textCell(s.role.label, {
              textColor: '#475569',
              backgroundColor: theme.rowBg,
              height: 22,
              ...groupBorder,
            }),
            textCell(d.date, {
              textColor,
              backgroundColor: theme.rowBg,
              height: 22,
              ...groupBorder,
            }),
            textCell(d.weekday, {
              textColor,
              backgroundColor: theme.rowBg,
              height: 22,
              ...groupBorder,
            }),
            textCell(d.firstPunch, {
              align: 'right',
              textColor,
              backgroundColor: theme.rowBg,
              height: 22,
              ...groupBorder,
            }),
            textCell(d.lastPunch, {
              align: 'right',
              textColor,
              backgroundColor: theme.rowBg,
              height: 22,
              ...groupBorder,
            }),
            textCell(d.totalTime, {
              align: 'right',
              fontWeight: 'bold',
              textColor,
              backgroundColor: theme.rowBg,
              height: 22,
              ...groupBorder,
            }),
            textCell(formatOutcomeForExcel(d.status), {
              fontWeight: 'bold',
              textColor: theme.badgeText,
              backgroundColor: theme.badgeBg,
              height: 22,
              ...groupBorder,
            }),
            d.leaveEquivalent > 0
              ? numCell(d.leaveEquivalent, '0.0', {
                  fontWeight: 'bold',
                  textColor: theme.badgeText,
                  backgroundColor: theme.badgeBg,
                  height: 22,
                  ...groupBorder,
                })
              : textCell('—', {
                  align: 'right',
                  textColor: '#94A3B8',
                  backgroundColor: theme.rowBg,
                  height: 22,
                  ...groupBorder,
                }),
            textCell(d.ruleApplied, {
              textColor: theme.muted ? '#64748B' : '#334155',
              backgroundColor: theme.rowBg,
              wrap: true,
              height: 22,
              ...groupBorder,
            }),
          ]);
          dataRowCount += 1;
        });
      });

      const dailyName = makeUniqueSheetName('Daily Audit Log', usedSheetNames);
      sheets.push({
        sheet: dailyName,
        data: combinedRows,
        orientation: 'landscape',
        stickyRowsCount: 4,
        autoFilter:
          dataRowCount > 0
            ? {
                from: { row: 4, column: 1 },
                to: { row: 4 + dataRowCount, column: 11 },
              }
            : undefined,
        columns: [
          { width: 14 },
          { width: 18 },
          { width: 26 },
          { width: 13 },
          { width: 12 },
          { width: 12 },
          { width: 12 },
          { width: 12 },
          { width: 24 },
          { width: 10 },
          { width: 50 },
        ],
      });
    }
  }

  if (includeSummary && ignoredRows.length > 0) {
    const ignoredSheetRows: Row[] = [
      buildBannerRow(
        'IGNORED NUMERIC EMPLOYEE ID ROWS (AUDIT LOG)',
        8,
        '#B45309'
      ),
      buildSubtitleRow(
        `Rows starting with 0–9 or reserved identifiers excluded from calculation: ${ignoredRows.length}`,
        8,
        '#FEF3C7',
        '#78350F',
        '#D97706'
      ),
      [{ value: '', type: String, height: 10 }],
      [
        headerCell('Row #', '#334155', 'right'),
        headerCell('Employee ID', '#B45309', 'left'),
        headerCell('Department', '#334155', 'left'),
        headerCell('Date', '#334155', 'left'),
        headerCell('First Punch', '#334155', 'right'),
        headerCell('Last Punch', '#334155', 'right'),
        headerCell('Total Time', '#334155', 'right'),
        headerCell('Reason', '#9F1239', 'left'),
      ],
    ];

    ignoredRows.forEach((r, idx) => {
      const rowBg = idx % 2 === 0 ? '#FFFFFF' : '#FFFBEB';
      ignoredSheetRows.push([
        numCell(r.rowNumber, '0', { backgroundColor: rowBg, textColor: '#475569', height: 22 }),
        textCell(r.employeeId, {
          fontWeight: 'bold',
          backgroundColor: rowBg,
          textColor: '#B45309',
          height: 22,
        }),
        textCell(r.department || '—', { backgroundColor: rowBg, textColor: '#334155', height: 22 }),
        textCell(r.date || '—', { backgroundColor: rowBg, textColor: '#334155', height: 22 }),
        textCell(r.firstPunch || '—', {
          align: 'right',
          backgroundColor: rowBg,
          textColor: '#334155',
          height: 22,
        }),
        textCell(r.lastPunch || '—', {
          align: 'right',
          backgroundColor: rowBg,
          textColor: '#334155',
          height: 22,
        }),
        textCell(r.totalTime || '—', {
          align: 'right',
          backgroundColor: rowBg,
          textColor: '#334155',
          height: 22,
        }),
        textCell(r.ignoreReason || 'Ignored', {
          backgroundColor: '#FFF1F2',
          textColor: '#9F1239',
          height: 22,
        }),
      ]);
    });

    const ignoredName = makeUniqueSheetName('Ignored Numeric IDs', usedSheetNames);
    sheets.push({
      sheet: ignoredName,
      data: ignoredSheetRows,
      orientation: 'landscape',
      stickyRowsCount: 4,
      autoFilter: {
        from: { row: 4, column: 1 },
        to: { row: 4 + ignoredRows.length, column: 8 },
      },
      columns: [
        { width: 10 },
        { width: 16 },
        { width: 20 },
        { width: 14 },
        { width: 13 },
        { width: 13 },
        { width: 13 },
        { width: 34 },
      ],
    });
  }

  if (sheets.length === 0) {
    return;
  }

  const safeSlug =
    monthLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'report';
  const safeEmpSlug =
    (auditSummaries[0]?.employeeId || 'staff')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32) || 'staff';
  const fileName =
    auditSummaries.length === 1 && !includeSummary
      ? `daily_audit_${safeEmpSlug}_${safeSlug}.xlsx`
      : `veterinary_office_leave_report_${safeSlug}.xlsx`;

  await writeXlsxFile(sheets as Parameters<typeof writeXlsxFile>[0], {
    fontFamily: 'Calibri',
    fontSize: 10,
    worker: false,
  }).toFile(fileName);
}
