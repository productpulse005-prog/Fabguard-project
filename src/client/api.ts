import type {
  ApplianceCondition,
  BookingStatus,
  CustomerProfile,
  FamilyRelationship,
  Feedback,
  Locality,
  PartnerApplicationStatus,
  PartnerOnboardingStage,
  PartnerProfile,
  PartnerScorecardBreakdown,
  Promotion,
  PricingRule,
  ServiceCategory,
  UserRole,
  VerificationStatus,
} from '../shared/types';

// In-memory Bearer session token (never stored in localStorage/sessionStorage)
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export interface LocalityWithAvailability extends Locality {
  categoryAvailability: {
    categoryId: string;
    categoryName: string;
    isConfiguredActive: boolean;
    isEnabledInLocality: boolean;
    activePartnerCount: number;
    isBookable: boolean;
    reason: string;
  }[];
}

export interface CatalogResponse {
  environmentMode: 'local-development' | 'supabase-postgres';
  environmentNotice: string;
  settings: {
    officialLogoUrl: string;
    whatsappSupportNumber: string;
    defaultLanguage: 'en' | 'hi';
  };
  categories: ServiceCategory[];
  localities: LocalityWithAvailability[];
  pricingRules: PricingRule[];
  promotions: Promotion[];
  recentVerifiedFeedback: Feedback[];
}

const API_BASE = ((import.meta as any).env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const targetUrl = url.startsWith('http') ? url : `${API_BASE}${url}`;
  const res = await fetch(targetUrl, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getCatalog: () => apiRequest<CatalogResponse>('/api/catalog'),

  trackBookingPublic: (bookingId: string) =>
    apiRequest<{
      id: string;
      localityName: string;
      pinCode: string;
      categoryName: string;
      serviceName: string;
      preferredDate: string;
      preferredSlot: string;
      status: BookingStatus;
      partnerName: string;
      acknowledgementMessage: string;
      expectedAssignmentWindow: string;
      isFamilyAssisted: boolean;
      createdAt: string;
      updatedAt: string;
      history: { id: string; status: BookingStatus; note: string; actorRole: string; timestamp: string }[];
    }>(`/api/bookings/track/${encodeURIComponent(bookingId)}`),

  registerCustomer: (payload: {
    fullName: string;
    mobile?: string;
    email?: string;
    password: string;
    city: string;
    localityId: string;
    address: string;
    referralCodeUsed?: string;
  }) =>
    apiRequest<{ token: string; customer: CustomerProfile; role: 'CUSTOMER' }>('/api/auth/register-customer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { identifier: string; password: string; role?: UserRole }) =>
    apiRequest<{ token: string; role: UserRole; profile: CustomerProfile | PartnerProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  forgotPassword: (identifier: string) =>
    apiRequest<{ message: string; devResetCode?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ identifier, email: identifier }),
    }),

  resetPassword: (payload: { identifier: string; resetCode: string; newPassword: string }) =>
    apiRequest<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ ...payload, email: payload.identifier }),
    }),

  updateCustomerProfile: (payload: {
    fullName: string;
    mobile: string;
    email?: string;
    city: string;
    localityId: string;
    address: string;
  }) =>
    apiRequest<{ profile: CustomerProfile }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getCustomerDashboard: () => apiRequest<any>('/api/customer/dashboard'),

  createBooking: (payload: {
    localityId: string;
    categoryId: string;
    serviceId: string;
    issueDescription: string;
    preferredDate: string;
    preferredSlot: string;
    serviceAddress?: string;
    promoCode?: string;
    isFamilyAssisted?: boolean;
    familyRecipientId?: string;
    newFamilyRecipient?: {
      relationship: FamilyRelationship;
      fullName: string;
      mobile: string;
      address: string;
      specialNotes?: string;
    };
    applianceId?: string;
    newAppliance?: {
      name?: string;
      applianceType: string;
      brand: string;
      model?: string;
      purchaseYear?: number;
      approximateAgeYears?: number;
    };
  }) =>
    apiRequest<{ booking: any }>('/api/customer/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addCustomerAppliance: (payload: {
    name: string;
    applianceType: string;
    brand: string;
    model?: string;
    purchaseYear?: number;
    approximateAgeYears?: number;
  }) =>
    apiRequest<{ appliance: any }>('/api/customer/appliances', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelBooking: (bookingId: string, reason: string) =>
    apiRequest<{ booking: any }>(`/api/customer/bookings/${encodeURIComponent(bookingId)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  respondQuotation: (bookingId: string, decision: 'Approved' | 'Declined') =>
    apiRequest<{ booking: any; quotation: any }>(
      `/api/customer/bookings/${encodeURIComponent(bookingId)}/quotation/respond`,
      {
        method: 'POST',
        body: JSON.stringify({ decision }),
      },
    ),

  submitFeedback: (bookingId: string, rating: number, comment: string) =>
    apiRequest<{ feedback: any }>(`/api/customer/bookings/${encodeURIComponent(bookingId)}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment }),
    }),

  addFamilyRecipient: (payload: {
    relationship: FamilyRelationship;
    fullName: string;
    mobile: string;
    localityId: string;
    address: string;
    specialNotes?: string;
  }) =>
    apiRequest<{ recipient: any }>('/api/customer/family-recipients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteFamilyRecipient: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/customer/family-recipients/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createCustomerReferral: (payload: { referredName: string; referredContact: string; societyName?: string }) =>
    apiRequest<{ referral: any }>('/api/customer/referrals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createComplaint: (payload: { bookingId?: string; subject: string; description: string }) =>
    apiRequest<{ complaint: any }>('/api/customer/complaints', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // PARTNER
  registerPartner: (payload: {
    partnerType: 'Individual' | 'Agency';
    businessOrFullName: string;
    contactNumber?: string;
    email?: string;
    password: string;
    serviceCategories: string[];
    experienceYears: number;
    skillsText: string;
    operatingLocalityIds: string[];
    serviceRadiusKm: number;
    languages: string[];
    availabilityWindow: string;
    availabilityDays: string[];
    idDocType: string;
    idDocLast4: string;
    idFileName: string;
    vendorReferralCode?: string;
  }) =>
    apiRequest<{ token: string; partner: PartnerProfile; application: any; role: 'PARTNER' }>('/api/partner/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPartnerDashboard: () => apiRequest<any>('/api/partner/me'),

  togglePartnerAvailability: (isAvailableNow: boolean) =>
    apiRequest<{ profile: PartnerProfile }>('/api/partner/availability', {
      method: 'PATCH',
      body: JSON.stringify({ isAvailableNow }),
    }),

  acceptJobOffer: (bookingId: string) =>
    apiRequest<{ booking: any }>(`/api/partner/offers/${encodeURIComponent(bookingId)}/accept`, {
      method: 'POST',
    }),

  updatePartnerBookingStatus: (bookingId: string, status: BookingStatus) =>
    apiRequest<{ booking: any }>(`/api/partner/bookings/${encodeURIComponent(bookingId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  submitPartnerQuotation: (
    bookingId: string,
    payload: { items: { label: string; type: string; amountInr: number }[]; notes: string },
  ) =>
    apiRequest<{ quotation: any; booking: any }>(
      `/api/partner/bookings/${encodeURIComponent(bookingId)}/quotation`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  recordApplianceHealth: (
    bookingId: string,
    payload: {
      applianceType: string;
      brand: string;
      model?: string;
      approximateAgeYears: number;
      reportedIssue: string;
      diagnosis: string;
      repairPerformed: string;
      partsReplacedText: string;
      technicianObservations: string;
      maintenanceRecommendationsText?: string;
      condition: ApplianceCondition;
    },
  ) =>
    apiRequest<{ record: any }>(`/api/partner/bookings/${encodeURIComponent(bookingId)}/appliance-record`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createVendorReferral: (payload: { referredName: string; referredContact: string }) =>
    apiRequest<{ referral: any }>('/api/partner/referrals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // ADMIN
  getAdminAuthStatus: () => apiRequest<{ envConfigured: boolean; claimed: boolean }>('/api/admin/auth-status'),

  adminBootstrap: (passcode: string) =>
    apiRequest<{ token: string; role: 'ADMIN' }>('/api/admin/bootstrap', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  adminLogin: (passcode: string) =>
    apiRequest<{ token: string; role: 'ADMIN' }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  getAdminWorkspace: () => apiRequest<any>('/api/admin/workspace'),

  adminUpdateCustomerStatus: (id: string, accountStatus: 'Active' | 'Suspended') =>
    apiRequest<{ ok: boolean }>(`/api/admin/customers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ accountStatus }),
    }),

  adminReviewPartner: (
    id: string,
    payload: {
      currentStage?: PartnerOnboardingStage;
      status?: PartnerApplicationStatus;
      activationStatus?: 'Inactive' | 'Trial' | 'Active' | 'Suspended';
      nextStepDescription?: string;
      adminNotes?: string;
    },
  ) =>
    apiRequest<{ partner: any; application: any }>(`/api/admin/partners/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminVerifyPartnerDoc: (
    partnerId: string,
    payload: {
      verificationStatus?: VerificationStatus;
      docId?: string;
      docStatus?: 'Submitted' | 'Verified' | 'Rejected' | 'Re-upload Requested';
      reviewerNote?: string;
    },
  ) =>
    apiRequest<{ ok: boolean }>(`/api/admin/partners/${encodeURIComponent(partnerId)}/verification`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminSavePartnerAssessment: (
    partnerId: string,
    payload: {
      scores: PartnerScorecardBreakdown;
      mandatoryIdentityPassed: boolean;
      mandatorySafetyPassed: boolean;
      mandatoryQualificationPassed: boolean;
      assessorNotes: string;
    },
  ) =>
    apiRequest<{ assessment: any }>(`/api/admin/partners/${encodeURIComponent(partnerId)}/assessment`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminAssignBooking: (bookingId: string, partnerId: string) =>
    apiRequest<{ booking: any }>(`/api/admin/bookings/${encodeURIComponent(bookingId)}/assign`, {
      method: 'PATCH',
      body: JSON.stringify({ partnerId }),
    }),

  adminUpdateBookingStatus: (bookingId: string, status: BookingStatus, note?: string) =>
    apiRequest<{ booking: any }>(`/api/admin/bookings/${encodeURIComponent(bookingId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    }),

  adminToggleCategory: (id: string, isConfiguredActive: boolean) =>
    apiRequest<{ category: ServiceCategory }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isConfiguredActive }),
    }),

  adminUpdateLocality: (id: string, payload: { isOperational?: boolean; enabledCategoryIds?: string[] }) =>
    apiRequest<{ locality: Locality }>(`/api/admin/localities/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminCreateLocality: (payload: { state?: string; city: string; name: string; pinCode: string; rolloutPhase: string }) =>
    apiRequest<{ locality: Locality }>('/api/admin/localities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminCreatePromotion: (payload: {
    code: string;
    title: string;
    type: string;
    discountInr: number;
    terms: string;
    eligibility: string;
    localityFilter: string;
    expiresAt: string;
  }) =>
    apiRequest<{ promotion: Promotion }>('/api/admin/promotions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminTogglePromotion: (id: string, isActive: boolean) =>
    apiRequest<{ ok: boolean }>(`/api/admin/promotions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),

  adminUpdateReferral: (id: string, status: 'Invited' | 'Registered' | 'Qualified' | 'Reward Credited') =>
    apiRequest<{ ok: boolean }>(`/api/admin/referrals/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  adminUpdateComplaint: (id: string, status: 'Open' | 'Under Investigation' | 'Resolved' | 'Closed', resolutionNote: string) =>
    apiRequest<{ ok: boolean }>(`/api/admin/complaints/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, resolutionNote }),
    }),

  adminUpdateSettings: (payload: {
    officialLogoUrl: string;
    whatsappSupportNumber: string;
    customerReferralRewardInr: number;
    vendorReferralActivationBonusInr: number;
  }) =>
    apiRequest<{ settings: any }>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  askAiAssistant: (messages: { role: 'user' | 'assistant'; text: string }[]) =>
    apiRequest<{ reply: string }>('/api/ai/assistant', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    }),
};
