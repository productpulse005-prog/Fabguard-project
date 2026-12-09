import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  FileCheck2,
  IndianRupee,
  LogOut,
  MessageCircle,
  Plus,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { api, type CatalogResponse } from '../api';
import {
  PARTNER_ONBOARDING_STAGES,
  type ApplianceCondition,
  type BookingStatus,
  type PartnerProfile,
} from '../../shared/types';
import { BrandLogo } from './BrandLogo';

interface PartnerPortalProps {
  catalog: CatalogResponse;
  partnerProfile: PartnerProfile | null;
  onAuthenticated: (token: string, profile: PartnerProfile) => void;
  onLogout: () => void;
  initialCategoryId?: string;
  initialCategorySeq?: number;
}

type PartnerTab = 'overview' | 'jobs' | 'earnings' | 'referrals' | 'support';

export const PartnerPortal: React.FC<PartnerPortalProps> = ({
  catalog,
  partnerProfile,
  onAuthenticated,
  onLogout,
  initialCategoryId,
  initialCategorySeq = 0,
}) => {
  const [authView, setAuthView] = useState<'login' | 'register'>(() =>
    initialCategoryId ? 'register' : 'login',
  );
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Partner registration fields
  const [partnerType, setPartnerType] = useState<'Individual' | 'Agency'>('Individual');
  const [businessOrFullName, setBusinessOrFullName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    initialCategoryId ? [initialCategoryId] : ['CAT-ELEC'],
  );
  const [experienceYears, setExperienceYears] = useState(4);
  const [skillsText, setSkillsText] = useState('');
  const [selectedLocalities, setSelectedLocalities] = useState<string[]>(['LOC-BANER']);
  const [serviceRadiusKm, setServiceRadiusKm] = useState(5);
  const [languagesText, setLanguagesText] = useState('Marathi, Hindi, English');
  const [availabilityWindow, setAvailabilityWindow] = useState('09:00 AM – 07:00 PM');
  const [idDocType, setIdDocType] = useState('Aadhaar / Govt ID');
  const [idDocLast4, setIdDocLast4] = useState('');
  const [idFileName, setIdFileName] = useState('aadhaar_verification.pdf');
  const [vendorReferralCode, setVendorReferralCode] = useState('');

  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  // Dashboard state
  const [tab, setTab] = useState<PartnerTab>('overview');
  const [dash, setDash] = useState<any | null>(null);
  const [dashError, setDashError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  // Quotation builder
  const [quoteBookingId, setQuoteBookingId] = useState<string | null>(null);
  const [quoteLabourLabel, setQuoteLabourLabel] = useState('Inspection & Repair Labour');
  const [quoteLabourAmt, setQuoteLabourAmt] = useState(350);
  const [quotePartLabel, setQuotePartLabel] = useState('');
  const [quotePartAmt, setQuotePartAmt] = useState(0);
  const [quoteNotes, setQuoteNotes] = useState('');

  // Appliance health record builder
  const [healthBookingId, setHealthBookingId] = useState<string | null>(null);
  const [aplType, setAplType] = useState('');
  const [aplBrand, setAplBrand] = useState('');
  const [aplModel, setAplModel] = useState('');
  const [aplAge, setAplAge] = useState(3);
  const [aplDiagnosis, setAplDiagnosis] = useState('');
  const [aplRepair, setAplRepair] = useState('');
  const [aplParts, setAplParts] = useState('');
  const [aplObs, setAplObs] = useState('');
  const [aplRecommendations, setAplRecommendations] = useState('');
  const [aplCond, setAplCond] = useState<ApplianceCondition>('Good');

  // Vendor referral
  const [refName, setRefName] = useState('');
  const [refPhone, setRefPhone] = useState('');

  const loadDashboard = async () => {
    if (!partnerProfile) return;
    setDashError('');
    try {
      const data = await api.getPartnerDashboard();
      setDash(data);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to load partner dashboard.');
    }
  };

  useEffect(() => {
    if (initialCategoryId && initialCategorySeq > 0) {
      setAuthView('register');
      setSelectedCategories([initialCategoryId]);
    }
  }, [initialCategoryId, initialCategorySeq]);

  useEffect(() => {
    if (partnerProfile) {
      loadDashboard();
    } else {
      setDash(null);
    }
  }, [partnerProfile?.id]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const res = await api.login({ identifier, password, role: 'PARTNER' });
      onAuthenticated(res.token, res.profile as PartnerProfile);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Partner sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const toggleArrItem = (list: string[], val: string, setter: (next: string[]) => void) => {
    if (list.includes(val)) {
      if (list.length > 1) setter(list.filter((x) => x !== val));
    } else {
      setter([...list, val]);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = contactNumber.replace(/\D/g, '');
    if (!cleanEmail && !cleanPhone) {
      setAuthError('Please enter either a Gmail/email address or a 10-digit contact number.');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Please enter a valid Gmail or email address.');
      return;
    }
    if (cleanPhone && (cleanPhone.length !== 10 || !/^[6-9]/.test(cleanPhone))) {
      setAuthError('Please enter a valid 10-digit contact number.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.registerPartner({
        partnerType,
        businessOrFullName,
        contactNumber: cleanPhone || undefined,
        email: cleanEmail || undefined,
        password: regPassword,
        serviceCategories: selectedCategories,
        experienceYears,
        skillsText,
        operatingLocalityIds: selectedLocalities,
        serviceRadiusKm,
        languages: languagesText.split(',').map((s) => s.trim()).filter(Boolean),
        availabilityWindow,
        availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        idDocType,
        idDocLast4,
        idFileName,
        vendorReferralCode: vendorReferralCode.trim() || undefined,
      });
      onAuthenticated(res.token, res.partner);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Partner registration failed.');
    } finally {
      setLoading(false);
    }
  };

  if (!partnerProfile) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="h-1 w-full fg-brand-gradient" />
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="space-y-2">
                <BrandLogo heightClass="h-8" />
                <div>
                  <p className="text-xs font-semibold text-[#3E6DB3]">FabGuard Partner Portal</p>
                  <h1 className="text-2xl font-bold text-[#13315C]">
                    {authView === 'login'
                      ? 'Partner Sign In & Application Tracker'
                      : 'Register as a FabGuard Service Partner'}
                  </h1>
                </div>
              </div>
              <div className="inline-flex p-1 bg-[#EDF9F8] rounded-lg border border-[#C4EBE9]">
                <button
                  type="button"
                  onClick={() => {
                    setAuthView('login');
                    setAuthError('');
                  }}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    authView === 'login' ? 'bg-white text-[#13315C] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Partner Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthView('register');
                    setAuthError('');
                  }}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    authView === 'register' ? 'bg-white text-[#13315C] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  New Partner Registration
                </button>
              </div>
            </div>

          {authError && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{authError}</div>
          )}

          {authView === 'login' ? (
            <form onSubmit={handleLogin} className="max-w-lg space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Registered Gmail / Email or Mobile
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter your registered Gmail, email, or mobile"
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2.5 min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {loading ? 'Signing in...' : 'Sign In to Partner Portal'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-5">
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-slate-700">Partner Type:</span>
                <div className="inline-flex p-1 bg-[#EDF9F8] rounded-lg border border-[#C4EBE9]">
                  {(['Individual', 'Agency'] as const).map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setPartnerType(pt)}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                        partnerType === pt ? 'bg-white text-[#13315C] shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {pt === 'Individual' ? 'Individual Professional' : 'Service Agency'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {partnerType === 'Agency' ? 'Agency / Business Name' : 'Full Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={businessOrFullName}
                    onChange={(e) => setBusinessOrFullName(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Password (min 8 chars)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div className="sm:col-span-2 p-4 bg-[#EDF9F8]/60 border border-[#C4EBE9] rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#13315C]">
                      Contact Details — Enter Gmail / Email or Phone (any one required)
                    </p>
                    <span className="text-[11px] text-slate-600">You may enter either or both</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Gmail / Email</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@gmail.com"
                        className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Contact Number (10 digits)
                      </label>
                      <input
                        type="tel"
                        value={contactNumber}
                        onChange={(e) => setContactNumber(e.target.value)}
                        placeholder="98XXXXXXXX"
                        className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono-tabular"
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Experience (Years)</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(Number(e.target.value))}
                    className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Service Radius (km)</label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={serviceRadiusKm}
                    onChange={(e) => setServiceRadiusKm(Number(e.target.value))}
                    className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-tabular"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Specific Skills (comma-separated)
                  </label>
                  <input
                    type="text"
                    required
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    placeholder="e.g. MCB Fault Finding, Inverter Wiring, Ceiling Fan Fitting"
                    className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Languages Spoken</label>
                  <input
                    type="text"
                    value={languagesText}
                    onChange={(e) => setLanguagesText(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Availability Window</label>
                  <input
                    type="text"
                    value={availabilityWindow}
                    onChange={(e) => setAvailabilityWindow(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">Service Categories</p>
                <div className="flex flex-wrap gap-2">
                  {catalog.categories.map((c) => {
                    const active = selectedCategories.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleArrItem(selectedCategories, c.id, setSelectedCategories)}
                        className={`px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                          active ? 'bg-[#13315C] text-white border-[#13315C]' : 'bg-white text-slate-700 border-slate-300 hover:border-[#33A4D2]'
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">Operating Localities</p>
                <div className="flex flex-wrap gap-2">
                  {catalog.localities.map((l) => {
                    const active = selectedLocalities.includes(l.id);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => toggleArrItem(selectedLocalities, l.id, setSelectedLocalities)}
                        className={`px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                          active ? 'bg-[#13315C] text-white border-[#13315C]' : 'bg-white text-slate-700 border-slate-300 hover:border-[#33A4D2]'
                        }`}
                      >
                        {l.city} — {l.name} ({l.pinCodes[0]})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Verification Document</label>
                  <select
                    value={idDocType}
                    onChange={(e) => setIdDocType(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="Aadhaar / Govt ID">Aadhaar / Govt ID</option>
                    <option value="Trade / Wireman License">Trade / Wireman License</option>
                    <option value="Agency GST / Shop Act">Agency GST / Shop Act</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Document Last 4 Digits</label>
                  <input
                    type="text"
                    required
                    maxLength={4}
                    value={idDocLast4}
                    onChange={(e) => setIdDocLast4(e.target.value)}
                    placeholder="e.g. 4821"
                    className="w-full min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Vendor Referral Code (Optional)</label>
                  <input
                    type="text"
                    value={vendorReferralCode}
                    onChange={(e) => setVendorReferralCode(e.target.value.toUpperCase())}
                    placeholder="e.g. FGP-SHINDE-01"
                    className="w-full min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono-tabular uppercase"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-3 min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {loading ? 'Submitting Application...' : 'Submit Partner Application'}
                </button>
              </div>
            </form>
          )}
          </div>
        </div>
      </div>
    );
  }

  const profile: PartnerProfile = dash?.profile || partnerProfile;
  const application = dash?.application;
  const assessment = dash?.assessment;
  const stageIdx = application ? PARTNER_ONBOARDING_STAGES.indexOf(application.currentStage) : 0;

  const handleAcceptOffer = async (bookingId: string) => {
    setDashError('');
    try {
      await api.acceptJobOffer(bookingId);
      setActionMsg(`Accepted job ${bookingId}. Please review customer appointment details below.`);
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to accept job.');
    }
  };

  const handleStatusStep = async (bookingId: string, nextStatus: BookingStatus) => {
    setDashError('');
    try {
      await api.updatePartnerBookingStatus(bookingId, nextStatus);
      setActionMsg(`Updated ${bookingId} status to ${nextStatus}.`);
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to update booking status.');
    }
  };

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteBookingId) return;
    const items: { label: string; type: string; amountInr: number }[] = [
      { label: quoteLabourLabel, type: 'Labour', amountInr: Number(quoteLabourAmt) || 0 },
    ];
    if (quotePartLabel.trim() && quotePartAmt > 0) {
      items.push({ label: quotePartLabel.trim(), type: 'Spare Part', amountInr: Number(quotePartAmt) });
    }
    try {
      await api.submitPartnerQuotation(quoteBookingId, { items, notes: quoteNotes });
      setQuoteBookingId(null);
      setQuotePartLabel('');
      setQuotePartAmt(0);
      setQuoteNotes('');
      setActionMsg(`Quotation submitted to customer for ${quoteBookingId}.`);
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to submit quotation.');
    }
  };

  const openHealthModal = (job: any) => {
    setHealthBookingId(job.id);
    setAplType(job.applianceDetails?.applianceType || '');
    setAplBrand(job.applianceDetails?.brand || '');
    setAplModel(job.applianceDetails?.model || '');
    setAplAge(job.applianceDetails?.approximateAgeYears ?? 3);
    setAplDiagnosis('');
    setAplRepair('');
    setAplParts('');
    setAplObs('');
    setAplRecommendations('');
    setAplCond('Good');
  };

  const handleSaveHealth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!healthBookingId) return;
    try {
      await api.recordApplianceHealth(healthBookingId, {
        applianceType: aplType,
        brand: aplBrand,
        model: aplModel.trim() || undefined,
        approximateAgeYears: aplAge,
        reportedIssue: '',
        diagnosis: aplDiagnosis,
        repairPerformed: aplRepair,
        partsReplacedText: aplParts,
        technicianObservations: aplObs,
        maintenanceRecommendationsText: aplRecommendations.trim() || undefined,
        condition: aplCond,
      });
      setHealthBookingId(null);
      setAplType('');
      setAplBrand('');
      setAplModel('');
      setAplDiagnosis('');
      setAplRepair('');
      setAplParts('');
      setAplObs('');
      setAplRecommendations('');
      setActionMsg(`Appliance Health Insight logged for booking ${healthBookingId}.`);
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to save appliance record.');
    }
  };

  const whatsappHref = `https://wa.me/${catalog.settings.whatsappSupportNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
    `Hello FABGUARD Partner Desk, Partner ${profile.id} needs assistance.`,
  )}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="h-1 w-full fg-brand-gradient" />
        <div className="p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <BrandLogo heightClass="h-7" />
              <p className="text-xs font-mono-tabular text-slate-500">
                Partner ID: {profile.id} · Application ID: {application?.id || '—'} · {profile.partnerType}
              </p>
            </div>
            <h1 className="text-2xl font-bold text-[#13315C]">{profile.businessOrFullName}</h1>
            <p className="text-xs text-slate-600">
              Verification: <strong className="text-[#13315C]">{profile.verificationStatus}</strong> · Activation:{' '}
              <strong className="text-[#13315C]">{profile.activationStatus}</strong> · Profile Completeness:{' '}
              <span className="font-mono-tabular font-semibold">{profile.profileCompleteness}%</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {profile.activationStatus === 'Active' && (
              <button
                type="button"
                onClick={async () => {
                  await api.togglePartnerAvailability(!profile.isAvailableNow);
                  await loadDashboard();
                }}
                className={`px-4 py-2.5 min-h-[42px] text-xs font-semibold rounded-lg border cursor-pointer ${
                  profile.isAvailableNow
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                {profile.isAvailableNow ? 'Available for New Jobs' : 'Paused (Unavailable)'}
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2.5 min-h-[42px] bg-white hover:bg-[#EDF9F8] border border-slate-300 text-[#13315C] text-sm font-medium rounded-lg inline-flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      {dashError && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{dashError}</div>
      )}
      {actionMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">{actionMsg}</div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EDF9F8] border border-[#C4EBE9] rounded-xl w-fit">
        {(
          [
            ['overview', 'Onboarding & Scorecard'],
            ['jobs', `Jobs & Offers (${(dash?.eligibleOffers?.length || 0) + (dash?.myJobs?.length || 0)})`],
            ['earnings', 'Earnings & Payouts'],
            ['referrals', 'Vendor Referrals'],
            ['support', 'Feedback & Support'],
          ] as [PartnerTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === key ? 'bg-white text-[#13315C] shadow-xs' : 'text-slate-700 hover:text-[#13315C]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB: ONBOARDING & SCORECARD */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono-tabular text-slate-500">Application ID: {application?.id}</p>
                <h2 className="text-lg font-bold text-[#13315C]">8-Stage Onboarding Progress</h2>
                <p className="text-sm text-slate-600 mt-1">
                  Next Step: <span className="font-semibold text-[#13315C]">{application?.nextStepDescription}</span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Application Status</p>
                <p className="text-base font-bold text-[#3E6DB3]">{application?.status}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {PARTNER_ONBOARDING_STAGES.map((st, idx) => {
                const reached = stageIdx >= idx;
                return (
                  <div
                    key={st}
                    className={`p-3 rounded-lg border text-xs flex flex-col justify-between gap-2 ${
                      reached ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-medium' : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    <span className="font-mono-tabular text-[11px]">0{idx + 1}.</span>
                    <span>{st}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Scorecard */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#13315C]">Pilot Evaluation Scorecard</h3>
                  <p className="text-xs text-slate-500">
                    Configurable pilot criteria · Mandatory identity, safety &amp; qualification gates are pass/fail.
                  </p>
                </div>
                {assessment && (
                  <div className="text-right">
                    <p className="text-xl font-extrabold font-mono-tabular text-[#13315C]">
                      {assessment.totalScore}/100
                    </p>
                    <p className="text-xs font-semibold text-emerald-700">{assessment.eligibilityBand}</p>
                  </div>
                )}
              </div>

              {assessment ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                      <p className="text-slate-500">Technical Skills (30%)</p>
                      <p className="font-mono-tabular font-bold text-sm mt-0.5">{assessment.scores.technicalSkills}/30</p>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                      <p className="text-slate-500">Identity &amp; Refs (20%)</p>
                      <p className="font-mono-tabular font-bold text-sm mt-0.5">{assessment.scores.identityAndReferences}/20</p>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                      <p className="text-slate-500">Reliability (15%)</p>
                      <p className="font-mono-tabular font-bold text-sm mt-0.5">{assessment.scores.reliabilityAndAvailability}/15</p>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                      <p className="text-slate-500">Conduct (15%)</p>
                      <p className="font-mono-tabular font-bold text-sm mt-0.5">{assessment.scores.communicationAndConduct}/15</p>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                      <p className="text-slate-500">Pricing Fairness (10%)</p>
                      <p className="font-mono-tabular font-bold text-sm mt-0.5">{assessment.scores.pricingCompetitiveness}/10</p>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                      <p className="text-slate-500">Locality Coverage (10%)</p>
                      <p className="font-mono-tabular font-bold text-sm mt-0.5">{assessment.scores.localityCoverage}/10</p>
                    </div>
                  </div>
                  <div className="text-xs text-slate-700 pt-2 border-t border-slate-200">
                    Mandatory Pass/Fail Gates: Identity ({assessment.mandatoryIdentityPassed ? 'Pass' : 'Fail'}) · Safety (
                    {assessment.mandatorySafetyPassed ? 'Pass' : 'Fail'}) · Qualification (
                    {assessment.mandatoryQualificationPassed ? 'Pass' : 'Fail'})
                  </div>
                </div>
              ) : (
                <div className="p-5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600">
                  Your scorecard will appear here once Partner Operations completes your Skill Assessment (80–100 Eligible · 65–79 Conditional · &lt;65 Not Eligible).
                </div>
              )}
            </div>

            {/* Verification Documents */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-bold text-[#13315C] flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#1E8E87]" />
                <span>Your Verification Documents</span>
              </h3>
              <div className="divide-y divide-slate-200">
                {(dash?.documents || []).map((doc: any) => (
                  <div key={doc.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-[#13315C]">{doc.docType}</p>
                      <p className="text-slate-500 font-mono-tabular">
                        Ref ending {doc.referenceLast4} · {doc.fileName}
                      </p>
                    </div>
                    <span
                      className={`font-bold ${
                        doc.status === 'Verified'
                          ? 'text-emerald-700'
                          : doc.status === 'Rejected'
                          ? 'text-red-700'
                          : doc.status === 'Re-upload Requested'
                          ? 'text-amber-700'
                          : 'text-[#3E6DB3]'
                      }`}
                    >
                      {doc.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: JOBS & OFFERS */}
      {tab === 'jobs' && (
        <div className="space-y-6">
          {/* Eligible Job Offers */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#13315C] flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-[#1E8E87]" />
              <span>New Job Offers in Your Locality</span>
            </h2>
            {profile.activationStatus !== 'Active' ? (
              <p className="text-sm text-[#13315C] bg-[#EDF9F8] p-4 rounded-lg border border-[#C4EBE9]">
                Job offers unlock once your onboarding reaches Activation status and identity verification is Verified.
              </p>
            ) : (dash?.eligibleOffers || []).length === 0 ? (
              <p className="text-sm text-slate-500">No open unassigned offers in your active localities right now.</p>
            ) : (
              <div className="space-y-3">
                {dash.eligibleOffers.map((offer: any) => (
                  <div
                    key={offer.id}
                    className="p-4 bg-[#F7FAFC] border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs font-mono-tabular text-slate-500">
                        {offer.id} · {offer.localityName} ({offer.pinCode}) · {offer.preferredDate} ({offer.preferredSlot})
                      </p>
                      <p className="text-base font-bold text-[#13315C] mt-0.5">{offer.serviceName}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{offer.issueDescription}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAcceptOffer(offer.id)}
                      className="px-4 py-2.5 min-h-[42px] fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer shrink-0"
                    >
                      Accept Job Offer
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Accepted & Active Jobs */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#13315C]">Your Assigned &amp; Active Jobs</h2>
            {(dash?.myJobs || []).length === 0 ? (
              <p className="text-sm text-slate-500">No assigned jobs yet.</p>
            ) : (
              <div className="space-y-4">
                {dash.myJobs.map((job: any) => (
                  <div key={job.id} className="p-5 border border-slate-200 rounded-xl space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono-tabular text-slate-500">
                          {job.id} · {job.preferredDate} · {job.preferredSlot} · {job.localityName}
                        </p>
                        <h3 className="text-base font-bold text-[#13315C]">{job.serviceName}</h3>
                        <p className="text-xs text-slate-700 mt-1">
                          Customer: {job.customerName} · Address: {job.serviceAddress}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">Issue: {job.issueDescription}</p>
                        {job.applianceDetails && (
                          <p className="text-xs text-[#1E8E87] font-semibold mt-0.5">
                            Linked Appliance: {job.applianceDetails.name} ({job.applianceDetails.brand}
                            {job.applianceDetails.model ? ` · ${job.applianceDetails.model}` : ''})
                          </p>
                        )}
                      </div>
                      <span className="text-sm font-bold text-[#3E6DB3]">{job.status}</span>
                    </div>

                    {job.status !== 'Completed' && job.status !== 'Cancelled' && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                        {(
                          [
                            'Appointment Confirmed',
                            'Professional On The Way',
                            'Professional Arrived',
                            'Inspection in Progress',
                            'Work in Progress',
                            'Completed',
                          ] as BookingStatus[]
                        ).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleStatusStep(job.id, st)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                              job.status === st
                                ? 'bg-[#13315C] text-white border-[#13315C]'
                                : 'bg-slate-50 hover:bg-[#EDF9F8] text-slate-700 border-slate-300'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setQuoteBookingId(job.id)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg fg-btn-primary cursor-pointer"
                        >
                          Submit Quotation
                        </button>
                        <button
                          type="button"
                          onClick={() => openHealthModal(job)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
                        >
                          Log Appliance Health
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: EARNINGS & PAYOUTS */}
      {tab === 'earnings' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 bg-[#F7FAFC] border border-slate-200 rounded-xl">
              <p className="text-xs text-slate-500">Completed Jobs</p>
              <p className="text-2xl font-extrabold font-mono-tabular text-[#13315C] mt-1">
                {dash?.earningsSummary?.completedCount || 0}
              </p>
            </div>
            <div className="p-4 bg-[#F7FAFC] border border-slate-200 rounded-xl">
              <p className="text-xs text-slate-500">Recorded Gross Job Value</p>
              <p className="text-2xl font-extrabold font-mono-tabular text-[#13315C] mt-1">
                ₹{dash?.earningsSummary?.totalGrossInr || 0}
              </p>
            </div>
            <div className="p-4 bg-[#F7FAFC] border border-slate-200 rounded-xl">
              <p className="text-xs text-slate-500">Settlement Schedule</p>
              <p className="text-xs font-medium text-slate-700 mt-1">
                {dash?.earningsSummary?.payoutModel}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2.5 pr-4">Booking ID</th>
                  <th className="py-2.5 pr-4">Mode</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(dash?.payments || []).map((p: any) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-4 font-mono-tabular text-xs font-semibold">{p.bookingId}</td>
                    <td className="py-2.5 pr-4 text-xs text-slate-600">{p.mode}</td>
                    <td className="py-2.5 pr-4 text-xs font-semibold text-[#13315C]">{p.status}</td>
                    <td className="py-2.5 text-right font-mono-tabular font-semibold">₹{p.finalEstimatedInr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: VENDOR REFERRALS */}
      {tab === 'referrals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#13315C]">Vendor Referral Program</h2>
            <p className="text-sm text-slate-600">
              Refer skilled electricians, plumbers, or technicians in your area. Earn ₹500 after successful verification &amp; activation, plus completion bonus after trial jobs.
            </p>
            <div className="p-4 bg-[#EDF9F8] border border-[#C4EBE9] rounded-lg">
              <p className="text-xs text-slate-600">Your Partner Referral Code</p>
              <p className="text-lg font-mono-tabular font-extrabold text-[#13315C]">{profile.referralCode}</p>
            </div>
            <div className="divide-y divide-slate-200">
              {(dash?.referrals || []).map((r: any) => (
                <div key={r.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-[#13315C]">{r.referredName}</p>
                    <p className="text-xs text-slate-500">{r.rewardDescription}</p>
                  </div>
                  <span className="text-xs font-bold text-[#3E6DB3]">{r.status}</span>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.createVendorReferral({ referredName: refName, referredContact: refPhone });
              setRefName('');
              setRefPhone('');
              setActionMsg('Technician referral submitted.');
              await loadDashboard();
            }}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3 h-fit"
          >
            <h3 className="text-base font-bold text-[#13315C]">Refer a Fellow Professional</h3>
            <input
              type="text"
              required
              value={refName}
              onChange={(e) => setRefName(e.target.value)}
              placeholder="Technician / Agency Name"
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="tel"
              required
              value={refPhone}
              onChange={(e) => setRefPhone(e.target.value)}
              placeholder="10-digit Contact Number"
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-tabular"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
            >
              Submit Vendor Referral
            </button>
          </form>
        </div>
      )}

      {/* TAB: FEEDBACK & SUPPORT */}
      {tab === 'support' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#13315C]">Customer Feedback Received</h2>
            {(dash?.feedback || []).length === 0 ? (
              <p className="text-sm text-slate-500">No customer feedback submitted yet.</p>
            ) : (
              dash.feedback.map((f: any) => (
                <div key={f.id} className="p-3 bg-[#F7FAFC] border border-slate-200 rounded-lg text-xs space-y-1">
                  <div className="flex justify-between font-bold text-[#13315C]">
                    <span>{f.serviceName}</span>
                    <span>{f.rating} / 5</span>
                  </div>
                  <p className="text-slate-600">{f.comment}</p>
                </div>
              ))
            )}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#13315C]">Partner Operations Desk</h2>
            <p className="text-sm text-slate-600">
              Need assistance with document verification, skill assessment scheduling, or payout reconciliation?
            </p>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Partner Desk ({catalog.settings.whatsappSupportNumber})</span>
            </a>
          </div>
        </div>
      )}

      {/* Quotation Modal */}
      {quoteBookingId && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitQuote} className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-3">
            <h3 className="text-lg font-bold text-[#13315C]">Submit Itemized Quotation ({quoteBookingId})</h3>
            <input
              type="text"
              required
              value={quoteLabourLabel}
              onChange={(e) => setQuoteLabourLabel(e.target.value)}
              placeholder="Labour description"
              className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="number"
              required
              min={0}
              value={quoteLabourAmt}
              onChange={(e) => setQuoteLabourAmt(Number(e.target.value))}
              placeholder="Labour amount (₹)"
              className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-tabular"
            />
            <input
              type="text"
              value={quotePartLabel}
              onChange={(e) => setQuotePartLabel(e.target.value)}
              placeholder="Spare part name (optional)"
              className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="number"
              min={0}
              value={quotePartAmt}
              onChange={(e) => setQuotePartAmt(Number(e.target.value))}
              placeholder="Spare part amount (₹)"
              className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-tabular"
            />
            <textarea
              rows={2}
              value={quoteNotes}
              onChange={(e) => setQuoteNotes(e.target.value)}
              placeholder="Technician inspection notes"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setQuoteBookingId(null)} className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer">
                Send for Approval
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Appliance Health Record Modal */}
      {healthBookingId && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form onSubmit={handleSaveHealth} className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-3 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-[#13315C]">Log Appliance Health Insight ({healthBookingId})</h3>
            <div className="grid grid-cols-2 gap-3">
              <input type="text" required value={aplType} onChange={(e) => setAplType(e.target.value)} placeholder="Appliance Type (e.g. Split AC)" className="min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              <input type="text" required value={aplBrand} onChange={(e) => setAplBrand(e.target.value)} placeholder="Brand (e.g. LG, Daikin)" className="min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              <input type="text" value={aplModel} onChange={(e) => setAplModel(e.target.value)} placeholder="Model (optional)" className="min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              <input type="number" min={0} max={40} value={aplAge} onChange={(e) => setAplAge(Number(e.target.value))} placeholder="Approx Age (years)" className="min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-tabular" />
              <select value={aplCond} onChange={(e) => setAplCond(e.target.value as ApplianceCondition)} className="col-span-2 min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white">
                <option value="Good">Condition: Good</option>
                <option value="Monitor">Condition: Monitor</option>
                <option value="Attention Required">Condition: Attention Required</option>
              </select>
            </div>
            <input type="text" required value={aplDiagnosis} onChange={(e) => setAplDiagnosis(e.target.value)} placeholder="Verified technician diagnosis found during inspection" className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            <input type="text" required value={aplRepair} onChange={(e) => setAplRepair(e.target.value)} placeholder="Repair performed" className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            <input type="text" value={aplParts} onChange={(e) => setAplParts(e.target.value)} placeholder="Parts replaced (comma-separated, or leave blank)" className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            <textarea rows={2} value={aplObs} onChange={(e) => setAplObs(e.target.value)} placeholder="Technician observations (no predictive lifespan claims)" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            <textarea rows={2} value={aplRecommendations} onChange={(e) => setAplRecommendations(e.target.value)} placeholder="Maintenance recommendations (optional, separate items with ; or new line)" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setHealthBookingId(null)} className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg cursor-pointer">
                Save Appliance Record
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
