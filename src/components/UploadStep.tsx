import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Upload,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { RawAttendanceRow } from '../types/attendance';

interface UploadStepProps {
  fileName: string;
  sheetName: string;
  rows: RawAttendanceRow[];
  isLoading: boolean;
  error: string | null;
  onFileSelected: (file: File) => void;
  onProceedToRoster: () => void;
}

export const UploadStep: React.FC<UploadStepProps> = ({
  fileName,
  sheetName,
  rows,
  isLoading,
  error,
  onFileSelected,
  onProceedToRoster,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const validRows = rows.filter((r) => !r.ignored);
  const ignoredRows = rows.filter((r) => r.ignored);
  const uniqueValidIds = new Set(validRows.map((r) => r.employeeId)).size;

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isLoading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  return (
    <div className="space-y-8">
      {/* Page Title & Toolbar */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-6"
      >
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight bg-gradient-to-r from-slate-900 via-teal-800 to-indigo-800 dark:from-slate-100 dark:via-teal-300 dark:to-indigo-300 bg-clip-text text-transparent">
            Attendance &amp; Leave Calculation for Veterinary Office
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Upload your fingerprint Excel and assign staff categories, mark special holidays or duty leaves, and generate a downloadable monthly leave report.
          </p>
        </div>
      </motion.div>

      {/* Upload Dropzone & Expected Schema */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`lg:col-span-7 bg-white dark:bg-slate-900/90 border rounded-lg overflow-hidden flex flex-col justify-between transition-all duration-150 ${
            isDragging
              ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/35 scale-[1.005]'
              : 'border-slate-200 dark:border-slate-800 hover:border-teal-300 dark:hover:border-teal-700'
          }`}
        >
          <div className="h-1 w-full bg-gradient-to-r from-teal-500 via-emerald-500 to-sky-500" />
          <div className="p-8 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              <motion.div
                animate={isDragging ? { y: -4, scale: 1.05 } : { y: 0, scale: 1 }}
                transition={{ duration: 0.2 }}
                className="w-12 h-12 rounded-lg bg-gradient-to-br from-teal-500 to-sky-600 flex items-center justify-center text-white shadow-xs"
              >
                <Upload className="w-5 h-5" aria-hidden="true" />
              </motion.div>

              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Upload Fingerprint Excel Sheet
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Drag and drop an <span className="font-mono font-medium text-teal-800 dark:text-teal-300">.xlsx</span>,{' '}
                  <span className="font-mono font-medium text-sky-800 dark:text-sky-300">.xls</span>, or{' '}
                  <span className="font-mono font-medium text-indigo-800 dark:text-indigo-300">.csv</span> file exported from your attendance machine.
                </p>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/70 text-xs text-rose-800 dark:text-rose-200"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                  <span>{error}</span>
                </motion.div>
              )}
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
              <input
                ref={inputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onFileSelected(file);
                  e.target.value = '';
                }}
              />
              <motion.button
                type="button"
                disabled={isLoading}
                onClick={() => inputRef.current?.click()}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-teal-600 to-sky-600 rounded-md hover:from-teal-700 hover:to-sky-700 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                <span>{isLoading ? 'Reading Sheet...' : 'Choose Excel File'}</span>
              </motion.button>

              {fileName && (
                <span className="text-xs text-slate-600 dark:text-slate-400 ml-auto truncate max-w-[280px]">
                  Loaded: <strong className="font-semibold text-teal-800 dark:text-teal-300">{fileName}</strong>
                  {sheetName ? ` · ${sheetName}` : ''}
                </span>
              )}
            </div>
          </div>
        </motion.div>

        {/* Expected Sheet Columns */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden flex flex-col justify-between"
        >
          <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-amber-500" />
          <div className="p-6 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Expected Excel Format
              </h2>
              <dl className="grid grid-cols-2 gap-2.5 text-xs border-t border-slate-100 dark:border-slate-800 pt-4">
                <div className="p-2.5 rounded-md bg-teal-50/70 dark:bg-teal-950/35 border border-teal-100 dark:border-teal-900/60">
                  <dt className="font-mono font-semibold text-teal-900 dark:text-teal-200">Employee ID</dt>
                  <dd className="text-teal-700 dark:text-teal-400 mt-0.5">Letter prefix kept · 0–9 ignored</dd>
                </div>
                <div className="p-2.5 rounded-md bg-sky-50/70 dark:bg-sky-950/35 border border-sky-100 dark:border-sky-900/60">
                  <dt className="font-mono font-semibold text-sky-900 dark:text-sky-200">First Name / Dept</dt>
                  <dd className="text-sky-700 dark:text-sky-400 mt-0.5">Optional text labels</dd>
                </div>
                <div className="p-2.5 rounded-md bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-100 dark:border-indigo-900/60">
                  <dt className="font-mono font-semibold text-indigo-900 dark:text-indigo-200">Date &amp; Weekday</dt>
                  <dd className="text-indigo-700 dark:text-indigo-400 mt-0.5">YYYY-MM-DD format</dd>
                </div>
                <div className="p-2.5 rounded-md bg-amber-50/70 dark:bg-amber-950/35 border border-amber-100 dark:border-amber-900/60">
                  <dt className="font-mono font-semibold text-amber-900 dark:text-amber-200">First / Last Punch</dt>
                  <dd className="text-amber-800 dark:text-amber-400 mt-0.5">24-hour HH:mm time</dd>
                </div>
              </dl>
            </div>

            {rows.length > 0 && (
              <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                  <strong className="font-semibold text-indigo-700 dark:text-indigo-300">{uniqueValidIds}</strong> staff ·{' '}
                  <strong className="font-semibold text-emerald-700 dark:text-emerald-300">{validRows.length}</strong> valid ·{' '}
                  <strong className="font-semibold text-amber-700 dark:text-amber-300">{ignoredRows.length}</strong> ignored
                </div>
                <motion.button
                  type="button"
                  onClick={onProceedToRoster}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 rounded-md hover:from-indigo-700 hover:to-violet-700 transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Assign Roles</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </motion.button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
};
