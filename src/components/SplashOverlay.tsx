import { useEffect, useRef, useState } from 'react';
import { BrandLogo } from './BrandLogo';

interface SplashOverlayProps {
  onComplete: () => void;
}

export function SplashOverlay({ onComplete }: SplashOverlayProps) {
  const [fadingOut, setFadingOut] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const holdMs = prefersReducedMotion ? 150 : 650;
    const fadeMs = prefersReducedMotion ? 100 : 450;

    let fadeTimer = 0;
    let unmountTimer = 0;

    const rafId = window.requestAnimationFrame(() => {
      fadeTimer = window.setTimeout(() => {
        setFadingOut(true);
        unmountTimer = window.setTimeout(() => {
          onCompleteRef.current();
        }, fadeMs);
      }, holdMs);
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (fadeTimer) window.clearTimeout(fadeTimer);
      if (unmountTimer) window.clearTimeout(unmountTimer);
    };
  }, []);

  return (
    <div
      aria-hidden={fadingOut}
      className={`fixed inset-0 z-[60] bg-[#090D16] flex flex-col items-center justify-center p-6 transition-opacity duration-500 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute -inset-4 rounded-3xl bg-emerald-500/15 blur-2xl"
          />
          <BrandLogo
            size={112}
            className="relative rounded-3xl shadow-[0_14px_38px_-6px_rgba(16,185,129,0.45),0_0_24px_rgba(6,182,212,0.28)]"
          />
        </div>

        <div className="space-y-1">
          <p className="text-xl font-bold tracking-tight text-white font-display">
            Rupee<span className="text-[#10B981]">Pulse</span>
          </p>
          <p className="text-xs text-slate-400">
            Personal Balance &amp; Daily Expense Tracker
          </p>
        </div>
      </div>
    </div>
  );
}
