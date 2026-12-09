import React from 'react';
import { FABGUARD_BRAND } from '../brand';

interface BrandLogoProps {
  heightClass?: string;
  className?: string;
  showVersion?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  heightClass = 'h-9',
  className = '',
  showVersion = true,
}) => {
  return (
    <span className={`inline-flex items-center gap-2 shrink-0 select-none ${className}`}>
      <img
        src={FABGUARD_BRAND.logoSrc}
        alt={FABGUARD_BRAND.name}
        width={FABGUARD_BRAND.logoWidth}
        height={FABGUARD_BRAND.logoHeight}
        referrerPolicy="no-referrer"
        className={`${heightClass} w-auto object-contain shrink-0`}
      />
      {showVersion && (
        <span
          className="border-l border-slate-200 pl-2 text-sm sm:text-base font-extrabold tracking-tight text-[#13315C] font-mono-tabular leading-none shrink-0"
          aria-label="Version 2.0"
        >
          2.0
        </span>
      )}
    </span>
  );
};
