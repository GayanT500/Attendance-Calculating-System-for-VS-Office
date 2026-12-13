import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ThemeMode, TopBar, WorkspaceTab } from './components/TopBar';
import { UploadStep } from './components/UploadStep';
import { RosterStep } from './components/RosterStep';
import { CalendarConfigStep } from './components/CalendarConfigStep';
import { ReportDashboard } from './components/ReportDashboard';
import { ExportStep } from './components/ExportStep';
import {
  EmployeeProfile,
  RawAttendanceRow,
  StaffRoleId,
  isValidStaffRoleId,
} from './types/attendance';
import {
  calculateEmployeeSummary,
  getMonthRangeFromRecords,
  isValidIsoDate,
} from './utils/attendanceEngine';
import {
  ExportExcelOptions,
  exportLeaveReportXlsx,
  extractUniqueEmployees,
  isReservedObjectKey,
  parseAttendanceExcelFile,
  sanitizeTextInput,
} from './utils/excelParser';

function isValidEmployeeIdentifier(employeeId: string): boolean {
  const trimmed = employeeId.trim();
  return trimmed.length > 0 && trimmed.length <= 64 && !isReservedObjectKey(trimmed);
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('upload');
  const [fileName, setFileName] = useState('');
  const [sheetName, setSheetName] = useState('');
  const [rows, setRows] = useState<RawAttendanceRow[]>([]);
  const [employees, setEmployees] = useState<EmployeeProfile[]>([]);
  const [startDate, setStartDate] = useState('2026-10-01');
  const [endDate, setEndDate] = useState('2026-10-31');
  const [specialHolidays, setSpecialHolidays] = useState<Set<string>>(() => new Set());
  const [dutyLeavesMap, setDutyLeavesMap] = useState<Record<string, Set<string>>>(
    () => Object.create(null) as Record<string, Set<string>>
  );
  const [selectedDutyEmployeeId, setSelectedDutyEmployeeId] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('attendance-theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage access errors in restricted contexts
    }
    return 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('attendance-theme', theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const hasData = employees.length > 0;
  const ignoredRows = useMemo(() => rows.filter((r) => r.ignored), [rows]);

  const monthLabel = useMemo(() => {
    const [y, m] = startDate.split('-').map(Number);
    if (!y || !m) return 'Attendance Period';
    const dt = new Date(Date.UTC(y, m - 1, 1));
    return dt.toLocaleString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }, [startDate]);

  const summaries = useMemo(() => {
    if (!hasData) return [];
    return employees.map((emp) =>
      calculateEmployeeSummary(
        emp,
        rows,
        startDate,
        endDate,
        specialHolidays,
        dutyLeavesMap && Object.hasOwn(dutyLeavesMap, emp.employeeId)
          ? dutyLeavesMap[emp.employeeId]
          : new Set<string>()
      )
    );
  }, [hasData, employees, rows, startDate, endDate, specialHolidays, dutyLeavesMap]);

  const handleFileSelected = async (file: File) => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);
    try {
      const parsed = await parseAttendanceExcelFile(file);
      const safeFileName = sanitizeTextInput(file.name, 160) || 'attendance.xlsx';
      const safeSheetName = sanitizeTextInput(parsed.sheetName, 100) || 'Sheet1';
      const uniqueEmps = extractUniqueEmployees(parsed.rows);
      if (uniqueEmps.length === 0) {
        setError(
          'All rows in this file had numeric Employee IDs and were ignored. No valid letter-prefixed Employee IDs were found.'
        );
        setRows(parsed.rows);
        setEmployees([]);
        setFileName(safeFileName);
        setSheetName(safeSheetName);
        return;
      }

      const range = getMonthRangeFromRecords(parsed.rows);
      setRows(parsed.rows);
      setEmployees(uniqueEmps);
      setFileName(safeFileName);
      setSheetName(safeSheetName);
      setStartDate(range.startDate);
      setEndDate(range.endDate);
      setSpecialHolidays(new Set());
      setDutyLeavesMap(Object.create(null) as Record<string, Set<string>>);
      setSelectedDutyEmployeeId(uniqueEmps[0].employeeId);
      setActiveTab('roster');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to read the Excel file. Please verify the file format.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateRole = (employeeId: string, roleId: StaffRoleId) => {
    if (!isValidEmployeeIdentifier(employeeId) || !isValidStaffRoleId(roleId)) return;
    setEmployees((prev) =>
      prev.map((emp) => (emp.employeeId === employeeId ? { ...emp, roleId } : emp))
    );
  };

  const handleUpdateName = (employeeId: string, firstName: string) => {
    if (!isValidEmployeeIdentifier(employeeId)) return;
    const bounded = sanitizeTextInput(firstName, 100, false);
    setEmployees((prev) =>
      prev.map((emp) => (emp.employeeId === employeeId ? { ...emp, firstName: bounded } : emp))
    );
  };

  const handleToggleSpecialHoliday = (dateStr: string) => {
    if (!isValidIsoDate(dateStr)) return;
    setSpecialHolidays((prev) => {
      const next = new Set(prev);
      if (next.has(dateStr)) next.delete(dateStr);
      else next.add(dateStr);
      return next;
    });
  };

  const handleToggleDutyLeave = (employeeId: string, dateStr: string) => {
    if (!isValidEmployeeIdentifier(employeeId) || !isValidIsoDate(dateStr)) return;
    setDutyLeavesMap((prev) => {
      const existing = Object.hasOwn(prev, employeeId) ? prev[employeeId] : undefined;
      const current = new Set(existing || []);
      if (current.has(dateStr)) current.delete(dateStr);
      else current.add(dateStr);
      const next: Record<string, Set<string>> = Object.assign(Object.create(null), prev);
      next[employeeId] = current;
      return next;
    });
  };

  const handleExport = () => {
    if (!hasData) return;
    setActiveTab('export');
  };

  const handleConfirmExport = async (options: ExportExcelOptions) => {
    if (!hasData) return;
    try {
      await exportLeaveReportXlsx(summaries, ignoredRows, monthLabel, options);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to generate the styled Excel workbook.'
      );
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-gradient-to-br from-teal-50/70 via-slate-50 to-indigo-50/70 dark:from-slate-950 dark:via-slate-950 dark:to-indigo-950/50 text-slate-900 dark:text-slate-100 transition-colors duration-200">
        <TopBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          hasData={hasData}
          theme={theme}
          onToggleTheme={handleToggleTheme}
        />

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-6 py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'upload' && (
                <UploadStep
                  fileName={fileName}
                  sheetName={sheetName}
                  rows={rows}
                  isLoading={isLoading}
                  error={error}
                  onFileSelected={handleFileSelected}
                  onProceedToRoster={() => setActiveTab('roster')}
                />
              )}

              {activeTab === 'roster' && hasData && (
                <RosterStep
                  employees={employees}
                  onUpdateRole={handleUpdateRole}
                  onUpdateName={handleUpdateName}
                  onProceedToCalendar={() => setActiveTab('calendar')}
                />
              )}

              {activeTab === 'calendar' && hasData && (
                <CalendarConfigStep
                  startDate={startDate}
                  endDate={endDate}
                  onChangeDateRange={(s, e) => {
                    if (isValidIsoDate(s) && isValidIsoDate(e) && s <= e) {
                      setStartDate(s);
                      setEndDate(e);
                    }
                  }}
                  specialHolidays={specialHolidays}
                  onToggleSpecialHoliday={handleToggleSpecialHoliday}
                  employees={employees}
                  selectedEmployeeId={selectedDutyEmployeeId || employees[0]?.employeeId || ''}
                  onSelectEmployee={(id) => {
                    if (isValidEmployeeIdentifier(id)) setSelectedDutyEmployeeId(id);
                  }}
                  dutyLeavesMap={dutyLeavesMap}
                  onToggleDutyLeave={handleToggleDutyLeave}
                  onProceedToReport={() => setActiveTab('report')}
                />
              )}

              {activeTab === 'report' && hasData && (
                <ReportDashboard
                  monthLabel={monthLabel}
                  startDate={startDate}
                  endDate={endDate}
                  summaries={summaries}
                  ignoredCount={ignoredRows.length}
                  onExport={handleExport}
                  onToggleDutyLeave={handleToggleDutyLeave}
                />
              )}

              {activeTab === 'export' && hasData && (
                <ExportStep
                  monthLabel={monthLabel}
                  startDate={startDate}
                  endDate={endDate}
                  summaries={summaries}
                  ignoredCount={ignoredRows.length}
                  onConfirmExport={handleConfirmExport}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className="border-t border-slate-200/80 dark:border-slate-800/90 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xs py-4 px-6 text-xs text-slate-500 dark:text-slate-400">
          <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-center gap-4">
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-400">
              <span className="text-slate-400 dark:text-slate-500">Developed by</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">Gayan Thusitha</span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
              <a
                href="tel:0767549090"
                className="font-mono tabular-nums font-medium text-teal-700 dark:text-teal-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
              >
                0767549090
              </a>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
