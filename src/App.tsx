import { AlertTriangle, Bell, History, Home, Plus, Settings, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BirthdayCelebration } from './components/BirthdayCelebration';
import { BrandLogo } from './components/BrandLogo';
import { CashBreakdownModal } from './components/CashBreakdownModal';
import { EditWalletsModal } from './components/EditWalletsModal';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { PinLockScreen } from './components/PinLockScreen';
import { PinSetupModal, type PinModalMode } from './components/PinSetupModal';
import { SettingsView } from './components/SettingsView';
import { SplashOverlay } from './components/SplashOverlay';
import { TransactionModal } from './components/TransactionModal';
import { TransferModal } from './components/TransferModal';
import type {
  AppState,
  ReminderSettings,
  SpendingLimit,
  ThemeMode,
  Transaction,
  TransactionType,
  TransferDirection,
  UserProfile,
  WalletBalances,
  WalletType,
} from './types/finance';
import { subscribeAppLifecycle } from './utils/appLifecycle';
import {
  authenticateWithBiometrics,
  checkBiometricAvailability,
  clearBiometricEnabledPreference,
  getBiometricEnabledPreference,
  setBiometricEnabledPreference,
} from './utils/biometric';
import {
  addCashNotes,
  applyCashSpendDelta,
  clearCashNotes,
  loadCashNotes,
  saveCashNotes,
  type CashNotesInventory,
} from './utils/cashNotesStorage';
import { computeLedger, computeSpendingLimitMetrics } from './utils/financeEngine';
import { getLocalDateKey, getTimeGreeting } from './utils/formatters';
import {
  buildLimitCrossedBody,
  cancelLimitCrossedAlerts,
  isCapacitorNative,
  isDateWithinWindow,
  sendTestCheckInAlert,
  sendTestLimitAlert,
  syncCheckInReminders,
  syncLimitCrossedAlerts,
  triggerWebNotification,
} from './utils/notifications';
import {
  createDefaultAppState,
  createTransactionId,
  loadAppState,
  loadHideBalances,
  saveAppState,
  saveHideBalances,
} from './utils/storage';

type ActiveTab = 'home' | 'history' | 'settings';

interface ToastBanner {
  title?: string;
  message: string;
  variant?: 'info' | 'limit' | 'checkin';
}

export default function App() {
  const [appState, setAppState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateKey());
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());

  // Initial branded splash overlay
  const [showSplash, setShowSplash] = useState(true);

  // Birthday Preview & Celebration Overlay
  const [birthdayPreview, setBirthdayPreview] = useState(false);
  const [birthdayOverlayOpen, setBirthdayOverlayOpen] = useState(false);

  // App PIN Lock state (initialized synchronously so locked apps never flash data on mount)
  const [isLocked, setIsLocked] = useState<boolean>(() =>
    Boolean(appState.security.pinEnabled && appState.security.pin),
  );
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinModalMode, setPinModalMode] = useState<PinModalMode>('enable');
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState<boolean>(
    () => getBiometricEnabledPreference() === true,
  );
  const [isAppActive, setIsAppActive] = useState<boolean>(
    () => typeof document === 'undefined' || document.visibilityState === 'visible',
  );
  const [biometricPromptNonce, setBiometricPromptNonce] = useState(0);

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalMode, setTxModalMode] = useState<TransactionType>('expense');
  const [txModalDate, setTxModalDate] = useState<string | undefined>(undefined);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [walletsModalOpen, setWalletsModalOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [editingTransfer, setEditingTransfer] = useState<Transaction | null>(null);
  const [cashBreakdownOpen, setCashBreakdownOpen] = useState(false);
  const [cashNotes, setCashNotes] = useState<CashNotesInventory>(() => loadCashNotes());
  const [hideBalances, setHideBalances] = useState<boolean>(() => loadHideBalances());

  // In-app toast / notification preview banner
  const [toast, setToast] = useState<ToastBanner | null>(null);
  const firedWebAlertsRef = useRef<Set<string>>(new Set());

  // Persist state automatically to localStorage
  useEffect(() => {
    saveAppState(appState);
  }, [appState]);

  // Sync Tailwind dark mode class & mobile status bar theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (appState.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        appState.theme === 'dark' ? '#111318' : '#F8FAFC',
      );
    }
  }, [appState.theme]);

  // Keep calendar date and time-of-day greeting updated
  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = new Date();
      setCurrentTime(now);
      const current = getLocalDateKey(now);
      setTodayKey((prev) => (prev !== current ? current : prev));
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  // Auto-dismiss toast after 5.5s
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Detect native biometric capability and default rp_biometric_enabled to true when PIN Lock is ON
  useEffect(() => {
    let mounted = true;
    void checkBiometricAvailability().then((info) => {
      if (!mounted) return;
      setBiometricAvailable(info.isAvailable);
      if (info.isAvailable && appState.security.pinEnabled) {
        const stored = getBiometricEnabledPreference();
        if (stored === null) {
          setBiometricEnabledPreference(true);
          setBiometricEnabled(true);
        } else {
          setBiometricEnabled(stored);
        }
      }
    });
    return () => {
      mounted = false;
    };
  }, [appState.security.pinEnabled]);

  // Auto-lock on background and re-trigger biometric prompt on foreground return
  useEffect(() => {
    const isPinActive = Boolean(appState.security.pinEnabled && appState.security.pin);
    if (!isPinActive) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        setIsAppActive(false);
        setIsLocked(true);
      } else if (document.visibilityState === 'visible') {
        setIsAppActive(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    let active = true;
    let cleanupCapacitor: (() => void) | null = null;
    void subscribeAppLifecycle({
      onBackground: () => {
        if (!active) return;
        setIsAppActive(false);
        setIsLocked(true);
      },
      onForeground: () => {
        if (!active) return;
        setIsAppActive(true);
        setBiometricPromptNonce((n) => n + 1);
        void checkBiometricAvailability().then((info) => {
          if (active) setBiometricAvailable(info.isAvailable);
        });
      },
    }).then((unsub) => {
      if (active) {
        cleanupCapacitor = unsub;
      } else {
        unsub();
      }
    });

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (cleanupCapacitor) cleanupCapacitor();
    };
  }, [appState.security.pinEnabled, appState.security.pin]);

  const showToast = (
    message: string,
    title?: string,
    variant: ToastBanner['variant'] = 'info',
  ) => {
    setToast({ title, message, variant });
  };

  const handleSelectTab = (nextTab: ActiveTab) => {
    setActiveTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  const ledger = useMemo(
    () => computeLedger(appState.startingBalances, appState.transactions, todayKey),
    [appState.startingBalances, appState.transactions, todayKey],
  );

  const limitMetrics = useMemo(
    () => computeSpendingLimitMetrics(appState.transactions, appState.spendingLimit, todayKey),
    [appState.transactions, appState.spendingLimit, todayKey],
  );

  const greetingText = useMemo(
    () => getTimeGreeting(appState.profile.name, currentTime),
    [appState.profile.name, currentTime],
  );

  const isBirthdayToday = Boolean(
    appState.profile.birthdayMonth &&
      appState.profile.birthdayDay &&
      currentTime.getMonth() + 1 === appState.profile.birthdayMonth &&
      currentTime.getDate() === appState.profile.birthdayDay,
  );

  const isBirthdayMode = isBirthdayToday || birthdayPreview;

  // Keep Capacitor native Check-In reminders synced
  useEffect(() => {
    if (!isCapacitorNative()) return;
    void syncCheckInReminders(appState.reminders.checkInSlots);
  }, [appState.reminders.checkInSlots]);

  // Keep Limit Crossed scheduled notifications synced or auto-cancelled
  useEffect(() => {
    if (limitMetrics.isLimitCrossed) {
      void syncLimitCrossedAlerts({
        isLimitCrossed: true,
        overAmount: limitMetrics.overAmount,
        limitAmount: limitMetrics.limitAmount,
        fromDate: limitMetrics.fromDate,
        toDate: limitMetrics.toDate,
        slots: appState.reminders.limitAlertSlots,
        fireImmediate: false,
      });
    } else {
      void cancelLimitCrossedAlerts();
    }
  }, [
    limitMetrics.isLimitCrossed,
    limitMetrics.overAmount,
    limitMetrics.limitAmount,
    limitMetrics.fromDate,
    limitMetrics.toDate,
    appState.reminders.limitAlertSlots,
  ]);

  // Browser fallback watcher: strictly fires ONLY at user's added enabled times (and inside [fromDate, toDate] when limit crossed)
  useEffect(() => {
    const checkScheduleClock = () => {
      const now = new Date();
      const currentKey = getLocalDateKey(now);
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentTime = `${hh}:${mm}`;

      // 1. Daily Check-In enabled slots
      for (const slot of appState.reminders.checkInSlots) {
        if (!slot.enabled || slot.time !== currentTime) continue;
        const dedupeKey = `${currentKey}_checkin_${slot.time}`;
        if (firedWebAlertsRef.current.has(dedupeKey)) continue;
        firedWebAlertsRef.current.add(dedupeKey);

        const title = '📝 Daily Balance Check-In';
        const body = 'Have you spent on anything today? Tap to update your balance.';
        triggerWebNotification(title, body);
        showToast(body, title, 'checkin');
      }

      // 2. Limit Crossed enabled slots (only if spentInPeriod > limitAmount AND currentKey inside [fromDate, toDate])
      if (
        limitMetrics.isLimitCrossed &&
        isDateWithinWindow(currentKey, limitMetrics.fromDate, limitMetrics.toDate)
      ) {
        for (const slot of appState.reminders.limitAlertSlots) {
          if (!slot.enabled || slot.time !== currentTime) continue;
          const dedupeKey = `${currentKey}_limit_${slot.time}`;
          if (firedWebAlertsRef.current.has(dedupeKey)) continue;
          firedWebAlertsRef.current.add(dedupeKey);

          const title = '🚨 Spending Limit Crossed!';
          const body = buildLimitCrossedBody(limitMetrics.overAmount, limitMetrics.limitAmount);
          triggerWebNotification(title, body);
          showToast(body, title, 'limit');
        }
      }
    };

    checkScheduleClock();
    const timer = window.setInterval(checkScheduleClock, 20_000);
    return () => window.clearInterval(timer);
  }, [
    appState.reminders.checkInSlots,
    appState.reminders.limitAlertSlots,
    limitMetrics.isLimitCrossed,
    limitMetrics.overAmount,
    limitMetrics.limitAmount,
    limitMetrics.fromDate,
    limitMetrics.toDate,
  ]);

  const hasConfiguredStarting =
    appState.startingBalances.cash !== 0 || appState.startingBalances.upi !== 0;

  const evaluateLimitAfterStateChange = async (
    nextState: AppState,
    shouldFireImmediateIfCrossed: boolean,
  ) => {
    const nextMetrics = computeSpendingLimitMetrics(
      nextState.transactions,
      nextState.spendingLimit,
      todayKey,
    );

    if (nextMetrics.isLimitCrossed) {
      const res = await syncLimitCrossedAlerts({
        isLimitCrossed: true,
        overAmount: nextMetrics.overAmount,
        limitAmount: nextMetrics.limitAmount,
        fromDate: nextMetrics.fromDate,
        toDate: nextMetrics.toDate,
        slots: nextState.reminders.limitAlertSlots,
        fireImmediate: shouldFireImmediateIfCrossed,
      });

      if (res.immediateAlert) {
        showToast(res.immediateAlert.body, res.immediateAlert.title, 'limit');
      }
    } else {
      await cancelLimitCrossedAlerts();
    }
  };

  const openAddExpense = () => {
    setEditingTx(null);
    setTxModalMode('expense');
    setTxModalDate(undefined);
    setTxModalOpen(true);
  };

  const openAddExpenseForDate = (dateKey: string) => {
    setEditingTx(null);
    setTxModalMode('expense');
    setTxModalDate(dateKey);
    setTxModalOpen(true);
  };

  const openAddMoney = () => {
    setEditingTx(null);
    setTxModalMode('income');
    setTxModalDate(undefined);
    setTxModalOpen(true);
  };

  const openTransferModal = () => {
    setEditingTransfer(null);
    setTransferModalOpen(true);
  };

  const openEditTransaction = (tx: Transaction) => {
    if (tx.type === 'transfer') {
      setEditingTransfer(tx);
      setTransferModalOpen(true);
      return;
    }
    setEditingTx(tx);
    setTxModalMode(tx.type);
    setTxModalDate(undefined);
    setTxModalOpen(true);
  };

  const handleToggleHideBalances = () => {
    setHideBalances((prev) => {
      const next = !prev;
      saveHideBalances(next);
      return next;
    });
  };

  const handleSaveTransfer = (payload: {
    id?: string;
    direction: TransferDirection;
    amount: number;
    note: string;
    date: string;
    cashNotesAdded?: CashNotesInventory;
  }) => {
    const destinationWallet: WalletType = payload.direction === 'cash_to_upi' ? 'upi' : 'cash';
    const nextTransactions: Transaction[] = payload.id
      ? appState.transactions.map((tx) =>
          tx.id === payload.id
            ? {
                ...tx,
                type: 'transfer',
                amount: payload.amount,
                wallet: destinationWallet,
                transferDirection: payload.direction,
                category: 'Transfer',
                note: payload.note,
                date: payload.date,
              }
            : tx,
        )
      : [
          ...appState.transactions,
          {
            id: createTransactionId(),
            type: 'transfer',
            amount: payload.amount,
            wallet: destinationWallet,
            transferDirection: payload.direction,
            category: 'Transfer',
            note: payload.note,
            date: payload.date,
            timestamp: Date.now(),
          },
        ];

    setAppState((prev) => ({
      ...prev,
      transactions: nextTransactions,
    }));

    if (!payload.id && payload.cashNotesAdded) {
      setCashNotes((prev) => {
        const updated = addCashNotes(prev, payload.cashNotesAdded!);
        saveCashNotes(updated);
        return updated;
      });
    }

    const dirLabel =
      payload.direction === 'cash_to_upi' ? 'Cash → Online (Bank/UPI)' : 'Online (Bank/UPI) → Cash';
    showToast(
      payload.id ? `Updated transfer (${dirLabel}).` : `Transferred ${dirLabel}.`,
    );
  };

  const handleSaveTransaction = (payload: {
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
  }) => {
    const prevCrossed = limitMetrics.isLimitCrossed;
    const prevSpent = limitMetrics.spentInPeriod;

    const nextTransactions = payload.id
      ? appState.transactions.map((tx) =>
          tx.id === payload.id
            ? {
                ...tx,
                type: payload.type,
                amount: payload.amount,
                wallet: payload.wallet,
                category: payload.category,
                note: payload.note,
                date: payload.date,
              }
            : tx,
        )
      : [
          ...appState.transactions,
          {
            id: createTransactionId(),
            type: payload.type,
            amount: payload.amount,
            wallet: payload.wallet,
            category: payload.category,
            note: payload.note,
            date: payload.date,
            timestamp: Date.now(),
          },
        ];

    const nextState: AppState = {
      ...appState,
      transactions: nextTransactions,
    };
    setAppState(nextState);

    if (!payload.id) {
      if (payload.cashNotesAdded) {
        setCashNotes((prev) => {
          const updated = addCashNotes(prev, payload.cashNotesAdded!);
          saveCashNotes(updated);
          return updated;
        });
      } else if (payload.cashSpendNotes) {
        setCashNotes((prev) => {
          const updated = applyCashSpendDelta(
            prev,
            payload.cashSpendNotes!.handedOver,
            payload.cashSpendNotes!.changeReceived,
          );
          saveCashNotes(updated);
          return updated;
        });
      }
    }

    const nextMetrics = computeSpendingLimitMetrics(
      nextState.transactions,
      nextState.spendingLimit,
      todayKey,
    );
    const expenseIncreasedOverLimit =
      payload.type === 'expense' &&
      nextMetrics.isLimitCrossed &&
      (!prevCrossed || nextMetrics.spentInPeriod > prevSpent);

    void evaluateLimitAfterStateChange(nextState, expenseIncreasedOverLimit);
  };

  const handleDeleteTransaction = (id: string) => {
    const nextState: AppState = {
      ...appState,
      transactions: appState.transactions.filter((tx) => tx.id !== id),
    };
    setAppState(nextState);
    showToast('Transaction deleted and balances updated.');
    void evaluateLimitAfterStateChange(nextState, false);
  };

  const handleRecordZeroSpend = () => {
    if (ledger.hasZeroSpendToday || ledger.hasExpenseToday) return;
    const newTx: Transaction = {
      id: createTransactionId(),
      type: 'zero_spend',
      amount: 0,
      wallet: null,
      category: 'No Spend',
      note: '₹0 spent today',
      date: todayKey,
      timestamp: Date.now(),
    };
    setAppState((prev) => ({
      ...prev,
      transactions: [...prev.transactions, newTx],
    }));
    showToast('₹0 check-in recorded! Keep the streak going.');
  };

  const handleSaveStartingBalances = (nextStarting: WalletBalances) => {
    setAppState((prev) => ({
      ...prev,
      startingBalances: nextStarting,
    }));
    showToast('Wallet balances updated.');
  };

  const handleUpdateProfile = (profile: UserProfile) => {
    setAppState((prev) => ({
      ...prev,
      profile,
    }));
  };

  const handleUpdateSpendingLimit = (limit: SpendingLimit) => {
    const prevCrossed = limitMetrics.isLimitCrossed;
    const nextState: AppState = {
      ...appState,
      spendingLimit: limit,
    };
    setAppState(nextState);

    const nextMetrics = computeSpendingLimitMetrics(
      nextState.transactions,
      nextState.spendingLimit,
      todayKey,
    );
    const justCrossed = !prevCrossed && nextMetrics.isLimitCrossed;
    void evaluateLimitAfterStateChange(nextState, justCrossed);
  };

  const handleToggleTheme = (theme: ThemeMode) => {
    setAppState((prev) => ({
      ...prev,
      theme,
    }));
  };

  const handleUpdateReminders = async (reminders: ReminderSettings) => {
    const prevCheckIn = appState.reminders.checkInSlots;
    const nextState: AppState = {
      ...appState,
      reminders,
    };
    setAppState(nextState);

    if (JSON.stringify(prevCheckIn) !== JSON.stringify(reminders.checkInSlots)) {
      const res = await syncCheckInReminders(reminders.checkInSlots);
      showToast(res.message);
    } else {
      await evaluateLimitAfterStateChange(nextState, false);
    }
  };

  const handleTestCheckInAlert = async () => {
    const res = await sendTestCheckInAlert();
    showToast(res.body, res.title, 'checkin');
  };

  const handleTestLimitAlert = async () => {
    const sampleOver = limitMetrics.isLimitCrossed ? limitMetrics.overAmount : 350;
    const sampleLimit = limitMetrics.limitAmount > 0 ? limitMetrics.limitAmount : 2000;
    const res = await sendTestLimitAlert(sampleOver, sampleLimit);
    showToast(res.body, res.title, 'limit');
  };

  const handleRestoreState = (nextState: AppState) => {
    setAppState(nextState);
    void syncCheckInReminders(nextState.reminders.checkInSlots);
    void evaluateLimitAfterStateChange(nextState, false);
  };

  const handleResetAllData = () => {
    const fresh = createDefaultAppState();
    setAppState(fresh);
    setIsLocked(false);
    clearBiometricEnabledPreference();
    setBiometricEnabled(false);
    setCashNotes(clearCashNotes());
    void cancelLimitCrossedAlerts();
    void syncCheckInReminders(fresh.reminders.checkInSlots);
    showToast('All local data has been reset.');
  };

  const handleSaveCashNotes = (nextNotes: CashNotesInventory) => {
    saveCashNotes(nextNotes);
    setCashNotes(nextNotes);
    showToast('Cash in hand note breakdown updated.');
  };

  const handleOpenPinModal = (mode: PinModalMode) => {
    setPinModalMode(mode);
    setPinModalOpen(true);
  };

  const handleEnablePin = (newPin: string) => {
    const wasChange = appState.security.pinEnabled;
    setAppState((prev) => ({
      ...prev,
      security: {
        pinEnabled: true,
        pin: newPin,
      },
    }));
    if (!wasChange && biometricAvailable && getBiometricEnabledPreference() === null) {
      setBiometricEnabledPreference(true);
      setBiometricEnabled(true);
    }
    showToast(wasChange ? '4-digit App PIN updated.' : 'App PIN Lock enabled.');
  };

  const handleDisablePin = () => {
    setAppState((prev) => ({
      ...prev,
      security: {
        pinEnabled: false,
        pin: null,
      },
    }));
    setIsLocked(false);
    showToast('App PIN Lock turned off.');
  };

  const handleToggleBiometric = async (nextEnabled: boolean) => {
    if (!nextEnabled) {
      setBiometricEnabledPreference(false);
      setBiometricEnabled(false);
      showToast('Fingerprint unlock turned off.');
      return;
    }

    const res = await authenticateWithBiometrics({
      reason: 'Confirm your fingerprint to enable quick unlock',
      cancelTitle: 'Cancel',
      allowDeviceCredential: false,
    });

    if (res.ok) {
      setBiometricEnabledPreference(true);
      setBiometricEnabled(true);
      showToast('Unlock with Fingerprint enabled.');
    } else {
      showToast(res.message || 'Fingerprint verification was canceled.');
    }
  };

  return (
    <div className="min-h-[100dvh] w-full overflow-x-clip bg-[#F8FAFC] dark:bg-[#111318] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Compact Sticky Top App Bar */}
      <header className="sticky top-0 z-30 bg-[#F8FAFC]/90 dark:bg-[#111318]/90 backdrop-blur-md border-b border-slate-200 dark:border-[#262A34] pt-safe">
        <div className="max-w-5xl mx-auto px-4 h-12 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <BrandLogo size={28} />
            <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap font-display">
              RupeePulse
            </span>
          </div>

          {/* Desktop Navigation Tabs (hidden on mobile where bottom tab bar leads) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => handleSelectTab('home')}
              className={`min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'home'
                  ? 'text-[#3B82F6] font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('history')}
              className={`min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'history'
                  ? 'text-[#3B82F6] font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              History
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('settings')}
              className={`min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'settings'
                  ? 'text-[#3B82F6] font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Goals & Settings
            </button>
          </nav>

          {/* Single Primary Header Action */}
          <button
            type="button"
            onClick={openAddExpense}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#3B82F6] hover:bg-blue-600 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Expense</span>
          </button>
        </div>
      </header>

      {/* In-App Toast / Notification Preview Banner */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md rounded-2xl shadow-xl border px-4 py-3 flex items-start justify-between gap-3 ${
            toast.variant === 'limit'
              ? 'bg-red-950 text-red-50 border-red-500/60'
              : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-800 dark:border-slate-200'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {toast.variant === 'limit' ? (
              <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <Bell className="w-4 h-4 text-[#3B82F6] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="text-xs min-w-0">
              {toast.title && <p className="font-semibold">{toast.title}</p>}
              <p className={toast.title ? 'opacity-90 mt-0.5' : 'font-medium'}>
                {toast.message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="min-h-[44px] min-w-[44px] -mr-2 -my-1.5 rounded-xl flex items-center justify-center opacity-70 hover:opacity-100 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Content (Exclusive Active Tab View) */}
      <main className="w-full max-w-5xl min-h-[100dvh] mx-auto px-4 pt-4 pb-nav-safe lg:pb-12 overflow-x-clip scroll-pan-y">
        {activeTab === 'home' ? (
          <HomeView
            ledger={ledger}
            limitMetrics={limitMetrics}
            todayKey={todayKey}
            greetingText={greetingText}
            profileName={appState.profile.name}
            isBirthdayMode={isBirthdayMode}
            hasConfiguredStarting={hasConfiguredStarting}
            hideBalances={hideBalances}
            onToggleHideBalances={handleToggleHideBalances}
            onOpenBirthdayOverlay={() => setBirthdayOverlayOpen(true)}
            onOpenAddExpense={openAddExpense}
            onOpenAddExpenseForDate={openAddExpenseForDate}
            onOpenAddMoney={openAddMoney}
            onOpenTransfer={openTransferModal}
            onOpenCashBreakdown={() => setCashBreakdownOpen(true)}
            onOpenEditBalances={() => setWalletsModalOpen(true)}
            onRecordZeroSpend={handleRecordZeroSpend}
            onNavigateHistory={() => handleSelectTab('history')}
            onNavigateSettings={() => handleSelectTab('settings')}
          />
        ) : activeTab === 'history' ? (
          <HistoryView
            transactions={ledger.newestFirstTransactions}
            todayKey={todayKey}
            onEditTransaction={openEditTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onOpenAddExpense={openAddExpense}
          />
        ) : (
          <SettingsView
            appState={appState}
            currentCash={ledger.currentCash}
            currentUpi={ledger.currentUpi}
            limitMetrics={limitMetrics}
            todayKey={todayKey}
            birthdayPreview={birthdayPreview}
            onUpdateProfile={handleUpdateProfile}
            onToggleBirthdayPreview={() => setBirthdayPreview((prev) => !prev)}
            onOpenBirthdayOverlay={() => setBirthdayOverlayOpen(true)}
            onUpdateSpendingLimit={handleUpdateSpendingLimit}
            onToggleTheme={handleToggleTheme}
            onOpenPinModal={handleOpenPinModal}
            biometricAvailable={biometricAvailable}
            biometricEnabled={biometricEnabled}
            onToggleBiometric={handleToggleBiometric}
            onUpdateReminders={handleUpdateReminders}
            onTestCheckInAlert={handleTestCheckInAlert}
            onTestLimitAlert={handleTestLimitAlert}
            onOpenEditBalances={() => setWalletsModalOpen(true)}
            onRestoreState={handleRestoreState}
            onResetAllData={handleResetAllData}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Fixed Mobile Bottom Navigation Bar (3 Tabs: Home, History, Goals & Settings) */}
      <nav
        aria-label="Bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#161920]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#262A34] pb-safe"
      >
        <div className="max-w-lg mx-auto grid grid-cols-3 min-h-[56px]">
          <button
            type="button"
            onClick={() => handleSelectTab('home')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-1 transition-colors cursor-pointer ${
              activeTab === 'home'
                ? 'text-[#3B82F6]'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Home className="w-5 h-5" strokeWidth={activeTab === 'home' ? 2.4 : 1.9} />
            <span className="text-[11px] font-medium whitespace-nowrap">Home</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('history')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors cursor-pointer ${
              activeTab === 'history'
                ? 'text-[#3B82F6]'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <History className="w-5 h-5" strokeWidth={activeTab === 'history' ? 2.4 : 1.9} />
            <span className="text-[11px] font-medium whitespace-nowrap">History</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('settings')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'text-[#3B82F6]'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Settings className="w-5 h-5" strokeWidth={activeTab === 'settings' ? 2.4 : 1.9} />
            <span className="text-[11px] font-medium whitespace-nowrap">Goals & Settings</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <TransactionModal
        isOpen={txModalOpen}
        initialMode={txModalMode}
        initialDate={txModalDate}
        editingTransaction={editingTx}
        todayKey={todayKey}
        currentCash={ledger.currentCash}
        currentUpi={ledger.currentUpi}
        cashNotes={cashNotes}
        limitMetrics={limitMetrics}
        onClose={() => {
          setTxModalOpen(false);
          setTxModalDate(undefined);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
      />

      <EditWalletsModal
        isOpen={walletsModalOpen}
        startingBalances={appState.startingBalances}
        currentCash={ledger.currentCash}
        currentUpi={ledger.currentUpi}
        onClose={() => setWalletsModalOpen(false)}
        onSaveStartingBalances={handleSaveStartingBalances}
      />

      <TransferModal
        isOpen={transferModalOpen}
        editingTransfer={editingTransfer}
        todayKey={todayKey}
        currentCash={ledger.currentCash}
        currentUpi={ledger.currentUpi}
        onClose={() => {
          setTransferModalOpen(false);
          setEditingTransfer(null);
        }}
        onSave={handleSaveTransfer}
      />

      <CashBreakdownModal
        isOpen={cashBreakdownOpen}
        cashNotes={cashNotes}
        currentCash={ledger.currentCash}
        onClose={() => setCashBreakdownOpen(false)}
        onSaveNotes={handleSaveCashNotes}
      />

      {/* Birthday Floating Pop-Up & Full-Screen Canvas Celebration Overlay */}
      <BirthdayCelebration
        name={appState.profile.name}
        isBirthdayMode={isBirthdayMode}
        isOverlayOpen={birthdayOverlayOpen}
        onOpenOverlay={() => setBirthdayOverlayOpen(true)}
        onCloseOverlay={() => setBirthdayOverlayOpen(false)}
      />

      {/* PIN Setup / Change / Disable Modal */}
      <PinSetupModal
        isOpen={pinModalOpen}
        mode={pinModalMode}
        currentPin={appState.security.pin}
        onClose={() => setPinModalOpen(false)}
        onEnablePin={handleEnablePin}
        onDisablePin={handleDisablePin}
      />

      {/* Full-Screen App PIN Lock Overlay */}
      {isLocked && appState.security.pinEnabled && appState.security.pin && (
        <PinLockScreen
          expectedPin={appState.security.pin}
          canUseBiometric={biometricAvailable && biometricEnabled}
          autoPromptActive={isAppActive && !showSplash}
          promptTriggerNonce={biometricPromptNonce}
          onUnlock={() => setIsLocked(false)}
          onResetAllDataAndUnlock={() => {
            handleResetAllData();
            handleSelectTab('settings');
          }}
        />
      )}

      {/* Branded Obsidian Splash Overlay (fades out & unmounts after Dashboard mounts) */}
      {showSplash && <SplashOverlay onComplete={() => setShowSplash(false)} />}
    </div>
  );
}
