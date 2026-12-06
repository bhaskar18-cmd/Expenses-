import { useEffect, useRef } from 'react';
import { acquireBodyScrollLock } from '../utils/scrollLock';

interface BirthdayCelebrationProps {
  name: string;
  isBirthdayMode: boolean;
  isOverlayOpen: boolean;
  onOpenOverlay: () => void;
  onCloseOverlay: () => void;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rotation: number;
  vr: number;
  alpha: number;
}

interface Balloon {
  x: number;
  y: number;
  vy: number;
  radiusX: number;
  radiusY: number;
  color: string;
  swayOffset: number;
  swaySpeed: number;
}

interface Sparkle {
  x: number;
  y: number;
  vy: number;
  size: number;
  phase: number;
  color: string;
}

const CELEBRATION_COLORS = [
  '#F59E0B',
  '#EF4444',
  '#10B981',
  '#3B82F6',
  '#EC4899',
  '#8B5CF6',
  '#FBBF24',
];

export function BirthdayCelebration({
  name,
  isBirthdayMode,
  isOverlayOpen,
  onOpenOverlay,
  onCloseOverlay,
}: BirthdayCelebrationProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const displayName = name.trim() || 'Friend';

  // Handle Escape key to close overlay
  useEffect(() => {
    if (!isOverlayOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseOverlay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOverlayOpen, onCloseOverlay]);

  useEffect(() => {
    if (!isOverlayOpen) return;
    return acquireBodyScrollLock();
  }, [isOverlayOpen]);

  // Lightweight high-FPS HTML5 Canvas confetti, balloons, and sparkles
  useEffect(() => {
    if (!isOverlayOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const confetti: ConfettiPiece[] = [];
    const spawnBurst = (originX: number, originY: number, count: number, spreadAngle: number, baseAngle: number) => {
      for (let i = 0; i < count; i += 1) {
        const angle = baseAngle + (Math.random() - 0.5) * spreadAngle;
        const speed = 4 + Math.random() * 8.5;
        confetti.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          w: 6 + Math.random() * 6,
          h: 4 + Math.random() * 5,
          color: CELEBRATION_COLORS[i % CELEBRATION_COLORS.length],
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.18,
          alpha: 1,
        });
      }
    };

    // Initial celebratory bursts from left, right, and upper-center
    spawnBurst(width * 0.15, height * 0.82, 42, 1.1, -Math.PI * 0.35);
    spawnBurst(width * 0.85, height * 0.82, 42, 1.1, -Math.PI * 0.65);
    spawnBurst(width * 0.5, height * 0.28, 36, Math.PI * 2, 0);

    const balloons: Balloon[] = Array.from({ length: 12 }, (_, i) => ({
      x: (width * (i + 0.5)) / 12 + (Math.random() - 0.5) * 30,
      y: height + 40 + Math.random() * (height * 0.6),
      vy: 1.1 + Math.random() * 1.1,
      radiusX: 16 + Math.random() * 7,
      radiusY: 20 + Math.random() * 8,
      color: CELEBRATION_COLORS[i % CELEBRATION_COLORS.length],
      swayOffset: Math.random() * Math.PI * 2,
      swaySpeed: 0.015 + Math.random() * 0.015,
    }));

    const sparkles: Sparkle[] = Array.from({ length: 24 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: 0.4 + Math.random() * 0.7,
      size: 3 + Math.random() * 4,
      phase: Math.random() * Math.PI * 2,
      color: CELEBRATION_COLORS[(i + 2) % CELEBRATION_COLORS.length],
    }));

    let rafId = 0;
    let tick = 0;

    const drawFrame = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      // Periodic gentle celebratory bursts while overlay stays open
      if (!prefersReducedMotion && tick % 160 === 0 && confetti.length < 180) {
        spawnBurst(width * (0.2 + Math.random() * 0.6), height * 0.3, 28, Math.PI * 2, 0);
      }

      // Draw rising balloons
      for (const b of balloons) {
        if (!prefersReducedMotion) {
          b.y -= b.vy;
          b.swayOffset += b.swaySpeed;
          if (b.y < -80) {
            b.y = height + 70;
            b.x = Math.random() * width;
          }
        } else if (b.y > height * 0.75) {
          b.y = height * (0.18 + Math.random() * 0.6);
        }

        const bx = b.x + Math.sin(b.swayOffset) * 14;
        const by = b.y;

        ctx.save();
        ctx.globalAlpha = 0.82;
        // Balloon string
        ctx.beginPath();
        ctx.moveTo(bx, by + b.radiusY);
        ctx.quadraticCurveTo(bx - 6, by + b.radiusY + 18, bx + 4, by + b.radiusY + 34);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Balloon body
        ctx.beginPath();
        ctx.ellipse(bx, by, b.radiusX, b.radiusY, 0, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.fill();

        // Soft highlight on balloon
        ctx.beginPath();
        ctx.ellipse(bx - b.radiusX * 0.3, by - b.radiusY * 0.3, b.radiusX * 0.22, b.radiusY * 0.3, -0.3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fill();
        ctx.restore();
      }

      // Draw twinkling sparkles
      for (const s of sparkles) {
        if (!prefersReducedMotion) {
          s.y -= s.vy;
          s.phase += 0.07;
          if (s.y < -20) {
            s.y = height + 20;
            s.x = Math.random() * width;
          }
        }
        const alpha = 0.35 + 0.55 * Math.abs(Math.sin(s.phase));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.translate(s.x, s.y);
        ctx.beginPath();
        ctx.moveTo(0, -s.size);
        ctx.lineTo(s.size * 0.3, -s.size * 0.3);
        ctx.lineTo(s.size, 0);
        ctx.lineTo(s.size * 0.3, s.size * 0.3);
        ctx.lineTo(0, s.size);
        ctx.lineTo(-s.size * 0.3, s.size * 0.3);
        ctx.lineTo(-s.size, 0);
        ctx.lineTo(-s.size * 0.3, -s.size * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Draw confetti pieces
      for (let i = confetti.length - 1; i >= 0; i -= 1) {
        const p = confetti[i];
        if (!prefersReducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.14; // gravity
          p.vx *= 0.99; // air drag
          p.rotation += p.vr;
          if (p.y > height + 30) {
            confetti.splice(i, 1);
            continue;
          }
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isOverlayOpen]);

  if (!isBirthdayMode) return null;

  return (
    <>
      {/* Bottom-Corner Floating Pop-Up (never overlaps bottom tabs or + Add Expense) */}
      {!isOverlayOpen && (
        <button
          type="button"
          onClick={onOpenOverlay}
          aria-label="Open birthday celebration"
          className="fixed left-4 bottom-[calc(84px+var(--safe-bottom))] lg:bottom-6 z-30 min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-rose-500 to-pink-500 text-white text-xs font-semibold shadow-lg animate-birthday-float hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer max-w-[calc(100vw-2rem)] text-left"
        >
          <span className="block truncate">🎁 It&apos;s Your Birthday! Tap to Celebrate ✨</span>
        </button>
      )}

      {/* Full-Screen Celebration Animation Overlay */}
      {isOverlayOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="birthday-overlay-title"
          onClick={onCloseOverlay}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
        >
          <canvas
            ref={canvasRef}
            className="fixed inset-0 pointer-events-none"
            aria-hidden="true"
          />

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md max-h-[85dvh] overflow-y-auto overscroll-contain scroll-pan-y rounded-3xl bg-white dark:bg-[#1A1D24] border border-amber-500/40 shadow-2xl p-6 sm:p-7 text-center space-y-4"
          >
            <div className="text-4xl leading-none select-none" aria-hidden="true">
              🎂
            </div>

            <div className="space-y-2">
              <h2
                id="birthday-overlay-title"
                className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-display"
              >
                🎉 Happy Birthday, {displayName}! 🎂
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Wishing you a joyful year ahead filled with happiness, good health, and great milestones!
              </p>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onCloseOverlay}
                className="w-full min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:brightness-110 text-sm font-semibold text-white transition-all cursor-pointer"
              >
                Thank You / Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
