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
      sm: 'h-7 w-7',
      md: 'h-9 w-9',
      lg: 'h-12 w-12',
    };
    return (
      <img
        src="/assets/brand/searlok-icon.png"
        alt="SearLok"
        className={`${iconSizes[size]} object-contain select-none ${className}`}
        draggable={false}
      />
    );
  }

  const fullHeights = {
    sm: 'h-7 w-auto',
    md: 'h-9 w-auto',
    lg: 'h-14 sm:h-16 md:h-[72px] w-auto',
  };

  return (
    <img
      src={isDark ? '/assets/brand/searlok-logo-dark.png' : '/assets/brand/searlok-logo-light.png'}
      alt="SearLok"
      className={`${fullHeights[size]} object-contain select-none ${className}`}
      draggable={false}
    />
  );
}
