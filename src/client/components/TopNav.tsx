import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { UserRole } from '../../shared/types';
import { copy, type Lang } from '../i18n';
import { BrandLogo } from './BrandLogo';

export type AppView = 'home' | 'customer' | 'partner' | 'admin' | 'track';

interface TopNavProps {
  currentView: AppView;
  onNavigate: (view: AppView, anchorId?: string) => void;
  onStartBooking: () => void;
  role: UserRole | null;
  officialLogoUrl?: string;
  lang: Lang;
}

export const TopNav: React.FC<TopNavProps> = ({
  currentView,
  onNavigate,
  onStartBooking,
  role,
  lang,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = copy[lang];

  const handleLink = (view: AppView, anchor?: string) => {
    setMobileOpen(false);
    onNavigate(view, anchor);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-8">
        {/* Zone 1: Original FabGuard Logo Lockup + 2.0 identifier (aspect ratio preserved) */}
        <button
          type="button"
          onClick={() => handleLink('home')}
          aria-label="FABGUARD 2.0 Home"
          className="flex items-center shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3B85F4] cursor-pointer rounded"
        >
          <BrandLogo heightClass="h-8 sm:h-10" />
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => handleLink('home', 'services-section')}
            className="hover:text-[#3E6DB3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.navServices}
          </button>
          <button
            type="button"
            onClick={() => handleLink('home', 'family-care-section')}
            className="hover:text-[#3E6DB3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.navFamily}
          </button>
          <button
            type="button"
            onClick={() => handleLink('track')}
            className={`hover:text-[#3E6DB3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'track' ? 'text-[#13315C] underline font-semibold' : ''
            }`}
          >
            {t.navTrack}
          </button>
          <button
            type="button"
            onClick={() => handleLink('partner')}
            className={`hover:text-[#3E6DB3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'partner' ? 'text-[#13315C] underline font-semibold' : ''
            }`}
          >
            {t.navPartners}
          </button>
          <button
            type="button"
            onClick={() => handleLink('admin')}
            className={`hover:text-[#3E6DB3] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              currentView === 'admin' ? 'text-[#13315C] underline font-semibold' : ''
            }`}
          >
            {t.navAdmin}
          </button>
        </nav>

        {/* Zone 3: 1 primary CTA + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (role === 'CUSTOMER') {
                handleLink('customer');
              } else {
                onStartBooking();
              }
            }}
            className="px-4 py-2.5 min-h-[40px] text-sm font-semibold fg-btn-primary rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B85F4]"
          >
            {role === 'CUSTOMER' ? t.primaryCtaDashboard : t.primaryCtaBook}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#13315C] hover:bg-[#EDF9F8] rounded-lg cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          <button
            type="button"
            onClick={() => handleLink('home', 'services-section')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#13315C] hover:bg-[#EDF9F8] rounded-lg"
          >
            {t.navServices}
          </button>
          <button
            type="button"
            onClick={() => handleLink('home', 'family-care-section')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#13315C] hover:bg-[#EDF9F8] rounded-lg"
          >
            {t.navFamily}
          </button>
          <button
            type="button"
            onClick={() => handleLink('track')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#13315C] hover:bg-[#EDF9F8] rounded-lg"
          >
            {t.navTrack}
          </button>
          <button
            type="button"
            onClick={() => handleLink('customer')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#13315C] hover:bg-[#EDF9F8] rounded-lg"
          >
            Customer Portal
          </button>
          <button
            type="button"
            onClick={() => handleLink('partner')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#13315C] hover:bg-[#EDF9F8] rounded-lg"
          >
            {t.navPartners}
          </button>
          <button
            type="button"
            onClick={() => handleLink('admin')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#13315C] hover:bg-[#EDF9F8] rounded-lg"
          >
            {t.navAdmin}
          </button>
        </div>
      )}
    </header>
  );
};
