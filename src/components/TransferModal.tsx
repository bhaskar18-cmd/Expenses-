import { ArrowLeftRight, Banknote, ChevronDown, ChevronUp, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Transaction, TransferDirection } from '../types/finance';
import {
  buildDenominationSummary,
  createEmptyCashNotes,
  sumCashNotes,
  type CashDenomKey,
  type CashNotesInventory,
} from '../utils/cashNotesStorage';
import { formatINR } from '../utils/formatters';
import { acquireBodyScrollLock } from '../utils/scrollLock';
import { DenominationCounterGrid } from './DenominationCounterGrid';

interface TransferModalProps {
  isOpen: boolean;
  editingTransfer: Transaction | null;
  todayKey: string;
  currentCash: number;
  currentUpi: number;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    direction: TransferDirection;
    amount: number;
    note: string;
    date: string;
    cashNotesAdded?: CashNotesInventory;
  }) => void;
}

export function TransferModal({
  isOpen,
  editingTransfer,
  todayKey,
  currentCash,
  currentUpi,
  onClose,
  onSave,
}: TransferModalProps) {
  const [direction, setDirection] = useState<TransferDirection>('upi_to_cash');
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayKey);
  const [error, setError] = useState('');
  const [showDenomCounter, setShowDenomCounter] = useState(false);
  const [denomCounts, setDenomCounts] = useState<CashNotesInventory>(() => createEmptyCashNotes());

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setShowDenomCounter(false);
    setDenomCounts(createEmptyCashNotes());
    if (editingTransfer && editingTransfer.type === 'transfer') {
      const dir =
        editingTransfer.transferDirection ||
        (editingTransfer.wallet === 'upi' ? 'cash_to_upi' : 'upi_to_cash');
      setDirection(dir);
      setAmountStr(editingTransfer.amount > 0 ? String(editingTransfer.amount) : '');
      setNote(editingTransfer.note || '');
      setDate(editingTransfer.date || todayKey);
    } else {
      setDirection(currentUpi >= currentCash ? 'upi_to_cash' : 'cash_to_upi');
      setAmountStr('');
      setNote('');
      setDate(todayKey);
    }
  }, [isOpen, editingTransfer, todayKey, currentCash, currentUpi]);

  useEffect(() => {
    if (!isOpen) return;
    return acquireBodyScrollLock();
  }, [isOpen]);

  if (!isOpen) return null;

  // Adjust available wallet balances if editing an existing transfer
  let effectiveUpi = currentUpi;
  let effectiveCash = currentCash;
  if (editingTransfer && editingTransfer.type === 'transfer') {
    const prevDir =
      editingTransfer.transferDirection ||
      (editingTransfer.wallet === 'upi' ? 'cash_to_upi' : 'upi_to_cash');
    if (prevDir === 'upi_to_cash') {
      effectiveUpi += editingTransfer.amount;
      effectiveCash -= editingTransfer.amount;
    } else {
      effectiveCash += editingTransfer.amount;
      effectiveUpi -= editingTransfer.amount;
    }
  }

  const availableSource = Math.max(
    0,
    direction === 'upi_to_cash' ? effectiveUpi : effectiveCash,
  );
  const sourceLabel = direction === 'upi_to_cash' ? 'Online (Bank / UPI)' : 'Cash in Hand';

  const parsedAmount = Number(amountStr);
  const exceedsSource =
    Number.isFinite(parsedAmount) && parsedAmount > 0 && parsedAmount > availableSource;

  const isUpiToCash = direction === 'upi_to_cash';
  const denomTotal = sumCashNotes(denomCounts);

  const updateDenomCount = (key: CashDenomKey, rawValue: number) => {
    const safeCount = Number.isFinite(rawValue)
      ? Math.max(0, Math.min(99999, Math.floor(rawValue)))
      : 0;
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid transfer amount greater than ₹0.');
      return;
    }
    if (parsedAmount > availableSource) {
      setError(
        `Amount exceeds your available ${sourceLabel} balance of ${formatINR(availableSource)}.`,
      );
      return;
    }

    let finalNote = note.trim();
    if (isUpiToCash && denomTotal > 0 && Math.abs(parsedAmount - denomTotal) < 0.01) {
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
      id: editingTransfer?.id,
      direction,
      amount: Math.round(parsedAmount * 100) / 100,
      note: finalNote,
      date: date || todayKey,
      ...(isUpiToCash && !editingTransfer && denomTotal > 0
        ? { cashNotesAdded: denomCounts }
        : {}),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-modal-title"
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
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-[#3B82F6]" aria-hidden="true" />
            <h2
              id="transfer-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {editingTransfer ? 'Edit Wallet Transfer' : 'Transfer Between Wallets'}
            </h2>
          </div>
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
            {/* Direction Selector */}
            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Transfer Direction
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDirection('upi_to_cash');
                    setError('');
                  }}
                  className={`min-h-[54px] px-3 py-2.5 rounded-xl border text-left transition-colors flex flex-col justify-center gap-0.5 cursor-pointer ${
                    direction === 'upi_to_cash'
                      ? 'bg-blue-500/12 border-[#3B82F6] text-slate-900 dark:text-white'
                      : 'bg-slate-50 dark:bg-[#111318] border-slate-200 dark:border-[#262A34] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <span className="text-xs font-semibold flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" aria-hidden="true" />
                    <span>Online → Cash</span>
                  </span>
                  <span className="text-[11px] opacity-80 truncate">
                    e.g. ATM withdrawal
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDirection('cash_to_upi');
                    setError('');
                  }}
                  className={`min-h-[54px] px-3 py-2.5 rounded-xl border text-left transition-colors flex flex-col justify-center gap-0.5 cursor-pointer ${
                    direction === 'cash_to_upi'
                      ? 'bg-emerald-500/12 border-[#10B981] text-slate-900 dark:text-white'
                      : 'bg-slate-50 dark:bg-[#111318] border-slate-200 dark:border-[#262A34] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <span className="text-xs font-semibold flex items-center gap-1.5">
                    <Banknote className="w-3.5 h-3.5 text-[#10B981] shrink-0" aria-hidden="true" />
                    <span>Cash → Online</span>
                  </span>
                  <span className="text-[11px] opacity-80 truncate">
                    e.g. Bank deposit
                  </span>
                </button>
              </div>
            </div>

            {/* Amount Input */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="transfer-amount-input"
                  className="text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Amount (₹)
                </label>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Available:{' '}
                  <strong className="font-mono-num text-slate-800 dark:text-slate-200">
                    {formatINR(availableSource)}
                  </strong>
                </span>
              </div>
              <div
                className={`relative flex items-center rounded-2xl bg-slate-50 dark:bg-[#111318] border transition-colors px-4 py-3 ${
                  exceedsSource
                    ? 'border-[#EF4444]'
                    : 'border-slate-200 dark:border-[#262A34] focus-within:border-[#3B82F6]'
                }`}
              >
                <span className="text-2xl font-bold text-slate-400 dark:text-slate-500 mr-2 select-none">
                  ₹
                </span>
                <input
                  id="transfer-amount-input"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="0"
                  autoFocus
                  value={amountStr}
                  onChange={(e) => {
                    setAmountStr(e.target.value);
                    if (error) setError('');
                  }}
                  className="w-full bg-transparent text-3xl font-bold font-mono-num text-slate-900 dark:text-white placeholder:text-slate-300 dark:placeholder:text-slate-600 focus:outline-none"
                />
                {availableSource > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAmountStr(String(availableSource));
                      setError('');
                    }}
                    className="min-h-[44px] px-2.5 ml-2 rounded-xl text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Max
                  </button>
                )}
              </div>
              {exceedsSource && (
                <p className="mt-1.5 text-xs font-medium text-[#EF4444]" role="alert">
                  Exceeds your {sourceLabel} balance of {formatINR(availableSource)}.
                </p>
              )}

              {/* Optional Cash Denomination Counter when transferring Online -> Cash */}
              {isUpiToCash && !editingTransfer && (
                <div className="mt-2.5">
                  <button
                    type="button"
                    onClick={() => setShowDenomCounter((prev) => !prev)}
                    aria-expanded={showDenomCounter}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/8 hover:bg-emerald-500/14 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span>
                      {showDenomCounter
                        ? 'Count Notes & Coins Received (Optional)'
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
            </div>

            {/* Note & Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="transfer-note-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                >
                  Note (optional)
                </label>
                <input
                  id="transfer-note-input"
                  type="text"
                  maxLength={80}
                  placeholder={direction === 'upi_to_cash' ? 'e.g. ATM withdrawal' : 'e.g. Bank deposit'}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="transfer-date-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                >
                  Date
                </label>
                <input
                  id="transfer-date-input"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Internal transfers move funds between your wallets without affecting your Spending Limit or income/expense totals.
            </p>

            {error && !exceedsSource && (
              <p className="text-xs font-medium text-[#EF4444]" role="alert">
                {error}
              </p>
            )}
          </div>

          {/* Pinned Actions Footer */}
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
              disabled={exceedsSource}
              className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#3B82F6] hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              {editingTransfer ? 'Update Transfer' : 'Confirm Transfer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
