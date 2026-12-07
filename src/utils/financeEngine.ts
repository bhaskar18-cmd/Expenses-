import type {
  ComputedTransaction,
  ExpenseCategory,
  SpendingLimit,
  Transaction,
  WalletBalances,
} from '../types/finance';
import { EXPENSE_CATEGORIES, formatShortDay, getDaysRemainingInclusive, shiftDateKey } from './formatters';

export interface DailySpendPoint {
  dateKey: string;
  label: string;
  total: number;
  isToday: boolean;
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  amount: number;
  percentage: number;
  count: number;
}

export interface LedgerSummary {
  chronologicalTransactions: ComputedTransaction[];
  newestFirstTransactions: ComputedTransaction[];
  currentCash: number;
  currentUpi: number;
  totalBalance: number;
  checkedInToday: boolean;
  hasExpenseToday: boolean;
  hasZeroSpendToday: boolean;
  todaySpent: number;
  weekSpent: number;
  monthSpent: number;
  streakDays: number;
  weeklySeries: DailySpendPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
}

export interface SpendingLimitMetrics {
  limitAmount: number;
  fromDate: string;
  toDate: string;
  isValidWindow: boolean;
  isTodayInWindow: boolean;
  spentInPeriod: number;
  remainingBudget: number;
  isLimitCrossed: boolean;
  overAmount: number;
  progressPercent: number;
  clampedPercent: number;
  daysRemaining: number | null;
  dailyBudgetAllowance: number | null;
}

export function sortTransactionsChronologically(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    if (a.date !== b.date) {
      return a.date.localeCompare(b.date);
    }
    return a.timestamp - b.timestamp;
  });
}

export function calculateStreak(transactions: Transaction[], todayKey: string): number {
  const activeDates = new Set<string>();
  for (const tx of transactions) {
    if (tx.type !== 'transfer') {
      activeDates.add(tx.date);
    }
  }
  if (activeDates.size === 0) return 0;

  const yesterdayKey = shiftDateKey(todayKey, -1);
  let cursor = activeDates.has(todayKey)
    ? todayKey
    : activeDates.has(yesterdayKey)
      ? yesterdayKey
      : null;

  if (!cursor) return 0;

  let streak = 0;
  while (cursor && activeDates.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export function computeLedger(
  startingBalances: WalletBalances,
  transactions: Transaction[],
  todayKey: string,
): LedgerSummary {
  const ordered = sortTransactionsChronologically(transactions);
  let runningCash = Number(startingBalances.cash) || 0;
  let runningUpi = Number(startingBalances.upi) || 0;

  const chronologicalTransactions: ComputedTransaction[] = ordered.map((tx) => {
    if (tx.type === 'income') {
      if (tx.wallet === 'cash') runningCash += tx.amount;
      else runningUpi += tx.amount;
    } else if (tx.type === 'expense') {
      if (tx.wallet === 'cash') runningCash -= tx.amount;
      else runningUpi -= tx.amount;
    } else if (tx.type === 'transfer') {
      const direction =
        tx.transferDirection || (tx.wallet === 'upi' ? 'cash_to_upi' : 'upi_to_cash');
      if (direction === 'cash_to_upi') {
        runningCash -= tx.amount;
        runningUpi += tx.amount;
      } else {
        runningUpi -= tx.amount;
        runningCash += tx.amount;
      }
    }

    return {
      ...tx,
      runningCash,
      runningUpi,
      runningBalance: runningCash + runningUpi,
    };
  });

  const newestFirstTransactions = [...chronologicalTransactions].reverse();

  let checkedInToday = false;
  let hasExpenseToday = false;
  let hasZeroSpendToday = false;
  let todaySpent = 0;

  const weekStartKey = shiftDateKey(todayKey, -6);
  const currentMonthPrefix = todayKey.slice(0, 7);
  let weekSpent = 0;
  let monthSpent = 0;

  const dailyTotals = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    dailyTotals.set(shiftDateKey(todayKey, -i), 0);
  }

  const categoryMap = new Map<ExpenseCategory, { amount: number; count: number }>();
  for (const cat of EXPENSE_CATEGORIES) {
    categoryMap.set(cat, { amount: 0, count: 0 });
  }

  for (const tx of chronologicalTransactions) {
    if (tx.date === todayKey && tx.type !== 'transfer') {
      checkedInToday = true;
      if (tx.type === 'expense') {
        hasExpenseToday = true;
        todaySpent += tx.amount;
      } else if (tx.type === 'zero_spend') {
        hasZeroSpendToday = true;
      }
    }

    if (tx.type === 'expense') {
      if (tx.date >= weekStartKey && tx.date <= todayKey) {
        weekSpent += tx.amount;
        if (dailyTotals.has(tx.date)) {
          dailyTotals.set(tx.date, (dailyTotals.get(tx.date) || 0) + tx.amount);
        }
      }
      if (tx.date.startsWith(currentMonthPrefix)) {
        monthSpent += tx.amount;
        const cat = EXPENSE_CATEGORIES.includes(tx.category as ExpenseCategory)
          ? (tx.category as ExpenseCategory)
          : 'Other';
        const prev = categoryMap.get(cat) || { amount: 0, count: 0 };
        categoryMap.set(cat, { amount: prev.amount + tx.amount, count: prev.count + 1 });
      }
    }
  }

  const weeklySeries: DailySpendPoint[] = Array.from(dailyTotals.entries()).map(([dateKey, total]) => ({
    dateKey,
    label: formatShortDay(dateKey),
    total,
    isToday: dateKey === todayKey,
  }));

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(categoryMap.entries())
    .map(([category, stats]) => ({
      category,
      amount: stats.amount,
      count: stats.count,
      percentage: monthSpent > 0 ? Math.round((stats.amount / monthSpent) * 100) : 0,
    }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  return {
    chronologicalTransactions,
    newestFirstTransactions,
    currentCash: runningCash,
    currentUpi: runningUpi,
    totalBalance: runningCash + runningUpi,
    checkedInToday,
    hasExpenseToday,
    hasZeroSpendToday,
    todaySpent,
    weekSpent,
    monthSpent,
    streakDays: calculateStreak(ordered, todayKey),
    weeklySeries,
    categoryBreakdown,
  };
}

export function computeSpendingLimitMetrics(
  transactions: Transaction[],
  spendingLimit: SpendingLimit,
  todayKey: string,
): SpendingLimitMetrics {
  const limitAmount = Math.max(0, Number(spendingLimit.limitAmount) || 0);
  const { fromDate, toDate } = spendingLimit;
  const isValidWindow = Boolean(fromDate && toDate && fromDate <= toDate);
  const isTodayInWindow = isValidWindow && todayKey >= fromDate && todayKey <= toDate;

  let spentInPeriod = 0;
  if (isValidWindow) {
    for (const tx of transactions) {
      if (tx.type === 'expense' && tx.date >= fromDate && tx.date <= toDate) {
        spentInPeriod += tx.amount;
      }
    }
  }

  const remainingBudget = limitAmount - spentInPeriod;
  const isLimitCrossed = isValidWindow && limitAmount > 0 && spentInPeriod > limitAmount;
  const overAmount = isLimitCrossed ? spentInPeriod - limitAmount : 0;
  const progressPercent = limitAmount > 0 ? Math.round((spentInPeriod / limitAmount) * 100) : 0;
  const clampedPercent = Math.max(0, Math.min(100, progressPercent));

  let daysRemaining: number | null = null;
  let dailyBudgetAllowance: number | null = null;

  if (isValidWindow && todayKey <= toDate) {
    const startRef = todayKey >= fromDate ? todayKey : fromDate;
    const days = getDaysRemainingInclusive(toDate, startRef);
    daysRemaining = Math.max(1, days);
    dailyBudgetAllowance = remainingBudget > 0 ? remainingBudget / daysRemaining : 0;
  }

  return {
    limitAmount,
    fromDate,
    toDate,
    isValidWindow,
    isTodayInWindow,
    spentInPeriod,
    remainingBudget,
    isLimitCrossed,
    overAmount,
    progressPercent,
    clampedPercent,
    daysRemaining,
    dailyBudgetAllowance,
  };
}
