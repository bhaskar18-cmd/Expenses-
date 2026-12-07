import type {
  AppState,
  ExpenseCategory,
  ReminderTimeSlot,
  SecuritySettings,
  Transaction,
  UserProfile,
  WalletType,
} from '../types/finance';
import { EXPENSE_CATEGORIES, getLocalDateKey, shiftDateKey } from './formatters';

export const STORAGE_KEY = 'rupeepulse_app_state_v1';
export const HIDE_BALANCES_STORAGE_KEY = 'rp_hide_balances';

export function createDefaultAppState(): AppState {
  const todayKey = getLocalDateKey();
  return {
    version: 5,
    theme: 'dark',
    profile: {
      name: '',
      birthdayMonth: null,
      birthdayDay: null,
    },
    security: {
      pinEnabled: false,
      pin: null,
    },
    startingBalances: {
      cash: 0,
      upi: 0,
    },
    transactions: [],
    spendingLimit: {
      limitAmount: 2000,
      fromDate: todayKey,
      toDate: shiftDateKey(todayKey, 14),
    },
    reminders: {
      checkInSlots: [
        {
          id: 'checkin_default_2100',
          time: '21:00',
          enabled: true,
        },
      ],
      limitAlertSlots: [
        {
          id: 'limit_default_2000',
          time: '20:00',
          enabled: true,
        },
      ],
    },
  };
}

export const DEFAULT_APP_STATE: AppState = createDefaultAppState();

export function createTransactionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createSlotId(prefix = 'slot'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeWallet(value: unknown): WalletType | null {
  if (value === 'cash' || value === 'upi') return value;
  return null;
}

function sanitizeDateKey(value: unknown): string | null {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  return null;
}

function sanitizeProfile(raw: unknown): UserProfile {
  if (!raw || typeof raw !== 'object') {
    return { name: '', birthdayMonth: null, birthdayDay: null };
  }
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.slice(0, 40) : '';
  const m = Number(obj.birthdayMonth);
  const d = Number(obj.birthdayDay);
  const birthdayMonth = Number.isInteger(m) && m >= 1 && m <= 12 ? m : null;
  const birthdayDay = Number.isInteger(d) && d >= 1 && d <= 31 ? d : null;
  return {
    name,
    birthdayMonth,
    birthdayDay: birthdayMonth ? birthdayDay : null,
  };
}

function sanitizeSecurity(raw: unknown): SecuritySettings {
  if (!raw || typeof raw !== 'object') {
    return { pinEnabled: false, pin: null };
  }
  const obj = raw as Record<string, unknown>;
  const pin = typeof obj.pin === 'string' && /^\d{4}$/.test(obj.pin) ? obj.pin : null;
  const pinEnabled = Boolean(obj.pinEnabled) && Boolean(pin);
  return {
    pinEnabled,
    pin: pinEnabled ? pin : null,
  };
}

function sanitizeTimeSlots(raw: unknown, prefix: string): ReminderTimeSlot[] {
  if (!Array.isArray(raw)) return [];
  const seenTimes = new Set<string>();
  const result: ReminderTimeSlot[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const time =
      typeof obj.time === 'string' && /^\d{2}:\d{2}$/.test(obj.time) ? obj.time : null;
    if (!time || seenTimes.has(time)) continue;
    seenTimes.add(time);
    const id =
      typeof obj.id === 'string' && obj.id.trim() ? obj.id : createSlotId(prefix);
    result.push({
      id,
      time,
      enabled: obj.enabled !== false,
    });
  }

  return result.sort((a, b) => a.time.localeCompare(b.time));
}

function sanitizeTransaction(raw: unknown): Transaction | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const type = item.type;
  if (
    type !== 'expense' &&
    type !== 'income' &&
    type !== 'zero_spend' &&
    type !== 'transfer'
  ) {
    return null;
  }

  const amount = Number(item.amount);
  if (!Number.isFinite(amount) || amount < 0) return null;

  const date = sanitizeDateKey(item.date);
  if (!date) return null;

  const timestamp = Number.isFinite(Number(item.timestamp)) ? Number(item.timestamp) : Date.now();
  const id = typeof item.id === 'string' && item.id.trim() ? item.id : createTransactionId();
  const note = typeof item.note === 'string' ? item.note.slice(0, 200) : '';

  let category: Transaction['category'] = 'Other';
  if (type === 'income') {
    category = 'Income';
  } else if (type === 'zero_spend') {
    category = 'No Spend';
  } else if (type === 'transfer') {
    category = 'Transfer';
  } else if (EXPENSE_CATEGORIES.includes(item.category as ExpenseCategory)) {
    category = item.category as ExpenseCategory;
  }

  const transferDirection =
    type === 'transfer'
      ? item.transferDirection === 'cash_to_upi' || item.wallet === 'upi'
        ? 'cash_to_upi'
        : 'upi_to_cash'
      : undefined;

  const wallet =
    type === 'zero_spend'
      ? null
      : type === 'transfer'
        ? transferDirection === 'cash_to_upi'
          ? 'upi'
          : 'cash'
        : sanitizeWallet(item.wallet) || 'upi';

  return {
    id,
    type,
    amount: type === 'zero_spend' ? 0 : amount,
    wallet,
    ...(transferDirection ? { transferDirection } : {}),
    category,
    note,
    date,
    timestamp,
  };
}

export function sanitizeAppState(raw: unknown): AppState {
  const defaults = createDefaultAppState();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const obj = raw as Record<string, unknown>;

  const theme = obj.theme === 'light' ? 'light' : 'dark';
  const profile = sanitizeProfile(obj.profile);
  const security = sanitizeSecurity(obj.security);

  const rawBalances = (obj.startingBalances && typeof obj.startingBalances === 'object'
    ? obj.startingBalances
    : {}) as Record<string, unknown>;
  const cash = Number(rawBalances.cash);
  const upi = Number(rawBalances.upi);

  const rawTransactions = Array.isArray(obj.transactions) ? obj.transactions : [];
  const transactions = rawTransactions
    .map(sanitizeTransaction)
    .filter((item): item is Transaction => item !== null);

  const rawReminders = (obj.reminders && typeof obj.reminders === 'object'
    ? obj.reminders
    : {}) as Record<string, unknown>;

  let checkInSlots: ReminderTimeSlot[];
  if (Array.isArray(rawReminders.checkInSlots)) {
    checkInSlots = sanitizeTimeSlots(rawReminders.checkInSlots, 'checkin');
  } else if (typeof rawReminders.time === 'string' && /^\d{2}:\d{2}$/.test(rawReminders.time)) {
    checkInSlots = [
      {
        id: 'checkin_migrated',
        time: rawReminders.time,
        enabled: Boolean(rawReminders.enabled),
      },
    ];
  } else {
    checkInSlots = defaults.reminders.checkInSlots;
  }

  const legacyLimitObj = (rawReminders.limitAlerts && typeof rawReminders.limitAlerts === 'object'
    ? rawReminders.limitAlerts
    : null) as Record<string, unknown> | null;

  let limitAlertSlots: ReminderTimeSlot[];
  if (Array.isArray(rawReminders.limitAlertSlots)) {
    limitAlertSlots = sanitizeTimeSlots(rawReminders.limitAlertSlots, 'limit');
  } else if (legacyLimitObj && Array.isArray(legacyLimitObj.slots)) {
    limitAlertSlots = sanitizeTimeSlots(legacyLimitObj.slots, 'limit');
  } else {
    limitAlertSlots = defaults.reminders.limitAlertSlots;
  }

  const rawSpendingLimit = (obj.spendingLimit && typeof obj.spendingLimit === 'object'
    ? obj.spendingLimit
    : null) as Record<string, unknown> | null;
  const legacyGoal = (obj.savingsGoal && typeof obj.savingsGoal === 'object'
    ? obj.savingsGoal
    : null) as Record<string, unknown> | null;

  const rawLimitAmount = rawSpendingLimit
    ? Number(rawSpendingLimit.limitAmount)
    : legacyGoal
      ? Number(legacyGoal.targetAmount)
      : defaults.spendingLimit.limitAmount;

  const fromDate = rawSpendingLimit
    ? sanitizeDateKey(rawSpendingLimit.fromDate) ?? ''
    : legacyLimitObj
      ? sanitizeDateKey(legacyLimitObj.fromDate) ?? defaults.spendingLimit.fromDate
      : defaults.spendingLimit.fromDate;

  const toDate = rawSpendingLimit
    ? sanitizeDateKey(rawSpendingLimit.toDate) ?? ''
    : legacyLimitObj
      ? sanitizeDateKey(legacyLimitObj.toDate) ?? defaults.spendingLimit.toDate
      : defaults.spendingLimit.toDate;

  return {
    version: 5,
    theme,
    profile,
    security,
    startingBalances: {
      cash: Number.isFinite(cash) ? cash : 0,
      upi: Number.isFinite(upi) ? upi : 0,
    },
    transactions,
    spendingLimit: {
      limitAmount:
        Number.isFinite(rawLimitAmount) && rawLimitAmount >= 0
          ? rawLimitAmount
          : defaults.spendingLimit.limitAmount,
      fromDate,
      toDate,
    },
    reminders: {
      checkInSlots,
      limitAlertSlots,
    },
  };
}

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultAppState();
    return sanitizeAppState(JSON.parse(raw));
  } catch {
    return createDefaultAppState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadHideBalances(): boolean {
  try {
    return window.localStorage.getItem(HIDE_BALANCES_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveHideBalances(hidden: boolean): void {
  try {
    window.localStorage.setItem(HIDE_BALANCES_STORAGE_KEY, hidden ? 'true' : 'false');
  } catch {
    // Ignore storage errors gracefully
  }
}

export function exportBackupJSON(state: AppState): string {
  return JSON.stringify(
    {
      app: 'RupeePulse',
      exportedAt: new Date().toISOString(),
      ...state,
    },
    null,
    2,
  );
}

export function parseAndValidateBackup(rawText: string): { ok: true; state: AppState } | { ok: false; error: string } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please paste backup JSON text or choose a .json file.' };
  }
  try {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Backup must be a valid JSON object.' };
    }
    const obj = parsed as Record<string, unknown>;
    const hasKnownKeys =
      'startingBalances' in obj ||
      'transactions' in obj ||
      'spendingLimit' in obj ||
      'savingsGoal' in obj ||
      'profile' in obj;
    if (!hasKnownKeys) {
      return { ok: false, error: 'This JSON does not look like a RupeePulse backup.' };
    }
    return { ok: true, state: sanitizeAppState(parsed) };
  } catch {
    return { ok: false, error: 'Invalid JSON syntax. Please check the backup text and try again.' };
  }
}
