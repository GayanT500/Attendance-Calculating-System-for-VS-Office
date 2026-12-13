import React, { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Download, FileSpreadsheet, Search, Square } from 'lucide-react';
import { motion } from 'motion/react';
import { EmployeeSummary } from '../types/attendance';
import { ExportExcelOptions } from '../utils/excelParser';

interface ExportStepProps {
  monthLabel: string;
  startDate: string;
  endDate: string;
  summaries: EmployeeSummary[];
  ignoredCount: number;
  onConfirmExport: (options: ExportExcelOptions) => void;
}

export const ExportStep: React.FC<ExportStepProps> = ({
  monthLabel,
  startDate,
  endDate,
  summaries,
  ignoredCount,
  onConfirmExport,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(summaries.map((s) => s.employeeId))
  );
  const [includeSummary, setIncludeSummary] = useState(true);
  const [auditLayout, setAuditLayout] = useState<'per_employee' | 'combined'>('per_employee');
  const [search, setSearch] = useState('');

  useEffect(() => {
    setSelectedIds(new Set(summaries.map((s) => s.employeeId)));
    setSearch('');
  }, [summaries]);

  const filteredSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return summaries;
    return summaries.filter(
      (s) =>
        s.employeeId.toLowerCase().includes(q) ||
        s.firstName.toLowerCase().includes(q) ||
        s.role.label.toLowerCase().includes(q)
    );
  }, [summaries, search]);

  const allSelected = summaries.length > 0 && selectedIds.size === summaries.length;
  const canDownload = includeSummary || selectedIds.size > 0;

  const toggleOne = (employeeId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(employeeId)) next.delete(employeeId);
      else next.add(employeeId);
      return next;
    });
  };

  const selectAll = () => {
    setSelectedIds(new Set(summaries.map((s) => s.employeeId)));
  };

  const clearAll = () => {
    setSelectedIds(new Set());
  };

  const handleDownload = () => {
    if (!canDownload) return;
    onConfirmExport({
      selectedEmployeeIds: summaries
        .filter((s) => selectedIds.has(s.employeeId))
        .map((s) => s.employeeId),
      includeSummary,
      auditLayout,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-slate-200/80 dark:border-slate-800 pb-5">
        <div className="space-y-1">
          <h1 className="text-xl md:text-2xl font-bold tracking-tight bg-gradient-to-r from-slate-900 via-teal-800 to-indigo-800 dark:from-slate-100 dark:via-teal-300 dark:to-indigo-300 bg-clip-text text-transparent">
            Export Leave &amp; Daily Audit Excel
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            {monthLabel} · {startDate} to {endDate} · {summaries.length} valid employees ·{' '}
            {ignoredCount} numeric-ID rows ignored
          </p>
        </div>
      </div>

      {/* Two-Column Configuration Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Workbook & Format Settings */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
        >
          <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-sky-500 to-teal-500" />
          <div className="p-6 space-y-5 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/70 flex items-center justify-center text-indigo-600 dark:text-indigo-300 shrink-0">
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  1. Workbook Settings
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configure summary and daily audit log sheets.
                </p>
              </div>
            </div>

            {/* Summary Sheet Option */}
            <div className="p-3.5 rounded-md bg-indigo-50/50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeSummary}
                  onChange={(e) => setIncludeSummary(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <div>
                  <div className="font-semibold text-indigo-950 dark:text-indigo-200">
                    Include Monthly Leave Summary Sheet
                  </div>
                  <div className="text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                    Exports the full summary table across all {summaries.length} employees as shown in the system.
                  </div>
                </div>
              </label>
            </div>

            {/* Daily Audit Log Sheet Layout */}
            <div className="space-y-2.5">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                Daily Audit Log Sheet Layout
              </div>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setAuditLayout('per_employee')}
                  className={`w-full p-3 rounded-md border text-left transition-colors cursor-pointer ${
                    auditLayout === 'per_employee'
                      ? 'bg-teal-50/70 dark:bg-teal-950/45 border-teal-500 text-teal-950 dark:text-teal-200'
                      : 'bg-white dark:bg-slate-950/70 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="font-semibold">Separate sheet per employee</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Creates an individual Daily Audit Log worksheet for each selected employee.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setAuditLayout('combined')}
                  className={`w-full p-3 rounded-md border text-left transition-colors cursor-pointer ${
                    auditLayout === 'combined'
                      ? 'bg-teal-50/70 dark:bg-teal-950/45 border-teal-500 text-teal-950 dark:text-teal-200'
                      : 'bg-white dark:bg-slate-950/70 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="font-semibold">Single combined Daily Audit Log</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Places all selected employees&apos; daily logs into one worksheet.
                  </div>
                </button>
              </div>
            </div>

            {/* Output Preview */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-800 dark:text-slate-200">Excel Output: </span>
              {canDownload
                ? `${includeSummary ? 'Leave Summary + ' : ''}${
                    selectedIds.size > 0
                      ? auditLayout === 'per_employee'
                        ? `${selectedIds.size} employee audit sheet(s)`
                        : `1 combined audit sheet (${selectedIds.size} employee${selectedIds.size > 1 ? 's' : ''})`
                      : 'No audit log sheets'
                  }`
                : 'Select Leave Summary or at least one employee'}
            </div>
          </div>
        </motion.section>

        {/* Right: Employee Checklist */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
        >
          <div className="h-1 w-full bg-gradient-to-r from-teal-500 via-emerald-500 to-sky-500" />
          <div className="p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  2. Employees for Daily Audit Log
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {selectedIds.size} of {summaries.length} employees selected
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={selectAll}
                  disabled={allSelected}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-medium transition-colors ${
                    allSelected
                      ? 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                      : 'bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/50 cursor-pointer'
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>All Employees</span>
                </button>
                <button
                  type="button"
                  onClick={clearAll}
                  disabled={selectedIds.size === 0}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-medium transition-colors ${
                    selectedIds.size === 0
                      ? 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                      : 'bg-white dark:bg-slate-950/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer'
                  }`}
                >
                  <Square className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            {summaries.length > 5 && (
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-indigo-500 dark:text-teal-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  maxLength={100}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter employees by ID, name, or category..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 dark:focus:border-teal-400"
                />
              </div>
            )}

            <div className="border border-slate-200 dark:border-slate-800 rounded-md divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[380px] overflow-y-auto">
              {filteredSummaries.map((s) => {
                const checked = selectedIds.has(s.employeeId);
                return (
                  <label
                    key={s.employeeId}
                    className={`flex items-center justify-between gap-3 px-4 py-3 cursor-pointer transition-colors ${
                      checked
                        ? 'bg-teal-50/40 dark:bg-teal-950/35 hover:bg-teal-50/70 dark:hover:bg-teal-950/55'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleOne(s.employeeId)}
                        className="rounded border-slate-300 dark:border-slate-600 text-teal-600 focus:ring-teal-500 cursor-pointer shrink-0"
                      />
                      <span className="font-mono font-semibold text-indigo-900 dark:text-indigo-300 shrink-0">
                        {s.employeeId}
                      </span>
                      <span className="text-slate-700 dark:text-slate-200 font-medium truncate">
                        {s.firstName || '—'}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 truncate hidden sm:inline">
                        · {s.role.label}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 shrink-0">
                      Leave: <strong className="text-slate-900 dark:text-slate-100">{s.totalLeaveDays.toFixed(1)}</strong>
                    </span>
                  </label>
                );
              })}

              {filteredSummaries.length === 0 && (
                <div className="py-8 text-center text-slate-500 dark:text-slate-400">
                  No employees match &ldquo;{search}&rdquo;.
                </div>
              )}
            </div>
          </div>
        </motion.section>
      </div>

      {/* Bottom Action Button */}
      <div className="flex justify-end pt-1">
        <motion.button
          type="button"
          disabled={!canDownload}
          onClick={handleDownload}
          whileHover={canDownload ? { scale: 1.02 } : undefined}
          whileTap={canDownload ? { scale: 0.97 } : undefined}
          className={`inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 ${
            canDownload
              ? 'bg-gradient-to-r from-teal-600 to-indigo-600 text-white hover:from-teal-700 hover:to-indigo-700 shadow-xs cursor-pointer'
              : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
          }`}
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Download Leave Excel</span>
        </motion.button>
      </div>
    </div>
  );
};
