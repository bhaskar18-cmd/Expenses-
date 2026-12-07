export const CASH_NOTES_STORAGE_KEY = 'rp_cash_notes';

export type CashDenomKey = '500' | '200' | '100' | '50' | '20' | '10' | 'coins';

export interface CashNotesInventory {
  '500': number;
  '200': number;
  '100': number;
  '50': number;
  '20': number;
  '10': number;
  coins: number;
}

export const CASH_DENOMINATION_META: Array<{
  key: CashDenomKey;
  label: string;
  multiplier: number;
  isCoins?: boolean;
}> = [
  { key: '500', label: '₹500', multiplier: 500 },
  { key: '200', label: '₹200', multiplier: 200 },
  { key: '100', label: '₹100', multiplier: 100 },
  { key: '50', label: '₹50', multiplier: 50 },
  { key: '20', label: '₹20', multiplier: 20 },
  { key: '10', label: '₹10', multiplier: 10 },
  { key: 'coins', label: 'Coins (₹)', multiplier: 1, isCoins: true },
];

export function createEmptyCashNotes(): CashNotesInventory {
  return {
    '500': 0,
    '200': 0,
    '100': 0,
    '50': 0,
    '20': 0,
    '10': 0,
    coins: 0,
  };
}

function clampCount(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(99999, Math.floor(num));
}

export function sanitizeCashNotes(raw: unknown): CashNotesInventory {
  if (!raw || typeof raw !== 'object') {
    return createEmptyCashNotes();
  }
  const obj = raw as Record<string, unknown>;
  return {
    '500': clampCount(obj['500']),
    '200': clampCount(obj['200']),
    '100': clampCount(obj['100']),
    '50': clampCount(obj['50']),
    '20': clampCount(obj['20']),
    '10': clampCount(obj['10']),
    coins: clampCount(obj.coins),
  };
}

export function loadCashNotes(): CashNotesInventory {
  try {
    const raw = window.localStorage.getItem(CASH_NOTES_STORAGE_KEY);
    if (!raw) return createEmptyCashNotes();
    return sanitizeCashNotes(JSON.parse(raw));
  } catch {
    return createEmptyCashNotes();
  }
}

export function saveCashNotes(notes: CashNotesInventory): void {
  try {
    window.localStorage.setItem(
      CASH_NOTES_STORAGE_KEY,
      JSON.stringify(sanitizeCashNotes(notes)),
    );
  } catch {
    // Ignore storage errors gracefully
  }
}

export function clearCashNotes(): CashNotesInventory {
  const empty = createEmptyCashNotes();
  saveCashNotes(empty);
  return empty;
}

export function sumCashNotes(notes: CashNotesInventory): number {
  return (
    500 * clampCount(notes['500']) +
    200 * clampCount(notes['200']) +
    100 * clampCount(notes['100']) +
    50 * clampCount(notes['50']) +
    20 * clampCount(notes['20']) +
    10 * clampCount(notes['10']) +
    clampCount(notes.coins)
  );
}

export function hasAnyCashNotes(notes: CashNotesInventory): boolean {
  return sumCashNotes(notes) > 0;
}

export function addCashNotes(
  current: CashNotesInventory,
  added: CashNotesInventory,
): CashNotesInventory {
  return {
    '500': clampCount(current['500'] + clampCount(added['500'])),
    '200': clampCount(current['200'] + clampCount(added['200'])),
    '100': clampCount(current['100'] + clampCount(added['100'])),
    '50': clampCount(current['50'] + clampCount(added['50'])),
    '20': clampCount(current['20'] + clampCount(added['20'])),
    '10': clampCount(current['10'] + clampCount(added['10'])),
    coins: clampCount(current.coins + clampCount(added.coins)),
  };
}

export function applyCashSpendDelta(
  current: CashNotesInventory,
  handedOver: CashNotesInventory,
  changeReceived?: CashNotesInventory,
): CashNotesInventory {
  const change = changeReceived || createEmptyCashNotes();
  return {
    '500': Math.max(0, current['500'] - clampCount(handedOver['500']) + clampCount(change['500'])),
    '200': Math.max(0, current['200'] - clampCount(handedOver['200']) + clampCount(change['200'])),
    '100': Math.max(0, current['100'] - clampCount(handedOver['100']) + clampCount(change['100'])),
    '50': Math.max(0, current['50'] - clampCount(handedOver['50']) + clampCount(change['50'])),
    '20': Math.max(0, current['20'] - clampCount(handedOver['20']) + clampCount(change['20'])),
    '10': Math.max(0, current['10'] - clampCount(handedOver['10']) + clampCount(change['10'])),
    coins: Math.max(0, current.coins - clampCount(handedOver.coins) + clampCount(change.coins)),
  };
}

export function buildDenominationSummary(
  notes: CashNotesInventory,
  prefix = 'Notes:',
): string {
  const parts: string[] = [];
  if (notes['500'] > 0) parts.push(`${notes['500']}×₹500`);
  if (notes['200'] > 0) parts.push(`${notes['200']}×₹200`);
  if (notes['100'] > 0) parts.push(`${notes['100']}×₹100`);
  if (notes['50'] > 0) parts.push(`${notes['50']}×₹50`);
  if (notes['20'] > 0) parts.push(`${notes['20']}×₹20`);
  if (notes['10'] > 0) parts.push(`${notes['10']}×₹10`);
  if (notes.coins > 0) parts.push(`₹${notes.coins} coins`);
  return parts.length > 0 ? `${prefix} ${parts.join(', ')}` : '';
}
