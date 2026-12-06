import { Delete, Lock, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { acquireBodyScrollLock } from '../utils/scrollLock';

export type PinModalMode = 'enable' | 'change' | 'disable';

interface PinSetupModalProps {
  isOpen: boolean;
  mode: PinModalMode;
  currentPin: string | null;
  onClose: () => void;
  onEnablePin: (newPin: string) => void;
  onDisablePin: () => void;
}

type PinStep = 'verify' | 'enter' | 'confirm';

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'backspace'] as const;

export function PinSetupModal({
  isOpen,
  mode,
  currentPin,
  onClose,
  onEnablePin,
  onDisablePin,
}: PinSetupModalProps) {
  const [step, setStep] = useState<PinStep>('enter');
  const [digits, setDigits] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isError, setIsError] = useState(false);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDigits('');
    setFirstPin('');
    setErrorMsg('');
    setIsError(false);
    setStep(mode === 'enable' ? 'enter' : 'verify');
  }, [isOpen, mode]);

  useEffect(() => {
    if (!isOpen) return;
    return acquireBodyScrollLock();
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const triggerStepError = useCallback((message: string) => {
    setErrorMsg(message);
    setIsError(true);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setDigits('');
      setIsError(false);
    }, 500);
  }, []);

  const handleDigitPress = useCallback(
    (digit: string) => {
      if (isError || digits.length >= 4) return;
      const next = `${digits}${digit}`;
      setDigits(next);
      if (errorMsg) setErrorMsg('');

      if (next.length < 4) return;

      if (step === 'verify') {
        if (next === currentPin) {
          if (mode === 'disable') {
            onDisablePin();
            onClose();
          } else {
            setDigits('');
            setStep('enter');
          }
        } else {
          triggerStepError('Incorrect current PIN. Try again.');
        }
        return;
      }

      if (step === 'enter') {
        setFirstPin(next);
        setDigits('');
        setStep('confirm');
        return;
      }

      if (step === 'confirm') {
        if (next === firstPin) {
          onEnablePin(next);
          onClose();
        } else {
          triggerStepError('PINs did not match. Try again.');
        }
      }
    },
    [
      currentPin,
      digits,
      errorMsg,
      firstPin,
      isError,
      mode,
      onClose,
      onDisablePin,
      onEnablePin,
      step,
      triggerStepError,
    ],
  );

  const handleBackspace = useCallback(() => {
    if (isError) return;
    setDigits((prev) => prev.slice(0, -1));
  }, [isError]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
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
  }, [handleBackspace, handleDigitPress, isOpen, onClose]);

  if (!isOpen) return null;

  const heading =
    step === 'verify'
      ? 'Enter Current PIN'
      : step === 'enter'
        ? mode === 'change'
          ? 'Enter New 4-Digit PIN'
          : 'Create 4-Digit PIN'
        : mode === 'change'
          ? 'Confirm New PIN'
          : 'Confirm 4-Digit PIN';

  const subtitle =
    step === 'verify'
      ? mode === 'disable'
        ? 'Verify your current PIN to turn off App PIN Lock.'
        : 'Verify your current PIN before choosing a new one.'
      : step === 'enter'
        ? 'Choose a 4-digit numeric PIN to lock RupeePulse.'
        : 'Re-enter your 4-digit PIN to confirm.';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-setup-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-sm bg-white dark:bg-[#1A1D24] border-t sm:border border-slate-200 dark:border-[#262A34] rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[85dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="px-5 pt-2 sm:pt-4 pb-3 border-b border-slate-100 dark:border-[#262A34] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#3B82F6]" aria-hidden="true" />
            <h2
              id="pin-setup-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {heading}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PIN modal"
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#222630] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 pb-safe flex flex-col items-center select-none overflow-y-auto overscroll-contain scroll-pan-y flex-1">
          <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
            {subtitle}
          </p>

          {/* 4 Visual PIN Dots */}
          <div
            className={`mt-5 flex items-center justify-center gap-4 ${
              isError ? 'animate-pin-shake' : ''
            }`}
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

          <p
            role="alert"
            className={`mt-2.5 min-h-[18px] text-xs font-medium ${
              errorMsg ? 'text-[#EF4444]' : 'text-transparent'
            }`}
          >
            {errorMsg || 'Placeholder'}
          </p>

          {/* 0-9 Numeric Keypad */}
          <div className="mt-3 w-full grid grid-cols-3 gap-2.5">
            {KEYPAD_KEYS.map((key, idx) => {
              if (key === '') {
                return <div key={`spacer-${idx}`} className="min-h-[52px]" aria-hidden="true" />;
              }
              if (key === 'backspace') {
                return (
                  <button
                    key="backspace"
                    type="button"
                    onClick={handleBackspace}
                    aria-label="Delete last digit"
                    className="min-h-[52px] rounded-xl bg-slate-100 dark:bg-[#111318] hover:bg-slate-200 dark:hover:bg-[#222630] active:scale-95 border border-slate-200 dark:border-[#262A34] flex items-center justify-center text-slate-700 dark:text-slate-200 transition-all cursor-pointer"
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
                  className="min-h-[52px] rounded-xl bg-slate-50 dark:bg-[#111318] hover:bg-slate-100 dark:hover:bg-[#222630] active:scale-95 border border-slate-200 dark:border-[#262A34] text-lg font-semibold font-mono-num text-slate-900 dark:text-white transition-all cursor-pointer"
                >
                  {key}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
