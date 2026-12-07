import { Pencil, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ComputedTransaction, Transaction } from '../types/finance';
import { EXPENSE_CATEGORIES, formatDateHeading, formatINR, formatTimeShort } from '../utils/formatters';
import { CategoryIcon } from './CategoryIcon';

interface HistoryViewProps {
  transactions: ComputedTransaction[];
  todayKey: string;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onOpenAddExpense: () => void;
}

type FilterOption = 'All' | Transaction['category'];

const FILTER_OPTIONS: FilterOption[] = [
  'All',
  ...EXPENSE_CATEGORIES,
  'Income',
  'Transfer',
  'No Spend',
];

export function HistoryView({
  transactions,
  todayKey,
  onEditTransaction,
  onDeleteTransaction,
  onOpenAddExpense,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<FilterOption>('All');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (selectedFilter !== 'All' && tx.category !== selectedFilter) {
        return false;
      }
      if (!q) return true;
      const transferLabel =
        tx.type === 'transfer'
          ? tx.transferDirection === 'cash_to_upi'
            ? 'cash to online upi'
            : 'online upi to cash'
          : '';
      const hay = `${tx.category} ${tx.note} ${tx.wallet || ''} ${transferLabel} ${tx.amount}`.toLowerCase();
      return hay.includes(q);
    });
  }, [transactions, searchQuery, selectedFilter]);

  const groupedByDate = useMemo(() => {
    const groups: Array<{
      dateKey: string;
      daySpent: number;
      dayIncome: number;
      items: ComputedTransaction[];
    }> = [];

    const map = new Map<string, ComputedTransaction[]>();
    for (const tx of filteredTransactions) {
      const list = map.get(tx.date) || [];
      list.push(tx);
      map.set(tx.date, list);
    }

    for (const [dateKey, items] of map.entries()) {
      let daySpent = 0;
      let dayIncome = 0;
      for (const item of items) {
        if (item.type === 'expense') daySpent += item.amount;
        if (item.type === 'income') dayIncome += item.amount;
      }
      groups.push({ dateKey, daySpent, dayIncome, items });
    }

    return groups;
  }, [filteredTransactions]);

  return (
    <div className="space-y-4 scroll-pan-y">
      {/* Search & Category Filter Card */}
      <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-4 space-y-3">
        <div className="relative flex items-center">
          <Search
            className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes, categories, UPI, or amounts..."
            aria-label="Search transactions"
            className="w-full min-h-[44px] pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="min-h-[44px] min-w-[44px] absolute right-0 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category Filter Bar */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {FILTER_OPTIONS.map((option) => {
            const active = selectedFilter === option;
            const label = option === 'No Spend' ? '₹0 Days' : option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => setSelectedFilter(option)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#3B82F6] text-white font-semibold'
                    : 'bg-slate-100 dark:bg-[#111318] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[#262A34] hover:bg-slate-200 dark:hover:bg-[#222630]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Chronological Ledger */}
      {groupedByDate.length === 0 ? (
        <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-8 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {transactions.length === 0
              ? 'No transactions recorded yet'
              : 'No matching transactions found'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {transactions.length === 0
              ? 'Log an expense, add money, or record a ₹0 spend day from Home.'
              : 'Try clearing your search or switching category filters.'}
          </p>
          {transactions.length === 0 && (
            <button
              type="button"
              onClick={onOpenAddExpense}
              className="mt-4 min-h-[44px] px-4 py-2 rounded-xl bg-[#3B82F6] hover:bg-blue-600 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              Add First Expense
            </button>
          )}
        </section>
      ) : (
        <div className="space-y-3">
          {groupedByDate.map((group) => (
            <section
              key={group.dateKey}
              className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] overflow-clip scroll-pan-y"
            >
              {/* Date Group Header */}
              <div className="px-4 py-3 bg-slate-50/80 dark:bg-[#15181F] border-b border-slate-100 dark:border-[#262A34] flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {formatDateHeading(group.dateKey, todayKey)}
                </h3>
                <div className="flex items-center gap-2 text-xs font-mono-num">
                  {group.dayIncome > 0 && (
                    <span className="text-[#10B981]">
                      {formatINR(group.dayIncome, { signed: true })}
                    </span>
                  )}
                  {group.daySpent > 0 && (
                    <span className="text-[#EF4444]">
                      {formatINR(-group.daySpent)}
                    </span>
                  )}
                  {group.dayIncome === 0 && group.daySpent === 0 && (
                    <span className="text-emerald-600 dark:text-emerald-400">₹0 spent</span>
                  )}
                </div>
              </div>

              {/* Transactions in Group */}
              <div className="divide-y divide-slate-100 dark:divide-[#262A34]">
                {group.items.map((tx) => {
                  const isExpense = tx.type === 'expense';
                  const isIncome = tx.type === 'income';
                  const isTransfer = tx.type === 'transfer';
                  const transferDirLabel =
                    tx.transferDirection === 'cash_to_upi' ? 'Cash → Online' : 'Online → Cash';
                  const walletBadge = isTransfer
                    ? transferDirLabel
                    : tx.wallet === 'cash'
                      ? 'Cash'
                      : tx.wallet === 'upi'
                        ? 'UPI'
                        : 'Check-in';
                  const isConfirmingDelete = pendingDeleteId === tx.id;

                  return (
                    <div
                      key={tx.id}
                      className="px-4 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <CategoryIcon category={tx.category} />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {tx.note.trim() || (isTransfer ? transferDirLabel : tx.category)}
                          </p>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex-wrap">
                            <span>{tx.category}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-medium ${
                                isTransfer
                                  ? 'text-violet-600 dark:text-violet-400'
                                  : tx.wallet === 'cash'
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : tx.wallet === 'upi'
                                      ? 'text-blue-600 dark:text-blue-400'
                                      : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {walletBadge}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatTimeShort(tx.timestamp)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        {!isConfirmingDelete && (
                          <div className="text-right">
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
                              Bal {formatINR(tx.runningBalance)}
                            </p>
                          </div>
                        )}

                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteTransaction(tx.id);
                                setPendingDeleteId(null);
                              }}
                              className="min-h-[44px] px-2.5 rounded-xl bg-[#EF4444] text-white text-xs font-semibold cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(null)}
                              className="min-h-[44px] px-2.5 rounded-xl bg-slate-100 dark:bg-[#222630] text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center">
                            <button
                              type="button"
                              onClick={() => onEditTransaction(tx)}
                              aria-label={`Edit ${tx.note || tx.category}`}
                              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-blue-500 hover:bg-blue-500/10 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(tx.id)}
                              aria-label={`Delete ${tx.note || tx.category}`}
                              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-[#EF4444] hover:bg-red-500/10 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
