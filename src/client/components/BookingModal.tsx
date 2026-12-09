import React, { useMemo, useState } from 'react';
import { CheckCircle2, HeartHandshake, MapPin, ShieldCheck, Wrench, X } from 'lucide-react';
import { api, type CatalogResponse } from '../api';
import type { CustomerProfile, FamilyRecipient, FamilyRelationship } from '../../shared/types';
import { BrandLogo } from './BrandLogo';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalog: CatalogResponse;
  customerProfile: CustomerProfile | null;
  familyRecipients: FamilyRecipient[];
  customerAppliances?: any[];
  initialLocalityId?: string;
  initialCategoryId?: string;
  initialServiceId?: string;
  initialFamilyMode?: boolean;
  initialApplianceId?: string;
  onCustomerAuthenticated: (token: string, profile: CustomerProfile) => void;
  onBookingCreated: (booking: any) => void;
}

const TIME_SLOTS = [
  '09:00 AM – 11:00 AM',
  '11:00 AM – 01:00 PM',
  '02:00 PM – 04:00 PM',
  '04:00 PM – 06:00 PM',
];

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  catalog,
  customerProfile,
  familyRecipients,
  customerAppliances = [],
  initialLocalityId,
  initialCategoryId,
  initialServiceId,
  initialFamilyMode = false,
  initialApplianceId,
  onCustomerAuthenticated,
  onBookingCreated,
}) => {
  const operationalLocalities = catalog.localities.filter((l) => l.isOperational);
  const defaultLocality =
    operationalLocalities.find((l) => l.id === initialLocalityId) || operationalLocalities[0];

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [localityId, setLocalityId] = useState(defaultLocality?.id || '');
  const [categoryId, setCategoryId] = useState(initialCategoryId || 'CAT-ELEC');
  const [serviceId, setServiceId] = useState(initialServiceId || '');
  const [issueDescription, setIssueDescription] = useState('');
  const [preferredDate, setPreferredDate] = useState(() => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return tomorrow.toISOString().split('T')[0];
  });
  const [preferredSlot, setPreferredSlot] = useState(TIME_SLOTS[0]);
  const [serviceAddress, setServiceAddress] = useState(customerProfile?.address || '');
  const [promoCode, setPromoCode] = useState('');

  // Family-Assisted state
  const [isFamilyAssisted, setIsFamilyAssisted] = useState(initialFamilyMode);
  const [selectedFamilyId, setSelectedFamilyId] = useState(familyRecipients[0]?.id || 'NEW');
  const [famRel, setFamRel] = useState<FamilyRelationship>('Parents');
  const [famName, setFamName] = useState('');
  const [famMobile, setFamMobile] = useState('');
  const [famAddress, setFamAddress] = useState('');
  const [famNotes, setFamNotes] = useState('');

  // Appliance Health linkage state
  const [applianceMode, setApplianceMode] = useState<'none' | 'existing' | 'new'>(() =>
    initialApplianceId ? 'existing' : 'none',
  );
  const [selectedApplianceId, setSelectedApplianceId] = useState(
    initialApplianceId || customerAppliances[0]?.id || '',
  );
  const [newAppName, setNewAppName] = useState('');
  const [newAppType, setNewAppType] = useState('');
  const [newAppBrand, setNewAppBrand] = useState('');
  const [newAppModel, setNewAppModel] = useState('');
  const [newAppYear, setNewAppYear] = useState('');

  // Inline Customer Auth if not signed in
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regAddress, setRegAddress] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<any | null>(null);

  const selectedLocality = catalog.localities.find((l) => l.id === localityId) || defaultLocality;

  const bookableCategories = useMemo(() => {
    if (!selectedLocality) return [];
    return catalog.categories.filter((cat) => {
      const avail = selectedLocality.categoryAvailability.find((c) => c.categoryId === cat.id);
      return Boolean(avail?.isBookable);
    });
  }, [catalog.categories, selectedLocality]);

  const activeCategory =
    bookableCategories.find((c) => c.id === categoryId) || bookableCategories[0] || null;
  const activeService =
    activeCategory?.services.find((s) => s.id === serviceId) || activeCategory?.services[0] || null;
  const activePricing = catalog.pricingRules.find((p) => p.categoryId === activeCategory?.id);

  const matchedPromo = catalog.promotions.find(
    (p) =>
      p.code === promoCode.trim().toUpperCase() &&
      p.isActive &&
      (p.localityFilter === 'ALL' || p.localityFilter === localityId),
  );
  const discountPreview =
    activeService && matchedPromo ? Math.min(activeService.visitChargeInr, matchedPromo.discountInr) : 0;

  const showApplianceSection = Boolean(
    activeCategory?.id === 'CAT-APPL' || activeService?.supportsApplianceHealth || initialApplianceId,
  );
  const chosenExistingAppliance = customerAppliances.find((a) => a.id === selectedApplianceId) || null;

  if (!isOpen) return null;

  const handleInlineAuth = async () => {
    setError('');
    if (authMode === 'register') {
      const cleanEmail = regEmail.trim().toLowerCase();
      const cleanMobile = regMobile.replace(/\D/g, '');
      if (!cleanEmail && !cleanMobile) {
        setError('Please enter either a Gmail/email address or a 10-digit mobile number.');
        return;
      }
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setError('Please enter a valid Gmail or email address.');
        return;
      }
      if (cleanMobile && (cleanMobile.length !== 10 || !/^[6-9]/.test(cleanMobile))) {
        setError('Please enter a valid 10-digit Indian mobile number.');
        return;
      }
    }
    setSubmitting(true);
    try {
      if (authMode === 'login') {
        const res = await api.login({ identifier: loginIdentifier, password: loginPassword, role: 'CUSTOMER' });
        onCustomerAuthenticated(res.token, res.profile as CustomerProfile);
      } else {
        const cleanEmail = regEmail.trim().toLowerCase();
        const cleanMobile = regMobile.replace(/\D/g, '');
        const res = await api.registerCustomer({
          fullName: regName,
          mobile: cleanMobile || undefined,
          email: cleanEmail || undefined,
          password: regPassword,
          city: selectedLocality?.city || 'Pune',
          localityId,
          address: regAddress || serviceAddress,
        });
        onCustomerAuthenticated(res.token, res.customer);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitBooking = async () => {
    if (!activeCategory || !activeService || !selectedLocality) {
      setError('Please select an operational locality and bookable service.');
      return;
    }
    if (!issueDescription.trim()) {
      setError('Please describe the issue briefly so our technician comes prepared.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await api.createBooking({
        localityId: selectedLocality.id,
        categoryId: activeCategory.id,
        serviceId: activeService.id,
        issueDescription: issueDescription.trim(),
        preferredDate,
        preferredSlot,
        serviceAddress: isFamilyAssisted ? undefined : serviceAddress || customerProfile?.address,
        promoCode: promoCode.trim() || undefined,
        isFamilyAssisted,
        familyRecipientId: isFamilyAssisted && selectedFamilyId !== 'NEW' ? selectedFamilyId : undefined,
        newFamilyRecipient:
          isFamilyAssisted && selectedFamilyId === 'NEW'
            ? {
                relationship: famRel,
                fullName: famName,
                mobile: famMobile,
                address: famAddress,
                specialNotes: famNotes,
              }
            : undefined,
        applianceId:
          showApplianceSection && applianceMode === 'existing' && selectedApplianceId
            ? selectedApplianceId
            : undefined,
        newAppliance:
          showApplianceSection && applianceMode === 'new' && newAppType.trim() && newAppBrand.trim()
            ? {
                name: newAppName.trim() || `${newAppBrand.trim()} ${newAppType.trim()}`,
                applianceType: newAppType.trim(),
                brand: newAppBrand.trim(),
                model: newAppModel.trim() || undefined,
                purchaseYear: newAppYear ? Number(newAppYear) : undefined,
              }
            : undefined,
      });
      setConfirmedBooking(res.booking);
      onBookingCreated(res.booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[92vh] overflow-y-auto">
        <div className="h-1 w-full fg-brand-gradient sticky top-0 z-20" />
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-1 bg-white z-10">
          <div className="flex items-center gap-3.5 min-w-0">
            <BrandLogo heightClass="h-7 hidden sm:block" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#3E6DB3]">
                {confirmedBooking ? 'Booking Acknowledgement' : `Step ${step} of 3 · Fast Neighbourhood Booking`}
              </p>
              <h2 className="text-lg font-bold text-[#13315C] truncate">
                {confirmedBooking ? `Confirmed Request: ${confirmedBooking.id}` : 'Book a Verified FabGuard Service'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close booking dialog"
            onClick={onClose}
            className="p-2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 hover:bg-[#EDF9F8] rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">{error}</div>
          )}

          {confirmedBooking ? (
            <div className="space-y-5">
              <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-emerald-800 font-bold text-base">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Booking Acknowledged · ID {confirmedBooking.id}</span>
                </div>
                <p className="text-sm text-emerald-900">{confirmedBooking.acknowledgementMessage}</p>
                <p className="text-xs text-emerald-800 font-medium">
                  Assignment Window: {confirmedBooking.expectedAssignmentWindow}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border border-slate-200 rounded-xl p-5">
                <div>
                  <p className="text-xs text-slate-500">Service</p>
                  <p className="font-semibold text-[#13315C]">{confirmedBooking.serviceName}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Locality &amp; PIN</p>
                  <p className="font-semibold text-slate-900">
                    {confirmedBooking.localityName} ({confirmedBooking.pinCode})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Appointment</p>
                  <p className="font-mono-tabular font-semibold text-slate-900">
                    {confirmedBooking.preferredDate} · {confirmedBooking.preferredSlot}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Visit Charge &amp; Payment Status</p>
                  <p className="font-semibold text-slate-900 font-mono-tabular">
                    ₹{Math.max(0, confirmedBooking.visitChargeInr - confirmedBooking.discountInr)} due after inspection
                    {confirmedBooking.discountInr > 0 ? ` (₹${confirmedBooking.discountInr} promo applied)` : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
                >
                  View in My Dashboard
                </button>
              </div>
            </div>
          ) : step === 1 ? (
            /* STEP 1: Locality + Category + Service Selection */
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-[#13315C] mb-1.5">
                  1. Select Operational Locality
                </label>
                <select
                  value={localityId}
                  onChange={(e) => {
                    setLocalityId(e.target.value);
                    setServiceId('');
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-medium"
                >
                  {catalog.localities.map((loc) => (
                    <option key={loc.id} value={loc.id} disabled={!loc.isOperational}>
                      {loc.city} — {loc.name} ({loc.pinCodes[0]}) {loc.isOperational ? '' : '— Coming Soon'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#13315C] mb-2">
                  2. Select Service Category (Live Availability in {selectedLocality?.name})
                </label>
                {bookableCategories.length === 0 ? (
                  <div className="p-4 bg-[#EDF9F8] border border-[#C4EBE9] rounded-lg text-sm text-[#13315C]">
                    No categories are active in this locality yet. Choose an operational locality from the dropdown above.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {bookableCategories.map((cat) => {
                      const active = activeCategory?.id === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setCategoryId(cat.id);
                            setServiceId(cat.services[0]?.id || '');
                          }}
                          className={`p-3.5 text-left rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'border-[#33A4D2] bg-[#EDF9F8] ring-1 ring-[#33A4D2]'
                              : 'border-slate-200 hover:border-[#C4EBE9] bg-white'
                          }`}
                        >
                          <p className="text-sm font-bold text-[#13315C]">{cat.name}</p>
                          <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{cat.summary}</p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {activeCategory && (
                <div>
                  <label className="block text-sm font-semibold text-[#13315C] mb-2">
                    3. Select Specific Service Requirement
                  </label>
                  <div className="space-y-2">
                    {activeCategory.services.map((srv) => {
                      const selected = activeService?.id === srv.id;
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => setServiceId(srv.id)}
                          className={`w-full p-3.5 text-left rounded-lg border flex flex-wrap items-center justify-between gap-3 cursor-pointer ${
                            selected
                              ? 'border-[#33A4D2] bg-[#EDF9F8] ring-1 ring-[#33A4D2]'
                              : 'border-slate-200 hover:border-[#C4EBE9] bg-white'
                          }`}
                        >
                          <div>
                            <p className="text-sm font-semibold text-[#13315C]">{srv.name}</p>
                            <p className="text-xs text-slate-600 mt-0.5">{srv.description}</p>
                            <p className="text-xs text-slate-500 mt-1">
                              Indicative repair labour: {srv.estimatedLabourRange}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-bold font-mono-tabular text-[#13315C]">
                              ₹{srv.visitChargeInr}
                            </p>
                            <p className="text-xs text-slate-500">Visit Charge</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={!activeService}
                  onClick={() => setStep(2)}
                  className="px-6 py-3 min-h-[44px] fg-btn-primary disabled:opacity-50 text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Continue to Details &amp; Slot
                </button>
              </div>
            </div>
          ) : step === 2 ? (
            /* STEP 2: Issue Description, Family-Assisted Toggle, Slot & Address */
            <div className="space-y-5">
              {/* Self vs Family-Assisted Toggle */}
              <div className="p-4 bg-[#EDF9F8]/60 border border-[#C4EBE9] rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <HeartHandshake className="w-4 h-4 text-[#1E8E87]" />
                    <span className="text-sm font-bold text-[#13315C]">Who is this booking for?</span>
                  </div>
                  <div className="inline-flex p-1 bg-white border border-[#C4EBE9] rounded-lg">
                    <button
                      type="button"
                      onClick={() => setIsFamilyAssisted(false)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                        !isFamilyAssisted ? 'bg-[#13315C] text-white' : 'text-slate-600'
                      }`}
                    >
                      For Myself
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsFamilyAssisted(true)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                        isFamilyAssisted ? 'bg-[#13315C] text-white' : 'text-slate-600'
                      }`}
                    >
                      For Parents / Family
                    </button>
                  </div>
                </div>

                {isFamilyAssisted && (
                  <div className="space-y-3 pt-2 border-t border-[#C4EBE9]">
                    {familyRecipients.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {familyRecipients.map((fr) => (
                          <button
                            key={fr.id}
                            type="button"
                            onClick={() => setSelectedFamilyId(fr.id)}
                            className={`px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                              selectedFamilyId === fr.id
                                ? 'border-[#33A4D2] bg-white text-[#13315C] font-semibold ring-1 ring-[#33A4D2]'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            {fr.fullName} ({fr.relationship})
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setSelectedFamilyId('NEW')}
                          className={`px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                            selectedFamilyId === 'NEW'
                              ? 'border-[#33A4D2] bg-white text-[#13315C] font-semibold ring-1 ring-[#33A4D2]'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          + Add New Family Member
                        </button>
                      </div>
                    )}

                    {(familyRecipients.length === 0 || selectedFamilyId === 'NEW') && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <select
                          value={famRel}
                          onChange={(e) => setFamRel(e.target.value as FamilyRelationship)}
                          className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                        >
                          <option value="Parents">Parents</option>
                          <option value="Spouse">Spouse</option>
                          <option value="Children">Children</option>
                          <option value="Other">Other Family Member</option>
                        </select>
                        <input
                          type="text"
                          value={famName}
                          onChange={(e) => setFamName(e.target.value)}
                          placeholder="Recipient Full Name"
                          className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                        />
                        <input
                          type="tel"
                          value={famMobile}
                          onChange={(e) => setFamMobile(e.target.value)}
                          placeholder="Recipient 10-digit Mobile"
                          className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono-tabular"
                        />
                        <input
                          type="text"
                          value={famNotes}
                          onChange={(e) => setFamNotes(e.target.value)}
                          placeholder="Special note (e.g. Call me before quotation)"
                          className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                        />
                        <input
                          type="text"
                          value={famAddress}
                          onChange={(e) => setFamAddress(e.target.value)}
                          placeholder={`Full Address in ${selectedLocality?.name}`}
                          className="sm:col-span-2 min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {showApplianceSection && (
                <div className="p-4 bg-[#F7FAFC] border border-slate-200 rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-[#1E8E87]" />
                      <div>
                        <p className="text-sm font-bold text-[#13315C]">
                          Link Appliance for Service History (Optional)
                        </p>
                        <p className="text-xs text-slate-600">
                          Associate this booking with an appliance to keep technician logs together.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setApplianceMode('none')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                        applianceMode === 'none'
                          ? 'bg-[#13315C] text-white border-[#13315C]'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      Skip for Now
                    </button>
                    {customerAppliances.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setApplianceMode('existing');
                          if (!selectedApplianceId && customerAppliances[0]?.id) {
                            setSelectedApplianceId(customerAppliances[0].id);
                          }
                        }}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                          applianceMode === 'existing'
                            ? 'bg-[#13315C] text-white border-[#13315C]'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        Saved Appliance ({customerAppliances.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setApplianceMode('new')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                        applianceMode === 'new'
                          ? 'bg-[#13315C] text-white border-[#13315C]'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      + Add New Appliance
                    </button>
                  </div>

                  {applianceMode === 'existing' && customerAppliances.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {customerAppliances.map((appItem) => (
                        <button
                          key={appItem.id}
                          type="button"
                          onClick={() => setSelectedApplianceId(appItem.id)}
                          className={`p-3 text-left rounded-lg border cursor-pointer ${
                            selectedApplianceId === appItem.id
                              ? 'border-[#33A4D2] bg-white ring-1 ring-[#33A4D2]'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <p className="text-xs font-bold text-[#13315C]">{appItem.name}</p>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            {appItem.brand} {appItem.model ? `· ${appItem.model}` : ''}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}

                  {applianceMode === 'new' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <input
                        type="text"
                        value={newAppName}
                        onChange={(e) => setNewAppName(e.target.value)}
                        placeholder="Label (e.g. Living Room Split AC)"
                        className="min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={newAppType}
                        onChange={(e) => setNewAppType(e.target.value)}
                        placeholder="Appliance Type (e.g. Split AC, Geyser)"
                        className="min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={newAppBrand}
                        onChange={(e) => setNewAppBrand(e.target.value)}
                        placeholder="Brand (e.g. Daikin, LG, IFB)"
                        className="min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={newAppModel}
                          onChange={(e) => setNewAppModel(e.target.value)}
                          placeholder="Model (optional)"
                          className="min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                        />
                        <input
                          type="number"
                          min={1990}
                          max={new Date().getFullYear()}
                          value={newAppYear}
                          onChange={(e) => setNewAppYear(e.target.value)}
                          placeholder="Year (e.g. 2022)"
                          className="min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono-tabular"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {!isFamilyAssisted && (
                <div>
                  <label className="block text-sm font-semibold text-[#13315C] mb-1.5">
                    Service Address in {selectedLocality?.name}
                  </label>
                  <input
                    type="text"
                    value={serviceAddress}
                    onChange={(e) => setServiceAddress(e.target.value)}
                    placeholder="Flat / House no, Society name, Street"
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-[#13315C] mb-1.5">
                  4. Describe the Issue
                </label>
                <textarea
                  rows={3}
                  value={issueDescription}
                  onChange={(e) => setIssueDescription(e.target.value)}
                  placeholder="Describe symptoms clearly (e.g. kitchen MCB trips when geyser turns on, or bathroom tap leaking continuously)."
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#13315C] mb-1.5">
                    5. Preferred Date
                  </label>
                  <input
                    type="date"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#13315C] mb-1.5">
                    Preferred Time Slot
                  </label>
                  <select
                    value={preferredSlot}
                    onChange={(e) => setPreferredSlot(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#13315C] mb-1.5">
                  Optional Offer / Promo Code (e.g. FIRSTVISIT0, CAREPASS30, SOCIETYCARE)
                </label>
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="Enter code if applicable"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#F7FAFC] border border-slate-300 rounded-lg text-sm font-mono-tabular uppercase"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 min-h-[44px] text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-6 py-3 min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Review Charges &amp; Submit
                </button>
              </div>
            </div>
          ) : (
            /* STEP 3: Visit Charge Review + Customer Account Sign-In if needed + Submit */
            <div className="space-y-5">
              <div className="border border-slate-200 rounded-xl p-5 space-y-3 bg-[#F7FAFC]">
                <h3 className="text-base font-bold text-[#13315C]">6. Review Service &amp; Visit Charges</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <span className="text-slate-500">Service:</span>{' '}
                    <span className="font-semibold text-slate-900">{activeService?.name}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Locality:</span>{' '}
                    <span className="font-semibold text-slate-900">
                      {selectedLocality?.name} ({selectedLocality?.pinCodes[0]})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Slot:</span>{' '}
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {preferredDate} · {preferredSlot}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Mode:</span>{' '}
                    <span className="font-semibold text-slate-900">
                      {isFamilyAssisted ? `Family-Assisted (${famRel})` : 'Personal Residence'}
                    </span>
                  </div>
                  {showApplianceSection && applianceMode !== 'none' && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-500">Linked Appliance:</span>{' '}
                      <span className="font-semibold text-[#13315C]">
                        {applianceMode === 'existing' && chosenExistingAppliance
                          ? `${chosenExistingAppliance.name} (${chosenExistingAppliance.brand}${
                              chosenExistingAppliance.model ? ` · ${chosenExistingAppliance.model}` : ''
                            })`
                          : newAppType && newAppBrand
                          ? `${newAppName || `${newAppBrand} ${newAppType}`}${newAppModel ? ` · ${newAppModel}` : ''}`
                          : 'New appliance (incomplete details — will proceed without link)'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-sm">
                  <span>Standard Inspection Visit Charge</span>
                  <span className="font-mono-tabular font-semibold">₹{activeService?.visitChargeInr}</span>
                </div>
                {discountPreview > 0 && (
                  <div className="flex items-center justify-between text-sm text-emerald-700 font-medium">
                    <span>Promo Applied ({matchedPromo?.code})</span>
                    <span className="font-mono-tabular">− ₹{discountPreview}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-base font-bold text-[#13315C] pt-2 border-t border-slate-200">
                  <span>Net Visit Charge (Pay after inspection / adjusted in repair)</span>
                  <span className="font-mono-tabular">
                    ₹{Math.max(0, (activeService?.visitChargeInr || 0) - discountPreview)}
                  </span>
                </div>
                {activePricing && (
                  <p className="text-xs text-slate-600 pt-1">{activePricing.policySummary}</p>
                )}
              </div>

              {/* If not authenticated as Customer, inline quick auth */}
              {!customerProfile ? (
                <div className="border border-[#C4EBE9] bg-[#EDF9F8]/70 rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#13315C]">Sign in or Create Account to Confirm Booking</p>
                      <p className="text-xs text-slate-600">
                        Your booking ID and updates are linked privately to your customer account.
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex p-1 bg-white border border-[#C4EBE9] rounded-lg">
                    <button
                      type="button"
                      onClick={() => setAuthMode('login')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                        authMode === 'login' ? 'bg-[#13315C] text-white' : 'text-slate-600'
                      }`}
                    >
                      Existing Customer Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode('register')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                        authMode === 'register' ? 'bg-[#13315C] text-white' : 'text-slate-600'
                      }`}
                    >
                      New Customer Registration
                    </button>
                  </div>

                  {authMode === 'login' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={loginIdentifier}
                        onChange={(e) => setLoginIdentifier(e.target.value)}
                        placeholder="Gmail / Email or 10-digit Mobile"
                        className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Password"
                        className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                      />
                      <div className="sm:col-span-2 flex justify-end">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleInlineAuth}
                          className="px-4 py-2 min-h-[40px] fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Sign In &amp; Continue
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="Full Name"
                        className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Password (min 8 chars)"
                        className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                      />
                      <p className="sm:col-span-2 text-[11px] font-semibold text-[#13315C]">
                        Enter Gmail / Email or 10-digit Mobile (any one required):
                      </p>
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="Gmail / Email (e.g. name@gmail.com)"
                        className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="tel"
                        value={regMobile}
                        onChange={(e) => setRegMobile(e.target.value)}
                        placeholder="10-digit Mobile (optional if Gmail entered)"
                        className="min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono-tabular"
                      />
                      <input
                        type="text"
                        value={regAddress}
                        onChange={(e) => setRegAddress(e.target.value)}
                        placeholder="Full Residential Address"
                        className="sm:col-span-2 min-h-[42px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                      />
                      <div className="sm:col-span-2 flex justify-end">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleInlineAuth}
                          className="px-4 py-2 min-h-[40px] fg-btn-primary text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Register &amp; Continue
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3.5 bg-[#EDF9F8] border border-[#C4EBE9] rounded-lg flex items-center justify-between text-xs text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#1E8E87]" />
                    Booking as <strong className="text-[#13315C]">{customerProfile.fullName}</strong> (
                    {customerProfile.mobile || customerProfile.email})
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <MapPin className="w-3.5 h-3.5 text-[#3E6DB3]" /> {selectedLocality?.name}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2.5 min-h-[44px] text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={submitting || !customerProfile}
                  onClick={handleSubmitBooking}
                  className="px-6 py-3 min-h-[44px] fg-btn-primary disabled:opacity-50 text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {submitting ? 'Submitting...' : '7. Submit Booking Request'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
