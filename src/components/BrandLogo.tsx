interface BrandLogoProps {
  size?: number;
  className?: string;
  alt?: string;
}

export function BrandLogo({
  size = 72,
  className = '',
  alt = 'RupeePulse logo',
}: BrandLogoProps) {
  const radiusClass = size >= 64 ? 'rounded-2xl' : 'rounded-lg';

  return (
    <div
      style={{ width: `${size}px`, height: `${size}px` }}
      className={`relative shrink-0 overflow-hidden bg-[#0D131D] ring-1 ring-emerald-400/25 shadow-[0_8px_24px_-4px_rgba(16,185,129,0.35),0_0_16px_rgba(6,182,212,0.2)] ${radiusClass} ${className}`}
    >
      <img
        src="/assets/logo.png"
        alt={alt}
        width={size}
        height={size}
        draggable={false}
        className="w-full h-full object-cover scale-[1.76] select-none pointer-events-none"
      />
    </div>
  );
}
