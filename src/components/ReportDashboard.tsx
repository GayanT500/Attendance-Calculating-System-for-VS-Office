import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Search,
  Users,
  Clock,
  CalendarMinus,
  CalendarX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DayStatus, EmployeeSummary } from '../types/attendance';

interface ReportDashboardProps {
  monthLabel: string;
  startDate: string;
  endDate: string;
  summaries: EmployeeSummary[];
  ignoredCount: number;
  onExport: () => void;
  onToggleDutyLeave: (employeeId: string, dateStr: string) => void;
}

function formatStatusLabel(status: DayStatus): {
  label: string;
  textClass: string;
} {
  switch (status) {
    case 'WORKED_FULL':
      return { label: 'Worked (Full Day)', textClass: 'text-emerald-700 dark:text-emerald-300 font-medium' };
    case 'WORKED_SAT_HALF':
      return { label: 'Worked (Sat 3h 45m)', textClass: 'text-emerald-700 dark:text-emerald-300 font-medium' };
    case 'DUTY_LEAVE':
      return { label: 'Duty Leave (Worked)', textClass: 'text-teal-700 dark:text-teal-300 font-medium' };
    case 'HOLIDAY':
      return { label: 'Holiday', textClass: 'text-indigo-500 dark:text-indigo-300' };
    case 'SHIFT_CONT':
      return { label: 'Weekend Shift Cont.', textClass: 'text-violet-600 dark:text-violet-300' };
    case 'SHORT_LEAVE':
      return { label: 'Short Leave', textClass: 'text-amber-700 dark:text-amber-300 font-medium' };
    case 'HALF_DAY_LEAVE':
      return { label: 'Half-Day Leave', textClass: 'text-orange-700 dark:text-orange-300 font-semibold' };
    case 'FULL_DAY_LEAVE':
      return { label: 'Full-Day Leave', textClass: 'text-rose-700 dark:text-rose-400 font-semibold' };
  }
}

export const ReportDashboard: React.FC<ReportDashboardProps> = ({
  monthLabel,
  startDate,
  endDate,
  summaries,
  ignoredCount,
  onExport,
  onToggleDutyLeave,
}) => {
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(
    summaries[0]?.employeeId || null
  );

  const filtered = summaries.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.employeeId.toLowerCase().includes(q) ||
      s.firstName.toLowerCase().includes(q) ||
      s.role.label.toLowerCase().includes(q)
    );
  });

  const totals = filtered.reduce(
    (acc, s) => {
      acc.worked += s.fullDaysWorked + s.saturdayHalfDaysWorked * 0.5 + s.dutyLeaves;
      acc.shortLeaves += s.shortLeavesUsed;
      acc.halfLeaves += s.halfDayLeaves;
      acc.fullLeaves += s.fullDayLeaves;
      acc.leaveEquivalent += s.totalLeaveDays;
      return acc;
    },
    { worked: 0, shortLeaves: 0, halfLeaves: 0, fullLeaves: 0, leaveEquivalent: 0 }
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-200/80 dark:border-slate-800 pb-5">
        <div className="space-y-1">
          <h1 className="text-xl md:text-2xl font-bold tracking-tight bg-gradient-to-r from-slate-900 via-teal-800 to-indigo-800 dark:from-slate-100 dark:via-teal-300 dark:to-indigo-300 bg-clip-text text-transparent">
            Monthly Leave &amp; Attendance Summary
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            {monthLabel} · {startDate} to {endDate} · {summaries.length} valid employees ·{' '}
            {ignoredCount} numeric-ID rows ignored
          </p>
        </div>
      </div>

      {/* 4-Column Colorful KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.02 }}
          className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
        >
          <div className="h-1 bg-gradient-to-r from-indigo-500 to-sky-500" />
          <div className="p-5 flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Employees Evaluated</div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-indigo-900 dark:text-indigo-300">
                {filtered.length}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {ignoredCount} numeric-ID rows excluded
              </div>
            </div>
            <div className="w-9 h-9 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/70 flex items-center justify-center text-indigo-600 dark:text-indigo-300 shrink-0">
              <Users className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.06 }}
          className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
        >
          <div className="h-1 bg-gradient-to-r from-amber-400 to-yellow-500" />
          <div className="p-5 flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Short Leaves Used</div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300">
                {totals.shortLeaves}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Max 2 per month (1.5h each)
              </div>
            </div>
            <div className="w-9 h-9 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-100 dark:border-amber-900/70 flex items-center justify-center text-amber-600 dark:text-amber-300 shrink-0">
              <Clock className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.1 }}
          className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
        >
          <div className="h-1 bg-gradient-to-r from-orange-500 to-amber-500" />
          <div className="p-5 flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Half-Day Leaves</div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-orange-700 dark:text-orange-300">
                {totals.halfLeaves}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Includes 09:01+, Driver &gt;08:15 &amp; excess late
              </div>
            </div>
            <div className="w-9 h-9 rounded-md bg-orange-50 dark:bg-orange-950/60 border border-orange-100 dark:border-orange-900/70 flex items-center justify-center text-orange-600 dark:text-orange-300 shrink-0">
              <CalendarMinus className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.14 }}
          className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
        >
          <div className="h-1 bg-gradient-to-r from-rose-500 to-pink-500" />
          <div className="p-5 flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Full-Day Leaves</div>
              <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
                {totals.fullLeaves}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                Total Leave Days:{' '}
                <strong className="text-rose-800 dark:text-rose-300">{totals.leaveEquivalent.toFixed(1)}</strong>
              </div>
            </div>
            <div className="w-9 h-9 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-100 dark:border-rose-900/70 flex items-center justify-center text-rose-600 dark:text-rose-300 shrink-0">
              <CalendarX className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Search & Group Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative max-w-xs w-full">
          <Search
            className="w-4 h-4 text-indigo-500 dark:text-teal-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            maxLength={100}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Employee ID, name, or role..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 dark:focus:border-teal-400"
          />
        </div>
      </div>

      {/* Summary Data Table with Expandable Daily Audit Log */}
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-teal-500 via-sky-500 to-indigo-500" />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-medium">
                <th className="py-3 px-4 w-8" />
                <th className="py-3 px-3 whitespace-nowrap">Employee ID</th>
                <th className="py-3 px-3 whitespace-nowrap">Name</th>
                <th className="py-3 px-3 whitespace-nowrap">Staff Category</th>
                <th className="py-3 px-3 whitespace-nowrap text-right">Work Days</th>
                <th className="py-3 px-3 whitespace-nowrap text-right">Sat Worked</th>
                <th className="py-3 px-3 whitespace-nowrap text-right">Duty Leave</th>
                <th className="py-3 px-3 whitespace-nowrap text-right">Short Leave</th>
                <th className="py-3 px-3 whitespace-nowrap text-right">Half-Day</th>
                <th className="py-3 px-3 whitespace-nowrap text-right">Full-Day</th>
                <th className="py-3 px-3 whitespace-nowrap text-right">Leave Total</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Uncovered Late</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((s) => {
                const isExpanded = expandedId === s.employeeId;
                return (
                  <React.Fragment key={s.employeeId}>
                    <tr
                      onClick={() =>
                        setExpandedId(isExpanded ? null : s.employeeId)
                      }
                      className={`cursor-pointer transition-colors ${
                        isExpanded
                          ? 'bg-gradient-to-r from-teal-50/70 to-indigo-50/50 dark:from-teal-950/40 dark:to-indigo-950/35'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <td className="py-3 px-4 text-slate-400 dark:text-slate-500">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-indigo-600 dark:text-teal-400" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold text-indigo-900 dark:text-indigo-300 whitespace-nowrap">
                        {s.employeeId}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {s.firstName || '—'}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {s.role.label}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-emerald-700 dark:text-emerald-300 font-semibold">
                        {s.fullDaysWorked}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-sky-700 dark:text-sky-300 font-medium">
                        {s.saturdayHalfDaysWorked}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-teal-700 dark:text-teal-300 font-semibold">
                        {s.dutyLeaves}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-amber-700 dark:text-amber-300 font-medium">
                        {s.shortLeavesUsed}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-orange-700 dark:text-orange-300 font-semibold">
                        {s.halfDayLeaves}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-rose-700 dark:text-rose-400 font-semibold">
                        {s.fullDayLeaves}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-slate-900 dark:text-slate-100 font-bold">
                        {s.totalLeaveDays.toFixed(1)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-right whitespace-nowrap">
                        {s.uncoveredLateDaysUsed > 2 ? (
                          <span className="text-orange-700 dark:text-orange-300 font-medium">
                            {s.uncoveredLateDaysUsed} (2 worked, {s.uncoveredLateDaysUsed - 2} half-day)
                          </span>
                        ) : (
                          <span className="text-slate-600 dark:text-slate-400">{s.uncoveredLateDaysUsed}/2</span>
                        )}
                      </td>
                    </tr>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <tr>
                          <td colSpan={12} className="bg-indigo-50/30 dark:bg-slate-950/75 p-4 border-t border-slate-200 dark:border-slate-800">
                            <motion.div
                              initial={{ opacity: 0, y: -6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -6 }}
                              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden"
                            >
                              <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-slate-50 to-indigo-50/40 dark:from-slate-900 dark:to-indigo-950/40">
                                <div className="text-xs font-semibold text-indigo-950 dark:text-indigo-200">
                                  Daily Audit Log · {s.employeeId}
                                  {s.firstName ? ` (${s.firstName})` : ''} · {s.role.label}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Click "Toggle Duty" on any row to mark/unmark Duty Leave
                                </div>
                              </div>

                              <div className="overflow-x-auto max-h-[380px]">
                                <table className="w-full text-left border-collapse text-xs">
                                  <thead className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                                    <tr>
                                      <th className="py-2 px-3 whitespace-nowrap">Date</th>
                                      <th className="py-2 px-3 whitespace-nowrap">Weekday</th>
                                      <th className="py-2 px-3 whitespace-nowrap text-right">First Punch</th>
                                      <th className="py-2 px-3 whitespace-nowrap text-right">Last Punch</th>
                                      <th className="py-2 px-3 whitespace-nowrap text-right">Total Time</th>
                                      <th className="py-2 px-3 whitespace-nowrap">Outcome</th>
                                      <th className="py-2 px-3 whitespace-nowrap text-right">Leave</th>
                                      <th className="py-2 px-3">Rule Applied</th>
                                      <th className="py-2 px-3 text-right whitespace-nowrap">Action</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                    {s.dailyEvaluations.map((d) => {
                                      const st = formatStatusLabel(d.status);
                                      return (
                                        <tr key={d.date} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                                          <td className="py-2 px-3 font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                            {d.date}
                                          </td>
                                          <td className="py-2 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                            {d.weekday}
                                          </td>
                                          <td className="py-2 px-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                            {d.firstPunch}
                                          </td>
                                          <td className="py-2 px-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                            {d.lastPunch}
                                          </td>
                                          <td className="py-2 px-3 font-mono tabular-nums text-right text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                            {d.totalTime}
                                          </td>
                                          <td className={`py-2 px-3 whitespace-nowrap ${st.textClass}`}>
                                            {st.label}
                                          </td>
                                          <td className="py-2 px-3 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                                            {d.leaveEquivalent > 0 ? d.leaveEquivalent.toFixed(1) : '—'}
                                          </td>
                                          <td className="py-2 px-3 text-slate-600 dark:text-slate-400 min-w-[260px]">
                                            {d.ruleApplied}
                                          </td>
                                          <td className="py-2 px-3 text-right whitespace-nowrap">
                                            <motion.button
                                              type="button"
                                              whileTap={{ scale: 0.94 }}
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                onToggleDutyLeave(s.employeeId, d.date);
                                              }}
                                              className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer transition-colors ${
                                                d.isDutyLeave
                                                  ? 'bg-gradient-to-r from-teal-600 to-emerald-600 border-emerald-700 text-white'
                                                  : 'bg-white dark:bg-slate-950/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-500 hover:text-teal-800 dark:hover:text-teal-300'
                                              }`}
                                            >
                                              {d.isDutyLeave ? 'Duty Marked' : 'Toggle Duty'}
                                            </motion.button>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </motion.div>
                          </td>
                        </tr>
                      )}
                    </AnimatePresence>
                  </React.Fragment>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={12} className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    No employees match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Action Button */}
      <div className="flex justify-end pt-1">
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={onExport}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-teal-600 to-indigo-600 rounded-md hover:from-teal-700 hover:to-indigo-700 shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export Report</span>
        </motion.button>
      </div>
    </div>
  );
};
