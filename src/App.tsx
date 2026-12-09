/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { api, setAuthToken, type CatalogResponse } from './client/api';
import type { Lang } from './client/i18n';
import { TopNav, type AppView } from './client/components/TopNav';
import { HomePage } from './client/components/HomePage';
import { PublicTrackPage } from './client/components/PublicTrackPage';
import { BookingModal } from './client/components/BookingModal';
import { CustomerPortal } from './client/components/CustomerPortal';
import { PartnerPortal } from './client/components/PartnerPortal';
import { AdminConsole } from './client/components/AdminConsole';
import { SupportAndAiDock } from './client/components/SupportAndAiDock';
import type { CustomerProfile, FamilyRecipient, PartnerProfile, UserRole } from './shared/types';

export default function App() {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  const [view, setView] = useState<AppView>('home');
  const [lang, setLang] = useState<Lang>('en');
  const [selectedLocalityId, setSelectedLocalityId] = useState('LOC-BANER');

  const [role, setRole] = useState<UserRole | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [familyRecipients, setFamilyRecipients] = useState<FamilyRecipient[]>([]);
  const [customerAppliances, setCustomerAppliances] = useState<any[]>([]);
  const [partnerProfile, setPartnerProfile] = useState<PartnerProfile | null>(null);
  const [isAdminAuthed, setIsAdminAuthed] = useState(false);

  const [requestedCustomerTab, setRequestedCustomerTab] = useState<'active' | 'appliances' | 'support' | undefined>(
    undefined,
  );
  const [requestedCustomerTabSeq, setRequestedCustomerTabSeq] = useState(0);
  const [requestedPartnerCategoryId, setRequestedPartnerCategoryId] = useState<string | undefined>(undefined);
  const [requestedPartnerCategorySeq, setRequestedPartnerCategorySeq] = useState(0);

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingPreset, setBookingPreset] = useState<{
    localityId?: string;
    categoryId?: string;
    serviceId?: string;
    familyMode?: boolean;
    applianceId?: string;
  }>({});
  const [customerRefreshSignal, setCustomerRefreshSignal] = useState(0);

  const fetchCatalog = async () => {
    setCatalogError('');
    try {
      const data = await api.getCatalog();
      setCatalog(data);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to connect to FABGUARD server.');
    } finally {
      setLoadingCatalog(false);
    }
  };

  useEffect(() => {
    fetchCatalog();
  }, []);

  // Load saved family recipients and customer appliances when customer logs in
  useEffect(() => {
    if (role === 'CUSTOMER' && customerProfile) {
      api
        .getCustomerDashboard()
        .then((d) => {
          setFamilyRecipients(d.familyRecipients || []);
          setCustomerAppliances(d.appliances || []);
        })
        .catch(() => {});
    } else {
      setFamilyRecipients([]);
      setCustomerAppliances([]);
    }
  }, [role, customerProfile?.id, customerRefreshSignal]);

  const handleNavigate = (
    nextView: AppView,
    anchorId?: string,
    customerTab?: 'active' | 'appliances' | 'support',
    partnerCategoryId?: string,
  ) => {
    if (nextView === 'customer' && customerTab) {
      setRequestedCustomerTab(customerTab);
      setRequestedCustomerTabSeq((n) => n + 1);
    }
    if (nextView === 'partner' && partnerCategoryId) {
      setRequestedPartnerCategoryId(partnerCategoryId);
      setRequestedPartnerCategorySeq((n) => n + 1);
    }
    setView(nextView);
    if (nextView === 'home' && anchorId) {
      setTimeout(() => {
        document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStartBooking = (preset?: {
    localityId?: string;
    categoryId?: string;
    serviceId?: string;
    familyMode?: boolean;
    applianceId?: string;
  }) => {
    setBookingPreset({
      localityId: preset?.localityId || selectedLocalityId,
      categoryId: preset?.categoryId,
      serviceId: preset?.serviceId,
      familyMode: preset?.familyMode,
      applianceId: preset?.applianceId,
    });
    setBookingModalOpen(true);
  };

  const handleCustomerAuthenticated = (token: string, profile: CustomerProfile) => {
    if (token) {
      setAuthToken(token);
    }
    setRole('CUSTOMER');
    setCustomerProfile(profile);
    setPartnerProfile(null);
    setIsAdminAuthed(false);
  };

  const handlePartnerAuthenticated = (token: string, profile: PartnerProfile) => {
    setAuthToken(token);
    setRole('PARTNER');
    setPartnerProfile(profile);
    setCustomerProfile(null);
    setIsAdminAuthed(false);
  };

  const handleAdminAuthenticated = (token: string) => {
    setAuthToken(token);
    setRole('ADMIN');
    setIsAdminAuthed(true);
    setCustomerProfile(null);
    setPartnerProfile(null);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setRole(null);
    setCustomerProfile(null);
    setPartnerProfile(null);
    setIsAdminAuthed(false);
    setFamilyRecipients([]);
    setCustomerAppliances([]);
  };

  if (loadingCatalog) {
    return (
      <div className="min-h-screen bg-[#F7FAFC] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full space-y-3">
          <div className="h-6 w-36 bg-[#EDF9F8] rounded animate-pulse" />
          <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-2/3 bg-slate-100 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (!catalog) {
    return (
      <div className="min-h-screen bg-[#F7FAFC] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full space-y-4 text-center flex flex-col items-center">
          <img
            src="/assets/aistudio/image_b4809411.png"
            alt="FabGuard"
            width={181}
            height={46}
            referrerPolicy="no-referrer"
            className="h-9 w-auto object-contain"
          />
          <h1 className="text-xl font-bold text-[#13315C]">FabGuard Service Unavailable</h1>
          <p className="text-sm text-slate-600">{catalogError || 'Unable to load service catalogue.'}</p>
          <button
            type="button"
            onClick={fetchCatalog}
            className="px-5 py-2.5 fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7FAFC] text-[#13315C]">
      <TopNav
        currentView={view}
        onNavigate={handleNavigate}
        onStartBooking={() => handleStartBooking()}
        role={role}
        officialLogoUrl={catalog.settings.officialLogoUrl}
        lang={lang}
      />

      {view === 'home' && (
        <HomePage
          catalog={catalog}
          selectedLocalityId={selectedLocalityId}
          onSelectLocalityId={setSelectedLocalityId}
          onStartBooking={handleStartBooking}
          onNavigate={handleNavigate}
          lang={lang}
          onChangeLang={setLang}
        />
      )}

      {view === 'track' && (
        <PublicTrackPage onStartBooking={() => handleStartBooking()} />
      )}

      {view === 'customer' && (
        <CustomerPortal
          catalog={catalog}
          customerProfile={customerProfile}
          onAuthenticated={handleCustomerAuthenticated}
          onLogout={handleLogout}
          onStartBooking={handleStartBooking}
          refreshSignal={customerRefreshSignal}
          requestedTab={requestedCustomerTab}
          requestedTabSeq={requestedCustomerTabSeq}
        />
      )}

      {view === 'partner' && (
        <PartnerPortal
          catalog={catalog}
          partnerProfile={partnerProfile}
          onAuthenticated={handlePartnerAuthenticated}
          onLogout={handleLogout}
          initialCategoryId={requestedPartnerCategoryId}
          initialCategorySeq={requestedPartnerCategorySeq}
        />
      )}

      {view === 'admin' && (
        <AdminConsole
          isAdminAuthed={isAdminAuthed}
          onAdminAuthenticated={handleAdminAuthenticated}
          onLogout={handleLogout}
          onCatalogChanged={fetchCatalog}
        />
      )}

      <SupportAndAiDock
        catalog={catalog}
        isCustomerSignedIn={role === 'CUSTOMER'}
        hidden={bookingModalOpen}
        onOpenInAppSupport={() => handleNavigate('customer', undefined, 'support')}
      />

      {bookingModalOpen && (
        <BookingModal
          isOpen={bookingModalOpen}
          onClose={() => {
            setBookingModalOpen(false);
            if (role === 'CUSTOMER') {
              setView('customer');
            }
          }}
          catalog={catalog}
          customerProfile={customerProfile}
          familyRecipients={familyRecipients}
          customerAppliances={customerAppliances}
          initialLocalityId={bookingPreset.localityId}
          initialCategoryId={bookingPreset.categoryId}
          initialServiceId={bookingPreset.serviceId}
          initialFamilyMode={bookingPreset.familyMode}
          initialApplianceId={bookingPreset.applianceId}
          onCustomerAuthenticated={handleCustomerAuthenticated}
          onBookingCreated={() => setCustomerRefreshSignal((n) => n + 1)}
        />
      )}
    </div>
  );
}
