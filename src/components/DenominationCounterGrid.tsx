import { Minus, Plus } from 'lucide-react';
import {
  CASH_DENOMINATION_META,
  type CashDenomKey,
  type CashNotesInventory,
} from '../utils/cashNotesStorage';
import { formatINR } from '../utils/formatters';

interface DenominationCounterGridProps {
  counts: CashNotesInventory;
  inHandHints?: CashNotesInventory;
  accentColor?: 'emerald' | 'blue' | 'rose';
  onChangeCount: (key: CashDenomKey, nextCount: number) => void;
}

export function DenominationCounterGrid({
  counts,
  inHandHints,
  accentColor = 'emerald',
  onChangeCount,
}: DenominationCounterGridProps) {
  const accentTextClass =
    accentColor === 'rose'
      ? 'text-[#EF4444]'
      : accentColor === 'blue'
        ? 'text-blue-600 dark:text-blue-400'
        : 'text-emerald-600 dark:text-emerald-400';

  const focusBorderClass =
    accentColor === 'rose'
      ? 'focus:border-[#EF4444]'
      : accentColor === 'blue'
        ? 'focus:border-[#3B82F6]'
        : 'focus:border-[#10B981]';

  return (
    <div className="grid grid-cols-2 gap-2">
      {CASH_DENOMINATION_META.map((item) => {
        const count = counts[item.key];
        const subtotal = count * item.multiplier;
        const inHand = inHandHints ? inHandHints[item.key] : 0;

        return (
          <div
            key={item.key}
            className={`rounded-xl border border-slate-200 dark:border-[#262A34] bg-white dark:bg-[#1A1D24] p-2 space-y-1.5 ${
              item.isCoins ? 'col-span-2' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-xs">
              <div className="min-w-0 flex items-baseline gap-1">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {item.label}
                </span>
                {inHandHints && inHand > 0 && (
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums truncate">
                    ({item.isCoins ? `₹${inHand}` : `${inHand} left`})
                  </span>
                )}
              </div>
              <span className={`text-[11px] font-mono-num truncate ${accentTextClass}`}>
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
                onClick={() => onChangeCount(item.key, count - 1)}
                disabled={count <= 0}
                aria-label={`Decrease ${item.label}`}
                className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-200 dark:border-[#262A34] bg-slate-50 dark:bg-[#111318] hover:bg-slate-100 dark:hover:bg-[#222630] disabled:opacity-40 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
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
                  onChangeCount(item.key, val);
                }}
                className={`w-full min-w-0 min-h-[44px] px-1 text-center rounded-lg bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base font-semibold font-mono-num text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none ${focusBorderClass}`}
              />
              <button
                type="button"
                onClick={() => onChangeCount(item.key, count + 1)}
                aria-label={`Increase ${item.label}`}
                className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-200 dark:border-[#262A34] bg-slate-50 dark:bg-[#111318] hover:bg-slate-100 dark:hover:bg-[#222630] text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
