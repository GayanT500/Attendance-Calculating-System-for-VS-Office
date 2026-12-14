import React from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rules-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-xl"
          >
            <div className="h-1 w-full bg-gradient-to-r from-teal-500 via-sky-500 to-indigo-600" />
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <h2 id="rules-modal-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
                Office Attendance &amp; Leave Calculation Rules
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close rules guide"
                className="p-1.5 rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-teal-800 dark:text-teal-300">
                  1. Row Filtering &amp; General Punch Rules
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    Any row whose <span className="font-mono">Employee ID</span> starts with a number (0–9) is automatically ignored. Valid IDs start with an alphabetic letter.
                  </li>
                  <li>
                    <strong>Total Time 00:00:</strong> Counted as a Full Worked Day (or Saturday Half-Day Worked on Saturday), unless reporting past the arrival cutoff (<strong>after 08:15 AM for Drivers</strong>, or at/after <strong>09:01 AM</strong> for Field Officers; Short-Leave-eligible staff arriving up to 1.5h late can apply a Short Leave).
                  </li>
                  <li>
                    <strong>Weekday 7-Hour Rule:</strong> Working 7 hours on a weekday counts as a Full Worked Day, except when reporting past the arrival cutoff or violating Substitute/late rules.
                  </li>
                  <li>
                    <strong>Arrival Cutoff Rule (09:01 AM / Driver 08:15 AM):</strong> Reporting to work at or after 09:01 AM (or <strong>after 08:15 AM for Drivers</strong>) is treated as a <strong>Half-Day Leave</strong>, even if Total Time is 00:00 or the 7-hour weekday duration (or 3h 45m on Saturday) is covered—except when a Short-Leave-eligible officer uses a <strong>Short Leave</strong> for a late arrival up to <strong>1 hour 30 minutes</strong>. Working less than 3.5 hours on a weekday (with Total Time &gt; 00:00) remains a Full-Day Leave.
                  </li>
                  <li>
                    <strong>Saturday 3h 45m Rule:</strong> Working 3 hours 45 minutes on a Saturday counts as fulfilling Saturday duty (Half-Day Worked). Less than 3h 45m becomes a Half-Day Leave.
                  </li>
                  <li>
                    <strong>Missing Entry:</strong> No entry on a scheduled weekday (and no Duty Leave / Holiday) is marked as Full-Day Leave; no attendance entry on a Saturday (for day-shift staff) is marked as <strong>Half-Day Leave</strong>.
                  </li>
                  <li>
                    <strong>Duty Leave:</strong> Any date marked as Duty Leave is counted as a full worked day.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-indigo-800 dark:text-indigo-300">
                  2. Standard Working Hours &amp; Holidays
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Officers</strong> (Veterinary Surgeon, Livestock Development Instructor, Development Officer, Management Service Officer): Mon–Fri 08:30–15:30 · Sat 08:30–12:15.
                  </li>
                  <li>
                    <strong>Support Staff</strong> (Driver, Office Assistant (KKS), Labourer, Dispensary Assistant): Mon–Fri 08:00–15:30 · Sat 08:00–12:15.
                  </li>
                  <li>
                    <strong>Center Caretaker &amp; Substitute Center Caretaker</strong> (2-date night shift): Mon–Fri 15:00 to 08:00 next day · Sat 11:45 to Mon 08:00. Sundays and Special Holidays are working days for Caretakers. If both First Punch and Last Punch are in the AM (before 12:00) and Total Time is 00:00, that day is treated as a <strong>Leave day</strong>.
                  </li>
                  <li>
                    <strong>Substitutes:</strong> Same working hours as their permanent counterpart (Substitute Labourer vs Substitute Center Caretaker).
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                  3. Grace Period, Uncovered Late &amp; Short Leave Rules
                </h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Officers (08:30 start):</strong> 30-minute grace until 09:00. Late minutes after 08:30 must be covered after 15:30. When uncovered late arrivals exceed 2 in a month, the <strong>first 2</strong> are counted as worked days and from the <strong>3rd onward</strong> each becomes a Half-Day Leave.
                  </li>
                  <li>
                    <strong>Support Staff &amp; Permanent Caretaker:</strong> 15-minute grace period with late cover-up at shift end. When uncovered late arrivals exceed 2 in a month, the <strong>first 2</strong> are counted as worked days and from the <strong>3rd onward</strong> each becomes a Half-Day Leave.
                  </li>
                  <li>
                    <strong>Late Arrival Priority Order:</strong> For any late arrival, the system checks in order: <strong>(1) Late Cover</strong> (within grace period &amp; covered at shift end, or within the 2/month uncovered late allowance) → <strong>(2) Short Leave</strong> (if role is eligible, ≤ 1.5h missed, and &lt; 2 used) → <strong>(3) Half-Day Leave</strong>.
                  </li>
                  <li>
                    <strong>Field Officers</strong> (Veterinary Surgeon, Livestock Development Instructor, Development Officer): Not eligible for Short Leaves.
                  </li>
                  <li>
                    <strong>Short Leaves:</strong> Up to 2 per month (max 1.5 hours each), eligible ONLY for Management Service Officer, Office Assistant (KKS), Dispensary Assistant, Labourer (for late arrivals or absences up to <strong>1 hour 30 minutes</strong>), and Driver (when arriving by 08:15 AM). Absences over 1.5 hours or beyond 2/month become Half-Day Leaves; working under 3.5 hours on a weekday becomes Full-Day Leave.
                  </li>
                  <li>
                    <strong>Substitutes:</strong> Zero grace period, cannot cover up late arrivals, and not eligible for Short Leaves.
                  </li>
                </ul>
              </section>
            </div>

            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-teal-600 to-indigo-600 rounded-md hover:from-teal-700 hover:to-indigo-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
