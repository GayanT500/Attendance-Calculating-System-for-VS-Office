import React, { useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { motion } from 'motion/react';
import {
  EmployeeProfile,
  STAFF_ROLES,
  StaffRoleId,
} from '../types/attendance';

interface RosterStepProps {
  employees: EmployeeProfile[];
  onUpdateRole: (employeeId: string, roleId: StaffRoleId) => void;
  onUpdateName: (employeeId: string, name: string) => void;
  onProceedToCalendar: () => void;
}

export const RosterStep: React.FC<RosterStepProps> = ({
  employees,
  onUpdateRole,
  onUpdateName,
  onProceedToCalendar,
}) => {
  const [search, setSearch] = useState('');

  const filtered = employees.filter((emp) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      emp.employeeId.toLowerCase().includes(q) ||
      emp.firstName.toLowerCase().includes(q) ||
      emp.department.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200/80 dark:border-slate-800 pb-5">
        <div className="space-y-1">
          <h1 className="text-xl md:text-2xl font-bold tracking-tight bg-gradient-to-r from-slate-900 via-indigo-800 to-teal-800 dark:from-slate-100 dark:via-indigo-300 dark:to-teal-300 bg-clip-text text-transparent">
            Staff Category Assignment
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Select the official staff category for each valid Employee ID. Working hours, grace periods, and leave rules adjust automatically per role.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
            placeholder="Filter by Employee ID or name..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 dark:focus:border-teal-400"
          />
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <strong className="font-semibold text-indigo-700 dark:text-indigo-300">{filtered.length}</strong> of{' '}
          {employees.length} valid employees shown
        </div>
      </div>

      {/* Employee Role Table */}
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-sky-500 via-indigo-500 to-teal-500" />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-medium">
                <th className="py-3 px-4 whitespace-nowrap">Employee ID</th>
                <th className="py-3 px-4 whitespace-nowrap">Name (Editable)</th>
                <th className="py-3 px-4 whitespace-nowrap">Department</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Records</th>
                <th className="py-3 px-4 whitespace-nowrap">Staff Category</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((emp, idx) => {
                return (
                  <motion.tr
                    key={emp.employeeId}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.16,
                      delay: Math.min(idx * 0.02, 0.2),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-indigo-900 dark:text-indigo-300 whitespace-nowrap">
                      {emp.employeeId}
                    </td>
                    <td className="py-3 px-4 min-w-[160px]">
                      <input
                        type="text"
                        maxLength={100}
                        value={emp.firstName}
                        onChange={(e) => onUpdateName(emp.employeeId, e.target.value)}
                        placeholder="Add name (optional)"
                        className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 dark:focus:border-teal-400"
                      />
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {emp.department || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                      {emp.entryCount}
                    </td>
                    <td className="py-3 px-4 min-w-[240px]">
                      <select
                        aria-label={`Role for ${emp.employeeId}`}
                        value={emp.roleId}
                        onChange={(e) =>
                          onUpdateRole(emp.employeeId, e.target.value as StaffRoleId)
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-slate-950/80 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500 dark:focus:border-teal-400 cursor-pointer"
                      >
                        {STAFF_ROLES.map((r) => (
                          <option key={r.id} value={r.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </motion.tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    No employees match "{search}".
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
          onClick={onProceedToCalendar}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-teal-600 to-indigo-600 rounded-md hover:from-teal-700 hover:to-indigo-700 shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>Holidays &amp; Duty Leave</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </motion.button>
      </div>
    </div>
  );
};
