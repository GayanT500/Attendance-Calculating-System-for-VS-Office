import React, { useMemo } from 'react';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { motion } from 'motion/react';
import { EmployeeProfile, ROLE_MAP } from '../types/attendance';
import { getDatesInRange, getWeekdayIndex } from '../utils/attendanceEngine';

interface CalendarConfigStepProps {
  startDate: string;
  endDate: string;
  onChangeDateRange: (start: string, end: string) => void;
  specialHolidays: Set<string>;
  onToggleSpecialHoliday: (dateStr: string) => void;
  employees: EmployeeProfile[];
  selectedEmployeeId: string;
  onSelectEmployee: (employeeId: string) => void;
  dutyLeavesMap: Record<string, Set<string>>;
  onToggleDutyLeave: (employeeId: string, dateStr: string) => void;
  onProceedToReport: () => void;
}

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CalendarConfigStep: React.FC<CalendarConfigStepProps> = ({
  startDate,
  endDate,
  onChangeDateRange,
  specialHolidays,
  onToggleSpecialHoliday,
  employees,
  selectedEmployeeId,
  onSelectEmployee,
  dutyLeavesMap,
  onToggleDutyLeave,
  onProceedToReport,
}) => {
  const dates = useMemo(() => getDatesInRange(startDate, endDate), [startDate, endDate]);
  const leadingEmpty = dates.length > 0 ? getWeekdayIndex(dates[0]) : 0;

  const activeEmployee =
    employees.find((e) => e.employeeId === selectedEmployeeId) || employees[0];
  const activeDutySet =
    activeEmployee && Object.hasOwn(dutyLeavesMap, activeEmployee.employeeId)
      ? dutyLeavesMap[activeEmployee.employeeId]
      : new Set<string>();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-200/80 dark:border-slate-800 pb-5">
        <div className="space-y-1">
          <h1 className="text-xl md:text-2xl font-bold tracking-tight bg-gradient-to-r from-slate-900 via-amber-700 to-teal-800 dark:from-slate-100 dark:via-amber-300 dark:to-teal-300 bg-clip-text text-transparent">
            Special Holidays &amp; Duty Leave Configuration
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Mark public/special holidays for the office and record approved Duty Leave dates per employee.
          </p>
        </div>
      </div>

      {/* Date Range Toolbar */}
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800 dark:text-indigo-300">
          <CalendarDays className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <span>Evaluation Period:</span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
            <span>From</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                if (e.target.value && e.target.value <= endDate) {
                  onChangeDateRange(e.target.value, endDate);
                }
              }}
              className="px-2.5 py-1.5 font-mono bg-white dark:bg-slate-950/80 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500 dark:focus:border-teal-400"
            />
          </label>
          <label className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
            <span>To</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                if (e.target.value && e.target.value >= startDate) {
                  onChangeDateRange(startDate, e.target.value);
                }
              }}
              className="px-2.5 py-1.5 font-mono bg-white dark:bg-slate-950/80 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500 dark:focus:border-teal-400"
            />
          </label>
        </div>
      </div>

      {/* Two-Column Interactive Calendar Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Special Holidays */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col"
        >
          <div className="h-1 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500" />
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  1. Office Special / Public Holidays
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Click any date to toggle a Special Holiday. Sundays and Special Holidays are off for all staff except Center Caretakers.
                </p>
              </div>
              <span className="text-xs font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-300 shrink-0">
                {specialHolidays.size} marked
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400 pt-2">
              {SHORT_DAYS.map((d) => (
                <div key={d} className={`py-1 ${d === 'Sun' ? 'text-indigo-600 dark:text-indigo-400' : ''}`}>
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: leadingEmpty }).map((_, idx) => (
                <div key={`empty-h-${idx}`} className="h-11" />
              ))}
              {dates.map((dateStr) => {
                const wd = getWeekdayIndex(dateStr);
                const isSunday = wd === 0;
                const isMarked = specialHolidays.has(dateStr);
                const dayNum = Number(dateStr.slice(8, 10));

                return (
                  <motion.button
                    key={dateStr}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.94 }}
                    transition={{ duration: 0.12 }}
                    onClick={() => onToggleSpecialHoliday(dateStr)}
                    title={`${dateStr} (${SHORT_DAYS[wd]})`}
                    className={`h-11 rounded-md border text-xs font-mono tabular-nums flex flex-col items-center justify-center transition-colors cursor-pointer ${
                      isMarked
                        ? 'bg-gradient-to-br from-amber-400 to-orange-500 border-orange-500 text-white font-semibold shadow-xs'
                        : isSunday
                          ? 'bg-indigo-50/70 dark:bg-indigo-950/45 border-indigo-200/80 dark:border-indigo-800/70 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/70 dark:hover:bg-indigo-900/50'
                          : 'bg-white dark:bg-slate-950/65 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-amber-400 dark:hover:border-amber-500/80 hover:bg-amber-50/60 dark:hover:bg-amber-950/35'
                    }`}
                  >
                    <span>{dayNum}</span>
                    <span className="text-[10px] font-sans font-normal leading-none mt-0.5">
                      {isMarked ? 'Holiday' : isSunday ? 'Sun' : ''}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-indigo-700 dark:text-indigo-300 font-medium">Indigo = Sunday</span>
              <span aria-hidden="true">·</span>
              <span className="text-orange-700 dark:text-amber-300 font-medium">Amber/Orange = Special Holiday</span>
            </div>
          </div>
        </motion.section>

        {/* Right: Duty Leave Per Employee */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col"
        >
          <div className="h-1 w-full bg-gradient-to-r from-teal-500 via-emerald-500 to-sky-500" />
          <div className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  2. Employee Duty Leave Dates
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Select an employee, then click dates to mark Duty Leave (counted as worked days).
                </p>
              </div>
              <span className="text-xs font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-300 shrink-0">
                {activeDutySet.size} day(s)
              </span>
            </div>

            {activeEmployee && (
              <div className="space-y-1.5">
                <label
                  htmlFor="duty-employee-select"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Selected Employee
                </label>
                <select
                  id="duty-employee-select"
                  value={activeEmployee.employeeId}
                  onChange={(e) => onSelectEmployee(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium bg-white dark:bg-slate-950/80 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600 dark:focus:border-teal-400 cursor-pointer"
                >
                  {employees.map((emp) => {
                    const count = Object.hasOwn(dutyLeavesMap, emp.employeeId)
                      ? dutyLeavesMap[emp.employeeId].size
                      : 0;
                    return (
                      <option key={emp.employeeId} value={emp.employeeId} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                        {emp.employeeId}
                        {emp.firstName ? ` — ${emp.firstName}` : ''} ({ROLE_MAP[emp.roleId].label})
                        {count > 0 ? ` [${count} Duty]` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {SHORT_DAYS.map((d) => (
                <div key={d} className={`py-1 ${d === 'Sun' ? 'text-indigo-600 dark:text-indigo-400' : ''}`}>
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: leadingEmpty }).map((_, idx) => (
                <div key={`empty-d-${idx}`} className="h-11" />
              ))}
              {dates.map((dateStr) => {
                const wd = getWeekdayIndex(dateStr);
                const isSunday = wd === 0;
                const isHoliday = specialHolidays.has(dateStr);
                const isDuty = activeDutySet.has(dateStr);
                const dayNum = Number(dateStr.slice(8, 10));

                return (
                  <motion.button
                    key={dateStr}
                    type="button"
                    disabled={!activeEmployee}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.94 }}
                    transition={{ duration: 0.12 }}
                    onClick={() =>
                      activeEmployee && onToggleDutyLeave(activeEmployee.employeeId, dateStr)
                    }
                    title={`${dateStr} (${SHORT_DAYS[wd]})`}
                    className={`h-11 rounded-md border text-xs font-mono tabular-nums flex flex-col items-center justify-center transition-colors cursor-pointer ${
                      isDuty
                        ? 'bg-gradient-to-br from-teal-500 to-emerald-600 border-emerald-600 text-white font-semibold shadow-xs'
                        : isHoliday
                          ? 'bg-amber-50 dark:bg-amber-950/45 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-300'
                          : isSunday
                            ? 'bg-indigo-50/50 dark:bg-indigo-950/35 border-indigo-100 dark:border-indigo-900/60 text-indigo-500 dark:text-indigo-400'
                            : 'bg-white dark:bg-slate-950/65 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-teal-500 dark:hover:border-teal-500 hover:bg-teal-50/50 dark:hover:bg-teal-950/35'
                    }`}
                  >
                    <span>{dayNum}</span>
                    <span className="text-[10px] font-sans font-normal leading-none mt-0.5">
                      {isDuty ? 'Duty' : isHoliday ? 'Hol' : ''}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-emerald-700 dark:text-emerald-300 font-medium">Teal/Emerald = Duty Leave</span>
              <span aria-hidden="true">·</span>
              <span>Applies immediately to report calculation</span>
            </div>
          </div>
        </motion.section>
      </div>

      {/* Bottom Action Button */}
      <div className="flex justify-end pt-1">
        <motion.button
          type="button"
          onClick={onProceedToReport}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-teal-600 to-indigo-600 rounded-md hover:from-teal-700 hover:to-indigo-700 shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>View Leave Report</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </motion.button>
      </div>
    </div>
  );
};
