import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ComputedTransaction } from '../types/finance';
import type { SpendingLimitMetrics } from '../utils/financeEngine';
import {
  formatDateHeading,
  formatINR,
  formatTimeShort,
  getDaysRemainingInclusive,
  parseDateKey,
} from '../utils/formatters';
import { CategoryIcon } from './CategoryIcon';
import { acquireBodyScrollLock } from '../utils/scrollLock';

interface MonthlyCalendarCardProps {
  transactions: ComputedTransaction[];
  limitMetrics: SpendingLimitMetrics;
  todayKey: string;
  onAddExpenseForDate: (dateKey: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function makeDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function MonthlyCalendarCard({
  transactions,
  limitMetrics,
  todayKey,
  onAddExpenseForDate,
}: MonthlyCalendarCardProps) {
  const todayDate = useMemo(() => parseDateKey(todayKey), [todayKey]);
  const [viewYear, setViewYear] = useState<number>(() => todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => todayDate.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [summarySheetOpen, setSummarySheetOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!summarySheetOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSummarySheetOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [summarySheetOpen]);

  useEffect(() => {
    if (!summarySheetOpen) return;
    return acquireBodyScrollLock();
  }, [summarySheetOpen]);

  // Aggregate transactions by local dateKey
  const dayStatsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        spent: number;
        income: number;
        hasZeroSpend: boolean;
        items: ComputedTransaction[];
      }
    >();

    for (const tx of transactions) {
      const entry = map.get(tx.date) || {
        spent: 0,
        income: 0,
        hasZeroSpend: false,
        items: [],
      };
      if (tx.type === 'expense') entry.spent += tx.amount;
      else if (tx.type === 'income') entry.income += tx.amount;
      else if (tx.type === 'zero_spend') entry.hasZeroSpend = true;
      entry.items.push(tx);
      map.set(tx.date, entry);
    }

    return map;
  }, [transactions]);

  // Threshold for highlighting high-spend / over-limit days in coral vs amber
  const highSpendThreshold = useMemo(() => {
    if (limitMetrics.isValidWindow && limitMetrics.limitAmount > 0) {
      const totalDays = Math.max(
        1,
        getDaysRemainingInclusive(limitMetrics.toDate, limitMetrics.fromDate),
      );
      const dailyBudget = limitMetrics.limitAmount / totalDays;
      return Math.max(dailyBudget * 1.5, limitMetrics.limitAmount * 0.35);
    }
    return 1000;
  }, [limitMetrics]);

  const monthLabel = useMemo(() => {
    const dt = new Date(viewYear, viewMonth, 1);
    return dt.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }, [viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDayOfMonth.getDay(); // 0 (Sun) - 6 (Sat)
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{
      key: string;
      dayNumber: number | null;
      dateKey: string | null;
    }> = [];

    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ key: `pad-start-${i}`, dayNumber: null, dateKey: null });
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateKey = makeDateKey(viewYear, viewMonth, day);
      cells.push({ key: dateKey, dayNumber: day, dateKey });
    }

    const remainder = cells.length % 7;
    if (remainder !== 0) {
      for (let i = 0; i < 7 - remainder; i += 1) {
        cells.push({ key: `pad-end-${i}`, dayNumber: null, dateKey: null });
      }
    }

    return cells;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToToday = () => {
    const now = parseDateKey(todayKey);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDateKey(todayKey);
  };

  const selectedStats = dayStatsMap.get(selectedDateKey) || {
    spent: 0,
    income: 0,
    hasZeroSpend: false,
    items: [],
  };

  const isSelectedInBudgetWindow =
    limitMetrics.isValidWindow &&
    selectedDateKey >= limitMetrics.fromDate &&
    selectedDateKey <= limitMetrics.toDate;

  const isViewingCurrentMonth =
    viewYear === todayDate.getFullYear() &&
    viewMonth === todayDate.getMonth() &&
    selectedDateKey === todayKey;

  return (
    <>
      <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-3.5 sm:p-5 space-y-4">
        {/* Header: Month/Year + Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Monthly Activity Calendar
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {monthLabel}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleJumpToToday}
              disabled={isViewingCurrentMonth}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                isViewingCurrentMonth
                  ? 'border-slate-200 dark:border-[#262A34] text-slate-400 dark:text-slate-500 cursor-default'
                  : 'border-slate-200 dark:border-[#262A34] text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 cursor-pointer'
              }`}
            >
              Today
            </button>

            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-[#262A34] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#222630] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-[#262A34] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#222630] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 7-Column Calendar Grid (compact gap for 360px screens, >= 44px touch targets, vertical touch panning) */}
        <div className="-mx-1 sm:mx-0 calendar-pan-y">
          <div className="grid grid-cols-7 gap-0.5 sm:gap-1 mb-1">
            {WEEKDAYS.map((dayName) => (
              <div
                key={dayName}
                className="text-center text-[11px] font-medium text-slate-500 dark:text-slate-400 py-1"
              >
                {dayName}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
            {calendarCells.map((cell) => {
              if (!cell.dateKey || cell.dayNumber === null) {
                return <div key={cell.key} className="min-h-[44px]" aria-hidden="true" />;
              }

              const dateKey = cell.dateKey;
            const stats = dayStatsMap.get(dateKey);
            const isToday = dateKey === todayKey;
            const isSelected = dateKey === selectedDateKey;
            const isInBudgetWindow =
              limitMetrics.isValidWindow &&
              dateKey >= limitMetrics.fromDate &&
              dateKey <= limitMetrics.toDate;

            const hasExpenses = Boolean(stats && stats.spent > 0);
            const isHighExpenseDay = Boolean(
              stats &&
                stats.spent > 0 &&
                (stats.spent >= highSpendThreshold ||
                  (limitMetrics.isLimitCrossed && isInBudgetWindow && stats.spent > 0 && stats.spent >= highSpendThreshold * 0.7)),
            );
            const hasGreenCheckIn = Boolean(
              stats && !hasExpenses && (stats.hasZeroSpend || stats.income > 0),
            );

            let cellSurfaceClass =
              'bg-transparent hover:bg-slate-100 dark:hover:bg-[#222630] text-slate-800 dark:text-slate-200';

            if (isSelected) {
              cellSurfaceClass =
                'bg-[#3B82F6] text-white font-semibold hover:bg-blue-600';
            } else if (isHighExpenseDay) {
              cellSurfaceClass = isInBudgetWindow
                ? 'bg-red-500/12 dark:bg-red-500/15 text-slate-900 dark:text-slate-100 hover:bg-red-500/20'
                : 'bg-red-500/8 dark:bg-red-500/12 text-slate-900 dark:text-slate-100 hover:bg-red-500/16';
            } else if (isInBudgetWindow) {
              cellSurfaceClass =
                'bg-blue-500/8 dark:bg-blue-500/10 text-slate-900 dark:text-slate-100 hover:bg-blue-500/15';
            }

            const todayRingClass =
              isToday && !isSelected
                ? 'ring-2 ring-inset ring-[#3B82F6]'
                : isToday && isSelected
                  ? 'ring-2 ring-offset-1 ring-[#3B82F6] dark:ring-offset-[#1A1D24]'
                  : '';

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => {
                  setSelectedDateKey(dateKey);
                  setSummarySheetOpen(true);
                }}
                aria-label={`${dateKey}${hasExpenses ? `, spent ${formatINR(stats!.spent)}` : hasGreenCheckIn ? ', ₹0 or income logged' : ''}`}
                aria-pressed={isSelected}
                className={`w-full min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${cellSurfaceClass} ${todayRingClass}`}
              >
                <span className="text-xs font-mono-num leading-none">
                  {cell.dayNumber}
                </span>

                {/* Status Dot */}
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full ${
                    hasExpenses
                      ? isSelected
                        ? 'bg-white'
                        : isHighExpenseDay
                          ? 'bg-[#EF4444]'
                          : 'bg-[#F59E0B]'
                      : hasGreenCheckIn
                        ? isSelected
                          ? 'bg-emerald-200'
                          : 'bg-[#10B981]'
                        : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#10B981]" aria-hidden="true" />
          <span>₹0 / Income</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#F59E0B]" aria-hidden="true" />
          <span>Expense</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#EF4444]" aria-hidden="true" />
          <span>High Spend</span>
        </span>
        {limitMetrics.isValidWindow && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded bg-blue-500/20 border border-blue-500/40"
              aria-hidden="true"
            />
            <span>Budget Window</span>
          </span>
        )}
      </div>

        {/* Tap-to-Open Selected Date Quick Bar */}
        <button
          type="button"
          onClick={() => setSummarySheetOpen(true)}
          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#14171D] border border-slate-200 dark:border-[#262A34] flex items-center justify-between gap-2 text-left hover:bg-slate-100 dark:hover:bg-[#1E222B] transition-colors cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {formatDateHeading(selectedDateKey, todayKey)} · {selectedDateKey}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
              Spent <span className="font-semibold text-[#EF4444]">{formatINR(selectedStats.spent)}</span> · Added{' '}
              <span className="font-semibold text-[#10B981]">{formatINR(selectedStats.income)}</span>
            </p>
          </div>
          <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap shrink-0">
            Details
          </span>
        </button>
      </section>

      {/* Selected Date Summary Mobile Bottom Sheet Modal */}
      {summarySheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="selected-date-sheet-title"
          onClick={() => setSummarySheetOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-white dark:bg-[#1A1D24] border-t sm:border border-slate-200 dark:border-[#262A34] rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[85dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            {/* Sheet Header */}
            <div className="px-5 pt-2 sm:pt-4 pb-3 border-b border-slate-100 dark:border-[#262A34] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3
                    id="selected-date-sheet-title"
                    className="text-base font-semibold text-slate-900 dark:text-slate-100"
                  >
                    {formatDateHeading(selectedDateKey, todayKey)}
                  </h3>
                  <span className="text-xs text-slate-400 dark:text-slate-500 font-mono-num">
                    {selectedDateKey}
                  </span>
                  {isSelectedInBudgetWindow && (
                    <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                      · In budget window
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs mt-1 tabular-nums">
                  <span className="text-slate-600 dark:text-slate-400">
                    Spent{' '}
                    <strong className="font-mono-num text-[#EF4444]">
                      {formatINR(selectedStats.spent)}
                    </strong>
                  </span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                    ·
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    Added{' '}
                    <strong className="font-mono-num text-[#10B981]">
                      {formatINR(selectedStats.income)}
                    </strong>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSummarySheetOpen(false)}
                aria-label="Close date summary"
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#222630] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Date Transactions */}
            <div className="px-5 py-3 overflow-y-auto overscroll-contain scroll-pan-y flex-1">
              {selectedStats.items.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No expenses, income, or check-ins logged on this date.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#262A34]">
                  {selectedStats.items
                    .slice()
                    .reverse()
                    .map((tx) => {
                      if (tx.type === 'zero_spend') {
                        return (
                          <div
                            key={tx.id}
                            className="py-3 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-emerald-500/12 text-[#10B981] flex items-center justify-center shrink-0">
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                  ₹0 Spent Check-In
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {tx.note.trim() || 'No spend day recorded'} · {formatTimeShort(tx.timestamp)}
                                </p>
                              </div>
                            </div>
                            <span className="text-xs font-semibold font-mono-num text-[#10B981] shrink-0">
                              ₹0
                            </span>
                          </div>
                        );
                      }

                      const isExpense = tx.type === 'expense';
                      const walletLabel = tx.wallet === 'cash' ? 'Cash' : 'UPI';

                      return (
                        <div
                          key={tx.id}
                          className="py-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CategoryIcon category={tx.category} size="sm" />
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                                {tx.note.trim() || tx.category}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {tx.category} · {walletLabel} · {formatTimeShort(tx.timestamp)}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p
                              className={`text-xs font-semibold font-mono-num ${
                                isExpense ? 'text-[#EF4444]' : 'text-[#10B981]'
                              }`}
                            >
                              {isExpense
                                ? formatINR(-tx.amount)
                                : formatINR(tx.amount, { signed: true })}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                              Bal {formatINR(tx.runningBalance)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Pinned Sheet Footer */}
            <div className="px-5 pt-3 pb-safe border-t border-slate-100 dark:border-[#262A34] bg-white dark:bg-[#1A1D24] flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setSummarySheetOpen(false)}
                className="min-h-[48px] px-5 rounded-xl border border-slate-200 dark:border-[#262A34] text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#222630] transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSummarySheetOpen(false);
                  onAddExpenseForDate(selectedDateKey);
                }}
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#3B82F6] hover:bg-blue-600 text-sm font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Expense for Date</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
