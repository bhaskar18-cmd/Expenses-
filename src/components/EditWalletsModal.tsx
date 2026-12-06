import { Banknote, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { WalletBalances } from '../types/finance';
import { formatINR } from '../utils/formatters';
import { acquireBodyScrollLock } from '../utils/scrollLock';

interface EditWalletsModalProps {
  isOpen: boolean;
  startingBalances: WalletBalances;
  currentCash: number;
  currentUpi: number;
  onClose: () => void;
  onSaveStartingBalances: (nextStarting: WalletBalances) => void;
}

export function EditWalletsModal({
  isOpen,
  startingBalances,
  currentCash,
  currentUpi,
  onClose,
  onSaveStartingBalances,
}: EditWalletsModalProps) {
  const [editMode, setEditMode] = useState<'current' | 'starting'>('current');
  const [upiInput, setUpiInput] = useState('');
  const [cashInput, setCashInput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editMode === 'current') {
      setUpiInput(String(currentUpi));
      setCashInput(String(currentCash));
    } else {
      setUpiInput(String(startingBalances.upi));
      setCashInput(String(startingBalances.cash));
    }
  }, [isOpen, editMode, currentCash, currentUpi, startingBalances.cash, startingBalances.upi]);

  useEffect(() => {
    if (!isOpen) return;
    return acquireBodyScrollLock();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedUpi = Number(upiInput);
    const parsedCash = Number(cashInput);

    if (!Number.isFinite(parsedUpi) || !Number.isFinite(parsedCash)) {
      setError('Please enter valid numbers for both wallets.');
      return;
    }

    if (editMode === 'starting') {
      onSaveStartingBalances({
        upi: Math.round(parsedUpi * 100) / 100,
        cash: Math.round(parsedCash * 100) / 100,
      });
    } else {
      // Adjust starting balances by the delta between desired current and actual current
      const deltaUpi = parsedUpi - currentUpi;
      const deltaCash = parsedCash - currentCash;
      onSaveStartingBalances({
        upi: Math.round((startingBalances.upi + deltaUpi) * 100) / 100,
        cash: Math.round((startingBalances.cash + deltaCash) * 100) / 100,
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallets-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-[#1A1D24] border-t sm:border border-slate-200 dark:border-[#262A34] rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[85dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="px-5 pt-2 sm:pt-4 pb-3 border-b border-slate-100 dark:border-[#262A34] flex items-center justify-between shrink-0">
          <h2
            id="wallets-modal-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            Manage Wallet Balances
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
          {/* Mode Segmented Toggle */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34]">
            <button
              type="button"
              onClick={() => setEditMode('current')}
              className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                editMode === 'current'
                  ? 'bg-white dark:bg-[#1A1D24] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Set Current Balances
            </button>
            <button
              type="button"
              onClick={() => setEditMode('starting')}
              className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                editMode === 'starting'
                  ? 'bg-white dark:bg-[#1A1D24] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Starting Balances
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {editMode === 'current'
              ? 'Enter the exact amount you have right now in Bank / UPI and Cash. Your starting balance adjusts automatically while keeping transaction history intact.'
              : `Edit your initial starting balances before logged transactions (current total is ${formatINR(currentCash + currentUpi)}).`}
          </p>

          <div>
            <label
              htmlFor="wallet-upi-input"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              <Smartphone className="w-3.5 h-3.5 text-blue-500" aria-hidden="true" />
              <span>Bank / UPI (₹)</span>
            </label>
            <input
              id="wallet-upi-input"
              type="number"
              inputMode="decimal"
              step="0.01"
              value={upiInput}
              onChange={(e) => {
                setUpiInput(e.target.value);
                if (error) setError('');
              }}
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-lg font-semibold font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div>
            <label
              htmlFor="wallet-cash-input"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              <Banknote className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              <span>Cash in Hand (₹)</span>
            </label>
            <input
              id="wallet-cash-input"
              type="number"
              inputMode="decimal"
              step="0.01"
              value={cashInput}
              onChange={(e) => {
                setCashInput(e.target.value);
                if (error) setError('');
              }}
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-lg font-semibold font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-[#EF4444]" role="alert">
              {error}
            </p>
          )}
          </div>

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
              className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#3B82F6] hover:bg-blue-600 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              Save Balances
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
