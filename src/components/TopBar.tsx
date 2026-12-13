import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { motion } from 'motion/react';

export type WorkspaceTab = 'upload' | 'roster' | 'calendar' | 'report' | 'export';
export type ThemeMode = 'dark' | 'light';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  hasData: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'upload', label: 'Upload Sheet' },
  { id: 'roster', label: 'Staff Roster' },
  { id: 'calendar', label: 'Holidays & Duty' },
  { id: 'report', label: 'Leave Report' },
  { id: 'export', label: 'Export Reports' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  hasData,
  theme,
  onToggleTheme,
}) => {
  const isDark = theme === 'dark';

  return (
    <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
      <div className="h-1 w-full bg-gradient-to-r from-teal-500 via-sky-500 to-indigo-600" />
      <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-6">
        <button
          type="button"
          onClick={() => onSelectTab('upload')}
          className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 group"
        >
          <img
            src={`${import.meta.env.BASE_URL}assets/aistudio/Daph-logo-2-1_57ec936d.jpg`}
            alt="Department of Animal Production & Health Logo"
            className="w-10 h-10 rounded-full object-contain bg-white ring-1 ring-slate-200/90 dark:ring-slate-700 shadow-xs transition-transform duration-150 group-hover:scale-105 shrink-0"
          />
          <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-teal-700 via-sky-700 to-indigo-700 dark:from-teal-300 dark:via-sky-300 dark:to-indigo-300 bg-clip-text text-transparent">
            Attendance Ledger
          </span>
        </button>

        <div className="flex items-center gap-6">
          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              const disabled = item.id !== 'upload' && !hasData;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 transition-colors duration-150 ${
                    disabled
                      ? 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                      : isActive
                        ? 'text-indigo-700 dark:text-teal-300 font-semibold cursor-pointer'
                        : 'text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300 cursor-pointer'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="topNavUnderline"
                      transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                      className="absolute left-0 right-0 bottom-0 h-0.5 bg-gradient-to-r from-teal-500 to-indigo-600 dark:from-teal-400 dark:to-sky-400 rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors bg-slate-100/80 dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-400 dark:hover:border-teal-500 hover:text-teal-700 dark:hover:text-teal-300"
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile sections"
        className="flex md:hidden items-center gap-4 px-4 py-2 border-t border-slate-100 dark:border-slate-800 overflow-x-auto text-xs font-medium"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const disabled = item.id !== 'upload' && !hasData;
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectTab(item.id)}
              className={`py-1 px-1 whitespace-nowrap shrink-0 border-b-2 ${
                disabled
                  ? 'text-slate-300 dark:text-slate-600 border-transparent'
                  : isActive
                    ? 'text-indigo-700 dark:text-teal-300 border-indigo-600 dark:border-teal-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 border-transparent'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
