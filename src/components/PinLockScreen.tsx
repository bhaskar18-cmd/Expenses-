import { AlertTriangle, Delete, Fingerprint, Lock } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { authenticateWithBiometrics } from '../utils/biometric';
import { acquireBodyScrollLock } from '../utils/scrollLock';

interface PinLockScreenProps {
  expectedPin: string;
  canUseBiometric: boolean;
  autoPromptActive: boolean;
  promptTriggerNonce: number;
  onUnlock: () => void;
  onResetAllDataAndUnlock: () => void;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'backspace'] as const;

export function PinLockScreen({
  expectedPin,
  canUseBiometric,
  autoPromptActive,
  promptTriggerNonce,
  onUnlock,
  onResetAllDataAndUnlock,
}: PinLockScreenProps) {
  const [digits, setDigits] = useState('');
  const [isError, setIsError] = useState(false);
  const [biometricMessage, setBiometricMessage] = useState('');
  const [biometricPrompting, setBiometricPrompting] = useState(false);
  const [showForgotConfirm, setShowForgotConfirm] = useState(false);

  const resetTimerRef = useRef<number | null>(null);
  const biometricBusyRef = useRef(false);
  const lastAutoPromptNonceRef = useRef<number | null>(null);
  const onUnlockRef = useRef(onUnlock);
  onUnlockRef.current = onUnlock;

  useEffect(() => {
    return acquireBodyScrollLock();
  }, []);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const triggerBiometricUnlock = useCallback(async () => {
    if (!canUseBiometric || biometricBusyRef.current || showForgotConfirm) {
      return;
    }

    biometricBusyRef.current = true;
    setBiometricPrompting(true);
    setBiometricMessage('');

    try {
      const res = await authenticateWithBiometrics({
        reason: 'Unlock RupeePulse',
        cancelTitle: 'Use 4-Digit PIN',
        allowDeviceCredential: false,
      });

      if (res.ok) {
        onUnlockRef.current();
      } else if (!res.canceled) {
        setBiometricMessage('Fingerprint not recognized. Enter your 4-digit PIN.');
      }
    } finally {
      biometricBusyRef.current = false;
      setBiometricPrompting(false);
    }
  }, [canUseBiometric, showForgotConfirm]);

  // Auto-prompt native Android fingerprint sheet on cold launch & background resume
  useEffect(() => {
    if (!canUseBiometric || !autoPromptActive || showForgotConfirm) {
      return;
    }
    if (lastAutoPromptNonceRef.current === promptTriggerNonce) {
      return;
    }
    lastAutoPromptNonceRef.current = promptTriggerNonce;
    void triggerBiometricUnlock();
  }, [autoPromptActive, canUseBiometric, promptTriggerNonce, showForgotConfirm, triggerBiometricUnlock]);

  const handleDigitPress = useCallback(
    (digit: string) => {
      if (isError || showForgotConfirm || digits.length >= 4) return;
      if (biometricMessage) setBiometricMessage('');
      const next = `${digits}${digit}`;
      setDigits(next);

      if (next.length === 4) {
        if (next === expectedPin) {
          onUnlock();
        } else {
          setIsError(true);
          if (resetTimerRef.current !== null) {
            window.clearTimeout(resetTimerRef.current);
          }
          resetTimerRef.current = window.setTimeout(() => {
            setDigits('');
            setIsError(false);
          }, 500);
        }
      }
    },
    [biometricMessage, digits, expectedPin, isError, onUnlock, showForgotConfirm],
  );

  const handleBackspace = useCallback(() => {
    if (isError || showForgotConfirm) return;
    setDigits((prev) => prev.slice(0, -1));
  }, [isError, showForgotConfirm]);

  // Support physical keyboard entry
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showForgotConfirm) {
        if (e.key === 'Escape') setShowForgotConfirm(false);
        return;
      }
      if (/^\d$/.test(e.key)) {
        handleDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleBackspace, handleDigitPress, showForgotConfirm]);

  const statusText = isError
    ? 'Incorrect PIN. Try again.'
    : biometricMessage || 'Placeholder';
  const showStatusError = isError || Boolean(biometricMessage);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-lock-title"
      className="fixed inset-0 z-50 bg-[#F8FAFC] dark:bg-[#111318] text-slate-900 dark:text-slate-100 flex flex-col items-center px-5 pt-[calc(1.25rem+env(safe-area-inset-top,0px))] pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] overflow-y-auto overscroll-contain scroll-pan-y select-none"
    >
      {showForgotConfirm ? (
        <div className="w-full max-w-sm my-auto rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-6 space-y-4 shadow-xl">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/12 text-[#EF4444] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Reset PIN & Local Data?
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Because all data is stored offline on this device, resetting your forgotten PIN will clear local balances, transactions, and settings so you can regain access. If you exported a JSON backup earlier, you can restore it right after in Goals & Settings.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setShowForgotConfirm(false)}
              className="flex-1 min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-[#262A34] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#222630] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onResetAllDataAndUnlock}
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#EF4444] hover:bg-red-600 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              Reset & Unlock
            </button>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-xs my-auto flex flex-col items-center">
          {/* Lock Icon & Prompt */}
          <div className="w-14 h-14 rounded-2xl bg-blue-500/12 text-[#3B82F6] flex items-center justify-center mb-4">
            <Lock className="w-6 h-6" aria-hidden="true" />
          </div>

          <h1
            id="pin-lock-title"
            className="text-lg font-bold text-slate-900 dark:text-white font-display"
          >
            Enter 4-Digit PIN
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 text-center">
            Unlock RupeePulse to view your balances
          </p>

          {/* 4 Visual PIN Dots */}
          <div
            className={`mt-6 flex items-center justify-center gap-4 ${
              isError ? 'animate-pin-shake' : ''
            }`}
            aria-label={`${digits.length} of 4 digits entered`}
          >
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < digits.length;
              return (
                <span
                  key={idx}
                  className={`w-3.5 h-3.5 rounded-full border-2 transition-colors duration-150 ${
                    isError
                      ? 'bg-[#EF4444] border-[#EF4444]'
                      : filled
                        ? 'bg-[#3B82F6] border-[#3B82F6]'
                        : 'bg-transparent border-slate-300 dark:border-slate-600'
                  }`}
                />
              );
            })}
          </div>

          {/* Reserved-height Error Feedback */}
          <p
            role="alert"
            className={`mt-3 min-h-[18px] text-xs font-medium text-center ${
              showStatusError
                ? isError
                  ? 'text-[#EF4444]'
                  : 'text-amber-600 dark:text-amber-400'
                : 'text-transparent'
            }`}
          >
            {statusText}
          </p>

          {/* 0-9 Numeric Keypad (min-height >= 54px per button) */}
          <div className="mt-4 w-full grid grid-cols-3 gap-3">
            {KEYPAD_KEYS.map((key, idx) => {
              if (key === '') {
                return <div key={`spacer-${idx}`} className="min-h-[54px]" aria-hidden="true" />;
              }
              if (key === 'backspace') {
                return (
                  <button
                    key="backspace"
                    type="button"
                    onClick={handleBackspace}
                    aria-label="Delete last digit"
                    className="min-h-[54px] rounded-2xl bg-slate-200/70 dark:bg-[#1A1D24] hover:bg-slate-200 dark:hover:bg-[#222630] active:scale-95 border border-slate-200 dark:border-[#262A34] flex items-center justify-center text-slate-700 dark:text-slate-200 transition-all cursor-pointer"
                  >
                    <Delete className="w-5 h-5" />
                  </button>
                );
              }
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleDigitPress(key)}
                  className="min-h-[54px] rounded-2xl bg-white dark:bg-[#1A1D24] hover:bg-slate-100 dark:hover:bg-[#222630] active:scale-95 border border-slate-200 dark:border-[#262A34] text-xl font-semibold font-mono-num text-slate-900 dark:text-white transition-all cursor-pointer"
                >
                  {key}
                </button>
              );
            })}
          </div>

          {/* Re-trigger Fingerprint Unlock Button */}
          {canUseBiometric && (
            <button
              type="button"
              onClick={() => void triggerBiometricUnlock()}
              disabled={biometricPrompting}
              className="mt-4 w-full min-h-[44px] px-4 py-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/18 disabled:opacity-60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Fingerprint className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {biometricPrompting ? 'Waiting for Fingerprint...' : 'Tap to Unlock with Fingerprint'}
              </span>
            </button>
          )}

          {/* Subtle Forgot PIN Recovery Link */}
          <button
            type="button"
            onClick={() => setShowForgotConfirm(true)}
            className="mt-3 min-h-[44px] px-4 rounded-xl text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            Forgot PIN?
          </button>
        </div>
      )}
    </div>
  );
}
