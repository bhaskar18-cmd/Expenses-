export type WalletType = 'upi' | 'cash';

export type ExpenseCategory =
  | 'Food & Tea'
  | 'Travel & Bus'
  | 'Recharge & Bills'
  | 'Study'
  | 'Shopping & Fun'
  | 'Other';

export type TransactionType = 'expense' | 'income' | 'zero_spend' | 'transfer';

export type TransferDirection = 'upi_to_cash' | 'cash_to_upi';

export interface WalletBalances {
  cash: number;
  upi: number;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  wallet: WalletType | null;
  transferDirection?: TransferDirection;
  category: ExpenseCategory | 'Income' | 'No Spend' | 'Transfer';
  note: string;
  date: string; // YYYY-MM-DD in local time
  timestamp: number;
}

export interface ComputedTransaction extends Transaction {
  runningBalance: number;
  runningCash: number;
  runningUpi: number;
}

export interface SpendingLimit {
  limitAmount: number;
  fromDate: string; // YYYY-MM-DD
  toDate: string; // YYYY-MM-DD
}

export interface ReminderTimeSlot {
  id: string;
  time: string; // HH:mm 24h format
  enabled: boolean;
}

export interface ReminderSettings {
  checkInSlots: ReminderTimeSlot[];
  limitAlertSlots: ReminderTimeSlot[];
}

export interface UserProfile {
  name: string;
  birthdayMonth: number | null; // 1-12
  birthdayDay: number | null; // 1-31
}

export interface SecuritySettings {
  pinEnabled: boolean;
  pin: string | null; // 4-digit string e.g. "1234" or null
}

export type ThemeMode = 'dark' | 'light';

export interface AppState {
  version: number;
  theme: ThemeMode;
  profile: UserProfile;
  security: SecuritySettings;
  startingBalances: WalletBalances;
  transactions: Transaction[];
  spendingLimit: SpendingLimit;
  reminders: ReminderSettings;
}
