import { AlertTriangle, Banknote, ChevronDown, ChevronUp, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ExpenseCategory, Transaction, TransactionType, WalletType } from '../types/finance';
import {
  buildDenominationSummary,
  createEmptyCashNotes,
  sumCashNotes,
  type CashDenomKey,
  type CashNotesInventory,
} from '../utils/cashNotesStorage';
import type { SpendingLimitMetrics } from '../utils/financeEngine';
import { EXPENSE_CATEGORIES, formatINR } from '../utils/formatters';
import { acquireBodyScrollLock } from '../utils/scrollLock';
import { DenominationCounterGrid } from './DenominationCounterGrid';

interface TransactionModalProps {
  isOpen: boolean;
  initialMode: TransactionType;
  initialDate?: string;
  editingTransaction: Transaction | null;
  todayKey: string;
  currentCash: number;
  currentUpi: number;
  cashNotes: CashNotesInventory;
  limitMetrics: SpendingLimitMetrics;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    type: TransactionType;
    amount: number;
    wallet: WalletType | null;
    category: Transaction['category'];
    note: string;
    date: string;
    cashNotesAdded?: CashNotesInventory;
    cashSpendNotes?: {
      handedOver: CashNotesInventory;
      changeReceived: CashNotesInventory;
    };
  }) => void;
}

export function TransactionModal({
  isOpen,
  initialMode,
  initialDate,
  editingTransaction,
  todayKey,
  currentCash,
  currentUpi,
  cashNotes,
  limitMetrics,
  onClose,
  onSave,
}: TransactionModalProps) {
  const [mode, setMode] = useState<TransactionType>(initialMode);
  const [amountStr, setAmountStr] = useState('');
  const [wallet, setWallet] = useState<WalletType>('upi');
  const [category, setCategory] = useState<ExpenseCategory>('Food & Tea');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(initialDate || todayKey);
  const [error, setError] = useState('');
  const [showDenomCounter, setShowDenomCounter] = useState(false);
  const [denomCounts, setDenomCounts] = useState<CashNotesInventory>(() => createEmptyCashNotes());

  const [showSpendNotes, setShowSpendNotes] = useState(false);
  const [showChangeNotes, setShowChangeNotes] = useState(false);
  const [handedCounts, setHandedCounts] = useState<CashNotesInventory>(() => createEmptyCashNotes());
  const [changeCounts, setChangeCounts] = useState<CashNotesInventory>(() => createEmptyCashNotes());
  const [amountSyncedFromSpendNotes, setAmountSyncedFromSpendNotes] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setShowDenomCounter(false);
    setDenomCounts(createEmptyCashNotes());
    setShowSpendNotes(false);
    setShowChangeNotes(false);
    setHandedCounts(createEmptyCashNotes());
    setChangeCounts(createEmptyCashNotes());
    setAmountSyncedFromSpendNotes(false);
    if (editingTransaction) {
      setMode(editingTransaction.type);
      setAmountStr(editingTransaction.amount > 0 ? String(editingTransaction.amount) : '');
      setWallet(editingTransaction.wallet || 'upi');
      if (
        editingTransaction.type === 'expense' &&
        EXPENSE_CATEGORIES.includes(editingTransaction.category as ExpenseCategory)
      ) {
        setCategory(editingTransaction.category as ExpenseCategory);
      } else {
        setCategory('Food & Tea');
      }
      setNote(editingTransaction.note || '');
      setDate(editingTransaction.date || todayKey);
    } else {
      setMode(initialMode);
      setAmountStr('');
      setWallet('upi');
      setCategory('Food & Tea');
      setNote('');
      setDate(initialDate || todayKey);
    }
  }, [isOpen, initialMode, initialDate, editingTransaction, todayKey]);

  useEffect(() => {
    if (!isOpen) return;
    return acquireBodyScrollLock();
  }, [isOpen]);

  if (!isOpen) return null;

  const parsedAmount = Number(amountStr);
  const validPositiveAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;

  const isDateInPeriod = (d: string) =>
    limitMetrics.isValidWindow && d >= limitMetrics.fromDate && d <= limitMetrics.toDate;

  const prevInPeriodExpense =
    editingTransaction &&
    editingTransaction.type === 'expense' &&
    isDateInPeriod(editingTransaction.date)
      ? editingTransaction.amount
      : 0;

  const newInPeriodExpense =
    mode === 'expense' && isDateInPeriod(date || todayKey) ? validPositiveAmount : 0;

  const projectedSpentInPeriod =
    limitMetrics.spentInPeriod - prevInPeriodExpense + newInPeriodExpense;

  const willExceedLimit =
    mode === 'expense' &&
    limitMetrics.isValidWindow &&
    limitMetrics.limitAmount > 0 &&
    validPositiveAmount > 0 &&
    isDateInPeriod(date || todayKey) &&
    projectedSpentInPeriod > limitMetrics.limitAmount;

  const projectedOverAmount = willExceedLimit
    ? projectedSpentInPeriod - limitMetrics.limitAmount
    : 0;

  const updateDenomCount = (key: CashDenomKey, rawValue: number) => {
    const safeCount = Number.isFinite(rawValue) ? Math.max(0, Math.min(99999, Math.floor(rawValue))) : 0;
    const nextCounts = { ...denomCounts, [key]: safeCount };
    setDenomCounts(nextCounts);
    const total = sumCashNotes(nextCounts);
    setAmountStr(total > 0 ? String(total) : '');
    if (error) setError('');
  };

  const handleClearDenoms = () => {
    setDenomCounts(createEmptyCashNotes());
    setAmountStr('');
  };

  const updateSpendNotes = (
    target: 'handed' | 'change',
    key: CashDenomKey,
    rawValue: number,
  ) => {
    const safeCount = Number.isFinite(rawValue) ? Math.max(0, Math.min(99999, Math.floor(rawValue))) : 0;
    const nextHanded =
      target === 'handed' ? { ...handedCounts, [key]: safeCount } : handedCounts;
    const nextChange =
      target === 'change' ? { ...changeCounts, [key]: safeCount } : changeCounts;

    if (target === 'handed') setHandedCounts(nextHanded);
    else setChangeCounts(nextChange);

    const net = Math.max(0, sumCashNotes(nextHanded) - sumCashNotes(nextChange));
    if (!amountStr || amountSyncedFromSpendNotes) {
      setAmountStr(net > 0 ? String(net) : '');
      setAmountSyncedFromSpendNotes(net > 0);
    }
    if (error) setError('');
  };

  const handleClearSpendNotes = () => {
    setHandedCounts(createEmptyCashNotes());
    setChangeCounts(createEmptyCashNotes());
    if (amountSyncedFromSpendNotes) {
      setAmountStr('');
      setAmountSyncedFromSpendNotes(false);
    }
  };

  const isCashIncome = mode === 'income' && wallet === 'cash';
  const isCashExpense = mode === 'expense' && wallet === 'cash' && !editingTransaction;
  const denomTotal = sumCashNotes(denomCounts);
  const handedTotal = sumCashNotes(handedCounts);
  const changeTotal = sumCashNotes(changeCounts);
  const netSpendFromNotes = Math.max(0, handedTotal - changeTotal);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode !== 'zero_spend') {
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        setError('Please enter a valid amount greater than ₹0.');
        return;
      }
    }

    let finalNote = note.trim();
    if (isCashIncome && denomTotal > 0 && Math.abs(parsedAmount - denomTotal) < 0.01) {
      const denomSummary = buildDenominationSummary(denomCounts);
      if (denomSummary) {
        if (!finalNote) {
          finalNote = denomSummary;
        } else if (!finalNote.includes('Notes:')) {
          finalNote = `${finalNote} · ${denomSummary}`;
        }
      }
    }

    onSave({
      id: editingTransaction?.id,
      type: mode,
      amount: mode === 'zero_spend' ? 0 : Math.round(parsedAmount * 100) / 100,
      wallet: mode === 'zero_spend' ? null : wallet,
      category:
        mode === 'income'
          ? 'Income'
          : mode === 'zero_spend'
            ? 'No Spend'
            : category,
      note: finalNote,
      date: date || todayKey,
      ...(isCashIncome && !editingTransaction && denomTotal > 0
        ? { cashNotesAdded: denomCounts }
        : {}),
      ...(isCashExpense && (handedTotal > 0 || changeTotal > 0)
        ? {
            cashSpendNotes: {
              handedOver: handedCounts,
              changeReceived: changeCounts,
            },
          }
        : {}),
    });
    onClose();
  };

  const titleText = editingTransaction
    ? mode === 'income'
      ? 'Edit Money Added'
      : mode === 'zero_spend'
        ? 'Edit ₹0 Check-In'
        : 'Edit Expense'
    : mode === 'income'
      ? 'Add Money'
      : 'Add Expense';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white dark:bg-[#1A1D24] border-t sm:border border-slate-200 dark:border-[#262A34] rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[85dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Drag Handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="px-5 pt-2 sm:pt-4 pb-3 border-b border-slate-100 dark:border-[#262A34] flex items-center justify-between shrink-0">
          <h2
            id="tx-modal-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {titleText}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#222630] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 space-y-4 overflow-y-auto overscroll-contain scroll-pan-y flex-1">
          {/* Amount Input */}
          {mode !== 'zero_spend' && (
            <div>
              <label
                htmlFor="tx-amount-input"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Amount (₹)
              </label>
              <div className="relative flex items-center rounded-2xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] focus-within:border-[#3B82F6] transition-colors px-4 py-3">
                <span className="text-2xl font-bold text-slate-400 dark:text-slate-500 mr-2 select-none">
                  ₹
                </span>
                <input
                  id="tx-amount-input"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="0"
                  autoFocus
                  value={amountStr}
                  onChange={(e) => {
                    setAmountStr(e.target.value);
                    setAmountSyncedFromSpendNotes(false);
                    if (error) setError('');
                  }}
                  className="w-full bg-transparent text-3xl font-bold font-mono-num text-slate-900 dark:text-white placeholder:text-slate-300 dark:placeholder:text-slate-600 focus:outline-none"
                />
              </div>

              {/* Optional Indian Cash Denomination Counter (only when Cash is selected in Add Money) */}
              {isCashIncome && (
                <div className="mt-2.5">
                  <button
                    type="button"
                    onClick={() => setShowDenomCounter((prev) => !prev)}
                    aria-expanded={showDenomCounter}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/8 hover:bg-emerald-500/14 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span>
                      {showDenomCounter
                        ? 'Count Notes & Coins (Optional)'
                        : '+ Count Notes & Coins (Optional)'}
                    </span>
                    {showDenomCounter ? (
                      <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  {showDenomCounter && (
                    <div className="mt-2.5 rounded-2xl border border-slate-200 dark:border-[#262A34] bg-slate-50 dark:bg-[#111318] p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
                          Counted total:{' '}
                          <strong className="text-emerald-600 dark:text-emerald-400 font-mono-num">
                            {formatINR(denomTotal)}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={handleClearDenoms}
                          disabled={denomTotal === 0}
                          className="min-h-[44px] px-2.5 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          Clear Counts
                        </button>
                      </div>

                      <DenominationCounterGrid
                        counts={denomCounts}
                        accentColor="emerald"
                        onChangeCount={updateDenomCount}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Optional Cash Note Deduction & Change Tracker (only when Cash is selected in Add Expense) */}
              {isCashExpense && (
                <div className="mt-2.5">
                  <button
                    type="button"
                    onClick={() => setShowSpendNotes((prev) => !prev)}
                    aria-expanded={showSpendNotes}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-blue-500/30 bg-blue-500/8 hover:bg-blue-500/14 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span>
                      {showSpendNotes
                        ? 'Select Notes Spent (Optional)'
                        : '+ Select Notes Spent (Optional)'}
                    </span>
                    {showSpendNotes ? (
                      <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  {showSpendNotes && (
                    <div className="mt-2.5 rounded-2xl border border-slate-200 dark:border-[#262A34] bg-slate-50 dark:bg-[#111318] p-3 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
                          Handed {formatINR(handedTotal)}
                          {changeTotal > 0 ? ` − Change ${formatINR(changeTotal)} = ${formatINR(netSpendFromNotes)}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={handleClearSpendNotes}
                          disabled={handedTotal === 0 && changeTotal === 0}
                          className="min-h-[44px] px-2.5 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>

                      {validPositiveAmount > 0 && handedTotal > validPositiveAmount && changeTotal === 0 && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300 tabular-nums">
                          Expected change back: {formatINR(handedTotal - validPositiveAmount)}. Add change notes below if applicable.
                        </p>
                      )}

                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          Notes Handed Over
                        </p>
                        <DenominationCounterGrid
                          counts={handedCounts}
                          inHandHints={cashNotes}
                          accentColor="rose"
                          onChangeCount={(key, next) => updateSpendNotes('handed', key, next)}
                        />
                      </div>

                      <div>
                        <button
                          type="button"
                          onClick={() => setShowChangeNotes((prev) => !prev)}
                          aria-expanded={showChangeNotes}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-[#262A34] bg-white dark:bg-[#1A1D24] text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span>
                            {showChangeNotes
                              ? 'Change Received Back (Optional)'
                              : '+ Add Change Received Back (Optional)'}
                          </span>
                          {showChangeNotes ? (
                            <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                          )}
                        </button>

                        {showChangeNotes && (
                          <div className="mt-2">
                            <DenominationCounterGrid
                              counts={changeCounts}
                              accentColor="emerald"
                              onChangeCount={(key, next) => updateSpendNotes('change', key, next)}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Spending Limit Warning Badge */}
          {willExceedLimit && (
            <div
              role="status"
              className="rounded-xl bg-red-500/12 border border-red-500/35 p-3 flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs">
                <p className="font-semibold text-red-700 dark:text-red-300">
                  Spending limit warning
                </p>
                <p className="text-amber-700 dark:text-amber-300 mt-0.5 tabular-nums">
                  This brings your period spending to {formatINR(projectedSpentInPeriod)} —{' '}
                  {formatINR(projectedOverAmount)} over your {formatINR(limitMetrics.limitAmount)} limit.
                </p>
              </div>
            </div>
          )}

          {/* Wallet Toggle */}
          {mode !== 'zero_spend' && (
            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {mode === 'income' ? 'Add to Wallet' : 'Pay from Wallet'}
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setWallet('upi')}
                  className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-left transition-colors flex items-center gap-2.5 cursor-pointer ${
                    wallet === 'upi'
                      ? 'bg-blue-500/12 border-[#3B82F6] text-slate-900 dark:text-white'
                      : 'bg-slate-50 dark:bg-[#111318] border-slate-200 dark:border-[#262A34] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Smartphone
                    className={`w-4 h-4 shrink-0 ${wallet === 'upi' ? 'text-[#3B82F6]' : ''}`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">UPI / Bank</p>
                    <p className="text-[11px] font-mono-num opacity-80 truncate">
                      {formatINR(currentUpi)}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setWallet('cash')}
                  className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-left transition-colors flex items-center gap-2.5 cursor-pointer ${
                    wallet === 'cash'
                      ? 'bg-emerald-500/12 border-[#10B981] text-slate-900 dark:text-white'
                      : 'bg-slate-50 dark:bg-[#111318] border-slate-200 dark:border-[#262A34] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Banknote
                    className={`w-4 h-4 shrink-0 ${wallet === 'cash' ? 'text-[#10B981]' : ''}`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">Cash</p>
                    <p className="text-[11px] font-mono-num opacity-80 truncate">
                      {formatINR(currentCash)}
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* One-Tap Expense Category Chips */}
          {mode === 'expense' && (
            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Category
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {EXPENSE_CATEGORIES.map((cat) => {
                  const selected = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium transition-colors text-center whitespace-nowrap truncate cursor-pointer ${
                        selected
                          ? 'bg-[#3B82F6] border-[#3B82F6] text-white font-semibold'
                          : 'bg-slate-50 dark:bg-[#111318] border-slate-200 dark:border-[#262A34] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#222630]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Note & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0">
              <label
                htmlFor="tx-note-input"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Note (optional)
              </label>
              <input
                id="tx-note-input"
                type="text"
                maxLength={80}
                placeholder={
                  mode === 'income'
                    ? 'e.g. Pocket money, Top-up'
                    : mode === 'zero_spend'
                      ? 'e.g. Stayed home'
                      : 'e.g. Chai & snacks, Metro'
                }
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="tx-date-input"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Date
              </label>
              <input
                id="tx-date-input"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-[#EF4444]" role="alert">
              {error}
            </p>
          )}
          </div>

          {/* Pinned Actions Footer (always reachable above mobile keyboard) */}
          <div className="px-5 pt-3 pb-safe border-t border-slate-100 dark:border-[#262A34] bg-white dark:bg-[#1A1D24] flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-5 rounded-xl border border-slate-200 dark:border-[#262A34] text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#222630] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`flex-1 min-h-[48px] px-5 rounded-xl text-sm font-semibold text-white transition-colors cursor-pointer ${
                mode === 'income'
                  ? 'bg-[#10B981] hover:bg-emerald-600'
                  : 'bg-[#3B82F6] hover:bg-blue-600'
              }`}
            >
              {editingTransaction
                ? 'Update Entry'
                : mode === 'income'
                  ? 'Save Money Added'
                  : 'Save Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
