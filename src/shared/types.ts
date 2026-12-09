export type UserRole = 'CUSTOMER' | 'PARTNER' | 'ADMIN';

export type AccountStatus = 'Active' | 'Suspended' | 'Pending';

export type BookingStatus =
  | 'Booking Received'
  | 'Awaiting Partner Assignment'
  | 'Partner Assigned'
  | 'Appointment Confirmed'
  | 'Professional On The Way'
  | 'Professional Arrived'
  | 'Inspection in Progress'
  | 'Quotation Awaiting Approval'
  | 'Work Approved'
  | 'Work in Progress'
  | 'Completed'
  | 'Cancelled';

export const BOOKING_STATUS_FLOW: BookingStatus[] = [
  'Booking Received',
  'Awaiting Partner Assignment',
  'Partner Assigned',
  'Appointment Confirmed',
  'Professional On The Way',
  'Professional Arrived',
  'Inspection in Progress',
  'Quotation Awaiting Approval',
  'Work Approved',
  'Work in Progress',
  'Completed',
];

export type PartnerOnboardingStage =
  | 'Application Submitted'
  | 'Initial Screening'
  | 'Identity and Reference Verification'
  | 'Skill Assessment'
  | 'Commercial Agreement'
  | 'Orientation'
  | 'Trial Jobs'
  | 'Activation';

export const PARTNER_ONBOARDING_STAGES: PartnerOnboardingStage[] = [
  'Application Submitted',
  'Initial Screening',
  'Identity and Reference Verification',
  'Skill Assessment',
  'Commercial Agreement',
  'Orientation',
  'Trial Jobs',
  'Activation',
];

export type PartnerApplicationStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Information Required'
  | 'Verification in Progress'
  | 'Assessment Pending'
  | 'Agreement Pending'
  | 'Approved'
  | 'Trial Period'
  | 'Active'
  | 'On Hold'
  | 'Rejected';

export type VerificationStatus = 'Pending' | 'In Progress' | 'Verified' | 'Rejected' | 'Info Required';

export type ApplianceCondition = 'Good' | 'Monitor' | 'Attention Required';

export type FamilyRelationship = 'Parents' | 'Spouse' | 'Children' | 'Other';

export interface User {
  id: string;
  email: string;
  mobile: string;
  role: UserRole;
  passwordHash: string;
  status: AccountStatus;
  createdAt: string;
  resetToken?: string;
  resetTokenExpiresAt?: string;
}

export interface CustomerProfile {
  id: string; // e.g., FGC-2612-001
  userId: string;
  fullName: string;
  mobile: string;
  email: string;
  city: string;
  localityId: string;
  localityName: string;
  address: string;
  accountStatus: AccountStatus;
  createdAt: string;
  referralCode: string;
  introMembershipActiveUntil?: string;
}

export interface PartnerProfile {
  id: string; // e.g., FGP-2612-001
  userId: string;
  partnerType: 'Individual' | 'Agency';
  businessOrFullName: string;
  contactNumber: string;
  email: string;
  serviceCategories: string[]; // category IDs
  experienceYears: number;
  skills: string[];
  operatingLocalityIds: string[];
  serviceRadiusKm: number;
  languages: string[];
  availabilityDays: string[];
  availabilityWindow: string;
  isAvailableNow: boolean;
  verificationStatus: VerificationStatus;
  activationStatus: 'Inactive' | 'Trial' | 'Active' | 'Suspended';
  profileCompleteness: number;
  ratingSummaryNote: string;
  createdAt: string;
  referralCode: string;
}

export interface PartnerApplication {
  id: string; // APP ID e.g., FGA-2612-001
  partnerId: string;
  currentStage: PartnerOnboardingStage;
  status: PartnerApplicationStatus;
  nextStepDescription: string;
  adminNotes: string;
  submittedAt: string;
  updatedAt: string;
}

export interface PartnerDocument {
  id: string;
  partnerId: string;
  docType: 'Aadhaar / Govt ID' | 'Address Proof' | 'Trade / Wireman License' | 'Police Verification' | 'Agency GST / Shop Act';
  referenceLast4: string;
  fileName: string;
  status: 'Submitted' | 'Verified' | 'Rejected' | 'Re-upload Requested';
  uploadedAt: string;
  reviewedAt?: string;
  reviewerNote?: string;
}

export interface PartnerScorecardBreakdown {
  technicalSkills: number; // max 30
  identityAndReferences: number; // max 20
  reliabilityAndAvailability: number; // max 15
  communicationAndConduct: number; // max 15
  pricingCompetitiveness: number; // max 10
  localityCoverage: number; // max 10
}

export interface PartnerAssessment {
  id: string;
  partnerId: string;
  scores: PartnerScorecardBreakdown;
  totalScore: number; // 0-100
  eligibilityBand: 'Eligible for Activation (80-100)' | 'Conditional Assessment (65-79)' | 'Not Eligible (<65)';
  mandatoryIdentityPassed: boolean;
  mandatorySafetyPassed: boolean;
  mandatoryQualificationPassed: boolean;
  assessorNotes: string;
  assessedAt: string;
  assessedBy: string;
}

export interface ServiceItem {
  id: string;
  categoryId: string;
  name: string;
  nameHi: string;
  description: string;
  visitChargeInr: number;
  estimatedLabourRange: string;
  supportsApplianceHealth: boolean;
  estimatedDurationMin: number;
}

export interface ServiceCategory {
  id: string;
  slug: string;
  name: string;
  nameHi: string;
  priorityOrder: number;
  summary: string;
  isConfiguredActive: boolean;
  minActivePartnersRequired: number;
  rolloutTier?: 'active' | 'phased_rollout' | 'future_expansion';
  rolloutStatusLabel?: string;
  highlights?: string[];
  services: ServiceItem[];
}

export interface Locality {
  id: string;
  state: string;
  city: string;
  name: string;
  pinCodes: string[];
  rolloutPhase: 'Phase 1: Baner-Balewadi' | 'Phase 2: Wakad-Hinjewadi' | 'Phase 3: Selective Pune Expansion' | 'Future City Expansion';
  isOperational: boolean;
  enabledCategoryIds: string[];
  notes: string;
}

export interface PricingRule {
  id: string;
  categoryId: string;
  standardVisitChargeInr: number;
  visitChargeAdjustedInFinalBill: boolean;
  cancellationFreeWindowHours: number;
  lateCancellationFeeInr: number;
  policySummary: string;
}

export interface QuotationLineItem {
  id: string;
  label: string;
  type: 'Labour' | 'Spare Part' | 'Visit Adjustment';
  amountInr: number;
}

export interface Quotation {
  id: string;
  bookingId: string;
  partnerId: string;
  items: QuotationLineItem[];
  totalAmountInr: number;
  notes: string;
  status: 'Pending Customer Approval' | 'Approved' | 'Declined';
  createdAt: string;
  respondedAt?: string;
}

export interface PaymentRecord {
  id: string;
  bookingId: string;
  visitChargeInr: number;
  discountInr: number;
  finalEstimatedInr: number;
  mode: 'Pay After Work (UPI / Cash)' | 'Visit Fee Waived (Promo)' | 'Not Charged Yet';
  status: 'Pending Inspection' | 'Visit Fee Applicable' | 'Awaiting Post-Work Settlement' | 'Settled Off-Platform / Recorded' | 'Waived';
  updatedAt: string;
}

export interface FamilyRecipient {
  id: string;
  customerId: string;
  relationship: FamilyRelationship;
  fullName: string;
  mobile: string;
  localityId: string;
  localityName: string;
  address: string;
  specialNotes: string;
  createdAt: string;
}

export interface BookingHistoryEntry {
  id: string;
  bookingId: string;
  status: BookingStatus;
  note: string;
  actorRole: UserRole | 'SYSTEM';
  timestamp: string;
}

export interface Booking {
  id: string; // e.g., FG-2612-0042
  customerId: string;
  customerName: string;
  localityId: string;
  localityName: string;
  pinCode: string;
  serviceAddress: string;
  categoryId: string;
  categoryName: string;
  serviceId: string;
  serviceName: string;
  issueDescription: string;
  preferredDate: string;
  preferredSlot: string;
  visitChargeInr: number;
  promoCodeApplied?: string;
  discountInr: number;
  status: BookingStatus;
  partnerId?: string;
  partnerName?: string;
  acknowledgementMessage: string;
  expectedAssignmentWindow: string;
  assignedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  isFamilyAssisted: boolean;
  familyRecipientId?: string;
  familyRecipientName?: string;
  familyRelationship?: FamilyRelationship;
  familyRecipientMobile?: string;
  applianceId?: string;
  applianceDetails?: {
    name?: string;
    applianceType: string;
    brand: string;
    model?: string;
    approximateAgeYears: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CustomerAppliance {
  id: string;
  customerId: string;
  name: string;
  applianceType: string;
  brand: string;
  model?: string;
  purchaseYear?: number;
  approximateAgeYears: number;
  createdAt: string;
}

export interface ApplianceRecord {
  id: string;
  customerId: string;
  applianceId?: string;
  bookingId?: string;
  partnerId?: string;
  partnerName?: string;
  applianceType: string;
  brand: string;
  model?: string;
  approximateAgeYears: number;
  reportedIssue: string;
  diagnosis: string;
  repairPerformed: string;
  partsReplaced: string[];
  technicianObservations: string;
  maintenanceRecommendations?: string[];
  condition: ApplianceCondition;
  recordedAt: string;
}

export interface Complaint {
  id: string;
  customerId: string;
  customerName: string;
  bookingId?: string;
  subject: string;
  description: string;
  status: 'Open' | 'Under Investigation' | 'Resolved' | 'Closed';
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Feedback {
  id: string;
  bookingId: string;
  customerId: string;
  customerName: string;
  partnerId?: string;
  partnerName?: string;
  serviceName: string;
  rating: number; // 1-5
  comment: string;
  createdAt: string;
}

export interface Referral {
  id: string;
  type: 'CUSTOMER' | 'VENDOR';
  referrerId: string;
  referrerName: string;
  referredName: string;
  referredContact: string;
  societyName?: string;
  referralCode: string;
  status: 'Invited' | 'Registered' | 'Qualified' | 'Reward Credited';
  rewardDescription: string;
  bonusAmountInr: number;
  createdAt: string;
}

export interface Promotion {
  id: string;
  code: string;
  title: string;
  type: 'First-Booking Fee Waiver' | 'Introductory Membership' | 'Society Campaign';
  discountInr: number;
  terms: string;
  eligibility: string;
  localityFilter: string; // 'ALL' or localityId
  expiresAt: string;
  isActive: boolean;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface AdminAuditLog {
  id: string;
  actor: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  timestamp: string;
}

export interface AppSettings {
  officialLogoUrl: string;
  whatsappSupportNumber: string;
  defaultLanguage: 'en' | 'hi';
  pilotEnvironmentNotice: string;
  vendorReferralActivationBonusInr: number;
  vendorReferralCompletionBonusInr: number;
  customerReferralRewardInr: number;
}

export interface DatabaseState {
  adminCredentialHash?: string;
  users: User[];
  customers: CustomerProfile[];
  partners: PartnerProfile[];
  partnerApplications: PartnerApplication[];
  partnerDocuments: PartnerDocument[];
  partnerAssessments: PartnerAssessment[];
  categories: ServiceCategory[];
  localities: Locality[];
  pricingRules: PricingRule[];
  bookings: Booking[];
  bookingHistory: BookingHistoryEntry[];
  quotations: Quotation[];
  payments: PaymentRecord[];
  familyRecipients: FamilyRecipient[];
  customerAppliances: CustomerAppliance[];
  applianceRecords: ApplianceRecord[];
  complaints: Complaint[];
  feedback: Feedback[];
  referrals: Referral[];
  promotions: Promotion[];
  notifications: Notification[];
  auditLogs: AdminAuditLog[];
  settings: AppSettings;
}
