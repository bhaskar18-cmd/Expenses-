import {
  AlertTriangle,
  Bell,
  Cake,
  Check,
  Clock,
  Copy,
  Download,
  Fingerprint,
  Lock,
  Moon,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  User,
  Wallet,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  AppState,
  ReminderSettings,
  ReminderTimeSlot,
  SpendingLimit,
  ThemeMode,
  UserProfile,
} from '../types/finance';
import type { SpendingLimitMetrics } from '../utils/financeEngine';
import {
  formatDisplayTime24to12,
  formatINR,
  MONTHS_SHORT_LIST,
} from '../utils/formatters';
import { isCapacitorNative, isDateWithinWindow } from '../utils/notifications';
import { createSlotId, exportBackupJSON, parseAndValidateBackup } from '../utils/storage';
import type { PinModalMode } from './PinSetupModal';

interface SettingsViewProps {
  appState: AppState;
  currentCash: number;
  currentUpi: number;
  limitMetrics: SpendingLimitMetrics;
  todayKey: string;
  birthdayPreview: boolean;
  onUpdateProfile: (profile: UserProfile) => void;
  onToggleBirthdayPreview: () => void;
  onOpenBirthdayOverlay: () => void;
  onUpdateSpendingLimit: (limit: SpendingLimit) => void;
  onToggleTheme: (theme: ThemeMode) => void;
  onOpenPinModal: (mode: PinModalMode) => void;
  biometricAvailable: boolean;
  biometricEnabled: boolean;
  onToggleBiometric: (nextEnabled: boolean) => Promise<void>;
  onUpdateReminders: (reminders: ReminderSettings) => Promise<void>;
  onTestCheckInAlert: () => Promise<void>;
  onTestLimitAlert: () => Promise<void>;
  onOpenEditBalances: () => void;
  onRestoreState: (nextState: AppState) => void;
  onResetAllData: () => void;
  onShowToast: (message: string) => void;
}

export function SettingsView({
  appState,
  currentCash,
  currentUpi,
  limitMetrics,
  todayKey,
  birthdayPreview,
  onUpdateProfile,
  onToggleBirthdayPreview,
  onOpenBirthdayOverlay,
  onUpdateSpendingLimit,
  onToggleTheme,
  onOpenPinModal,
  biometricAvailable,
  biometricEnabled,
  onToggleBiometric,
  onUpdateReminders,
  onTestCheckInAlert,
  onTestLimitAlert,
  onOpenEditBalances,
  onRestoreState,
  onResetAllData,
  onShowToast,
}: SettingsViewProps) {
  const [limitAmountStr, setLimitAmountStr] = useState(
    String(appState.spendingLimit.limitAmount),
  );
  const [fromDate, setFromDate] = useState(appState.spendingLimit.fromDate);
  const [toDate, setToDate] = useState(appState.spendingLimit.toDate);
  const [limitSaved, setLimitSaved] = useState(false);

  const [newCheckInTime, setNewCheckInTime] = useState('14:00');
  const [newLimitTime, setNewLimitTime] = useState('18:00');
  const [testingCheckIn, setTestingCheckIn] = useState(false);
  const [testingLimit, setTestingLimit] = useState(false);

  const [restoreText, setRestoreText] = useState('');
  const [restoreError, setRestoreError] = useState('');
  const [copiedBackup, setCopiedBackup] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [togglingBiometric, setTogglingBiometric] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLimitAmountStr(String(appState.spendingLimit.limitAmount));
    setFromDate(appState.spendingLimit.fromDate);
    setToDate(appState.spendingLimit.toDate);
  }, [
    appState.spendingLimit.limitAmount,
    appState.spendingLimit.fromDate,
    appState.spendingLimit.toDate,
  ]);

  const isNative = isCapacitorNative();
  const { checkInSlots, limitAlertSlots } = appState.reminders;
  const isDraftInvalidDateRange = Boolean(fromDate && toDate) && fromDate > toDate;
  const isSavedInvalidDateRange =
    Boolean(appState.spendingLimit.fromDate && appState.spendingLimit.toDate) &&
    appState.spendingLimit.fromDate > appState.spendingLimit.toDate;
  const isTodayInLimitWindow = isDateWithinWindow(
    todayKey,
    appState.spendingLimit.fromDate,
    appState.spendingLimit.toDate,
  );
  const enabledLimitCount = limitAlertSlots.filter((s) => s.enabled).length;

  const handleSaveSpendingLimit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(limitAmountStr);
    if (!Number.isFinite(parsed) || parsed < 0) {
      onShowToast('Please enter a valid non-negative spending limit.');
      return;
    }
    if (fromDate && toDate && fromDate > toDate) {
      onShowToast('From Date cannot be later than To Date.');
      return;
    }
    onUpdateSpendingLimit({
      limitAmount: Math.round(parsed * 100) / 100,
      fromDate: fromDate.trim(),
      toDate: toDate.trim(),
    });
    setLimitSaved(true);
    setTimeout(() => setLimitSaved(false), 1800);
  };

  // Daily Check-In Slot Handlers
  const handleAddCheckInSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCheckInTime) return;
    if (checkInSlots.some((slot) => slot.time === newCheckInTime)) {
      onShowToast(`${formatDisplayTime24to12(newCheckInTime)} is already in your check-in list.`);
      return;
    }
    const nextSlots: ReminderTimeSlot[] = [
      ...checkInSlots,
      { id: createSlotId('checkin'), time: newCheckInTime, enabled: true },
    ].sort((a, b) => a.time.localeCompare(b.time));

    await onUpdateReminders({
      ...appState.reminders,
      checkInSlots: nextSlots,
    });
  };

  const handleToggleCheckInSlot = async (id: string) => {
    const nextSlots = checkInSlots.map((slot) =>
      slot.id === id ? { ...slot, enabled: !slot.enabled } : slot,
    );
    await onUpdateReminders({
      ...appState.reminders,
      checkInSlots: nextSlots,
    });
  };

  const handleDeleteCheckInSlot = async (id: string) => {
    const nextSlots = checkInSlots.filter((slot) => slot.id !== id);
    await onUpdateReminders({
      ...appState.reminders,
      checkInSlots: nextSlots,
    });
  };

  // Limit Alert Time Slot Handlers
  const handleAddLimitSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLimitTime) return;
    if (limitAlertSlots.some((slot) => slot.time === newLimitTime)) {
      onShowToast(`${formatDisplayTime24to12(newLimitTime)} is already in your limit alert list.`);
      return;
    }
    const nextSlots: ReminderTimeSlot[] = [
      ...limitAlertSlots,
      { id: createSlotId('limit'), time: newLimitTime, enabled: true },
    ].sort((a, b) => a.time.localeCompare(b.time));

    await onUpdateReminders({
      ...appState.reminders,
      limitAlertSlots: nextSlots,
    });
  };

  const handleToggleLimitSlot = async (id: string) => {
    const nextSlots = limitAlertSlots.map((slot) =>
      slot.id === id ? { ...slot, enabled: !slot.enabled } : slot,
    );
    await onUpdateReminders({
      ...appState.reminders,
      limitAlertSlots: nextSlots,
    });
  };

  const handleDeleteLimitSlot = async (id: string) => {
    const nextSlots = limitAlertSlots.filter((slot) => slot.id !== id);
    await onUpdateReminders({
      ...appState.reminders,
      limitAlertSlots: nextSlots,
    });
  };

  // Backup & Restore Handlers
  const handleExportFile = () => {
    const json = exportBackupJSON(appState);
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rupeepulse-backup-${todayKey}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onShowToast('Backup JSON file exported. Tip: Use Copy Backup Text if your phone blocks downloads.');
    } catch {
      onShowToast('Could not trigger file download. Use Copy Backup Text below instead.');
    }
  };

  const handleCopyBackup = async () => {
    const json = exportBackupJSON(appState);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(json);
      } else {
        const temp = document.createElement('textarea');
        temp.value = json;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopiedBackup(true);
      setTimeout(() => setCopiedBackup(false), 2000);
      onShowToast('Backup JSON copied to clipboard.');
    } catch {
      onShowToast('Clipboard blocked by browser. Please use Export JSON File.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRestoreText(content);
      setRestoreError('');
      const result = parseAndValidateBackup(content);
      if (result.ok) {
        onRestoreState(result.state);
        setRestoreText('');
        onShowToast('Backup restored from file successfully.');
      } else {
        setRestoreError(result.error);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePasteRestore = () => {
    setRestoreError('');
    const result = parseAndValidateBackup(restoreText);
    if (!result.ok) {
      setRestoreError(result.error);
      return;
    }
    onRestoreState(result.state);
    setRestoreText('');
    onShowToast('Backup restored successfully.');
  };

  const selectedMonthMeta = MONTHS_SHORT_LIST.find(
    (m) => m.value === appState.profile.birthdayMonth,
  );
  const maxDaysInBirthdayMonth = selectedMonthMeta ? selectedMonthMeta.days : 31;

  return (
    <div className="space-y-4 scroll-pan-y">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* Left Column: Personal Profile + Spending Limit + Wallets + Appearance */}
        <div className="space-y-4">
          {/* Personal Profile Section */}
          <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-500 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Personal Profile
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Used for your Home screen greeting and birthday celebration.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="profile-name-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                >
                  Your Name
                </label>
                <input
                  id="profile-name-input"
                  type="text"
                  maxLength={40}
                  placeholder="Enter your name (e.g. Aarav)"
                  value={appState.profile.name}
                  onChange={(e) =>
                    onUpdateProfile({
                      ...appState.profile,
                      name: e.target.value,
                    })
                  }
                  className="w-full min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                    <Cake className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                    <span>Your Birthday (Month & Day)</span>
                  </span>
                  {(appState.profile.birthdayMonth || appState.profile.birthdayDay) && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProfile({
                          ...appState.profile,
                          birthdayMonth: null,
                          birthdayDay: null,
                        })
                      }
                      className="min-h-[44px] min-w-[44px] px-2 -my-2 inline-flex items-center justify-end text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    aria-label="Birthday month"
                    value={appState.profile.birthdayMonth ?? ''}
                    onChange={(e) => {
                      const nextMonth = e.target.value ? Number(e.target.value) : null;
                      const monthObj = MONTHS_SHORT_LIST.find((m) => m.value === nextMonth);
                      const maxD = monthObj ? monthObj.days : 31;
                      const clampedDay =
                        appState.profile.birthdayDay && appState.profile.birthdayDay > maxD
                          ? maxD
                          : appState.profile.birthdayDay || (nextMonth ? 1 : null);
                      onUpdateProfile({
                        ...appState.profile,
                        birthdayMonth: nextMonth,
                        birthdayDay: nextMonth ? clampedDay : null,
                      });
                    }}
                    className="w-full min-w-0 min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#3B82F6]"
                  >
                    <option value="">Month</option>
                    {MONTHS_SHORT_LIST.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Birthday day"
                    disabled={!appState.profile.birthdayMonth}
                    value={appState.profile.birthdayDay ?? ''}
                    onChange={(e) =>
                      onUpdateProfile({
                        ...appState.profile,
                        birthdayDay: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full min-w-0 min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none focus:border-[#3B82F6]"
                  >
                    <option value="">Day</option>
                    {Array.from({ length: maxDaysInBirthdayMonth }, (_, i) => i + 1).map(
                      (dayNum) => (
                        <option key={dayNum} value={dayNum}>
                          {dayNum}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              </div>

              {/* Preview Birthday Celebration Toggle + Trigger */}
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleBirthdayPreview}
                  className={`flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    birthdayPreview
                      ? 'bg-gradient-to-r from-amber-500/20 to-rose-500/20 border-amber-500/50 text-amber-800 dark:text-amber-200'
                      : 'border-slate-200 dark:border-[#262A34] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#222630]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                  <span>
                    {birthdayPreview
                      ? 'Birthday Preview: ON'
                      : 'Preview Birthday Celebration'}
                  </span>
                </button>

                {birthdayPreview && (
                  <button
                    type="button"
                    onClick={onOpenBirthdayOverlay}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Play Confetti
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Spending Limit & Date Window Configuration */}
          <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-[#10B981] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Spending Limit & Period
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Sums all expenses between From Date and To Date and alerts you if spending crosses this limit.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveSpendingLimit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="spending-limit-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                >
                  Spending Limit (₹)
                </label>
                <input
                  id="spending-limit-input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  value={limitAmountStr}
                  onChange={(e) => setLimitAmountStr(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-lg font-semibold font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[#3B82F6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label
                    htmlFor="limit-from-date"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                  >
                    From Date
                  </label>
                  <input
                    id="limit-from-date"
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="w-full min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>

                <div className="min-w-0">
                  <label
                    htmlFor="limit-to-date"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                  >
                    To Date
                  </label>
                  <input
                    id="limit-to-date"
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="w-full min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
              </div>

              {isDraftInvalidDateRange && (
                <p className="text-xs font-medium text-[#EF4444]" role="alert">
                  From Date cannot be later than To Date.
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#3B82F6] hover:bg-blue-600 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {limitSaved ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Spending Limit Saved</span>
                  </>
                ) : (
                  <span>Save Spending Limit</span>
                )}
              </button>
            </form>
          </section>

          {/* Wallet Balances Quick Access */}
          <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-blue-500/12 text-[#3B82F6] flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Wallet Balances
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                  UPI {formatINR(currentUpi)} · Cash {formatINR(currentCash)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenEditBalances}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#262A34] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#222630] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Edit Wallets
            </button>
          </section>

          {/* Appearance Toggle */}
          <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#222630] text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                {appState.theme === 'dark' ? (
                  <Moon className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Sun className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Appearance
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {appState.theme === 'dark' ? 'Dark Mode active' : 'Light Mode active'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] shrink-0">
              <button
                type="button"
                onClick={() => onToggleTheme('dark')}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  appState.theme === 'dark'
                    ? 'bg-white dark:bg-[#1A1D24] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Dark
              </button>
              <button
                type="button"
                onClick={() => onToggleTheme('light')}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  appState.theme === 'light'
                    ? 'bg-white dark:bg-[#1A1D24] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Light
              </button>
            </div>
          </section>

          {/* Security & Privacy (4-Digit App PIN Lock) */}
          <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/12 text-[#3B82F6] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Security & Privacy
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {appState.security.pinEnabled
                      ? '4-digit App PIN Lock is active'
                      : 'Protect balances with a 4-digit PIN'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={appState.security.pinEnabled}
                aria-label="App PIN Lock"
                onClick={() =>
                  onOpenPinModal(appState.security.pinEnabled ? 'disable' : 'enable')
                }
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold transition-colors shrink-0 cursor-pointer ${
                  appState.security.pinEnabled
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                    : 'bg-slate-100 dark:bg-[#111318] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-[#262A34]'
                }`}
              >
                {appState.security.pinEnabled ? 'PIN On' : 'PIN Off'}
              </button>
            </div>

            {appState.security.pinEnabled && (
              <>
                <div className="pt-3 border-t border-slate-100 dark:border-[#262A34] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-[#10B981] flex items-center justify-center shrink-0">
                      <Fingerprint className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Unlock with Fingerprint
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {!isNative
                          ? 'Available on Android APK'
                          : !biometricAvailable
                            ? 'No biometric sensor or fingerprint enrolled'
                            : biometricEnabled
                              ? 'Enabled with 4-digit PIN fallback'
                              : 'Tap to enable quick biometric unlock'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={biometricAvailable && biometricEnabled}
                    aria-label="Unlock with Fingerprint"
                    disabled={!isNative || !biometricAvailable || togglingBiometric}
                    onClick={async () => {
                      if (togglingBiometric) return;
                      setTogglingBiometric(true);
                      try {
                        await onToggleBiometric(!biometricEnabled);
                      } finally {
                        setTogglingBiometric(false);
                      }
                    }}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold transition-colors shrink-0 ${
                      !isNative || !biometricAvailable
                        ? 'bg-slate-100 dark:bg-[#111318] text-slate-400 dark:text-slate-600 border border-slate-200 dark:border-[#262A34] cursor-not-allowed'
                        : biometricEnabled
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 cursor-pointer'
                          : 'bg-slate-100 dark:bg-[#111318] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-[#262A34] cursor-pointer'
                    }`}
                  >
                    {togglingBiometric
                      ? 'Checking...'
                      : isNative && biometricAvailable && biometricEnabled
                        ? 'On'
                        : 'Off'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenPinModal('change')}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#262A34] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#222630] transition-colors cursor-pointer"
                  >
                    Change PIN
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPinModal('disable')}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-red-500/30 text-xs font-semibold text-[#EF4444] hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    Turn Off PIN
                  </button>
                </div>
              </>
            )}
          </section>
        </div>

        {/* Right Column: Notification Schedules */}
        <div className="space-y-4">
          {/* 1. Daily Check-In Reminder List (Multiple Custom Times) */}
          <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/12 text-[#3B82F6] flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Daily Check-In Reminder List
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isNative
                    ? 'Scheduled daily on Android high-priority channel (only at your enabled times).'
                    : 'Fires only at your enabled custom times (uses native Android notifications inside the APK).'}
                </p>
              </div>
            </div>

            {/* Add Custom Time Form */}
            <form onSubmit={handleAddCheckInSlot} className="flex items-center gap-2">
              <input
                type="time"
                aria-label="New check-in reminder time"
                value={newCheckInTime}
                onChange={(e) => setNewCheckInTime(e.target.value)}
                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#3B82F6]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#3B82F6] hover:bg-blue-600 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Time</span>
              </button>
            </form>

            {/* Added Time Slots List */}
            {checkInSlots.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-[#262A34] rounded-xl">
                No check-in times added. No daily check-in reminders will fire.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#262A34] border border-slate-200 dark:border-[#262A34] rounded-xl overflow-clip scroll-pan-y">
                {checkInSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-slate-50/50 dark:bg-[#14171D]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Clock
                        className={`w-4 h-4 shrink-0 ${
                          slot.enabled ? 'text-[#3B82F6]' : 'text-slate-400 dark:text-slate-600'
                        }`}
                        aria-hidden="true"
                      />
                      <span
                        className={`text-sm font-semibold font-mono-num ${
                          slot.enabled
                            ? 'text-slate-900 dark:text-slate-100'
                            : 'text-slate-400 dark:text-slate-500 line-through'
                        }`}
                      >
                        {formatDisplayTime24to12(slot.time)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={slot.enabled}
                        aria-label={`Toggle ${formatDisplayTime24to12(slot.time)} check-in reminder`}
                        onClick={() => handleToggleCheckInSlot(slot.id)}
                        className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          slot.enabled
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                            : 'bg-slate-200/70 dark:bg-[#222630] text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {slot.enabled ? 'On' : 'Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCheckInSlot(slot.id)}
                        aria-label={`Delete ${formatDisplayTime24to12(slot.time)} check-in reminder`}
                        className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-[#EF4444] hover:bg-red-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={testingCheckIn}
              onClick={async () => {
                setTestingCheckIn(true);
                try {
                  await onTestCheckInAlert();
                } finally {
                  setTestingCheckIn(false);
                }
              }}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-[#262A34] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#222630] transition-colors cursor-pointer"
            >
              {testingCheckIn ? 'Sending Preview...' : 'Test Check-In Alert'}
            </button>
          </section>

          {/* 2. "Limit Crossed" Warning Alert Times */}
          <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-[#F59E0B] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Limit Crossed Alert Times
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {isSavedInvalidDateRange
                    ? 'Fix From Date and To Date above to enable period alerts.'
                    : !appState.spendingLimit.fromDate || !appState.spendingLimit.toDate
                      ? 'Set From Date and To Date in Spending Limit above to activate alerts.'
                      : limitMetrics.isLimitCrossed
                        ? `Active (${appState.spendingLimit.fromDate} to ${appState.spendingLimit.toDate}) · Spent ${formatINR(limitMetrics.overAmount)} over ${formatINR(limitMetrics.limitAmount)} limit (${enabledLimitCount} daily alert time${enabledLimitCount === 1 ? '' : 's'}).`
                        : `Standby (${appState.spendingLimit.fromDate} to ${appState.spendingLimit.toDate}) · ${formatINR(limitMetrics.spentInPeriod)} of ${formatINR(limitMetrics.limitAmount)} spent — alerts stay auto-cancelled until crossed.`}
                </p>
              </div>
            </div>

            {!isSavedInvalidDateRange &&
              appState.spendingLimit.fromDate &&
              appState.spendingLimit.toDate &&
              !isTodayInLimitWindow && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Today ({todayKey}) is outside {appState.spendingLimit.fromDate} to{' '}
                  {appState.spendingLimit.toDate} — alerts never fire outside this window.
                </p>
              )}

            {/* Add Limit Alert Custom Time */}
            <form onSubmit={handleAddLimitSlot} className="flex items-center gap-2">
              <input
                type="time"
                aria-label="New limit alert time"
                value={newLimitTime}
                onChange={(e) => setNewLimitTime(e.target.value)}
                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base font-mono-num text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#3B82F6]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-xs font-semibold text-slate-950 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Time</span>
              </button>
            </form>

            {/* Limit Alert Time Slots */}
            {limitAlertSlots.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-[#262A34] rounded-xl">
                No follow-up alert times added. Only immediate limit-crossed alerts will trigger inside your date window.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-[#262A34] border border-slate-200 dark:border-[#262A34] rounded-xl overflow-clip scroll-pan-y">
                {limitAlertSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-slate-50/50 dark:bg-[#14171D]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Clock
                        className={`w-4 h-4 shrink-0 ${
                          slot.enabled ? 'text-[#F59E0B]' : 'text-slate-400 dark:text-slate-600'
                        }`}
                        aria-hidden="true"
                      />
                      <span
                        className={`text-sm font-semibold font-mono-num ${
                          slot.enabled
                            ? 'text-slate-900 dark:text-slate-100'
                            : 'text-slate-400 dark:text-slate-500 line-through'
                        }`}
                      >
                        {formatDisplayTime24to12(slot.time)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={slot.enabled}
                        aria-label={`Toggle ${formatDisplayTime24to12(slot.time)} limit alert`}
                        onClick={() => handleToggleLimitSlot(slot.id)}
                        className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          slot.enabled
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-slate-200/70 dark:bg-[#222630] text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {slot.enabled ? 'On' : 'Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteLimitSlot(slot.id)}
                        aria-label={`Delete ${formatDisplayTime24to12(slot.time)} limit alert`}
                        className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-[#EF4444] hover:bg-red-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={testingLimit}
              onClick={async () => {
                setTestingLimit(true);
                try {
                  await onTestLimitAlert();
                } finally {
                  setTestingLimit(false);
                }
              }}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-amber-500/35 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 transition-colors cursor-pointer"
            >
              {testingLimit ? 'Sending Preview...' : 'Test Limit Crossed Alert'}
            </button>
          </section>
        </div>
      </div>

      {/* APK-Friendly Backup & Restore */}
      <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Backup & Restore Data
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            All data stays offline on your device. Export a file or copy backup text anytime before switching phones or reinstalling the APK.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={handleExportFile}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#222630] hover:bg-slate-200 dark:hover:bg-[#2B303D] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export JSON File</span>
          </button>

          <button
            type="button"
            onClick={handleCopyBackup}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#222630] hover:bg-slate-200 dark:hover:bg-[#2B303D] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {copiedBackup ? (
              <>
                <Check className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
                <span>Copied Backup Text</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>Copy Backup Text</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#262A34] hover:bg-slate-50 dark:hover:bg-[#222630] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Upload JSON File</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>

        {/* Paste Backup JSON Restore */}
        <div className="space-y-2 pt-1">
          <label
            htmlFor="restore-json-textarea"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Or paste backup JSON text to restore
          </label>
          <textarea
            id="restore-json-textarea"
            rows={3}
            value={restoreText}
            onChange={(e) => {
              setRestoreText(e.target.value);
              if (restoreError) setRestoreError('');
            }}
            placeholder='{"app":"RupeePulse","startingBalances":...}'
            className="w-full min-w-0 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base font-mono text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-[#3B82F6]"
          />
          {restoreError && (
            <p className="text-xs font-medium text-[#EF4444]" role="alert">
              {restoreError}
            </p>
          )}
          {restoreText.trim() && (
            <button
              type="button"
              onClick={handlePasteRestore}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#3B82F6] hover:bg-blue-600 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              Restore Pasted Backup
            </button>
          )}
        </div>
      </section>

      {/* Reset All Data */}
      <section className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Reset Local Data
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Clears all wallet balances, transactions, and streaks from this device.
          </p>
        </div>
        {confirmReset ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onResetAllData();
                setConfirmReset(false);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#EF4444] text-white text-xs font-semibold cursor-pointer"
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-[#222630] text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="min-h-[44px] px-4 rounded-xl border border-red-500/30 text-xs font-semibold text-[#EF4444] hover:bg-red-500/10 inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset All Data</span>
          </button>
        )}
      </section>

      <footer className="pt-2 pb-4 text-center">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          RupeePulse · Offline Personal Balance &amp; Expense Tracker
        </p>
      </footer>
    </div>
  );
}
