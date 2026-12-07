import { Banknote, Minus, Pencil, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CASH_DENOMINATION_META,
  createEmptyCashNotes,
  sumCashNotes,
  type CashDenomKey,
  type CashNotesInventory,
} from '../utils/cashNotesStorage';
import { formatINR } from '../utils/formatters';
import { acquireBodyScrollLock } from '../utils/scrollLock';

interface CashBreakdownModalProps {
  isOpen: boolean;
  cashNotes: CashNotesInventory;
  currentCash: number;
  onClose: () => void;
  onSaveNotes: (nextNotes: CashNotesInventory) => void;
}

export function CashBreakdownModal({
  isOpen,
  cashNotes,
  currentCash,
  onClose,
  onSaveNotes,
}: CashBreakdownModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftNotes, setDraftNotes] = useState<CashNotesInventory>(cashNotes);

  useEffect(() => {
    if (!isOpen) return;
    setIsEditing(false);
    setDraftNotes(cashNotes);
  }, [isOpen, cashNotes]);

  useEffect(() => {
    if (!isOpen) return;
    return acquireBodyScrollLock();
  }, [isOpen]);

  if (!isOpen) return null;

  const activeNotes = isEditing ? draftNotes : cashNotes;
  const countedTotal = sumCashNotes(activeNotes);
  const cashDifference = currentCash - countedTotal;
  const nonZeroItems = CASH_DENOMINATION_META.filter((item) => cashNotes[item.key] > 0);

  const updateDraft = (key: CashDenomKey, rawValue: number) => {
    const safeCount = Number.isFinite(rawValue)
      ? Math.max(0, Math.min(99999, Math.floor(rawValue)))
      : 0;
    setDraftNotes((prev) => ({
      ...prev,
      [key]: safeCount,
    }));
  };

  const handleSave = () => {
    onSaveNotes(draftNotes);
    setIsEditing(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cash-breakdown-title"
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
        <div className="px-5 pt-2 sm:pt-4 pb-3 border-b border-slate-100 dark:border-[#262A34] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Banknote className="w-4 h-4 text-[#10B981] shrink-0" aria-hidden="true" />
            <h2
              id="cash-breakdown-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate"
            >
              Cash in Hand Breakdown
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

        {/* Scrollable Content */}
        <div className="p-5 space-y-4 overflow-y-auto overscroll-contain scroll-pan-y flex-1">
          {!isEditing ? (
            <>
              {nonZeroItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#2E3442] bg-slate-50/70 dark:bg-[#14171D] p-5 text-center">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    No note breakdown recorded yet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Tap Edit Notes below to set your current wallet notes
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-[#262A34] bg-slate-50/70 dark:bg-[#14171D] divide-y divide-slate-200/80 dark:divide-[#262A34]">
                  {nonZeroItems.map((item) => {
                    const count = cashNotes[item.key];
                    const subtotal = count * item.multiplier;
                    return (
                      <div
                        key={item.key}
                        className="px-4 py-3 flex items-center justify-between gap-3 text-sm"
                      >
                        <span className="font-semibold text-slate-800 dark:text-slate-100 font-mono-num">
                          {item.isCoins ? 'Coins' : `${item.label} × ${count}`}
                        </span>
                        <span className="font-bold font-mono-num text-emerald-600 dark:text-emerald-400">
                          {formatINR(subtotal)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Update physical notes &amp; coins in your wallet
                </span>
                <button
                  type="button"
                  onClick={() => setDraftNotes(createEmptyCashNotes())}
                  disabled={sumCashNotes(draftNotes) === 0}
                  className="min-h-[44px] px-2.5 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 disabled:opacity-40 cursor-pointer"
                >
                  Clear All
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {CASH_DENOMINATION_META.map((item) => {
                  const count = draftNotes[item.key];
                  const subtotal = count * item.multiplier;
                  return (
                    <div
                      key={item.key}
                      className={`rounded-xl border border-slate-200 dark:border-[#262A34] bg-slate-50 dark:bg-[#111318] p-2 space-y-1.5 ${
                        item.isCoins ? 'col-span-2' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {item.label}
                        </span>
                        <span className="text-[11px] font-mono-num text-emerald-600 dark:text-emerald-400 truncate">
                          {item.isCoins
                            ? formatINR(subtotal)
                            : count > 0
                              ? `${count} × ${item.label} = ${formatINR(subtotal)}`
                              : '₹0'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => updateDraft(item.key, count - 1)}
                          disabled={count <= 0}
                          aria-label={`Decrease ${item.label}`}
                          className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-200 dark:border-[#262A34] bg-white dark:bg-[#1A1D24] hover:bg-slate-100 dark:hover:bg-[#222630] disabled:opacity-40 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Minus className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          step="1"
                          aria-label={`${item.label} count`}
                          value={count === 0 ? '' : String(count)}
                          placeholder="0"
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : Number(e.target.value);
                            updateDraft(item.key, val);
                          }}
                          className="w-full min-w-0 min-h-[44px] px-1 text-center rounded-lg bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] text-base font-semibold font-mono-num text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#10B981]"
                        />
                        <button
                          type="button"
                          onClick={() => updateDraft(item.key, count + 1)}
                          aria-label={`Increase ${item.label}`}
                          className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-200 dark:border-[#262A34] bg-white dark:bg-[#1A1D24] hover:bg-slate-100 dark:hover:bg-[#222630] text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Bottom Summary Comparison */}
          <div className="rounded-2xl border border-slate-200 dark:border-[#262A34] bg-slate-50 dark:bg-[#111318] p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-400">Counted Notes Total</span>
              <span className="text-sm font-bold font-mono-num text-emerald-600 dark:text-emerald-400">
                {formatINR(countedTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-400">Cash Wallet Balance</span>
              <span className="text-sm font-semibold font-mono-num text-slate-900 dark:text-slate-100">
                {formatINR(currentCash)}
              </span>
            </div>
            {Math.abs(cashDifference) >= 0.01 && (
              <p className="pt-2 border-t border-slate-200 dark:border-[#262A34] text-[11px] text-amber-700 dark:text-amber-300 tabular-nums">
                {cashDifference > 0
                  ? `Uncounted cash difference: ${formatINR(cashDifference)} (added earlier without note breakdown).`
                  : `Counted notes exceed Cash Wallet balance by ${formatINR(Math.abs(cashDifference))}.`}
              </p>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 pt-3 pb-safe border-t border-slate-100 dark:border-[#262A34] bg-white dark:bg-[#1A1D24] flex items-center gap-2.5 shrink-0">
          {!isEditing ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] px-5 rounded-xl border border-slate-200 dark:border-[#262A34] text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#222630] transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftNotes(cashNotes);
                  setIsEditing(true);
                }}
                className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" />
                <span>Edit / Re-count Notes</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setDraftNotes(cashNotes);
                  setIsEditing(false);
                }}
                className="min-h-[48px] px-5 rounded-xl border border-slate-200 dark:border-[#262A34] text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#222630] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                Save Notes
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
