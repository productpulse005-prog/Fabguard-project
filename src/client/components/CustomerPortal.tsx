import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HeartHandshake,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  User,
  Wrench,
} from 'lucide-react';
import { api, getAuthToken, type CatalogResponse } from '../api';
import {
  BOOKING_STATUS_FLOW,
  type Booking,
  type CustomerProfile,
  type FamilyRelationship,
} from '../../shared/types';
import { BrandLogo } from './BrandLogo';

interface CustomerPortalProps {
  catalog: CatalogResponse;
  customerProfile: CustomerProfile | null;
  onAuthenticated: (token: string, profile: CustomerProfile) => void;
  onLogout: () => void;
  onStartBooking: (preset?: {
    localityId?: string;
    categoryId?: string;
    familyMode?: boolean;
    applianceId?: string;
  }) => void;
  refreshSignal: number;
  requestedTab?: TabKey;
  requestedTabSeq?: number;
}

type TabKey = 'active' | 'history' | 'family' | 'appliances' | 'referrals' | 'support' | 'profile';

export const CustomerPortal: React.FC<CustomerPortalProps> = ({
  catalog,
  customerProfile,
  onAuthenticated,
  onLogout,
  onStartBooking,
  refreshSignal,
  requestedTab,
  requestedTabSeq = 0,
}) => {
  const [authView, setAuthView] = useState<'login' | 'register' | 'forgot'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [city, setCity] = useState('Pune');
  const [localityId, setLocalityId] = useState(catalog.localities[0]?.id || 'LOC-BANER');
  const [address, setAddress] = useState('');
  const [referralCodeUsed, setReferralCodeUsed] = useState('');

  // Forgot password fields
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devResetHint, setDevResetHint] = useState('');

  const [authError, setAuthError] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Dashboard state
  const [tab, setTab] = useState<TabKey>('active');
  const [dashboard, setDashboard] = useState<any | null>(null);
  const [dashError, setDashError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  // Cancellation confirmation modal
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Feedback form
  const [feedbackBookingId, setFeedbackBookingId] = useState<string | null>(null);
  const [fbRating, setFbRating] = useState(5);
  const [fbComment, setFbComment] = useState('');

  // Add family member form
  const [famRel, setFamRel] = useState<FamilyRelationship>('Parents');
  const [famName, setFamName] = useState('');
  const [famMobile, setFamMobile] = useState('');
  const [famLocalityId, setFamLocalityId] = useState(catalog.localities[0]?.id || 'LOC-BANER');
  const [famAddress, setFamAddress] = useState('');
  const [famNotes, setFamNotes] = useState('');

  // Referral invite form
  const [refName, setRefName] = useState('');
  const [refMobile, setRefMobile] = useState('');
  const [refSociety, setRefSociety] = useState('');

  // Support complaint form
  const [cmpBookingId, setCmpBookingId] = useState('');
  const [cmpSubject, setCmpSubject] = useState('');
  const [cmpDesc, setCmpDesc] = useState('');

  // Add Household Appliance form state
  const [showAddAppliance, setShowAddAppliance] = useState(false);
  const [appName, setAppName] = useState('');
  const [appType, setAppType] = useState('');
  const [appBrand, setAppBrand] = useState('');
  const [appModel, setAppModel] = useState('');
  const [appPurchaseYear, setAppPurchaseYear] = useState('');

  // Profile edit state
  const [profName, setProfName] = useState('');
  const [profMobile, setProfMobile] = useState('');
  const [profEmail, setProfEmail] = useState('');
  const [profCity, setProfCity] = useState('Pune');
  const [profLocalityId, setProfLocalityId] = useState('');
  const [profAddress, setProfAddress] = useState('');

  useEffect(() => {
    if (requestedTab) {
      setTab(requestedTab);
    }
  }, [requestedTab, requestedTabSeq]);

  const loadDashboard = async () => {
    if (!customerProfile) return;
    setDashError('');
    try {
      const data = await api.getCustomerDashboard();
      setDashboard(data);
      setProfName(data.profile.fullName);
      setProfMobile(data.profile.mobile || '');
      setProfEmail(data.profile.email || '');
      setProfCity(data.profile.city);
      setProfLocalityId(data.profile.localityId);
      setProfAddress(data.profile.address);
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to load customer dashboard.');
    }
  };

  useEffect(() => {
    if (customerProfile) {
      loadDashboard();
    } else {
      setDashboard(null);
    }
  }, [customerProfile?.id, refreshSignal]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const res = await api.login({ identifier, password, role: 'CUSTOMER' });
      onAuthenticated(res.token, res.profile as CustomerProfile);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const cleanEmail = email.trim().toLowerCase();
    const cleanMobile = mobile.replace(/\D/g, '');
    if (!cleanEmail && !cleanMobile) {
      setAuthError('Please enter either a Gmail/email address or a 10-digit mobile number.');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Please enter a valid Gmail or email address.');
      return;
    }
    if (cleanMobile && (cleanMobile.length !== 10 || !/^[6-9]/.test(cleanMobile))) {
      setAuthError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.registerCustomer({
        fullName,
        mobile: cleanMobile || undefined,
        email: cleanEmail || undefined,
        password: regPassword,
        city,
        localityId,
        address,
        referralCodeUsed: referralCodeUsed.trim() || undefined,
      });
      onAuthenticated(res.token, res.customer);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthMsg('');
    setLoading(true);
    try {
      const res = await api.forgotPassword(forgotEmail);
      setAuthMsg(res.message);
      if (res.devResetCode) {
        setDevResetHint(res.devResetCode);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to initiate reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const res = await api.resetPassword({ identifier: forgotEmail, resetCode, newPassword });
      setAuthMsg(res.message);
      setAuthView('login');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  if (!customerProfile) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="h-1 w-full fg-brand-gradient" />
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="space-y-2">
                <BrandLogo heightClass="h-8" />
                <div>
                  <p className="text-xs font-semibold text-[#3E6DB3]">FabGuard Customer Portal</p>
                  <h1 className="text-2xl font-bold text-[#13315C]">
                    {authView === 'login'
                      ? 'Customer Sign In'
                      : authView === 'register'
                      ? 'Create Your FabGuard Account'
                      : 'Reset Customer Password'}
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
                  Sign In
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
                  Register
                </button>
              </div>
            </div>

          {authError && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{authError}</div>
          )}
          {authMsg && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
              {authMsg}
            </div>
          )}

          {authView === 'login' && (
            <form onSubmit={handleLogin} className="max-w-lg space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Gmail / Email or 10-digit Mobile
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
                  placeholder="Enter password"
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setAuthView('forgot')}
                  className="text-xs font-semibold text-[#3E6DB3] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2.5 min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                </button>
              </div>
            </form>
          )}

          {authView === 'register' && (
            <form onSubmit={handleRegister} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm"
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
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Gmail / Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@gmail.com"
                      className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Mobile Number (10 digits)
                    </label>
                    <input
                      type="tel"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="98XXXXXXXX"
                      className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-mono-tabular"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Locality</label>
                <select
                  value={localityId}
                  onChange={(e) => setLocalityId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {catalog.localities.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.city} — {l.name} ({l.pinCodes[0]})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Flat / House No, Society, Street"
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Neighbour Referral Code (Optional)
                </label>
                <input
                  type="text"
                  value={referralCodeUsed}
                  onChange={(e) => setReferralCodeUsed(e.target.value.toUpperCase())}
                  placeholder="e.g. FG-ANANYA-BNR"
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm font-mono-tabular uppercase"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-3 min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {loading ? 'Creating Account...' : 'Create Customer Account'}
                </button>
              </div>
            </form>
          )}

          {authView === 'forgot' && (
            <div className="space-y-6 max-w-lg">
              <form onSubmit={handleForgotRequest} className="space-y-3">
                <label className="block text-sm font-semibold text-slate-700">
                  Registered Gmail / Email or 10-digit Mobile
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="you@gmail.com or 98XXXXXXXX"
                    className="flex-1 min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-4 py-2 min-h-[44px] fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Generate Code
                  </button>
                </div>
                {devResetHint && (
                  <p className="text-xs font-mono-tabular text-[#13315C] bg-[#EDF9F8] p-2 rounded border border-[#C4EBE9]">
                    Development Reset Code: {devResetHint}
                  </p>
                )}
              </form>

              <form onSubmit={handleResetSubmit} className="space-y-3 pt-4 border-t border-slate-200">
                <input
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.toUpperCase())}
                  placeholder="Enter Reset Code"
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono-tabular uppercase"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New Password (min 8 chars)"
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setAuthView('login')}
                    className="text-xs font-semibold text-[#3E6DB3] hover:underline cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-5 py-2.5 min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            </div>
          )}
          </div>
        </div>
      </div>
    );
  }

  const bookings: Booking[] = dashboard?.bookings || [];
  const activeBookings = bookings.filter((b) => b.status !== 'Completed' && b.status !== 'Cancelled');
  const pastBookings = bookings.filter((b) => b.status === 'Completed' || b.status === 'Cancelled');

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setActionMsg('');
    try {
      await api.cancelBooking(cancelTarget.id, cancelReason || 'Schedule changed');
      setCancelTarget(null);
      setCancelReason('');
      setActionMsg(`Booking ${cancelTarget.id} has been cancelled directly.`);
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    }
  };

  const handleQuoteDecision = async (bookingId: string, decision: 'Approved' | 'Declined') => {
    try {
      await api.respondQuotation(bookingId, decision);
      setActionMsg(`Quotation ${decision.toLowerCase()} for booking ${bookingId}.`);
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to respond to quotation.');
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackBookingId) return;
    try {
      await api.submitFeedback(feedbackBookingId, fbRating, fbComment);
      setFeedbackBookingId(null);
      setFbComment('');
      setActionMsg('Thank you! Your verified booking feedback has been recorded.');
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to submit feedback.');
    }
  };

  const handleAddFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.addFamilyRecipient({
        relationship: famRel,
        fullName: famName,
        mobile: famMobile,
        localityId: famLocalityId,
        address: famAddress,
        specialNotes: famNotes,
      });
      setFamName('');
      setFamMobile('');
      setFamAddress('');
      setFamNotes('');
      setActionMsg('Family recipient saved privately to your account.');
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to save family member.');
    }
  };

  const handleCreateReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCustomerReferral({
        referredName: refName,
        referredContact: refMobile,
        societyName: refSociety || undefined,
      });
      setRefName('');
      setRefMobile('');
      setRefSociety('');
      setActionMsg('Neighbour referral invite logged.');
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to send referral.');
    }
  };

  const handleCreateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createComplaint({
        bookingId: cmpBookingId || undefined,
        subject: cmpSubject,
        description: cmpDesc,
      });
      setCmpBookingId('');
      setCmpSubject('');
      setCmpDesc('');
      setActionMsg('Support complaint ticket submitted. Operations team notified.');
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to submit complaint.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setDashError('');
    setActionMsg('');
    try {
      const res = await api.updateCustomerProfile({
        fullName: profName,
        mobile: profMobile,
        email: profEmail,
        city: profCity,
        localityId: profLocalityId,
        address: profAddress,
      });
      onAuthenticated(getAuthToken() || '', res.profile);
      setActionMsg('Customer profile updated.');
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to update profile.');
    }
  };

  const handleAddAppliance = async (e: React.FormEvent) => {
    e.preventDefault();
    setDashError('');
    try {
      await api.addCustomerAppliance({
        name: appName.trim(),
        applianceType: appType.trim(),
        brand: appBrand.trim(),
        model: appModel.trim() || undefined,
        purchaseYear: appPurchaseYear ? Number(appPurchaseYear) : undefined,
      });
      setAppName('');
      setAppType('');
      setAppBrand('');
      setAppModel('');
      setAppPurchaseYear('');
      setShowAddAppliance(false);
      setActionMsg('Appliance added to My Appliances. Link it on future bookings to keep history organized.');
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof Error ? err.message : 'Failed to add appliance.');
    }
  };

  const rawSupportNumber = (catalog.settings.whatsappSupportNumber || '+91 72629 27177').trim();
  const phoneHref = `tel:${rawSupportNumber.replace(/[^\d+]/g, '')}`;
  const whatsappHref = `https://wa.me/${rawSupportNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
    `Hello FABGUARD Support, Customer ID ${customerProfile.id} needs help.`,
  )}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="h-1 w-full fg-brand-gradient" />
        <div className="p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <BrandLogo heightClass="h-7" />
              <p className="text-xs font-mono-tabular text-slate-500">
                Customer ID: {customerProfile.id} · {customerProfile.localityName} ({customerProfile.city})
              </p>
            </div>
            <h1 className="text-2xl font-bold text-[#13315C]">
              Welcome back, {customerProfile.fullName}
            </h1>
            <p className="text-xs text-slate-600">
              Private customer workspace — only your own bookings, family recipients, and appliance logs are accessible here.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onStartBooking({ localityId: customerProfile.localityId })}
              className="px-4 py-2.5 min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Book a Service</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2.5 min-h-[44px] bg-white hover:bg-[#EDF9F8] border border-slate-300 text-[#13315C] text-sm font-medium rounded-lg inline-flex items-center gap-2 cursor-pointer"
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
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
          {actionMsg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EDF9F8] border border-[#C4EBE9] rounded-xl w-fit">
        {(
          [
            ['active', `Active & Upcoming (${activeBookings.length})`],
            ['history', `Booking History (${pastBookings.length})`],
            ['family', `Family-Assisted (${dashboard?.familyRecipients?.length || 0})`],
            [
              'appliances',
              `My Appliances (${
                (dashboard?.appliances?.length || 0) > 0
                  ? dashboard.appliances.length
                  : dashboard?.applianceRecords?.length || 0
              })`,
            ],
            ['referrals', 'Referral Rewards'],
            ['support', 'Support & Complaints'],
            ['profile', 'Profile'],
          ] as [TabKey, string][]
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

      {/* TAB: ACTIVE & UPCOMING BOOKINGS */}
      {tab === 'active' && (
        <div className="space-y-4">
          {activeBookings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-base font-semibold text-[#13315C]">No active bookings right now</p>
              <p className="text-sm text-slate-600">
                Book an Electrical, Plumbing, or Appliance service in your neighbourhood in under 3 clicks.
              </p>
              <button
                type="button"
                onClick={() => onStartBooking({ localityId: customerProfile.localityId })}
                className="px-5 py-2.5 min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
              >
                Book a Service
              </button>
            </div>
          ) : (
            activeBookings.map((b) => {
              const quote = dashboard?.quotations?.find((q: any) => q.bookingId === b.id);
              const history = (dashboard?.bookingHistory || []).filter((h: any) => h.bookingId === b.id);
              const canCancel = !['Work in Progress', 'Completed', 'Cancelled'].includes(b.status);
              const currentIdx = BOOKING_STATUS_FLOW.indexOf(b.status);

              return (
                <div key={b.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                    <div>
                      <p className="text-xs font-mono-tabular text-slate-500">
                        Booking {b.id} · {b.categoryName} · {b.localityName} ({b.pinCode})
                        {b.isFamilyAssisted ? ` · Family-Assisted for ${b.familyRecipientName} (${b.familyRelationship})` : ''}
                      </p>
                      <h2 className="text-lg font-bold text-[#13315C] mt-1">{b.serviceName}</h2>
                      <p className="text-sm text-slate-600 mt-1">{b.issueDescription}</p>
                    </div>
                    <div className="text-right space-y-1">
                      <p className="text-sm font-bold text-[#3E6DB3]">{b.status}</p>
                      <p className="text-xs font-mono-tabular text-slate-600">
                        {b.preferredDate} · {b.preferredSlot}
                      </p>
                      <p className="text-xs text-slate-500">
                        Partner: {b.partnerName || b.expectedAssignmentWindow}
                      </p>
                    </div>
                  </div>

                  {/* Acknowledgement & Address */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-600 bg-slate-50 p-4 rounded-lg border border-slate-200">
                    <div>
                      <p className="font-semibold text-slate-800">Acknowledgement &amp; Service Address</p>
                      <p className="mt-0.5">{b.acknowledgementMessage}</p>
                      <p className="mt-1 text-slate-700">{b.serviceAddress}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">Visit Charge Transparency</p>
                      <p className="mt-0.5 font-mono-tabular">
                        Visit Fee: ₹{b.visitChargeInr}
                        {b.discountInr > 0 ? ` · Promo Discount: −₹${b.discountInr}` : ''} · Net Visit Due: ₹
                        {Math.max(0, b.visitChargeInr - b.discountInr)} (Pay after inspection)
                      </p>
                    </div>
                  </div>

                  {/* Pending Quotation Review */}
                  {quote && quote.status === 'Pending Customer Approval' && (
                    <div className="p-5 bg-[#EDF9F8] border border-[#33A4D2] rounded-xl space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#13315C]">
                            Itemized Quotation Awaiting Your Approval
                          </p>
                          <p className="text-xs text-slate-600">{quote.notes}</p>
                        </div>
                        <p className="text-lg font-extrabold font-mono-tabular text-[#13315C]">
                          Total ₹{quote.totalAmountInr}
                        </p>
                      </div>
                      <div className="divide-y divide-[#C4EBE9] border-t border-b border-[#C4EBE9]">
                        {quote.items.map((item: any) => (
                          <div key={item.id} className="py-2 flex items-center justify-between text-sm">
                            <span>
                              {item.label} <span className="text-xs text-slate-500">({item.type})</span>
                            </span>
                            <span className="font-mono-tabular font-semibold">
                              {item.amountInr < 0 ? `−₹${Math.abs(item.amountInr)}` : `₹${item.amountInr}`}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => handleQuoteDecision(b.id, 'Declined')}
                          className="px-4 py-2 min-h-[40px] bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-100 cursor-pointer"
                        >
                          Decline Additional Work
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuoteDecision(b.id, 'Approved')}
                          className="px-5 py-2 min-h-[40px] bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Approve Quotation &amp; Proceed
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Progress Steps */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                    {BOOKING_STATUS_FLOW.map((st, idx) => {
                      const done = currentIdx >= idx;
                      return (
                        <div
                          key={st}
                          className={`px-2.5 py-2 rounded-lg border text-xs flex items-center gap-1.5 ${
                            done ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-medium' : 'bg-slate-50 border-slate-200 text-slate-400'
                          }`}
                        >
                          {done ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <Clock className="w-3.5 h-3.5 shrink-0" />}
                          <span className="truncate">{st}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* History & Direct Cancellation */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
                    <div className="text-xs text-slate-500">
                      Latest update: {history[history.length - 1]?.note || b.acknowledgementMessage}
                    </div>
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(b)}
                        className="px-4 py-2 min-h-[40px] text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        Cancel Booking Directly
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: BOOKING HISTORY */}
      {tab === 'history' && (
        <div className="space-y-4">
          {pastBookings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
              No completed or cancelled bookings yet.
            </div>
          ) : (
            pastBookings.map((b) => {
              const hasFeedback = (dashboard?.feedback || []).some((f: any) => f.bookingId === b.id);
              const quote = dashboard?.quotations?.find((q: any) => q.bookingId === b.id);
              return (
                <div key={b.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono-tabular text-slate-500">
                        {b.id} · {b.preferredDate} · {b.localityName}
                      </p>
                      <h3 className="text-base font-bold text-[#13315C]">{b.serviceName}</h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Partner: {b.partnerName || 'Not assigned'} · {b.issueDescription}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`text-sm font-bold ${
                          b.status === 'Completed' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {b.status}
                      </span>
                      {quote && (
                        <p className="text-xs font-mono-tabular text-slate-600 mt-0.5">
                          Approved Total: ₹{quote.totalAmountInr}
                        </p>
                      )}
                    </div>
                  </div>
                  {b.cancellationReason && (
                    <p className="text-xs text-slate-500">Cancellation reason: {b.cancellationReason}</p>
                  )}
                  {b.status === 'Completed' && !hasFeedback && (
                    <div className="pt-2 border-t border-slate-100">
                      {feedbackBookingId === b.id ? (
                        <form onSubmit={handleFeedbackSubmit} className="space-y-3 bg-slate-50 p-4 rounded-lg">
                          <div className="flex items-center gap-3">
                            <label className="text-xs font-semibold text-slate-700">Rating (1–5):</label>
                            <select
                              value={fbRating}
                              onChange={(e) => setFbRating(Number(e.target.value))}
                              className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                            >
                              {[5, 4, 3, 2, 1].map((n) => (
                                <option key={n} value={n}>
                                  {n} / 5
                                </option>
                              ))}
                            </select>
                          </div>
                          <textarea
                            rows={2}
                            required
                            value={fbComment}
                            onChange={(e) => setFbComment(e.target.value)}
                            placeholder="Share honest feedback about punctuality, cleanliness, and repair clarity"
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setFeedbackBookingId(null)}
                              className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="px-4 py-1.5 fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              Submit Feedback
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setFeedbackBookingId(b.id)}
                          className="text-xs font-semibold text-[#3E6DB3] hover:underline cursor-pointer"
                        >
                          Submit Service Feedback
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: FAMILY-ASSISTED BOOKINGS */}
      {tab === 'family' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#13315C] flex items-center gap-2">
                    <HeartHandshake className="w-5 h-5 text-[#1E8E87]" />
                    <span>Saved Family Recipients</span>
                  </h2>
                  <p className="text-xs text-slate-600">
                    “Book for your loved ones, even when you’re not there.” Protected under your account only.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartBooking({ localityId: customerProfile.localityId, familyMode: true })}
                  className="px-3.5 py-2 min-h-[40px] fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Book for Family
                </button>
              </div>

              {(dashboard?.familyRecipients || []).length === 0 ? (
                <p className="text-sm text-slate-500 py-4">No family recipients saved yet.</p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {dashboard.familyRecipients.map((fr: any) => (
                    <div key={fr.id} className="py-3.5 flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-bold text-[#13315C]">
                          {fr.fullName} · <span className="text-[#3E6DB3] font-medium">{fr.relationship}</span>
                        </p>
                        <p className="text-xs text-slate-600 font-mono-tabular mt-0.5">
                          Mobile: {fr.mobile} · {fr.localityName}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">{fr.address}</p>
                        {fr.specialNotes && (
                          <p className="text-xs text-slate-500 mt-1">Note: {fr.specialNotes}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${fr.fullName}`}
                        onClick={async () => {
                          await api.deleteFamilyRecipient(fr.id);
                          await loadDashboard();
                        }}
                        className="p-2 text-slate-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-bold text-[#13315C]">Family-Assisted Booking History</h3>
              {bookings.filter((b) => b.isFamilyAssisted).length === 0 ? (
                <p className="text-sm text-slate-500">No family-assisted bookings yet.</p>
              ) : (
                bookings
                  .filter((b) => b.isFamilyAssisted)
                  .map((b) => (
                    <div key={b.id} className="p-3 bg-[#F7FAFC] border border-slate-200 rounded-lg text-xs flex justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#13315C]">
                          {b.id} · {b.serviceName} for {b.familyRecipientName} ({b.familyRelationship})
                        </p>
                        <p className="text-slate-600 mt-0.5">{b.serviceAddress}</p>
                      </div>
                      <span className="font-semibold text-[#3E6DB3] shrink-0">{b.status}</span>
                    </div>
                  ))
              )}
            </div>
          </div>

          <form onSubmit={handleAddFamily} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 h-fit">
            <h3 className="text-base font-bold text-[#13315C]">Add Family Recipient</h3>
            <select
              value={famRel}
              onChange={(e) => setFamRel(e.target.value as FamilyRelationship)}
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="Parents">Parents</option>
              <option value="Spouse">Spouse</option>
              <option value="Children">Children</option>
              <option value="Other">Other Family Member</option>
            </select>
            <input
              type="text"
              required
              value={famName}
              onChange={(e) => setFamName(e.target.value)}
              placeholder="Recipient Full Name"
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="tel"
              required
              value={famMobile}
              onChange={(e) => setFamMobile(e.target.value)}
              placeholder="10-digit Mobile Number"
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-tabular"
            />
            <select
              value={famLocalityId}
              onChange={(e) => setFamLocalityId(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              {catalog.localities.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.pinCodes[0]})
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={famAddress}
              onChange={(e) => setFamAddress(e.target.value)}
              placeholder="Full Pune Address"
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="text"
              value={famNotes}
              onChange={(e) => setFamNotes(e.target.value)}
              placeholder="Care instructions (e.g. Ring bell twice)"
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
            >
              Save Family Recipient
            </button>
          </form>
        </div>
      )}

      {/* TAB: MY APPLIANCES & HEALTH SERVICE HISTORY */}
      {tab === 'appliances' && (() => {
        const appliancesList: any[] = dashboard?.appliances || [];
        const allRecords: any[] = dashboard?.applianceRecords || [];
        const linkedRecordIds = new Set(
          appliancesList.flatMap((a) => (a.records || []).map((r: any) => r.id)),
        );
        const unlinkedRecords = allRecords.filter((r) => !linkedRecordIds.has(r.id));

        return (
          <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="text-lg font-bold text-[#13315C] flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-[#1E8E87]" />
                  <span>My Appliances — Service History &amp; Maintenance Log</span>
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Every service entry keeps <strong>Customer-Reported Issues</strong>,{' '}
                  <strong>Verified Technician Findings</strong>, and{' '}
                  <strong>Care Recommendations</strong> strictly separated. FABGUARD does not display automated failure or lifespan claims (predictive alerts remain a future roadmap feature).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddAppliance((v) => !v)}
                  className="px-4 py-2 min-h-[40px] bg-[#EDF9F8] hover:bg-[#C4EBE9] text-[#13315C] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{showAddAppliance ? 'Close Form' : 'Add Appliance'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onStartBooking({ localityId: customerProfile.localityId, categoryId: 'CAT-APPL' })
                  }
                  className="px-4 py-2 min-h-[40px] fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Book Appliance Service
                </button>
              </div>
            </div>

            {showAddAppliance && (
              <form
                onSubmit={handleAddAppliance}
                className="bg-white border border-[#C4EBE9] rounded-xl p-5 space-y-4"
              >
                <h3 className="text-sm font-bold text-[#13315C]">Register a Household Appliance</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <input
                    type="text"
                    required
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    placeholder="Label (e.g. Living Room AC)"
                    className="min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={appType}
                    onChange={(e) => setAppType(e.target.value)}
                    placeholder="Type (e.g. Split AC, Geyser)"
                    className="min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={appBrand}
                    onChange={(e) => setAppBrand(e.target.value)}
                    placeholder="Brand (e.g. Daikin, LG)"
                    className="min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <input
                    type="text"
                    value={appModel}
                    onChange={(e) => setAppModel(e.target.value)}
                    placeholder="Model (optional)"
                    className="min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <input
                    type="number"
                    min={1990}
                    max={new Date().getFullYear()}
                    value={appPurchaseYear}
                    onChange={(e) => setAppPurchaseYear(e.target.value)}
                    placeholder="Purchase Year (e.g. 2022)"
                    className="min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-tabular"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddAppliance(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 min-h-[40px] fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Save Appliance
                  </button>
                </div>
              </form>
            )}

            {appliancesList.length === 0 && unlinkedRecords.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
                No household appliances or service logs recorded yet. Add an appliance or book an Appliance Repair inspection to start your timeline.
              </div>
            ) : (
              <div className="space-y-5">
                {appliancesList.map((appItem: any) => (
                  <article
                    key={appItem.id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                  >
                    {/* Appliance Metadata Header */}
                    <div className="p-5 bg-[#F7FAFC] border-b border-slate-200 flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-xs font-mono-tabular text-slate-500">
                          {appItem.id} · {appItem.applianceType}
                          {appItem.purchaseYear ? ` · Purchased ${appItem.purchaseYear}` : ''} · Approx Age:{' '}
                          {appItem.approximateAgeYears} yrs
                        </p>
                        <h3 className="text-lg font-bold text-[#13315C]">{appItem.name}</h3>
                        <p className="text-xs text-slate-600">
                          Brand: <strong className="text-[#13315C]">{appItem.brand}</strong>
                          {appItem.model ? (
                            <>
                              {' '}
                              · Model: <span className="font-mono-tabular">{appItem.model}</span>
                            </>
                          ) : null}
                          {appItem.lastServiceDate ? (
                            <>
                              {' '}
                              · Last Service:{' '}
                              <span className="font-mono-tabular font-semibold">
                                {new Date(appItem.lastServiceDate).toLocaleDateString('en-IN')}
                              </span>
                            </>
                          ) : (
                            ' · No completed FABGUARD visits logged yet'
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        {appItem.recordedCondition ? (
                          <span
                            className={`text-xs font-bold inline-flex items-center gap-1 ${
                              appItem.recordedCondition === 'Good'
                                ? 'text-emerald-700'
                                : appItem.recordedCondition === 'Monitor'
                                ? 'text-amber-700'
                                : 'text-red-700'
                            }`}
                          >
                            {appItem.recordedCondition === 'Good' ? (
                              <CheckCircle2 className="w-4 h-4" />
                            ) : (
                              <AlertTriangle className="w-4 h-4" />
                            )}
                            Condition: {appItem.recordedCondition}
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-slate-500">No Inspection Yet</span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onStartBooking({
                              localityId: customerProfile.localityId,
                              categoryId: 'CAT-APPL',
                              applianceId: appItem.id,
                            })
                          }
                          className="px-3.5 py-2 min-h-[38px] fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Book Service for This Appliance
                        </button>
                      </div>
                    </div>

                    <div className="p-5 space-y-5">
                      {/* Chronological Service Timeline */}
                      {(appItem.records || []).length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No repair visits recorded for this appliance yet. Link it on your next booking to store inspection findings here.
                        </p>
                      ) : (
                        <div className="space-y-4">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Chronological Service History ({appItem.records.length})
                          </p>
                          <div className="space-y-3">
                            {appItem.records.map((rec: any) => (
                              <div
                                key={rec.id}
                                className="border border-slate-200 rounded-xl p-4 space-y-3 bg-white"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                                  <p className="text-xs font-mono-tabular font-semibold text-[#13315C]">
                                    {new Date(rec.recordedAt).toLocaleDateString('en-IN', {
                                      day: '2-digit',
                                      month: 'short',
                                      year: 'numeric',
                                    })}{' '}
                                    · Log {rec.id}
                                    {rec.bookingId ? ` · Booking ${rec.bookingId}` : ''}
                                  </p>
                                  <div className="flex items-center gap-3 text-xs">
                                    <span className="text-slate-600">
                                      Partner: <strong className="text-[#13315C]">{rec.partnerName || 'FABGUARD Partner'}</strong>
                                    </span>
                                    <span
                                      className={`font-bold ${
                                        rec.condition === 'Good'
                                          ? 'text-emerald-700'
                                          : rec.condition === 'Monitor'
                                          ? 'text-amber-700'
                                          : 'text-red-700'
                                      }`}
                                    >
                                      {rec.condition}
                                    </span>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                                    <p className="font-bold text-slate-700">1. Customer-Reported Issue</p>
                                    <p className="text-slate-600 leading-relaxed">{rec.reportedIssue}</p>
                                  </div>

                                  <div className="p-3 bg-[#EDF9F8]/70 border border-[#C4EBE9] rounded-lg space-y-1.5">
                                    <p className="font-bold text-[#13315C]">
                                      2. Verified Technician Findings &amp; Repair
                                    </p>
                                    <p className="text-slate-700">
                                      <strong>Diagnosis:</strong> {rec.diagnosis}
                                    </p>
                                    <p className="text-slate-700">
                                      <strong>Work Performed:</strong> {rec.repairPerformed}
                                    </p>
                                    <p className="text-slate-700">
                                      <strong>Parts Replaced:</strong>{' '}
                                      {rec.partsReplaced?.length > 0 ? rec.partsReplaced.join(', ') : 'None'}
                                    </p>
                                    {rec.technicianObservations && (
                                      <p className="text-slate-700">
                                        <strong>Observations:</strong> {rec.technicianObservations}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {rec.maintenanceRecommendations?.length > 0 && (
                                  <div className="p-3 bg-white border border-slate-200 rounded-lg text-xs space-y-1">
                                    <p className="font-bold text-[#3E6DB3]">
                                      3. Recorded Maintenance Recommendations (General Upkeep)
                                    </p>
                                    <ul className="list-disc pl-4 text-slate-700 space-y-0.5">
                                      {rec.maintenanceRecommendations.map((tip: string, i: number) => (
                                        <li key={i}>{tip}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {appItem.maintenanceRecommendations?.length > 0 && (
                        <div className="p-4 bg-[#EDF9F8]/50 border border-[#C4EBE9] rounded-lg text-xs space-y-1.5">
                          <p className="font-bold text-[#13315C]">
                            Consolidated Care Checklist for {appItem.name}
                          </p>
                          <ul className="list-disc pl-4 text-slate-700 space-y-0.5">
                            {appItem.maintenanceRecommendations.map((tip: string, i: number) => (
                              <li key={i}>{tip}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </article>
                ))}

                {unlinkedRecords.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Additional Inspection Logs
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {unlinkedRecords.map((rec: any) => (
                        <div key={rec.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5 text-xs">
                          <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
                            <div>
                              <p className="font-mono-tabular text-slate-500">
                                {rec.id} · {new Date(rec.recordedAt).toLocaleDateString('en-IN')}
                              </p>
                              <h3 className="text-sm font-bold text-[#13315C] mt-0.5">
                                {rec.applianceType} · {rec.brand}
                              </h3>
                            </div>
                            <span className="font-bold text-[#3E6DB3]">{rec.condition}</span>
                          </div>
                          <p>
                            <strong>Customer-Reported Issue:</strong> {rec.reportedIssue}
                          </p>
                          <p>
                            <strong>Technician Diagnosis:</strong> {rec.diagnosis}
                          </p>
                          <p>
                            <strong>Repair Performed:</strong> {rec.repairPerformed}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB: REFERRAL REWARDS */}
      {tab === 'referrals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#13315C]">Neighbourhood &amp; Housing Society Referrals</h2>
              <p className="text-sm text-slate-600 mt-1">
                Share your referral code with neighbours in Pune. Rewards unlock after their first eligible completed booking.
              </p>
            </div>
            <div className="p-4 bg-[#EDF9F8] border border-[#C4EBE9] rounded-lg flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-600">Your Personal Referral Code</p>
                <p className="text-lg font-mono-tabular font-extrabold text-[#13315C]">
                  {customerProfile.referralCode}
                </p>
              </div>
              {customerProfile.introMembershipActiveUntil && (
                <div className="text-right text-xs">
                  <p className="font-semibold text-emerald-700">Introductory Care Pass Active</p>
                  <p className="text-slate-500 font-mono-tabular">
                    Valid until {new Date(customerProfile.introMembershipActiveUntil).toLocaleDateString('en-IN')}
                  </p>
                </div>
              )}
            </div>

            <div className="divide-y divide-slate-200">
              {(dashboard?.referrals || []).map((r: any) => (
                <div key={r.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold text-[#13315C]">{r.referredName}</p>
                    <p className="text-xs text-slate-500">
                      {r.societyName ? `${r.societyName} · ` : ''}
                      {r.rewardDescription}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#3E6DB3]">{r.status}</span>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleCreateReferral} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3 h-fit">
            <h3 className="text-base font-bold text-[#13315C]">Invite a Neighbour or Society</h3>
            <input
              type="text"
              required
              value={refName}
              onChange={(e) => setRefName(e.target.value)}
              placeholder="Neighbour Full Name"
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              type="tel"
              required
              value={refMobile}
              onChange={(e) => setRefMobile(e.target.value)}
              placeholder="10-digit Mobile Number"
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-tabular"
            />
            <input
              type="text"
              value={refSociety}
              onChange={(e) => setRefSociety(e.target.value)}
              placeholder="Housing Society / RWA Name (Optional)"
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
            >
              Send Referral Invite
            </button>
          </form>
        </div>
      )}

      {/* TAB: SUPPORT & COMPLAINTS */}
      {tab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#13315C]">In-App Support Tickets</h2>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={phoneHref}
                  className="px-3.5 py-2 bg-[#EDF9F8] hover:bg-[#C4EBE9] border border-[#C4EBE9] text-[#13315C] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Phone className="w-4 h-4 text-[#1E8E87]" />
                  <span>Call &amp; Complaints: {rawSupportNumber}</span>
                </a>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp Support</span>
                </a>
              </div>
            </div>
            {(dashboard?.complaints || []).length === 0 ? (
              <p className="text-sm text-slate-500">No complaints raised.</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {dashboard.complaints.map((c: any) => (
                  <div key={c.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#13315C]">
                        {c.subject} {c.bookingId ? `(${c.bookingId})` : ''}
                      </p>
                      <span className={`text-xs font-semibold ${c.status === 'Resolved' ? 'text-emerald-700' : 'text-[#3E6DB3]'}`}>
                        {c.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{c.description}</p>
                    {c.resolutionNote && (
                      <p className="text-xs text-emerald-800 font-medium">Resolution: {c.resolutionNote}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleCreateComplaint} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3 h-fit">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#13315C]">Raise a Complaint</h3>
              <p className="text-xs text-slate-600">
                Or call our Customer Calling &amp; Complaints line directly at{' '}
                <a href={phoneHref} className="font-mono-tabular font-semibold text-[#3E6DB3] hover:underline">
                  {rawSupportNumber}
                </a>
                .
              </p>
            </div>
            <select
              value={cmpBookingId}
              onChange={(e) => setCmpBookingId(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="">General Account / Service Query</option>
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id} — {b.serviceName}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={cmpSubject}
              onChange={(e) => setCmpSubject(e.target.value)}
              placeholder="Subject"
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <textarea
              rows={3}
              required
              value={cmpDesc}
              onChange={(e) => setCmpDesc(e.target.value)}
              placeholder="Describe the concern clearly"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
            >
              Submit Complaint
            </button>
          </form>
        </div>
      )}

      {/* TAB: PROFILE MANAGEMENT */}
      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-4">
          <h2 className="text-lg font-bold text-[#13315C] flex items-center gap-2">
            <User className="w-5 h-5 text-[#1E8E87]" />
            <span>Profile &amp; Residence Details</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={profName}
                onChange={(e) => setProfName(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Gmail / Email (keep email or mobile)
              </label>
              <input
                type="email"
                value={profEmail}
                onChange={(e) => setProfEmail(e.target.value)}
                placeholder="name@gmail.com"
                className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Mobile Number (keep email or mobile)
              </label>
              <input
                type="tel"
                value={profMobile}
                onChange={(e) => setProfMobile(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
              <input
                type="text"
                required
                value={profCity}
                onChange={(e) => setProfCity(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Locality</label>
              <select
                value={profLocalityId}
                onChange={(e) => setProfLocalityId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                {catalog.localities.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.pinCodes[0]})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Address</label>
              <input
                type="text"
                required
                value={profAddress}
                onChange={(e) => setProfAddress(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
          >
            Save Profile Changes
          </button>
        </form>
      )}

      {/* Direct Cancellation Confirmation Dialog */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#13315C]">Confirm Direct Cancellation</h3>
            <p className="text-sm text-slate-600">
              Booking <span className="font-mono-tabular font-semibold">{cancelTarget.id}</span> ({cancelTarget.serviceName}).
              Free cancellation applies up to 2–3 hours prior to your slot; no email or WhatsApp follow-up required.
            </p>
            <input
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Optional reason (e.g. Need to reschedule)"
              className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 min-h-[40px] text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="px-4 py-2 min-h-[40px] bg-red-700 hover:bg-red-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
