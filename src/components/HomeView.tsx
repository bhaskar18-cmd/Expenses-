import {
  AlertTriangle,
  ArrowLeftRight,
  Banknote,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Flame,
  Pencil,
  Plus,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useState } from 'react';
import type { LedgerSummary, SpendingLimitMetrics } from '../utils/financeEngine';
import { formatDateHeading, formatINR, formatTimeShort } from '../utils/formatters';
import { BrandLogo } from './BrandLogo';
import { CategoryIcon, getCategoryBarColor } from './CategoryIcon';
import { MonthlyCalendarCard } from './MonthlyCalendarCard';
import { PinnedCardWidget } from './PinnedCardWidget';

interface HomeViewProps {
  ledger: LedgerSummary;
  limitMetrics: SpendingLimitMetrics;
  todayKey: string;
  greetingText: string;
  profileName: string;
  isBirthdayMode: boolean;
  hasConfiguredStarting: boolean;
  hideBalances: boolean;
  onToggleHideBalances: () => void;
  onOpenBirthdayOverlay: () => void;
  onOpenAddExpense: () => void;
  onOpenAddExpenseForDate: (dateKey: string) => void;
  onOpenAddMoney: () => void;
  onOpenTransfer: () => void;
  onOpenCashBreakdown: () => void;
  onOpenEditBalances: () => void;
  onRecordZeroSpend: () => void;
  onNavigateHistory: () => void;
  onNavigateSettings: () => void;
}

export function HomeView({
  ledger,
  limitMetrics,
  todayKey,
  greetingText,
  profileName,
  isBirthdayMode,
  hasConfiguredStarting,
  hideBalances,
  onToggleHideBalances,
  onOpenBirthdayOverlay,
  onOpenAddExpense,
  onOpenAddExpenseForDate,
  onOpenAddMoney,
  onOpenTransfer,
  onOpenCashBreakdown,
  onOpenEditBalances,
  onRecordZeroSpend,
  onNavigateHistory,
  onNavigateSettings,
}: HomeViewProps) {
  const [selectedBarDate, setSelectedBarDate] = useState<string | null>(null);
  const [splitExpanded, setSplitExpanded] = useState(true);

  const maxWeeklySpend = Math.max(
    1,
    ...ledger.weeklySeries.map((point) => point.total),
  );
  const selectedDayPoint =
    ledger.weeklySeries.find((p) => p.dateKey === selectedBarDate) ||
    ledger.weeklySeries[ledger.weeklySeries.length - 1];

  const recentTransactions = ledger.newestFirstTransactions.slice(0, 4);
  const showOnboardingPrompt =
    !hasConfiguredStarting &&
    ledger.totalBalance === 0 &&
    ledger.newestFirstTransactions.length === 0;

  const isNearLimit =
    !limitMetrics.isLimitCrossed && limitMetrics.progressPercent >= 80;

  const displayName = profileName.trim() || 'Friend';
  const formattedToday = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-4 scroll-pan-y">
      {/* Dynamic Time-Based Greeting Header + Birthday Wish Banner */}
      <section className="space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 px-0.5">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-display">
            {greetingText}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {formattedToday}
          </p>
        </div>

        {isBirthdayMode && (
          <button
            type="button"
            onClick={onOpenBirthdayOverlay}
            className="w-full min-h-[44px] text-left rounded-2xl bg-gradient-to-r from-amber-500/15 via-rose-500/15 to-pink-500/15 border border-amber-500/40 px-4 py-3 flex items-center justify-between gap-3 hover:brightness-105 transition-all cursor-pointer"
          >
            <p className="text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-100">
              🎂 Happy Birthday, {displayName}! Wishing you a wonderful year ahead! 🎉
            </p>
            <span className="text-xs font-semibold text-rose-600 dark:text-rose-300 whitespace-nowrap shrink-0">
              Celebrate ✨
            </span>
          </button>
        )}
      </section>

      {/* Daily Check-In Banner when nothing logged today */}
      {!ledger.checkedInToday && (
        <section
          aria-label="Daily balance check-in reminder"
          className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-blue-500/25 dark:border-blue-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Daily balance check-in
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Have you spent anything today? Log an expense or tap ₹0 Spent Today to keep your streak alive.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRecordZeroSpend}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              ₹0 Today
            </button>
            <button
              type="button"
              onClick={onOpenAddExpense}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#3B82F6] text-white hover:bg-blue-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Log Spend
            </button>
          </div>
        </section>
      )}

      {/* First-Time Balance Setup Callout */}
      {showOnboardingPrompt && (
        <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <BrandLogo size={72} />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Welcome to RupeePulse — Set your starting balances
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Enter how much you currently have in Cash and Bank / UPI to track exact running balances.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenEditBalances}
            className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold bg-[#3B82F6] text-white hover:bg-blue-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Set Balances
          </button>
        </section>
      )}

      {/* Top Row: Balance Hero Card + Spending Limit Budget Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Dominant Focal Anchor: Unified Total Money Balance Hero Card */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5 flex flex-col justify-between gap-4">
          {(() => {
            const positiveTotal = Math.max(0, ledger.currentUpi) + Math.max(0, ledger.currentCash);
            const upiShare =
              positiveTotal > 0
                ? Math.round((Math.max(0, ledger.currentUpi) / positiveTotal) * 100)
                : 0;
            const cashShare = positiveTotal > 0 ? 100 - upiShare : 0;

            return (
              <>
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium truncate">Total Money Balance</span>
                      <button
                        type="button"
                        onClick={onToggleHideBalances}
                        aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
                        aria-pressed={hideBalances}
                        className="min-h-[44px] min-w-[44px] -my-3 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#222630] transition-colors shrink-0 cursor-pointer"
                      >
                        {hideBalances ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <p
                      className={`mt-1 text-3xl sm:text-4xl font-bold tracking-tight font-mono-num ${
                        !hideBalances && ledger.totalBalance < 0
                          ? 'text-[#EF4444]'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {hideBalances ? '₹ •••••' : formatINR(ledger.totalBalance)}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                        <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{ledger.streakDays}d streak</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Today {hideBalances ? '₹ •••' : formatINR(ledger.todaySpent)} · Week{' '}
                        {hideBalances ? '₹ •••' : formatINR(ledger.weekSpent)}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenEditBalances}
                    aria-label="Edit starting wallet balances"
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-[#262A34] text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#222630] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Edit Wallets</span>
                    <span className="sm:hidden">Edit</span>
                  </button>
                </div>

                {/* Expand / Collapse Split + Quick Internal Transfer Bar */}
                <div className="pt-3 border-t border-slate-200 dark:border-[#262A34] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSplitExpanded((prev) => !prev)}
                      aria-expanded={splitExpanded}
                      className="min-h-[44px] px-3 py-2 -ml-1 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#222630] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>{splitExpanded ? 'Hide Split' : 'View Split'}</span>
                      {splitExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-500" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={onOpenTransfer}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/18 text-blue-700 dark:text-blue-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Transfer</span>
                    </button>
                  </div>

                  {splitExpanded && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl bg-slate-50 dark:bg-[#14171D] border border-slate-200/80 dark:border-[#262A34] p-3 min-w-0">
                        <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                          <Smartphone className="w-3.5 h-3.5 text-blue-500 shrink-0" aria-hidden="true" />
                          <span className="truncate">Online (Bank / UPI)</span>
                        </div>
                        <p className="mt-1.5 text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 font-mono-num truncate">
                          {hideBalances ? '₹ •••••' : formatINR(ledger.currentUpi)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {hideBalances ? '••% of total' : `${upiShare}% of total`}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={onOpenCashBreakdown}
                        aria-label="View Cash in Hand note breakdown"
                        className="rounded-xl bg-slate-50 dark:bg-[#14171D] hover:bg-emerald-500/8 dark:hover:bg-emerald-500/10 border border-slate-200/80 dark:border-[#262A34] hover:border-emerald-500/35 p-3 min-w-0 min-h-[44px] text-left transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center justify-between gap-1 text-xs text-slate-600 dark:text-slate-400">
                          <span className="flex items-center gap-1.5 min-w-0">
                            <Banknote className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                            <span className="truncate">Cash in Hand</span>
                          </span>
                        </div>
                        <p className="mt-1.5 text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 font-mono-num truncate">
                          {hideBalances ? '₹ •••••' : formatINR(ledger.currentCash)}
                        </p>
                        <div className="mt-0.5 flex items-center justify-between gap-1 text-[11px] tabular-nums">
                          <span className="text-slate-500 dark:text-slate-400 truncate">
                            {hideBalances ? '••% of total' : `${cashShare}% of total`}
                          </span>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0 group-hover:underline">
                            View Notes ›
                          </span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              </>
            );
          })()}

          {/* Primary Thumb-Friendly Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={onOpenAddExpense}
              className="col-span-2 sm:col-span-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#3B82F6] hover:bg-blue-600 active:scale-[0.99] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Expense</span>
            </button>

            <button
              type="button"
              onClick={onOpenAddMoney}
              className="min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-semibold text-sm inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Money</span>
            </button>

            <button
              type="button"
              onClick={onRecordZeroSpend}
              disabled={ledger.hasZeroSpendToday || ledger.hasExpenseToday}
              className={`min-h-[48px] px-3.5 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                ledger.hasZeroSpendToday
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 cursor-default'
                  : ledger.hasExpenseToday
                    ? 'bg-slate-100 dark:bg-[#222630] text-slate-400 dark:text-slate-500 cursor-not-allowed'
                    : 'bg-slate-100 dark:bg-[#222630] hover:bg-slate-200 dark:hover:bg-[#2A2F3C] text-slate-800 dark:text-slate-200 cursor-pointer'
              }`}
            >
              {ledger.hasZeroSpendToday ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>₹0 Logged Today</span>
                </>
              ) : ledger.hasExpenseToday ? (
                <>
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Today Logged</span>
                </>
              ) : (
                <span>₹0 Spent Today</span>
              )}
            </button>
          </div>
        </section>

        {/* Spending Limit & Remaining Budget Card */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Spending Limit & Budget
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {limitMetrics.isValidWindow
                  ? `${limitMetrics.fromDate} to ${limitMetrics.toDate}`
                  : 'Set a date range in Goals & Settings'}
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateSettings}
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Edit Limit
            </button>
          </div>

          {/* Spending Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="text-slate-600 dark:text-slate-400 tabular-nums">
                {formatINR(limitMetrics.spentInPeriod)} spent of {formatINR(limitMetrics.limitAmount)} limit
              </span>
              <span
                className={`font-semibold font-mono-num shrink-0 ${
                  limitMetrics.isLimitCrossed
                    ? 'text-[#EF4444]'
                    : isNearLimit
                      ? 'text-[#F59E0B]'
                      : 'text-[#10B981]'
                }`}
              >
                {limitMetrics.progressPercent}%
              </span>
            </div>
            <div
              className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-[#262A34] overflow-hidden"
              role="progressbar"
              aria-valuenow={limitMetrics.clampedPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Spending limit progress"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  limitMetrics.isLimitCrossed
                    ? 'bg-[#EF4444]'
                    : isNearLimit
                      ? 'bg-[#F59E0B]'
                      : 'bg-[#10B981]'
                }`}
                style={{ width: `${limitMetrics.clampedPercent}%` }}
              />
            </div>
          </div>

          {/* Remaining Budget OR Limit Crossed Warning */}
          {!limitMetrics.isValidWindow ? (
            <div className="rounded-xl p-3.5 border border-slate-200 dark:border-[#262A34] bg-slate-50 dark:bg-[#14171D]">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                No active budget period selected.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pick a From Date and To Date in Goals & Settings to track period spending.
              </p>
            </div>
          ) : limitMetrics.isLimitCrossed ? (
            <div
              role="status"
              className="rounded-xl p-3.5 border bg-red-500/12 border-red-500/35"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="w-5 h-5 text-[#EF4444] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-semibold text-red-700 dark:text-red-300">
                    Spending Limit Crossed by {formatINR(limitMetrics.overAmount)}
                  </p>
                  <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                    Hold off on extra expenses during this period to stay on budget.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`rounded-xl p-3.5 border ${
                isNearLimit
                  ? 'bg-amber-500/10 border-amber-500/30'
                  : 'bg-emerald-500/10 border-emerald-500/25'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    isNearLimit ? 'text-[#F59E0B]' : 'text-[#10B981]'
                  }`}
                  aria-hidden="true"
                />
                <div>
                  <p
                    className={`text-xs font-semibold ${
                      isNearLimit
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    Remaining Budget
                  </p>
                  <p
                    className={`text-xl font-bold font-mono-num mt-0.5 ${
                      isNearLimit ? 'text-[#F59E0B]' : 'text-[#10B981]'
                    }`}
                  >
                    {formatINR(limitMetrics.remainingBudget)}
                  </p>
                </div>
              </div>

              {limitMetrics.daysRemaining !== null && (
                <div className="mt-2.5 pt-2.5 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {limitMetrics.daysRemaining} day{limitMetrics.daysRemaining === 1 ? '' : 's'} left
                    </span>
                  </span>
                  <span className="font-semibold font-mono-num text-slate-800 dark:text-slate-100">
                    {limitMetrics.dailyBudgetAllowance !== null
                      ? `${formatINR(Math.floor(limitMetrics.dailyBudgetAllowance))}/day left`
                      : '—'}
                  </span>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Interactive Monthly Calendar Card */}
      <MonthlyCalendarCard
        transactions={ledger.chronologicalTransactions}
        limitMetrics={limitMetrics}
        todayKey={todayKey}
        onAddExpenseForDate={onOpenAddExpenseForDate}
      />

      {/* Insights Grid: Weekly Spending Chart + Top Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Weekly Spending Bar Chart */}
        <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Last 7 Days Spending
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                Total {formatINR(ledger.weekSpent)} · Avg {formatINR(Math.round(ledger.weekSpent / 7))}/day
              </p>
            </div>
            {selectedDayPoint && (
              <div className="text-right">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedDayPoint.isToday ? 'Today' : selectedDayPoint.label}
                </p>
                <p className="text-sm font-semibold font-mono-num text-slate-900 dark:text-slate-100">
                  {formatINR(selectedDayPoint.total)}
                </p>
              </div>
            )}
          </div>

          <div className="mt-6 grid grid-cols-7 gap-1 sm:gap-2 items-end h-36 pt-4">
            {ledger.weeklySeries.map((day) => {
              const heightPercent =
                day.total > 0 ? Math.max(10, Math.round((day.total / maxWeeklySpend) * 100)) : 4;
              const isSelected = selectedDayPoint?.dateKey === day.dateKey;

              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => setSelectedBarDate(day.dateKey)}
                  aria-label={`${day.label}: ${formatINR(day.total)}`}
                  className="h-full min-h-[44px] flex flex-col items-center justify-end gap-2 group cursor-pointer focus:outline-none"
                >
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[30px] rounded-t-lg transition-all duration-200 ${
                        day.total === 0
                          ? 'bg-slate-200 dark:bg-[#262A34]'
                          : isSelected
                            ? 'bg-[#3B82F6]'
                            : day.isToday
                              ? 'bg-[#EF4444]'
                              : 'bg-blue-500/45 dark:bg-blue-500/40 group-hover:bg-blue-500/70'
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      isSelected || day.isToday
                        ? 'text-slate-900 dark:text-slate-100 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {day.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Top Categories Breakdown */}
        <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Top Categories This Month
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                Month total {formatINR(ledger.monthSpent)}
              </p>
            </div>
          </div>

          {ledger.categoryBreakdown.length === 0 ? (
            <div className="mt-6 py-8 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No expenses recorded this month yet.
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                Tap Add Expense to see your category breakdown here.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3.5">
              {ledger.categoryBreakdown.slice(0, 5).map((item) => (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <CategoryIcon category={item.category} size="sm" />
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {item.category}
                      </span>
                      <span className="text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                        · {item.count}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="font-semibold font-mono-num text-slate-900 dark:text-slate-100">
                        {formatINR(item.amount)}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 w-9 text-right">
                        {item.percentage}%
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#262A34] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${getCategoryBarColor(item.category)}`}
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Activity */}
      <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Recent Activity
          </h2>
          <button
            type="button"
            onClick={onNavigateHistory}
            className="min-h-[44px] px-2.5 rounded-xl text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>View All</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            Your recent expenses, income, and ₹0 check-ins will appear here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#262A34]">
            {recentTransactions.map((tx) => {
              const isExpense = tx.type === 'expense';
              const isIncome = tx.type === 'income';
              const isTransfer = tx.type === 'transfer';
              const transferDirLabel =
                tx.transferDirection === 'cash_to_upi' ? 'Cash → Online' : 'Online → Cash';
              const walletLabel = isTransfer
                ? transferDirLabel
                : tx.wallet === 'cash'
                  ? 'Cash'
                  : tx.wallet === 'upi'
                    ? 'UPI'
                    : 'Check-in';

              return (
                <div
                  key={tx.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryIcon category={tx.category} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {tx.note.trim() || (isTransfer ? transferDirLabel : tx.category)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {tx.category} · {walletLabel} · {formatDateHeading(tx.date, todayKey)},{' '}
                        {formatTimeShort(tx.timestamp)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-semibold font-mono-num ${
                        isExpense
                          ? 'text-[#EF4444]'
                          : isIncome
                            ? 'text-[#10B981]'
                            : isTransfer
                              ? 'text-violet-600 dark:text-violet-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {isExpense
                        ? formatINR(-tx.amount)
                        : isIncome
                          ? formatINR(tx.amount, { signed: true })
                          : isTransfer
                            ? formatINR(tx.amount)
                            : '₹0 Spent'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                      Bal {hideBalances ? '₹ •••••' : formatINR(tx.runningBalance)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick QR / Pinned Offline Card */}
      <PinnedCardWidget />
    </div>
  );
}
