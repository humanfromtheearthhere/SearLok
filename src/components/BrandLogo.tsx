interface BrandLogoProps {
  isDark: boolean;
  variant?: 'full' | 'icon';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function BrandLogo({
  isDark,
  variant = 'full',
  size = 'md',
  className = '',
}: BrandLogoProps) {
  if (variant === 'icon') {
    const iconSizes = {
      sm: 'h-8 w-8',
      md: 'h-10 w-10',
      lg: 'h-14 w-14',
    };
    return (
      <img
        src="/assets/brand/searlok-icon.png"
        alt="SearLok"
        className={`${iconSizes[size]} object-contain select-none bg-white/90 rounded-lg p-1 shadow-xs ${className}`}
        draggable={false}
      />
    );
  }

  const fullHeights = {
    sm: 'h-8 sm:h-9 w-auto',
    md: 'h-10 sm:h-11 w-auto',
    lg: 'h-16 sm:h-20 md:h-24 w-auto',
  };

  return (
    <img
      src="/assets/brand/searlok-logo-light.png"
      alt="SearLok"
      className={`${fullHeights[size]} object-contain select-none bg-white/95 dark:bg-zinc-900/95 rounded-xl px-2.5 py-1.5 shadow-sm border border-zinc-200/60 dark:border-zinc-800/60 ${className}`}
      draggable={false}
    />
  );
}
