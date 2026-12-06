import type { ExpenseCategory } from '../types/finance';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Food & Tea',
  'Travel & Bus',
  'Recharge & Bills',
  'Study',
  'Shopping & Fun',
  'Other',
];

export const MONTHS_SHORT_LIST = [
  { value: 1, label: 'January', days: 31 },
  { value: 2, label: 'February', days: 29 },
  { value: 3, label: 'March', days: 31 },
  { value: 4, label: 'April', days: 30 },
  { value: 5, label: 'May', days: 31 },
  { value: 6, label: 'June', days: 30 },
  { value: 7, label: 'July', days: 31 },
  { value: 8, label: 'August', days: 31 },
  { value: 9, label: 'September', days: 30 },
  { value: 10, label: 'October', days: 31 },
  { value: 11, label: 'November', days: 30 },
  { value: 12, label: 'December', days: 31 },
];

export function getTimeGreeting(name: string, date: Date = new Date()): string {
  const displayName = name.trim() || 'Friend';
  const hour = date.getHours();
  if (hour >= 5 && hour <= 11) {
    return `Good Morning, ${displayName} ☀️`;
  }
  if (hour >= 12 && hour <= 16) {
    return `Good Afternoon, ${displayName} 🌤️`;
  }
  if (hour >= 17 && hour <= 20) {
    return `Good Evening, ${displayName} 🌆`;
  }
  return `Good Night, ${displayName} 🌙`;
}

const inrIntegerFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatINR(value: number, options?: { signed?: boolean }): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  const absValue = Math.abs(safeValue);
  const hasDecimals = Math.round(absValue * 100) % 100 !== 0;
  const formatted = hasDecimals
    ? inrDecimalFormatter.format(absValue)
    : inrIntegerFormatter.format(Math.round(absValue));

  if (safeValue < 0) {
    return `-₹${formatted}`;
  }
  if (options?.signed && safeValue > 0) {
    return `+₹${formatted}`;
  }
  return `₹${formatted}`;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

export function formatDateHeading(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return 'Today';
  if (dateKey === shiftDateKey(todayKey, -1)) return 'Yesterday';
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: dt.getFullYear() !== parseDateKey(todayKey).getFullYear() ? 'numeric' : undefined,
  });
}

export function formatShortDay(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 3);
}

export function formatTimeShort(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDisplayTime24to12(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '9:00 PM';
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function getDaysRemainingInclusive(targetDateKey: string, todayKey: string): number {
  const start = parseDateKey(todayKey);
  const end = parseDateKey(targetDateKey);
  const diffMs = end.getTime() - start.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
}
