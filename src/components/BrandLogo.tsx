interface BrandLogoProps {
  isDark?: boolean;
  variant?: 'full' | 'icon';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function BrandLogo({
  isDark = false,
  variant = 'full',
  size = 'md',
  className = '',
}: BrandLogoProps) {
  if (variant === 'icon') {
    const iconSizes = {
      sm: 'h-7 w-7',
      md: 'h-9 w-9',
      lg: 'h-14 w-14',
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
    sm: 'h-7 sm:h-8 w-auto',
    md: 'h-9 sm:h-10 w-auto',
    lg: 'h-16 sm:h-20 md:h-24 w-auto',
  };

  const logoSrc = isDark
    ? '/assets/brand/searlok-logo-dark.png'
    : '/assets/brand/searlok-logo-light.png';

  return (
    <img
      src={logoSrc}
      alt="SearLok"
      className={`${fullHeights[size]} object-contain select-none ${className}`}
      draggable={false}
    />
  );
}
