import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Layers,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  Tag,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { api } from '../api';
import {
  BOOKING_STATUS_FLOW,
  PARTNER_ONBOARDING_STAGES,
  type BookingStatus,
  type PartnerApplicationStatus,
  type PartnerOnboardingStage,
  type PartnerScorecardBreakdown,
  type VerificationStatus,
} from '../../shared/types';
import { BrandLogo } from './BrandLogo';

interface AdminConsoleProps {
  isAdminAuthed: boolean;
  onAdminAuthenticated: (token: string) => void;
  onLogout: () => void;
  onCatalogChanged: () => void;
}

type AdminSection =
  | 'overview'
  | 'customers'
  | 'partners'
  | 'verification'
  | 'categories'
  | 'localities'
  | 'bookings'
  | 'performance'
  | 'feedback'
  | 'complaints'
  | 'promotions'
  | 'referrals'
  | 'analytics'
  | 'settings';

const NAV_ITEMS: { key: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'overview', label: 'Overview', icon: Activity },
  { key: 'customers', label: 'Customer Registrations', icon: Users },
  { key: 'partners', label: 'Partner Registrations', icon: Briefcase },
  { key: 'verification', label: 'Partner Verification', icon: FileCheck2 },
  { key: 'categories', label: 'Service Categories', icon: Layers },
  { key: 'localities', label: 'Locality Management', icon: MapPin },
  { key: 'bookings', label: 'Bookings and Orders', icon: ClipboardCheck },
  { key: 'performance', label: 'Partner Performance', icon: TrendingUp },
  { key: 'feedback', label: 'Customer Feedback', icon: MessageSquare },
  { key: 'complaints', label: 'Complaints', icon: AlertCircle },
  { key: 'promotions', label: 'Promotions', icon: Tag },
  { key: 'referrals', label: 'Referrals', icon: UserPlus },
  { key: 'analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'settings', label: 'Settings', icon: Settings },
];

export const AdminConsole: React.FC<AdminConsoleProps> = ({
  isAdminAuthed,
  onAdminAuthenticated,
  onLogout,
  onCatalogChanged,
}) => {
  const [authStatus, setAuthStatus] = useState<{ envConfigured: boolean; claimed: boolean } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  const [section, setSection] = useState<AdminSection>('overview');
  const [data, setData] = useState<any | null>(null);
  const [opError, setOpError] = useState('');
  const [opMsg, setOpMsg] = useState('');

  // Customer filters
  const [custQuery, setCustQuery] = useState('');
  const [custStatusFilter, setCustStatusFilter] = useState<'ALL' | 'Active' | 'Suspended'>('ALL');
  const [custSort, setCustSort] = useState<'newest' | 'name' | 'bookings'>('newest');

  // Partner detail & assessment drawer
  const [partnerQuery, setPartnerQuery] = useState('');
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);
  const [revStage, setRevStage] = useState<PartnerOnboardingStage>('Initial Screening');
  const [revStatus, setRevStatus] = useState<PartnerApplicationStatus>('Under Review');
  const [revActivation, setRevActivation] = useState<'Inactive' | 'Trial' | 'Active' | 'Suspended'>('Inactive');
  const [revNextStep, setRevNextStep] = useState('');
  const [revNotes, setRevNotes] = useState('');

  // Scorecard state
  const [scores, setScores] = useState<PartnerScorecardBreakdown>({
    technicalSkills: 24,
    identityAndReferences: 16,
    reliabilityAndAvailability: 12,
    communicationAndConduct: 12,
    pricingCompetitiveness: 8,
    localityCoverage: 8,
  });
  const [mandId, setMandId] = useState(true);
  const [mandSafety, setMandSafety] = useState(true);
  const [mandQual, setMandQual] = useState(true);
  const [assessorNotes, setAssessorNotes] = useState('');

  // New locality form
  const [locState, setLocState] = useState('Maharashtra');
  const [locCity, setLocCity] = useState('Pune');
  const [locName, setLocName] = useState('');
  const [locPin, setLocPin] = useState('');
  const [locPhase, setLocPhase] = useState('Phase 3: Selective Pune Expansion');

  // New promotion form
  const [promoCode, setPromoCode] = useState('');
  const [promoTitle, setPromoTitle] = useState('');
  const [promoType, setPromoType] = useState('Society Campaign');
  const [promoDiscount, setPromoDiscount] = useState(149);
  const [promoTerms, setPromoTerms] = useState('');
  const [promoEligibility, setPromoEligibility] = useState('');
  const [promoLocality, setPromoLocality] = useState('ALL');
  const [promoExpiry, setPromoExpiry] = useState('2027-03-31');

  // Settings form
  const [setLogoUrl, setSetLogoUrl] = useState('');
  const [setWhatsapp, setSetWhatsapp] = useState('');
  const [setCustRef, setSetCustRef] = useState(150);
  const [setVendRef, setSetVendRef] = useState(500);

  // Complaint resolution draft
  const [resNotesById, setResNotesById] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isAdminAuthed) {
      api.getAdminAuthStatus().then(setAuthStatus).catch(() => {});
    }
  }, [isAdminAuthed]);

  const loadWorkspace = async () => {
    if (!isAdminAuthed) return;
    setOpError('');
    try {
      const res = await api.getAdminWorkspace();
      setData(res);
      setSetLogoUrl(res.settings.officialLogoUrl || '');
      setSetWhatsapp(res.settings.whatsappSupportNumber || '');
      setSetCustRef(res.settings.customerReferralRewardInr || 150);
      setSetVendRef(res.settings.vendorReferralActivationBonusInr || 500);
    } catch (err) {
      setOpError(err instanceof Error ? err.message : 'Unable to load admin workspace.');
    }
  };

  useEffect(() => {
    if (isAdminAuthed) {
      loadWorkspace();
    } else {
      setData(null);
    }
  }, [isAdminAuthed]);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passcode.length < 8) {
      setAuthError('Choose a strong administrator passcode (minimum 8 characters).');
      return;
    }
    if (passcode !== confirmPasscode) {
      setAuthError('Passcodes do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.adminBootstrap(passcode);
      onAdminAuthenticated(res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const res = await api.adminLogin(passcode);
      onAdminAuthenticated(res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid passcode.');
    } finally {
      setLoading(false);
    }
  };

  const filteredCustomers = useMemo(() => {
    if (!data?.customers) return [];
    const q = custQuery.trim().toLowerCase();
    const list = data.customers.filter((c: any) => {
      if (custStatusFilter !== 'ALL' && c.accountStatus !== custStatusFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.mobile || '').includes(q) ||
        c.localityName.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a: any, b: any) => {
      if (custSort === 'name') return a.fullName.localeCompare(b.fullName);
      if (custSort === 'bookings') return b.bookingsCount - a.bookingsCount;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [data?.customers, custQuery, custStatusFilter, custSort]);

  const filteredPartners = useMemo(() => {
    if (!data?.partners) return [];
    const q = partnerQuery.trim().toLowerCase();
    if (!q) return data.partners;
    return data.partners.filter(
      (p: any) =>
        p.businessOrFullName.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        (p.contactNumber || '').includes(q),
    );
  }, [data?.partners, partnerQuery]);

  const selectedPartner = useMemo(
    () => (data?.partners || []).find((p: any) => p.id === selectedPartnerId) || null,
    [data?.partners, selectedPartnerId],
  );

  useEffect(() => {
    if (selectedPartner) {
      setRevStage(selectedPartner.application?.currentStage || 'Initial Screening');
      setRevStatus(selectedPartner.application?.status || 'Under Review');
      setRevActivation(selectedPartner.activationStatus || 'Inactive');
      setRevNextStep(selectedPartner.application?.nextStepDescription || '');
      setRevNotes(selectedPartner.application?.adminNotes || '');
      if (selectedPartner.assessment) {
        setScores(selectedPartner.assessment.scores);
        setMandId(selectedPartner.assessment.mandatoryIdentityPassed);
        setMandSafety(selectedPartner.assessment.mandatorySafetyPassed);
        setMandQual(selectedPartner.assessment.mandatoryQualificationPassed);
        setAssessorNotes(selectedPartner.assessment.assessorNotes || '');
      }
    }
  }, [selectedPartner?.id]);

  if (!isAdminAuthed) {
    const needsBootstrap = authStatus && !authStatus.envConfigured && !authStatus.claimed;

    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="h-1 w-full fg-brand-gradient" />
          <div className="p-6 sm:p-8 space-y-5">
            <BrandLogo heightClass="h-8" />
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-[#EDF9F8] border border-[#C4EBE9] rounded-lg text-[#1E8E87]">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#3E6DB3]">Protected Operations Console</p>
                <h1 className="text-xl font-bold text-[#13315C]">
                  {needsBootstrap ? 'First-Run Admin Setup' : 'FabGuard Admin Sign In'}
                </h1>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {needsBootstrap
                ? 'No ADMIN_PASSCODE environment variable is set. Claim the initial administrator passcode below (minimum 8 characters). This one-time setup locks automatically once claimed.'
                : 'Authorised FabGuard administrators only. Customer and partner accounts cannot access or escalate to Admin operations.'}
            </p>

            {authError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">{authError}</div>
            )}

            {needsBootstrap ? (
              <form onSubmit={handleBootstrap} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Create Administrator Passcode (min 8 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm Passcode</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {loading ? 'Securing Console...' : 'Claim Admin Access'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Administrator Passcode</label>
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter admin passcode"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {loading ? 'Verifying...' : 'Sign In to Admin Console'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const scorecardSum =
    scores.technicalSkills +
    scores.identityAndReferences +
    scores.reliabilityAndAvailability +
    scores.communicationAndConduct +
    scores.pricingCompetitiveness +
    scores.localityCoverage;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F7FAFC] flex flex-col lg:flex-row">
      {/* Sidebar (240px–260px) */}
      <aside className="lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-4 shrink-0">
        <div className="flex items-center justify-between lg:block mb-4 pb-3 border-b border-slate-200">
          <div className="space-y-1.5">
            <BrandLogo heightClass="h-7" />
            <div>
              <p className="text-xs font-semibold text-[#3E6DB3]">Operations Console</p>
              <p className="text-sm font-extrabold text-[#13315C]">Admin Workspace</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="lg:hidden px-3 py-1.5 text-xs font-semibold border border-slate-300 text-[#13315C] rounded-lg"
          >
            Sign Out
          </button>
        </div>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`px-3 py-2.5 text-xs font-semibold rounded-lg flex items-center gap-2.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                section === key
                  ? 'bg-[#13315C] text-white'
                  : 'text-slate-700 hover:bg-[#EDF9F8] hover:text-[#13315C]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="hidden lg:block mt-6 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onLogout}
            className="w-full px-3 py-2 text-xs font-semibold text-[#13315C] hover:bg-[#EDF9F8] rounded-lg flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out Admin</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 space-y-6 overflow-x-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500">
              Admin Console / {NAV_ITEMS.find((n) => n.key === section)?.label}
            </p>
            <h1 className="text-2xl font-bold text-[#13315C]">
              {NAV_ITEMS.find((n) => n.key === section)?.label}
            </h1>
          </div>
          <span className="text-xs font-mono-tabular text-slate-600 bg-white px-3 py-1.5 rounded-lg border border-[#C4EBE9]">
            Adapter: {data?.environmentMode || 'local-development'} (Supabase-ready)
          </span>
        </div>

        {opError && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{opError}</div>
        )}
        {opMsg && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">{opMsg}</div>
        )}

        {/* 1. OVERVIEW */}
        {section === 'overview' && data && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Total Customers', val: data.analytics.totalCustomers },
                { label: 'Active Partners', val: `${data.analytics.activePartners} / ${data.analytics.totalPartners}` },
                { label: 'Pending Applications', val: data.analytics.pendingPartnerApplications },
                { label: 'Total Bookings', val: data.analytics.totalBookings },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">{kpi.label}</p>
                  <p className="text-2xl font-extrabold font-mono-tabular text-[#13315C] mt-1">{kpi.val}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-[#13315C]">Recent Customer Registrations</h2>
                  <button type="button" onClick={() => setSection('customers')} className="text-xs font-semibold text-[#3E6DB3] hover:underline cursor-pointer">
                    View All
                  </button>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {data.customers.slice(0, 5).map((c: any) => (
                    <div key={c.id} className="py-2.5 flex justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#13315C]">{c.fullName}</p>
                        <p className="text-slate-500">{c.localityName} · {c.mobile || c.email}</p>
                      </div>
                      <span className="font-mono-tabular text-slate-600">{c.bookingsCount} bookings</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-[#13315C]">Partner Onboarding Pipeline</h2>
                  <button type="button" onClick={() => setSection('partners')} className="text-xs font-semibold text-[#3E6DB3] hover:underline cursor-pointer">
                    Manage Partners
                  </button>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {data.partners.map((p: any) => (
                    <div key={p.id} className="py-2.5 flex justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#13315C]">{p.businessOrFullName}</p>
                        <p className="text-slate-500">{p.application?.currentStage} · {p.verificationStatus}</p>
                      </div>
                      <span className="font-semibold text-[#3E6DB3]">{p.application?.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. CUSTOMER REGISTRATIONS */}
        {section === 'customers' && data && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={custQuery}
                  onChange={(e) => setCustQuery(e.target.value)}
                  placeholder="Search by ID, name, mobile, email, locality..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={custStatusFilter}
                  onChange={(e) => setCustStatusFilter(e.target.value as any)}
                  className="min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Suspended">Suspended</option>
                </select>
                <select
                  value={custSort}
                  onChange={(e) => setCustSort(e.target.value as any)}
                  className="min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                >
                  <option value="newest">Sort: Newest</option>
                  <option value="name">Sort: Name</option>
                  <option value="bookings">Sort: Bookings</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-3">Customer ID</th>
                    <th className="py-2.5 pr-3">Name</th>
                    <th className="py-2.5 pr-3">Mobile</th>
                    <th className="py-2.5 pr-3">Email</th>
                    <th className="py-2.5 pr-3">Reg. Date</th>
                    <th className="py-2.5 pr-3">City / Locality</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 pr-3 text-right">Bookings</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCustomers.map((c: any) => (
                    <tr key={c.id} className="hover:bg-[#EDF9F8]/40">
                      <td className="py-3 pr-3 font-mono-tabular font-semibold">{c.id}</td>
                      <td className="py-3 pr-3 font-semibold text-[#13315C]">{c.fullName}</td>
                      <td className="py-3 pr-3 font-mono-tabular">{c.mobile || '—'}</td>
                      <td className="py-3 pr-3 text-slate-600">{c.email || '—'}</td>
                      <td className="py-3 pr-3 font-mono-tabular text-slate-500">
                        {new Date(c.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 pr-3">
                        {c.city} · {c.localityName}
                      </td>
                      <td className="py-3 pr-3 font-semibold">
                        <span className={c.accountStatus === 'Active' ? 'text-emerald-700' : 'text-red-700'}>
                          {c.accountStatus}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-tabular font-semibold">{c.bookingsCount}</td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.adminUpdateCustomerStatus(
                              c.id,
                              c.accountStatus === 'Active' ? 'Suspended' : 'Active',
                            );
                            await loadWorkspace();
                          }}
                          className="text-xs font-semibold text-[#3E6DB3] hover:underline cursor-pointer"
                        >
                          {c.accountStatus === 'Active' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. PARTNER REGISTRATIONS + REVIEW & SCORECARD */}
        {section === 'partners' && data && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="text"
                  value={partnerQuery}
                  onChange={(e) => setPartnerQuery(e.target.value)}
                  placeholder="Search partners by ID, name, mobile, email..."
                  className="min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm w-full sm:w-80"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-3">Partner ID</th>
                      <th className="py-2.5 pr-3">Name / Business</th>
                      <th className="py-2.5 pr-3">Reg. Date</th>
                      <th className="py-2.5 pr-3">Type</th>
                      <th className="py-2.5 pr-3">Categories</th>
                      <th className="py-2.5 pr-3">Exp</th>
                      <th className="py-2.5 pr-3">Verification</th>
                      <th className="py-2.5 pr-3">Assessment</th>
                      <th className="py-2.5 pr-3">App Status</th>
                      <th className="py-2.5 pr-3">Activation</th>
                      <th className="py-2.5 text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPartners.map((p: any) => (
                      <tr key={p.id} className="hover:bg-[#EDF9F8]/40">
                        <td className="py-3 pr-3 font-mono-tabular font-semibold">{p.id}</td>
                        <td className="py-3 pr-3 font-semibold text-[#13315C]">{p.businessOrFullName}</td>
                        <td className="py-3 pr-3 font-mono-tabular text-slate-500">
                          {new Date(p.createdAt).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-3 pr-3">{p.partnerType}</td>
                        <td className="py-3 pr-3">
                          {p.serviceCategories
                            .map((cid: string) => data.categories.find((c: any) => c.id === cid)?.name || cid)
                            .join(', ')}
                        </td>
                        <td className="py-3 pr-3 font-mono-tabular">{p.experienceYears}y</td>
                        <td className="py-3 pr-3 font-semibold">{p.verificationStatus}</td>
                        <td className="py-3 pr-3 font-mono-tabular">
                          {p.assessment ? `${p.assessment.totalScore}/100` : 'Pending'}
                        </td>
                        <td className="py-3 pr-3 text-[#3E6DB3] font-semibold">{p.application?.status}</td>
                        <td className="py-3 pr-3 font-semibold">
                          <span className={p.activationStatus === 'Active' ? 'text-emerald-700' : 'text-slate-600'}>
                            {p.activationStatus}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedPartnerId(p.id)}
                            className="px-3 py-1.5 fg-btn-primary text-xs font-semibold rounded-md cursor-pointer"
                          >
                            Review Profile
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedPartner && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <p className="text-xs font-mono-tabular text-slate-500">
                      {selectedPartner.id} · Application {selectedPartner.application?.id} ·{' '}
                      {selectedPartner.contactNumber || selectedPartner.email}
                    </p>
                    <h2 className="text-xl font-bold text-[#13315C]">{selectedPartner.businessOrFullName}</h2>
                    <p className="text-xs text-slate-600 mt-1">
                      Skills: {selectedPartner.skills.join(', ')} · Languages: {selectedPartner.languages.join(', ')} · Radius:{' '}
                      {selectedPartner.serviceRadiusKm} km
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPartnerId(null)}
                    className="text-xs font-semibold text-slate-500 hover:text-[#13315C] cursor-pointer"
                  >
                    Close Profile
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Application Stage & Activation Control */}
                  <div className="space-y-3 border border-slate-200 rounded-xl p-4">
                    <h3 className="text-sm font-bold text-[#13315C]">Application Review &amp; Activation</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={revStage}
                        onChange={(e) => setRevStage(e.target.value as PartnerOnboardingStage)}
                        className="min-h-[38px] px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                      >
                        {PARTNER_ONBOARDING_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <select
                        value={revStatus}
                        onChange={(e) => setRevStatus(e.target.value as PartnerApplicationStatus)}
                        className="min-h-[38px] px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                      >
                        {[
                          'Submitted',
                          'Under Review',
                          'Information Required',
                          'Verification in Progress',
                          'Assessment Pending',
                          'Agreement Pending',
                          'Approved',
                          'Trial Period',
                          'Active',
                          'On Hold',
                          'Rejected',
                        ].map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <select
                        value={revActivation}
                        onChange={(e) => setRevActivation(e.target.value as any)}
                        className="min-h-[38px] px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                      >
                        {['Inactive', 'Trial', 'Active', 'Suspended'].map((st) => (
                          <option key={st} value={st}>
                            Activation: {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      value={revNextStep}
                      onChange={(e) => setRevNextStep(e.target.value)}
                      placeholder="Next step visible to partner"
                      className="w-full min-h-[38px] px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                    <textarea
                      rows={2}
                      value={revNotes}
                      onChange={(e) => setRevNotes(e.target.value)}
                      placeholder="Internal admin review notes"
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          setOpError('');
                          try {
                            await api.adminReviewPartner(selectedPartner.id, {
                              currentStage: revStage,
                              status: revStatus,
                              activationStatus: revActivation,
                              nextStepDescription: revNextStep,
                              adminNotes: revNotes,
                            });
                            setOpMsg(`Updated application for ${selectedPartner.businessOrFullName}.`);
                            await loadWorkspace();
                            onCatalogChanged();
                          } catch (err) {
                            setOpError(err instanceof Error ? err.message : 'Update failed.');
                          }
                        }}
                        className="px-4 py-2 bg-[#13315C] hover:bg-[#3E6DB3] text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Save Review Decision
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminReviewPartner(selectedPartner.id, {
                            status: 'Rejected',
                            activationStatus: 'Suspended',
                            nextStepDescription: 'Application did not qualify in current pilot round.',
                          });
                          setOpMsg(`Rejected application ${selectedPartner.id}.`);
                          await loadWorkspace();
                        }}
                        className="px-3 py-2 border border-red-300 text-red-700 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>

                  {/* Skill Assessment Scorecard */}
                  <div className="space-y-3 border border-slate-200 rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#13315C]">Record Pilot Scorecard</h3>
                      <span className="font-mono-tabular font-extrabold text-sm text-[#13315C]">
                        Total: {scorecardSum} / 100
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      {[
                        ['technicalSkills', 'Technical (30)', 30],
                        ['identityAndReferences', 'Identity & Refs (20)', 20],
                        ['reliabilityAndAvailability', 'Reliability (15)', 15],
                        ['communicationAndConduct', 'Conduct (15)', 15],
                        ['pricingCompetitiveness', 'Pricing (10)', 10],
                        ['localityCoverage', 'Locality (10)', 10],
                      ].map(([field, label, max]) => (
                        <div key={field as string}>
                          <label className="block text-[11px] text-slate-600 mb-0.5">{label}</label>
                          <input
                            type="number"
                            min={0}
                            max={max as number}
                            value={(scores as any)[field as string]}
                            onChange={(e) =>
                              setScores({ ...scores, [field as string]: Math.min(max as number, Number(e.target.value) || 0) })
                            }
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-mono-tabular"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs pt-1">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={mandId} onChange={(e) => setMandId(e.target.checked)} />
                        <span>Identity Pass</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={mandSafety} onChange={(e) => setMandSafety(e.target.checked)} />
                        <span>Safety Pass</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={mandQual} onChange={(e) => setMandQual(e.target.checked)} />
                        <span>Qualification Pass</span>
                      </label>
                    </div>

                    <input
                      type="text"
                      value={assessorNotes}
                      onChange={(e) => setAssessorNotes(e.target.value)}
                      placeholder="Assessor observations"
                      className="w-full min-h-[38px] px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />

                    <button
                      type="button"
                      onClick={async () => {
                        await api.adminSavePartnerAssessment(selectedPartner.id, {
                          scores,
                          mandatoryIdentityPassed: mandId,
                          mandatorySafetyPassed: mandSafety,
                          mandatoryQualificationPassed: mandQual,
                          assessorNotes,
                        });
                        setOpMsg(`Saved scorecard (${scorecardSum}/100) for ${selectedPartner.businessOrFullName}.`);
                        await loadWorkspace();
                      }}
                      className="px-4 py-2 fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Save Scorecard Evaluation
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4. PARTNER VERIFICATION */}
        {section === 'verification' && data && (
          <div className="space-y-4">
            {data.partners.map((p: any) => (
              <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono-tabular text-slate-500">{p.id} · {p.partnerType}</p>
                    <h3 className="text-base font-bold text-[#13315C]">{p.businessOrFullName}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-600">Status: {p.verificationStatus}</span>
                    {(['Verified', 'In Progress', 'Info Required', 'Rejected'] as VerificationStatus[]).map((vs) => (
                      <button
                        key={vs}
                        type="button"
                        onClick={async () => {
                          await api.adminVerifyPartnerDoc(p.id, { verificationStatus: vs });
                          setOpMsg(`Set ${p.businessOrFullName} verification to ${vs}.`);
                          await loadWorkspace();
                        }}
                        className={`px-2.5 py-1 text-xs font-semibold rounded border cursor-pointer ${
                          p.verificationStatus === vs
                            ? 'bg-[#13315C] text-white border-[#13315C]'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {vs}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-slate-100 border-t border-slate-100">
                  {p.documents.map((d: any) => (
                    <div key={d.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-semibold text-[#13315C]">{d.docType}</span>
                        <span className="text-slate-500 font-mono-tabular ml-2">
                          Last 4: {d.referenceLast4} · {d.fileName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{d.status}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.adminVerifyPartnerDoc(p.id, {
                              docId: d.id,
                              docStatus: 'Verified',
                              verificationStatus: 'Verified',
                            });
                            await loadWorkspace();
                          }}
                          className="px-2.5 py-1 bg-emerald-700 text-white rounded cursor-pointer"
                        >
                          Verify Doc
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.adminVerifyPartnerDoc(p.id, {
                              docId: d.id,
                              docStatus: 'Re-upload Requested',
                              verificationStatus: 'Info Required',
                              reviewerNote: 'Please upload clearer ID copy.',
                            });
                            await loadWorkspace();
                          }}
                          className="px-2.5 py-1 border border-amber-400 text-amber-800 rounded cursor-pointer"
                        >
                          Request Re-upload
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 5. SERVICE CATEGORIES */}
        {section === 'categories' && data && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {data.categories.map((c: any) => (
              <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500">Priority {c.priorityOrder} · Min partners: {c.minActivePartnersRequired}</p>
                    <h3 className="text-lg font-bold text-[#13315C]">{c.name}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.adminToggleCategory(c.id, !c.isConfiguredActive);
                      await loadWorkspace();
                      onCatalogChanged();
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                      c.isConfiguredActive ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {c.isConfiguredActive ? 'Configured Active' : 'Inactive'}
                  </button>
                </div>
                <p className="text-xs text-slate-600">{c.summary}</p>
                <div className="divide-y divide-slate-100 border-t border-slate-100 text-xs">
                  {c.services.map((s: any) => (
                    <div key={s.id} className="py-2 flex justify-between">
                      <span>{s.name}</span>
                      <span className="font-mono-tabular font-semibold">Visit ₹{s.visitChargeInr}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 6. LOCALITY MANAGEMENT */}
        {section === 'localities' && data && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {data.localities.map((loc: any) => (
                <div key={loc.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-[#3E6DB3] font-semibold">
                        {loc.state || 'Maharashtra'} · {loc.rolloutPhase}
                      </p>
                      <h3 className="text-base font-bold text-[#13315C]">
                        {loc.city} — {loc.name} ({loc.pinCodes.join(', ')})
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.adminUpdateLocality(loc.id, { isOperational: !loc.isOperational });
                        await loadWorkspace();
                        onCatalogChanged();
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                        loc.isOperational ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {loc.isOperational ? 'Operational' : 'Paused / Planned'}
                    </button>
                  </div>
                  <p className="text-xs text-slate-600">{loc.notes}</p>
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                    {data.categories.map((cat: any) => {
                      const enabled = loc.enabledCategoryIds.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={async () => {
                            const next = enabled
                              ? loc.enabledCategoryIds.filter((x: string) => x !== cat.id)
                              : [...loc.enabledCategoryIds, cat.id];
                            await api.adminUpdateLocality(loc.id, { enabledCategoryIds: next });
                            await loadWorkspace();
                            onCatalogChanged();
                          }}
                          className={`px-2.5 py-1 text-xs rounded border cursor-pointer ${
                            enabled ? 'bg-[#13315C] text-white border-[#13315C]' : 'bg-white text-slate-600 border-slate-300'
                          }`}
                        >
                          {cat.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.adminCreateLocality({ state: locState, city: locCity, name: locName, pinCode: locPin, rolloutPhase: locPhase });
                setLocName('');
                setLocPin('');
                setOpMsg('New locality added to expansion pipeline.');
                await loadWorkspace();
                onCatalogChanged();
              }}
              className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
            >
              <input type="text" required value={locState} onChange={(e) => setLocState(e.target.value)} placeholder="State" className="min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              <input type="text" required value={locCity} onChange={(e) => setLocCity(e.target.value)} placeholder="City" className="min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              <input type="text" required value={locName} onChange={(e) => setLocName(e.target.value)} placeholder="Locality Name" className="min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm" />
              <input type="text" required value={locPin} onChange={(e) => setLocPin(e.target.value)} placeholder="PIN Code" className="min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-tabular" />
              <select value={locPhase} onChange={(e) => setLocPhase(e.target.value)} className="min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white">
                <option value="Phase 1: Baner-Balewadi">Phase 1: Active</option>
                <option value="Phase 2: Wakad-Hinjewadi">Phase 2: Active</option>
                <option value="Phase 3: Selective Pune Expansion">Phase 3: Selective</option>
                <option value="Future City Expansion">Future City Expansion</option>
              </select>
              <button type="submit" className="min-h-[40px] fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer">
                Add Locality
              </button>
            </form>
          </div>
        )}

        {/* 7. BOOKINGS AND ORDERS */}
        {section === 'bookings' && data && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-3">Booking ID</th>
                  <th className="py-2.5 pr-3">Customer</th>
                  <th className="py-2.5 pr-3">Service</th>
                  <th className="py-2.5 pr-3">Locality</th>
                  <th className="py-2.5 pr-3">Appointment</th>
                  <th className="py-2.5 pr-3">Partner</th>
                  <th className="py-2.5 pr-3">Quotation</th>
                  <th className="py-2.5 pr-3">Payment</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5">Assign / Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.bookings.map((b: any) => {
                  const q = data.quotations.find((x: any) => x.bookingId === b.id);
                  const pay = data.payments.find((x: any) => x.bookingId === b.id);
                  const eligiblePartners = data.partners.filter((p: any) => p.activationStatus === 'Active');
                  return (
                    <tr key={b.id} className="hover:bg-[#EDF9F8]/40">
                      <td className="py-3 pr-3 font-mono-tabular font-bold text-[#13315C]">{b.id}</td>
                      <td className="py-3 pr-3">
                        {b.customerName}
                        {b.isFamilyAssisted ? ` (For ${b.familyRelationship})` : ''}
                      </td>
                      <td className="py-3 pr-3">{b.serviceName}</td>
                      <td className="py-3 pr-3">{b.localityName}</td>
                      <td className="py-3 pr-3 font-mono-tabular">
                        {b.preferredDate} · {b.preferredSlot}
                      </td>
                      <td className="py-3 pr-3">{b.partnerName || 'Unassigned'}</td>
                      <td className="py-3 pr-3 font-mono-tabular">
                        {q ? `₹${q.totalAmountInr} (${q.status})` : '—'}
                      </td>
                      <td className="py-3 pr-3">{pay?.status || '—'}</td>
                      <td className="py-3 pr-3 font-semibold text-[#3E6DB3]">{b.status}</td>
                      <td className="py-3 space-y-1">
                        <select
                          value={b.partnerId || ''}
                          onChange={async (e) => {
                            if (!e.target.value) return;
                            await api.adminAssignBooking(b.id, e.target.value);
                            setOpMsg(`Assigned booking ${b.id}.`);
                            await loadWorkspace();
                          }}
                          className="px-2 py-1 border border-slate-300 rounded text-xs bg-white block w-40"
                        >
                          <option value="">Assign Partner...</option>
                          {eligiblePartners.map((p: any) => (
                            <option key={p.id} value={p.id}>
                              {p.businessOrFullName}
                            </option>
                          ))}
                        </select>
                        <select
                          value={b.status}
                          onChange={async (e) => {
                            await api.adminUpdateBookingStatus(b.id, e.target.value as BookingStatus);
                            await loadWorkspace();
                          }}
                          className="px-2 py-1 border border-slate-300 rounded text-xs bg-white block w-40"
                        >
                          {[...BOOKING_STATUS_FLOW, 'Cancelled'].map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 8. PARTNER PERFORMANCE */}
        {section === 'performance' && data && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-3">Partner</th>
                  <th className="py-2.5 pr-3">Scorecard Total</th>
                  <th className="py-2.5 pr-3">Eligibility Band</th>
                  <th className="py-2.5 pr-3 text-right">Assigned</th>
                  <th className="py-2.5 pr-3 text-right">Completed</th>
                  <th className="py-2.5">Availability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.partners.map((p: any) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-3 font-semibold text-[#13315C]">{p.businessOrFullName}</td>
                    <td className="py-3 pr-3 font-mono-tabular font-bold">
                      {p.assessment ? `${p.assessment.totalScore}/100` : 'Not Assessed'}
                    </td>
                    <td className="py-3 pr-3">{p.assessment?.eligibilityBand || 'Pending'}</td>
                    <td className="py-3 pr-3 text-right font-mono-tabular">{p.totalAssignedCount}</td>
                    <td className="py-3 pr-3 text-right font-mono-tabular">{p.completedCount}</td>
                    <td className="py-3">{p.isAvailableNow ? 'Available' : 'Offline'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 9. CUSTOMER FEEDBACK */}
        {section === 'feedback' && data && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            {data.feedback.length === 0 ? (
              <p className="text-sm text-slate-500">
                No verified customer feedback has been submitted yet. Reviews appear strictly after completed bookings.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {data.feedback.map((f: any) => (
                  <div key={f.id} className="py-3 text-sm flex justify-between gap-4">
                    <div>
                      <p className="font-bold text-[#13315C]">
                        {f.customerName} · {f.serviceName} ({f.bookingId})
                      </p>
                      <p className="text-slate-600 text-xs mt-0.5">{f.comment}</p>
                    </div>
                    <span className="font-mono-tabular font-bold text-[#3E6DB3]">{f.rating} / 5</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 10. COMPLAINTS */}
        {section === 'complaints' && data && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            {data.complaints.length === 0 ? (
              <p className="text-sm text-slate-500">Zero open customer complaints.</p>
            ) : (
              data.complaints.map((c: any) => (
                <div key={c.id} className="p-4 border border-slate-200 rounded-xl space-y-2 text-xs">
                  <div className="flex justify-between font-bold text-[#13315C]">
                    <span>
                      {c.id} · {c.subject} ({c.customerName})
                    </span>
                    <span className={c.status === 'Resolved' ? 'text-emerald-700' : 'text-[#3E6DB3]'}>{c.status}</span>
                  </div>
                  <p className="text-slate-600">{c.description}</p>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <input
                      type="text"
                      value={resNotesById[c.id] || c.resolutionNote || ''}
                      onChange={(e) => setResNotesById({ ...resNotesById, [c.id]: e.target.value })}
                      placeholder="Resolution note"
                      className="flex-1 min-w-[200px] px-3 py-1.5 border border-slate-300 rounded"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await api.adminUpdateComplaint(c.id, 'Resolved', resNotesById[c.id] || 'Resolved by Ops');
                        await loadWorkspace();
                      }}
                      className="px-3 py-1.5 bg-emerald-700 text-white font-semibold rounded cursor-pointer"
                    >
                      Mark Resolved
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* 11. PROMOTIONS */}
        {section === 'promotions' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              {data.promotions.map((p: any) => (
                <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-5 flex justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono-tabular text-[#3E6DB3] font-bold">
                      {p.code} · {p.type} · Discount ₹{p.discountInr}
                    </p>
                    <h3 className="text-base font-bold text-[#13315C] mt-0.5">{p.title}</h3>
                    <p className="text-xs text-slate-600 mt-1">{p.terms}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Eligibility: {p.eligibility} · Expires: {p.expiresAt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.adminTogglePromotion(p.id, !p.isActive);
                      await loadWorkspace();
                      onCatalogChanged();
                    }}
                    className={`px-3 py-1.5 h-fit text-xs font-semibold rounded-lg cursor-pointer ${
                      p.isActive ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {p.isActive ? 'Active' : 'Paused'}
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.adminCreatePromotion({
                  code: promoCode,
                  title: promoTitle,
                  type: promoType,
                  discountInr: promoDiscount,
                  terms: promoTerms,
                  eligibility: promoEligibility,
                  localityFilter: promoLocality,
                  expiresAt: promoExpiry,
                });
                setPromoCode('');
                setPromoTitle('');
                setPromoTerms('');
                setOpMsg('Created promotional campaign.');
                await loadWorkspace();
                onCatalogChanged();
              }}
              className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 h-fit"
            >
              <h3 className="text-base font-bold text-[#13315C]">Create Campaign</h3>
              <input type="text" required value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} placeholder="Promo Code (e.g. WAKAD100)" className="w-full min-h-[38px] px-3 py-1.5 border border-slate-300 rounded text-xs font-mono-tabular uppercase" />
              <input type="text" required value={promoTitle} onChange={(e) => setPromoTitle(e.target.value)} placeholder="Campaign Title" className="w-full min-h-[38px] px-3 py-1.5 border border-slate-300 rounded text-xs" />
              <select value={promoType} onChange={(e) => setPromoType(e.target.value)} className="w-full min-h-[38px] px-3 py-1.5 border border-slate-300 rounded text-xs bg-white">
                <option value="First-Booking Fee Waiver">First-Booking Fee Waiver</option>
                <option value="Introductory Membership">Introductory Membership</option>
                <option value="Society Campaign">Society Campaign</option>
              </select>
              <input type="number" min={0} value={promoDiscount} onChange={(e) => setPromoDiscount(Number(e.target.value))} placeholder="Discount INR" className="w-full min-h-[38px] px-3 py-1.5 border border-slate-300 rounded text-xs font-mono-tabular" />
              <input type="text" required value={promoTerms} onChange={(e) => setPromoTerms(e.target.value)} placeholder="Configurable Terms" className="w-full min-h-[38px] px-3 py-1.5 border border-slate-300 rounded text-xs" />
              <input type="text" value={promoEligibility} onChange={(e) => setPromoEligibility(e.target.value)} placeholder="Eligibility" className="w-full min-h-[38px] px-3 py-1.5 border border-slate-300 rounded text-xs" />
              <div className="grid grid-cols-2 gap-2">
                <select value={promoLocality} onChange={(e) => setPromoLocality(e.target.value)} className="min-h-[38px] px-2 py-1.5 border border-slate-300 rounded text-xs bg-white">
                  <option value="ALL">All Localities</option>
                  {data.localities.map((l: any) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
                <input type="date" value={promoExpiry} onChange={(e) => setPromoExpiry(e.target.value)} className="min-h-[38px] px-2 py-1.5 border border-slate-300 rounded text-xs font-mono-tabular" />
              </div>
              <button type="submit" className="w-full min-h-[40px] fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer">
                Launch Campaign
              </button>
            </form>
          </div>
        )}

        {/* 12. REFERRALS */}
        {section === 'referrals' && data && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-3">ID</th>
                  <th className="py-2.5 pr-3">Type</th>
                  <th className="py-2.5 pr-3">Referrer</th>
                  <th className="py-2.5 pr-3">Referred</th>
                  <th className="py-2.5 pr-3">Reward</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.referrals.map((r: any) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-3 font-mono-tabular">{r.id}</td>
                    <td className="py-3 pr-3 font-semibold">{r.type}</td>
                    <td className="py-3 pr-3">{r.referrerName}</td>
                    <td className="py-3 pr-3">{r.referredName} ({r.referredContact})</td>
                    <td className="py-3 pr-3">{r.rewardDescription}</td>
                    <td className="py-3">
                      <select
                        value={r.status}
                        onChange={async (e) => {
                          await api.adminUpdateReferral(r.id, e.target.value as any);
                          await loadWorkspace();
                        }}
                        className="px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                      >
                        {['Invited', 'Registered', 'Qualified', 'Reward Credited'].map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 13. ANALYTICS (ALL 13 REQUIRED METRICS FROM LIVE DATA) */}
        {section === 'analytics' && data && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              All operational metrics below are computed live from the application data store (no synthetic percentages).
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {[
                ['Total Customers', data.analytics.totalCustomers],
                ['New Registrations (7d)', data.analytics.newRegistrations],
                ['Total Partners', data.analytics.totalPartners],
                ['Pending Partner Apps', data.analytics.pendingPartnerApplications],
                ['Active Partners', data.analytics.activePartners],
                ['Total Bookings', data.analytics.totalBookings],
                ['Pending Bookings', data.analytics.pendingBookings],
                ['Completed Bookings', data.analytics.completedBookings],
                ['Cancelled Bookings', data.analytics.cancelledBookings],
                ['Partner Acceptance Rate', `${data.analytics.partnerAcceptanceRatePct}%`],
                ['Avg Assignment Time', `${data.analytics.avgAssignmentTimeMinutes} mins`],
                ['Customer Repeat Rate', `${data.analytics.customerRepeatRatePct}%`],
                ['Complaint Rate', `${data.analytics.complaintRatePct}%`],
              ].map(([label, val]) => (
                <div key={label as string} className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="text-2xl font-extrabold font-mono-tabular text-[#13315C] mt-1">{val}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 14. SETTINGS & AUDIT LOGS */}
        {section === 'settings' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.adminUpdateSettings({
                  officialLogoUrl: setLogoUrl,
                  whatsappSupportNumber: setWhatsapp,
                  customerReferralRewardInr: setCustRef,
                  vendorReferralActivationBonusInr: setVendRef,
                });
                setOpMsg('Settings updated.');
                await loadWorkspace();
                onCatalogChanged();
              }}
              className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit"
            >
              <h2 className="text-base font-bold text-[#13315C]">Platform &amp; Brand Configuration</h2>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official FabGuard Logo Asset Path
                </label>
                <input
                  type="text"
                  value={setLogoUrl}
                  onChange={(e) => setSetLogoUrl(e.target.value)}
                  placeholder="/assets/aistudio/image_b4809411.png"
                  className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Calling, Complaints &amp; WhatsApp Number</label>
                <input
                  type="text"
                  value={setWhatsapp}
                  onChange={(e) => setSetWhatsapp(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono-tabular"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Referral (₹)</label>
                  <input
                    type="number"
                    value={setCustRef}
                    onChange={(e) => setSetCustRef(Number(e.target.value))}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Vendor Activation Bonus (₹)</label>
                  <input
                    type="number"
                    value={setVendRef}
                    onChange={(e) => setSetVendRef(Number(e.target.value))}
                    className="w-full min-h-[40px] px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono-tabular"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full min-h-[42px] fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer"
              >
                Save Settings
              </button>
            </form>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h2 className="text-base font-bold text-[#13315C]">Admin Audit Logs</h2>
              <div className="divide-y divide-slate-100 text-xs max-h-96 overflow-y-auto">
                {data.auditLogs.map((log: any) => (
                  <div key={log.id} className="py-2.5 flex justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#13315C]">
                        {log.action} · {log.targetType} ({log.targetId})
                      </p>
                      <p className="text-slate-600">{log.details}</p>
                    </div>
                    <span className="font-mono-tabular text-slate-400 shrink-0">
                      {new Date(log.timestamp).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
