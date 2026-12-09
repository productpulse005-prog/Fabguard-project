import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { createDataAdapter } from './src/server/dataAdapter.ts';
import {
  generateId,
  hashPassword,
  signSessionToken,
  timingSafeEqualString,
  verifyPassword,
  verifySessionToken,
  type SessionPayload,
} from './src/server/cryptoUtils.ts';
import type {
  ApplianceCondition,
  Booking,
  BookingStatus,
  FamilyRelationship,
  PartnerApplicationStatus,
  PartnerOnboardingStage,
  PartnerProfile,
  PartnerScorecardBreakdown,
  QuotationLineItem,
  UserRole,
  VerificationStatus,
} from './src/shared/types.ts';

interface AuthedRequest extends Request {
  auth?: SessionPayload;
}

const adapter = createDataAdapter();

function sanitizeText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidIndianMobile(mobile: string): boolean {
  const digits = mobile.replace(/\D/g, '');
  return digits.length === 10 && /^[6-9]/.test(digits);
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.auth = payload;
  next();
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    const payload = verifySessionToken(token);
    if (payload) {
      req.auth = payload;
    }
  }
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.auth.role)) {
      res.status(403).json({ error: 'Access denied for your account role.' });
      return;
    }
    next();
  };
}

function computeServiceability(state: ReturnType<typeof adapter.readState>) {
  return state.localities.map((loc) => {
    const categoryAvailability = state.categories.map((cat) => {
      const activePartners = state.partners.filter(
        (p) =>
          p.activationStatus === 'Active' &&
          p.verificationStatus === 'Verified' &&
          p.operatingLocalityIds.includes(loc.id) &&
          p.serviceCategories.includes(cat.id),
      );
      const isEnabledInLocality = loc.enabledCategoryIds.includes(cat.id);
      const hasPartnerCoverage = activePartners.length >= cat.minActivePartnersRequired;
      const isBookable = loc.isOperational && cat.isConfiguredActive && isEnabledInLocality && hasPartnerCoverage;

      return {
        categoryId: cat.id,
        categoryName: cat.name,
        isConfiguredActive: cat.isConfiguredActive,
        isEnabledInLocality,
        activePartnerCount: activePartners.length,
        isBookable,
        reason: !loc.isOperational
          ? `${loc.rolloutPhase} — bookings opening soon`
          : !cat.isConfiguredActive
          ? 'Category awaiting partner threshold activation'
          : !isEnabledInLocality
          ? `Not yet launched in ${loc.name}`
          : !hasPartnerCoverage
          ? 'Partner onboarding in progress for this locality'
          : `${activePartners.length} verified local partner${activePartners.length > 1 ? 's' : ''} active`,
      };
    });

    return {
      ...loc,
      state: loc.state || 'Maharashtra',
      categoryAvailability,
    };
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // =========================================================================
  // PUBLIC CATALOG & LOCALITY SERVICEABILITY
  // =========================================================================
  app.get('/api/catalog', (_req, res) => {
    const state = adapter.readState();
    const localities = computeServiceability(state);
    const activePromotions = state.promotions.filter((p) => p.isActive);
    const recentVerifiedFeedback = [...state.feedback]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6)
      .map((f) => ({
        id: f.id,
        bookingId: f.bookingId,
        customerId: f.customerId,
        customerName: f.customerName,
        partnerName: f.partnerName,
        serviceName: f.serviceName,
        rating: f.rating,
        comment: f.comment,
        createdAt: f.createdAt,
      }));
    res.json({
      environmentMode: adapter.mode,
      environmentNotice: state.settings.pilotEnvironmentNotice,
      settings: {
        officialLogoUrl: state.settings.officialLogoUrl || '/assets/aistudio/image_b4809411.png',
        whatsappSupportNumber: state.settings.whatsappSupportNumber,
        defaultLanguage: state.settings.defaultLanguage,
      },
      categories: [...state.categories].sort((a, b) => a.priorityOrder - b.priorityOrder),
      localities,
      pricingRules: state.pricingRules,
      promotions: activePromotions,
      recentVerifiedFeedback,
    });
  });

  app.get('/api/bookings/track/:bookingId', (req, res) => {
    const bookingId = sanitizeText(req.params.bookingId, 32).toUpperCase();
    if (!bookingId) {
      res.status(400).json({ error: 'Booking ID is required.' });
      return;
    }
    const state = adapter.readState();
    const booking = state.bookings.find((b) => b.id.toUpperCase() === bookingId);
    if (!booking) {
      res.status(404).json({ error: `No booking found with ID ${bookingId}.` });
      return;
    }
    // Public tracker exposes only non-sensitive status & timeline (never address/phone/customer PII)
    const history = state.bookingHistory
      .filter((h) => h.bookingId === booking.id)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

    res.json({
      id: booking.id,
      localityName: booking.localityName,
      pinCode: booking.pinCode,
      categoryName: booking.categoryName,
      serviceName: booking.serviceName,
      preferredDate: booking.preferredDate,
      preferredSlot: booking.preferredSlot,
      status: booking.status,
      partnerName: booking.partnerName || 'Pending assignment',
      acknowledgementMessage: booking.acknowledgementMessage,
      expectedAssignmentWindow: booking.expectedAssignmentWindow,
      isFamilyAssisted: booking.isFamilyAssisted,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
      history,
    });
  });

  // =========================================================================
  // AUTHENTICATION (CUSTOMER & PARTNER)
  // =========================================================================
  app.post('/api/auth/register-customer', (req, res) => {
    const fullName = sanitizeText(req.body?.fullName, 120);
    const rawContact = sanitizeText(req.body?.contact, 160);
    let mobile = sanitizeText(req.body?.mobile, 20).replace(/\D/g, '');
    let email = sanitizeText(req.body?.email, 160).toLowerCase();
    if (!mobile && !email && rawContact) {
      if (rawContact.includes('@')) {
        email = rawContact.toLowerCase();
      } else {
        mobile = rawContact.replace(/\D/g, '');
      }
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const city = sanitizeText(req.body?.city || 'Pune', 60);
    const localityId = sanitizeText(req.body?.localityId, 40);
    const address = sanitizeText(req.body?.address, 300);
    const referralCodeUsed = sanitizeText(req.body?.referralCodeUsed, 40).toUpperCase();

    if (!fullName || password.length < 8 || !localityId || !address) {
      res.status(400).json({
        error: 'Please fill all required fields (full name, password min 8 chars, locality, and address).',
      });
      return;
    }
    if (!email && !mobile) {
      res.status(400).json({
        error: 'Please enter either a valid Gmail/email address or a 10-digit mobile number to register.',
      });
      return;
    }
    if (email && !isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid Gmail or email address.' });
      return;
    }
    if (mobile && !isValidIndianMobile(mobile)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
      return;
    }

    const result = adapter.updateState((draft) => {
      if (
        draft.users.some(
          (u) => (email && u.email && u.email.toLowerCase() === email) || (mobile && u.mobile && u.mobile === mobile),
        )
      ) {
        return { error: 'An account with this email or mobile number already exists.', status: 409 as const };
      }
      const locality = draft.localities.find((l) => l.id === localityId);
      if (!locality) {
        return { error: 'Selected locality was not found.', status: 400 as const };
      }

      const now = new Date().toISOString();
      const userId = generateId('USR-C');
      const customerId = generateId('FGC');
      const refCode = `FG-${fullName.split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'USER'}-${customerId.slice(-4)}`;
      const introUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

      draft.users.push({
        id: userId,
        email,
        mobile,
        role: 'CUSTOMER',
        passwordHash: hashPassword(password),
        status: 'Active',
        createdAt: now,
      });

      const customer = {
        id: customerId,
        userId,
        fullName,
        mobile,
        email,
        city,
        localityId: locality.id,
        localityName: locality.name,
        address,
        accountStatus: 'Active' as const,
        createdAt: now,
        referralCode: refCode,
        introMembershipActiveUntil: introUntil,
      };
      draft.customers.push(customer);

      if (referralCodeUsed) {
        const referrer = draft.customers.find((c) => c.referralCode === referralCodeUsed);
        if (referrer) {
          draft.referrals.push({
            id: generateId('REF-C'),
            type: 'CUSTOMER',
            referrerId: referrer.id,
            referrerName: referrer.fullName,
            referredName: fullName,
            referredContact: mobile || email,
            referralCode: referralCodeUsed,
            status: 'Registered',
            rewardDescription: `₹${draft.settings.customerReferralRewardInr} reward after first completed booking`,
            bonusAmountInr: draft.settings.customerReferralRewardInr,
            createdAt: now,
          });
        }
      }

      draft.notifications.push({
        id: generateId('NOTIF'),
        userId,
        title: 'Welcome to FABGUARD',
        message: 'Your 30-day Introductory Care Pass is active. Book Electrical, Plumbing, or Appliance services with transparent visit charges.',
        isRead: false,
        createdAt: now,
      });

      const token = signSessionToken({ userId, role: 'CUSTOMER', profileId: customerId, email: email || mobile });
      return { token, customer, role: 'CUSTOMER' as const };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }

    res.status(201).json(result);
  });

  app.post('/api/auth/login', (req, res) => {
    const identifier = sanitizeText(req.body?.identifier, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const expectedRole = req.body?.role as UserRole | undefined;

    if (!identifier || !password) {
      res.status(400).json({ error: 'Email/mobile and password are required.' });
      return;
    }
    if (expectedRole === 'ADMIN') {
      res.status(403).json({ error: 'Administrators must sign in through the Admin Console login.' });
      return;
    }

    const state = adapter.readState();
    const digits = identifier.replace(/\D/g, '');
    const user = state.users.find(
      (u) =>
        u.role !== 'ADMIN' &&
        ((u.email && u.email.toLowerCase() === identifier) || (digits.length === 10 && u.mobile && u.mobile === digits)),
    );

    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email/mobile or password.' });
      return;
    }
    if (user.status === 'Suspended') {
      res.status(403).json({ error: 'This account is currently suspended. Contact FABGUARD support.' });
      return;
    }
    if (expectedRole && user.role !== expectedRole) {
      res.status(403).json({ error: `Please use the ${user.role.toLowerCase()} portal to sign in.` });
      return;
    }

    let profileId: string | undefined;
    let profile: unknown = null;
    if (user.role === 'CUSTOMER') {
      const c = state.customers.find((x) => x.userId === user.id);
      profileId = c?.id;
      profile = c;
    } else if (user.role === 'PARTNER') {
      const p = state.partners.find((x) => x.userId === user.id);
      profileId = p?.id;
      profile = p;
    }

    const token = signSessionToken({ userId: user.id, role: user.role, profileId, email: user.email || user.mobile });
    res.json({ token, role: user.role, profile });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const identifier = sanitizeText(req.body?.identifier || req.body?.email, 160).toLowerCase();
    const digits = identifier.replace(/\D/g, '');
    if (!isValidEmail(identifier) && !isValidIndianMobile(digits)) {
      res.status(400).json({ error: 'Please enter a valid registered Gmail/email or 10-digit mobile number.' });
      return;
    }

    const result = adapter.updateState((draft) => {
      const user = draft.users.find(
        (u) =>
          u.role !== 'ADMIN' &&
          ((u.email && u.email.toLowerCase() === identifier) || (digits.length === 10 && u.mobile && u.mobile === digits)),
      );
      if (!user) {
        return { found: false };
      }
      const resetCode = generateId('RST').slice(-6);
      user.resetToken = resetCode;
      user.resetTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      return { found: true, resetCode };
    });

    res.json({
      message: 'If this Gmail/email or mobile is registered, a password reset code has been generated.',
      // Shown only in local development mode when no email gateway is configured
      devResetCode: adapter.mode === 'local-development' && result.found ? result.resetCode : undefined,
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const identifier = sanitizeText(req.body?.identifier || req.body?.email, 160).toLowerCase();
    const digits = identifier.replace(/\D/g, '');
    const resetCode = sanitizeText(req.body?.resetCode, 20).toUpperCase();
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if ((!isValidEmail(identifier) && !isValidIndianMobile(digits)) || !resetCode || newPassword.length < 8) {
      res.status(400).json({
        error: 'Valid registered Gmail/email or mobile, reset code, and new password (min 8 characters) are required.',
      });
      return;
    }

    const ok = adapter.updateState((draft) => {
      const user = draft.users.find(
        (u) =>
          u.role !== 'ADMIN' &&
          ((u.email && u.email.toLowerCase() === identifier) || (digits.length === 10 && u.mobile && u.mobile === digits)),
      );
      if (!user || !user.resetToken || !user.resetTokenExpiresAt) return false;
      if (new Date(user.resetTokenExpiresAt).getTime() < Date.now()) return false;
      if (!timingSafeEqualString(user.resetToken, resetCode)) return false;
      user.passwordHash = hashPassword(newPassword);
      user.resetToken = undefined;
      user.resetTokenExpiresAt = undefined;
      return true;
    });

    if (!ok) {
      res.status(400).json({ error: 'Invalid or expired reset code.' });
      return;
    }
    res.json({ message: 'Password updated successfully. You can now sign in.' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const state = adapter.readState();
    const { userId, role } = req.auth!;
    if (role === 'ADMIN') {
      res.json({ role: 'ADMIN', email: req.auth!.email });
      return;
    }
    if (role === 'CUSTOMER') {
      const customer = state.customers.find((c) => c.userId === userId);
      if (!customer) {
        res.status(404).json({ error: 'Customer profile not found.' });
        return;
      }
      res.json({ role: 'CUSTOMER', profile: customer });
      return;
    }
    const partner = state.partners.find((p) => p.userId === userId);
    if (!partner) {
      res.status(404).json({ error: 'Partner profile not found.' });
      return;
    }
    res.json({ role: 'PARTNER', profile: partner });
  });

  app.patch('/api/auth/profile', requireAuth, requireRole('CUSTOMER'), (req: AuthedRequest, res) => {
    const fullName = sanitizeText(req.body?.fullName, 120);
    const mobile = sanitizeText(req.body?.mobile, 20).replace(/\D/g, '');
    const email = typeof req.body?.email === 'string' ? sanitizeText(req.body.email, 160).toLowerCase() : undefined;
    const city = sanitizeText(req.body?.city, 60);
    const localityId = sanitizeText(req.body?.localityId, 40);
    const address = sanitizeText(req.body?.address, 300);

    if (!fullName || !localityId || !address) {
      res.status(400).json({ error: 'Full name, locality, and address are required.' });
      return;
    }
    if (mobile && !isValidIndianMobile(mobile)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
      return;
    }
    if (email && !isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid Gmail or email address.' });
      return;
    }

    const updated = adapter.updateState((draft) => {
      const customer = draft.customers.find((c) => c.userId === req.auth!.userId);
      const user = draft.users.find((u) => u.id === req.auth!.userId);
      const locality = draft.localities.find((l) => l.id === localityId);
      if (!customer || !user || !locality) return { error: 'Customer profile or locality not found.', status: 404 as const };

      const nextEmail = email !== undefined ? email : customer.email;
      const nextMobile = mobile;
      if (!nextEmail && !nextMobile) {
        return { error: 'At least one contact (Gmail/email or 10-digit mobile) must remain on your profile.', status: 400 as const };
      }

      const duplicate = draft.users.some(
        (u) =>
          u.id !== user.id &&
          ((nextEmail && u.email && u.email.toLowerCase() === nextEmail) ||
            (nextMobile && u.mobile && u.mobile === nextMobile)),
      );
      if (duplicate) {
        return { error: 'Another account already uses this email or mobile number.', status: 409 as const };
      }

      customer.fullName = fullName;
      customer.mobile = nextMobile;
      customer.email = nextEmail;
      customer.city = city || customer.city;
      customer.localityId = locality.id;
      customer.localityName = locality.name;
      customer.address = address;
      user.mobile = nextMobile;
      user.email = nextEmail;
      return { profile: customer };
    });

    if ('error' in updated) {
      res.status(updated.status ?? 400).json({ error: updated.error });
      return;
    }
    res.json(updated);
  });

  // =========================================================================
  // CUSTOMER PORTAL & BOOKING WORKFLOW (STRICTLY SCOPED TO OWN CUSTOMER ID)
  // =========================================================================
  app.get('/api/customer/dashboard', requireAuth, requireRole('CUSTOMER'), (req: AuthedRequest, res) => {
    const state = adapter.readState();
    const customer = state.customers.find((c) => c.userId === req.auth!.userId);
    if (!customer) {
      res.status(404).json({ error: 'Customer profile not found.' });
      return;
    }

    const bookings = state.bookings
      .filter((b) => b.customerId === customer.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const bookingIds = new Set(bookings.map((b) => b.id));
    const history = state.bookingHistory.filter((h) => bookingIds.has(h.bookingId));
    const quotations = state.quotations.filter((q) => bookingIds.has(q.bookingId));
    const payments = state.payments.filter((p) => bookingIds.has(p.bookingId));
    const familyRecipients = state.familyRecipients.filter((f) => f.customerId === customer.id);
    const customerAppliances = (state.customerAppliances || []).filter((a) => a.customerId === customer.id);
    const applianceRecords = state.applianceRecords
      .filter((a) => a.customerId === customer.id)
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));

    const appliances = customerAppliances.map((appItem) => {
      const records = applianceRecords.filter(
        (r) =>
          r.applianceId === appItem.id ||
          (!r.applianceId &&
            r.applianceType.toLowerCase() === appItem.applianceType.toLowerCase() &&
            r.brand.toLowerCase() === appItem.brand.toLowerCase()),
      );
      const latestRecord = records[0] || null;
      const mergedRecommendations = Array.from(
        new Set(records.flatMap((r) => r.maintenanceRecommendations || [])),
      );
      return {
        ...appItem,
        lastServiceDate: latestRecord ? latestRecord.recordedAt : null,
        recordedCondition: latestRecord ? latestRecord.condition : null,
        maintenanceRecommendations: mergedRecommendations,
        records,
      };
    });

    const referrals = state.referrals.filter((r) => r.type === 'CUSTOMER' && r.referrerId === customer.id);
    const complaints = state.complaints.filter((c) => c.customerId === customer.id);
    const feedback = state.feedback.filter((f) => f.customerId === customer.id);
    const notifications = state.notifications.filter((n) => n.userId === req.auth!.userId);

    res.json({
      profile: customer,
      bookings,
      bookingHistory: history,
      quotations,
      payments,
      familyRecipients,
      appliances,
      applianceRecords,
      referrals,
      complaints,
      feedback,
      notifications,
    });
  });

  app.post('/api/customer/appliances', requireAuth, requireRole('CUSTOMER'), (req: AuthedRequest, res) => {
    const name = sanitizeText(req.body?.name, 100);
    const applianceType = sanitizeText(req.body?.applianceType, 100);
    const brand = sanitizeText(req.body?.brand, 80);
    const model = sanitizeText(req.body?.model, 80) || undefined;
    const rawYear = Number(req.body?.purchaseYear);
    const purchaseYear =
      Number.isFinite(rawYear) && rawYear >= 1985 && rawYear <= new Date().getFullYear() ? Math.round(rawYear) : undefined;
    const rawAge = Number(req.body?.approximateAgeYears);
    const approximateAgeYears = purchaseYear
      ? Math.max(0, new Date().getFullYear() - purchaseYear)
      : Number.isFinite(rawAge)
      ? Math.max(0, Math.min(40, Math.round(rawAge)))
      : 1;

    if (!name || !applianceType || !brand) {
      res.status(400).json({ error: 'Appliance name, type, and brand are required.' });
      return;
    }

    const created = adapter.updateState((draft) => {
      const customer = draft.customers.find((c) => c.userId === req.auth!.userId);
      if (!customer) return null;
      draft.customerAppliances ||= [];
      const item = {
        id: generateId('APPL'),
        customerId: customer.id,
        name,
        applianceType,
        brand,
        model,
        purchaseYear,
        approximateAgeYears,
        createdAt: new Date().toISOString(),
      };
      draft.customerAppliances.push(item);
      return item;
    });

    if (!created) {
      res.status(404).json({ error: 'Customer profile not found.' });
      return;
    }
    res.status(201).json({ appliance: created });
  });

  app.post('/api/customer/bookings', requireAuth, requireRole('CUSTOMER'), (req: AuthedRequest, res) => {
    const localityId = sanitizeText(req.body?.localityId, 40);
    const categoryId = sanitizeText(req.body?.categoryId, 40);
    const serviceId = sanitizeText(req.body?.serviceId, 40);
    const issueDescription = sanitizeText(req.body?.issueDescription, 600);
    const preferredDate = sanitizeText(req.body?.preferredDate, 20);
    const preferredSlot = sanitizeText(req.body?.preferredSlot, 60);
    const serviceAddress = sanitizeText(req.body?.serviceAddress, 300);
    const promoCode = sanitizeText(req.body?.promoCode, 40).toUpperCase();
    const isFamilyAssisted = Boolean(req.body?.isFamilyAssisted);
    const familyRecipientId = sanitizeText(req.body?.familyRecipientId, 40);
    const newFamilyRecipient = req.body?.newFamilyRecipient as
      | { relationship?: FamilyRelationship; fullName?: string; mobile?: string; address?: string; specialNotes?: string }
      | undefined;
    const requestedApplianceId = sanitizeText(req.body?.applianceId, 40);
    const newApplianceInput = req.body?.newAppliance as
      | {
          name?: string;
          applianceType?: string;
          brand?: string;
          model?: string;
          purchaseYear?: number;
          approximateAgeYears?: number;
        }
      | undefined;

    if (!localityId || !categoryId || !serviceId || !issueDescription || !preferredDate || !preferredSlot) {
      res.status(400).json({ error: 'Please complete locality, service, issue description, and appointment slot.' });
      return;
    }

    const result = adapter.updateState((draft) => {
      const customer = draft.customers.find((c) => c.userId === req.auth!.userId);
      if (!customer) return { error: 'Customer profile not found.', status: 404 as const };

      const locality = draft.localities.find((l) => l.id === localityId);
      const category = draft.categories.find((c) => c.id === categoryId);
      const service = category?.services.find((s) => s.id === serviceId);
      if (!locality || !category || !service) {
        return { error: 'Invalid locality, category, or service selected.', status: 400 as const };
      }

      const activePartnersInArea = draft.partners.filter(
        (p) =>
          p.activationStatus === 'Active' &&
          p.verificationStatus === 'Verified' &&
          p.operatingLocalityIds.includes(locality.id) &&
          p.serviceCategories.includes(category.id),
      );
      if (!locality.isOperational || !category.isConfiguredActive || !locality.enabledCategoryIds.includes(category.id) || activePartnersInArea.length < category.minActivePartnersRequired) {
        return {
          error: `${category.name} is not currently bookable in ${locality.name}. Please choose a serviceable category/locality.`,
          status: 400 as const,
        };
      }

      let resolvedAddress = serviceAddress || customer.address;
      let resolvedFamilyId: string | undefined;
      let resolvedFamilyName: string | undefined;
      let resolvedFamilyRel: FamilyRelationship | undefined;
      let resolvedFamilyMobile: string | undefined;

      if (isFamilyAssisted) {
        if (familyRecipientId) {
          const existingFam = draft.familyRecipients.find((f) => f.id === familyRecipientId && f.customerId === customer.id);
          if (!existingFam) {
            return { error: 'Selected family recipient not found.', status: 404 as const };
          }
          resolvedFamilyId = existingFam.id;
          resolvedFamilyName = existingFam.fullName;
          resolvedFamilyRel = existingFam.relationship;
          resolvedFamilyMobile = existingFam.mobile;
          resolvedAddress = serviceAddress || existingFam.address;
        } else if (newFamilyRecipient) {
          const fName = sanitizeText(newFamilyRecipient.fullName, 120);
          const fMobile = sanitizeText(newFamilyRecipient.mobile, 20).replace(/\D/g, '');
          const fAddress = sanitizeText(newFamilyRecipient.address, 300);
          const fRel = newFamilyRecipient.relationship || 'Parents';
          if (!fName || !isValidIndianMobile(fMobile) || !fAddress) {
            return { error: 'Family-Assisted Booking requires recipient name, 10-digit mobile, and address.', status: 400 as const };
          }
          const createdFam = {
            id: generateId('FAM'),
            customerId: customer.id,
            relationship: fRel,
            fullName: fName,
            mobile: fMobile,
            localityId: locality.id,
            localityName: locality.name,
            address: fAddress,
            specialNotes: sanitizeText(newFamilyRecipient.specialNotes, 250),
            createdAt: new Date().toISOString(),
          };
          draft.familyRecipients.push(createdFam);
          resolvedFamilyId = createdFam.id;
          resolvedFamilyName = createdFam.fullName;
          resolvedFamilyRel = createdFam.relationship;
          resolvedFamilyMobile = createdFam.mobile;
          resolvedAddress = fAddress;
        } else {
          return { error: 'Please select or enter family recipient details.', status: 400 as const };
        }
      }

      // Optional Appliance Health association
      draft.customerAppliances ||= [];
      let resolvedApplianceId: string | undefined;
      let resolvedApplianceDetails: Booking['applianceDetails'];

      if (requestedApplianceId) {
        const existingAppliance = draft.customerAppliances.find(
          (a) => a.id === requestedApplianceId && a.customerId === customer.id,
        );
        if (existingAppliance) {
          resolvedApplianceId = existingAppliance.id;
          resolvedApplianceDetails = {
            name: existingAppliance.name,
            applianceType: existingAppliance.applianceType,
            brand: existingAppliance.brand,
            model: existingAppliance.model,
            approximateAgeYears: existingAppliance.approximateAgeYears,
          };
        }
      } else if (newApplianceInput && sanitizeText(newApplianceInput.applianceType, 100) && sanitizeText(newApplianceInput.brand, 80)) {
        const aType = sanitizeText(newApplianceInput.applianceType, 100);
        const aBrand = sanitizeText(newApplianceInput.brand, 80);
        const aModel = sanitizeText(newApplianceInput.model, 80) || undefined;
        const aName = sanitizeText(newApplianceInput.name, 100) || `${aBrand} ${aType}`;
        const rawYear = Number(newApplianceInput.purchaseYear);
        const purchaseYear =
          Number.isFinite(rawYear) && rawYear >= 1985 && rawYear <= new Date().getFullYear()
            ? Math.round(rawYear)
            : undefined;
        const rawAge = Number(newApplianceInput.approximateAgeYears);
        const ageYears = purchaseYear
          ? Math.max(0, new Date().getFullYear() - purchaseYear)
          : Number.isFinite(rawAge)
          ? Math.max(0, Math.min(40, Math.round(rawAge)))
          : 1;

        const createdApp = {
          id: generateId('APPL'),
          customerId: customer.id,
          name: aName,
          applianceType: aType,
          brand: aBrand,
          model: aModel,
          purchaseYear,
          approximateAgeYears: ageYears,
          createdAt: new Date().toISOString(),
        };
        draft.customerAppliances.push(createdApp);
        resolvedApplianceId = createdApp.id;
        resolvedApplianceDetails = {
          name: createdApp.name,
          applianceType: createdApp.applianceType,
          brand: createdApp.brand,
          model: createdApp.model,
          approximateAgeYears: createdApp.approximateAgeYears,
        };
      }

      let discountInr = 0;
      let appliedCode: string | undefined;
      if (promoCode) {
        const promo = draft.promotions.find((p) => p.code === promoCode && p.isActive);
        if (promo && (promo.localityFilter === 'ALL' || promo.localityFilter === locality.id)) {
          const hasPriorBooking = draft.bookings.some((b) => b.customerId === customer.id && b.status !== 'Cancelled');
          if (promo.type === 'First-Booking Fee Waiver' && hasPriorBooking) {
            return { error: 'FIRSTVISIT0 applies only to your first active/completed booking.', status: 400 as const };
          }
          discountInr = Math.min(service.visitChargeInr, promo.discountInr);
          appliedCode = promo.code;
        } else {
          return { error: `Promo code ${promoCode} is invalid or not eligible for ${locality.name}.`, status: 400 as const };
        }
      }

      const now = new Date().toISOString();
      const bookingId = generateId('FG');
      const availablePartner = activePartnersInArea.find((p) => p.isAvailableNow);

      const initialStatus: BookingStatus = availablePartner ? 'Awaiting Partner Assignment' : 'Booking Received';
      const ackMsg = `Booking ${bookingId} received for ${service.name} in ${locality.name} (${locality.pinCodes[0]}). ${
        availablePartner
          ? 'Local verified professionals are being notified.'
          : 'Our operations desk is confirming local partner availability.'
      }`;

      const booking: Booking = {
        id: bookingId,
        customerId: customer.id,
        customerName: customer.fullName,
        localityId: locality.id,
        localityName: locality.name,
        pinCode: locality.pinCodes[0] || '411045',
        serviceAddress: resolvedAddress,
        categoryId: category.id,
        categoryName: category.name,
        serviceId: service.id,
        serviceName: service.name,
        issueDescription,
        preferredDate,
        preferredSlot,
        visitChargeInr: service.visitChargeInr,
        promoCodeApplied: appliedCode,
        discountInr,
        status: initialStatus,
        acknowledgementMessage: ackMsg,
        expectedAssignmentWindow: 'Partner assignment update within 30–45 minutes',
        isFamilyAssisted,
        familyRecipientId: resolvedFamilyId,
        familyRecipientName: resolvedFamilyName,
        familyRelationship: resolvedFamilyRel,
        familyRecipientMobile: resolvedFamilyMobile,
        applianceId: resolvedApplianceId,
        applianceDetails: resolvedApplianceDetails,
        createdAt: now,
        updatedAt: now,
      };

      draft.bookings.push(booking);
      draft.bookingHistory.push({
        id: generateId('BH'),
        bookingId,
        status: 'Booking Received',
        note: isFamilyAssisted
          ? `Family-Assisted booking submitted for ${resolvedFamilyName} (${resolvedFamilyRel}).`
          : 'Booking submitted via Customer Portal.',
        actorRole: 'CUSTOMER',
        timestamp: now,
      });
      if (initialStatus === 'Awaiting Partner Assignment') {
        draft.bookingHistory.push({
          id: generateId('BH'),
          bookingId,
          status: 'Awaiting Partner Assignment',
          note: `Broadcast to verified ${category.name} partners in ${locality.name}.`,
          actorRole: 'SYSTEM',
          timestamp: now,
        });
      }

      draft.payments.push({
        id: generateId('PAY'),
        bookingId,
        visitChargeInr: service.visitChargeInr,
        discountInr,
        finalEstimatedInr: Math.max(0, service.visitChargeInr - discountInr),
        mode: discountInr >= service.visitChargeInr ? 'Visit Fee Waived (Promo)' : 'Pay After Work (UPI / Cash)',
        status: discountInr >= service.visitChargeInr ? 'Waived' : 'Visit Fee Applicable',
        updatedAt: now,
      });

      draft.notifications.push({
        id: generateId('NOTIF'),
        userId: req.auth!.userId,
        title: `Booking ${bookingId} acknowledged`,
        message: ackMsg,
        isRead: false,
        createdAt: now,
      });

      return { booking };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }

    res.status(201).json(result);
  });

  app.post('/api/customer/bookings/:id/cancel', requireAuth, requireRole('CUSTOMER'), (req: AuthedRequest, res) => {
    const bookingId = sanitizeText(req.params.id, 40);
    const reason = sanitizeText(req.body?.reason, 300) || 'Customer requested cancellation';

    const result = adapter.updateState((draft) => {
      const customer = draft.customers.find((c) => c.userId === req.auth!.userId);
      const booking = draft.bookings.find((b) => b.id === bookingId);
      if (!customer || !booking) return { error: 'Booking not found.', status: 404 as const };
      if (booking.customerId !== customer.id) return { error: 'You may only cancel your own bookings.', status: 403 as const };

      const nonCancellable: BookingStatus[] = ['Work in Progress', 'Completed', 'Cancelled'];
      if (nonCancellable.includes(booking.status)) {
        return { error: `Bookings in '${booking.status}' status cannot be cancelled directly online.`, status: 400 as const };
      }

      const now = new Date().toISOString();
      booking.status = 'Cancelled';
      booking.cancelledAt = now;
      booking.cancellationReason = reason;
      booking.updatedAt = now;

      draft.bookingHistory.push({
        id: generateId('BH'),
        bookingId: booking.id,
        status: 'Cancelled',
        note: `Direct customer cancellation: ${reason}`,
        actorRole: 'CUSTOMER',
        timestamp: now,
      });

      const payment = draft.payments.find((p) => p.bookingId === booking.id);
      if (payment) {
        payment.status = 'Waived';
        payment.finalEstimatedInr = 0;
        payment.updatedAt = now;
      }

      return { booking };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/customer/bookings/:id/quotation/respond', requireAuth, requireRole('CUSTOMER'), (req: AuthedRequest, res) => {
    const bookingId = sanitizeText(req.params.id, 40);
    const decision = req.body?.decision === 'Approved' ? 'Approved' : req.body?.decision === 'Declined' ? 'Declined' : null;
    if (!decision) {
      res.status(400).json({ error: 'Decision must be Approved or Declined.' });
      return;
    }

    const result = adapter.updateState((draft) => {
      const customer = draft.customers.find((c) => c.userId === req.auth!.userId);
      const booking = draft.bookings.find((b) => b.id === bookingId);
      if (!customer || !booking) return { error: 'Booking not found.', status: 404 as const };
      if (booking.customerId !== customer.id) return { error: 'Access denied.', status: 403 as const };

      const quote = draft.quotations.find((q) => q.bookingId === booking.id && q.status === 'Pending Customer Approval');
      if (!quote) return { error: 'No pending quotation found for this booking.', status: 404 as const };

      const now = new Date().toISOString();
      quote.status = decision;
      quote.respondedAt = now;

      if (decision === 'Approved') {
        booking.status = 'Work Approved';
        booking.updatedAt = now;
        const pay = draft.payments.find((p) => p.bookingId === booking.id);
        if (pay) {
          pay.finalEstimatedInr = quote.totalAmountInr;
          pay.status = 'Awaiting Post-Work Settlement';
          pay.updatedAt = now;
        }
        draft.bookingHistory.push({
          id: generateId('BH'),
          bookingId: booking.id,
          status: 'Work Approved',
          note: `Customer approved quotation of ₹${quote.totalAmountInr}.`,
          actorRole: 'CUSTOMER',
          timestamp: now,
        });
      } else {
        booking.status = 'Inspection in Progress';
        booking.updatedAt = now;
        draft.bookingHistory.push({
          id: generateId('BH'),
          bookingId: booking.id,
          status: 'Inspection in Progress',
          note: 'Customer declined additional work quotation; only inspection visit applies.',
          actorRole: 'CUSTOMER',
          timestamp: now,
        });
      }

      return { booking, quotation: quote };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/customer/bookings/:id/feedback', requireAuth, requireRole('CUSTOMER'), (req: AuthedRequest, res) => {
    const bookingId = sanitizeText(req.params.id, 40);
    const rating = Number(req.body?.rating);
    const comment = sanitizeText(req.body?.comment, 600);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !comment) {
      res.status(400).json({ error: 'Rating (1–5) and written feedback are required.' });
      return;
    }

    const result = adapter.updateState((draft) => {
      const customer = draft.customers.find((c) => c.userId === req.auth!.userId);
      const booking = draft.bookings.find((b) => b.id === bookingId);
      if (!customer || !booking) return { error: 'Booking not found.', status: 404 as const };
      if (booking.customerId !== customer.id) return { error: 'Access denied.', status: 403 as const };
      if (booking.status !== 'Completed') return { error: 'Feedback can only be submitted after job completion.', status: 400 as const };

      const entry = {
        id: generateId('FDB'),
        bookingId: booking.id,
        customerId: customer.id,
        customerName: customer.fullName,
        partnerId: booking.partnerId,
        partnerName: booking.partnerName,
        serviceName: booking.serviceName,
        rating,
        comment,
        createdAt: new Date().toISOString(),
      };
      draft.feedback.push(entry);
      return { feedback: entry };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  app.post('/api/customer/family-recipients', requireAuth, requireRole('CUSTOMER'), (req: AuthedRequest, res) => {
    const relationship = (req.body?.relationship as FamilyRelationship) || 'Parents';
    const fullName = sanitizeText(req.body?.fullName, 120);
    const mobile = sanitizeText(req.body?.mobile, 20).replace(/\D/g, '');
    const localityId = sanitizeText(req.body?.localityId, 40);
    const address = sanitizeText(req.body?.address, 300);
    const specialNotes = sanitizeText(req.body?.specialNotes, 250);

    if (!fullName || !isValidIndianMobile(mobile) || !localityId || !address) {
      res.status(400).json({ error: 'Recipient name, 10-digit mobile, locality, and address are required.' });
      return;
    }

    const result = adapter.updateState((draft) => {
      const customer = draft.customers.find((c) => c.userId === req.auth!.userId);
      const locality = draft.localities.find((l) => l.id === localityId);
      if (!customer || !locality) return { error: 'Customer or locality not found.', status: 404 as const };

      const recipient = {
        id: generateId('FAM'),
        customerId: customer.id,
        relationship,
        fullName,
        mobile,
        localityId: locality.id,
        localityName: locality.name,
        address,
        specialNotes,
        createdAt: new Date().toISOString(),
      };
      draft.familyRecipients.push(recipient);
      return { recipient };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  app.delete('/api/customer/family-recipients/:id', requireAuth, requireRole('CUSTOMER'), (req: AuthedRequest, res) => {
    const id = sanitizeText(req.params.id, 40);
    const deleted = adapter.updateState((draft) => {
      const customer = draft.customers.find((c) => c.userId === req.auth!.userId);
      if (!customer) return false;
      const idx = draft.familyRecipients.findIndex((f) => f.id === id && f.customerId === customer.id);
      if (idx === -1) return false;
      draft.familyRecipients.splice(idx, 1);
      return true;
    });
    if (!deleted) {
      res.status(404).json({ error: 'Family recipient not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.post('/api/customer/referrals', requireAuth, requireRole('CUSTOMER'), (req: AuthedRequest, res) => {
    const referredName = sanitizeText(req.body?.referredName, 120);
    const referredContact = sanitizeText(req.body?.referredContact, 20).replace(/\D/g, '');
    const societyName = sanitizeText(req.body?.societyName, 120);
    if (!referredName || !isValidIndianMobile(referredContact)) {
      res.status(400).json({ error: 'Neighbour name and valid 10-digit mobile number are required.' });
      return;
    }

    const created = adapter.updateState((draft) => {
      const customer = draft.customers.find((c) => c.userId === req.auth!.userId);
      if (!customer) return null;
      const ref = {
        id: generateId('REF-C'),
        type: 'CUSTOMER' as const,
        referrerId: customer.id,
        referrerName: customer.fullName,
        referredName,
        referredContact,
        societyName: societyName || undefined,
        referralCode: customer.referralCode,
        status: 'Invited' as const,
        rewardDescription: `₹${draft.settings.customerReferralRewardInr} credit after neighbour's first completed booking`,
        bonusAmountInr: draft.settings.customerReferralRewardInr,
        createdAt: new Date().toISOString(),
      };
      draft.referrals.push(ref);
      return ref;
    });

    if (!created) {
      res.status(404).json({ error: 'Customer profile not found.' });
      return;
    }
    res.status(201).json({ referral: created });
  });

  app.post('/api/customer/complaints', requireAuth, requireRole('CUSTOMER'), (req: AuthedRequest, res) => {
    const bookingId = sanitizeText(req.body?.bookingId, 40) || undefined;
    const subject = sanitizeText(req.body?.subject, 160);
    const description = sanitizeText(req.body?.description, 800);
    if (!subject || !description) {
      res.status(400).json({ error: 'Complaint subject and description are required.' });
      return;
    }

    const result = adapter.updateState((draft) => {
      const customer = draft.customers.find((c) => c.userId === req.auth!.userId);
      if (!customer) return { error: 'Customer not found.', status: 404 as const };
      if (bookingId) {
        const ownBooking = draft.bookings.find((b) => b.id === bookingId && b.customerId === customer.id);
        if (!ownBooking) return { error: 'Referenced booking not found for your account.', status: 403 as const };
      }
      const now = new Date().toISOString();
      const complaint = {
        id: generateId('CMP'),
        customerId: customer.id,
        customerName: customer.fullName,
        bookingId,
        subject,
        description,
        status: 'Open' as const,
        createdAt: now,
        updatedAt: now,
      };
      draft.complaints.push(complaint);
      return { complaint };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  // =========================================================================
  // PARTNER REGISTRATION, ONBOARDING & DASHBOARD
  // =========================================================================
  app.post('/api/partner/register', (req, res) => {
    const partnerType: 'Individual' | 'Agency' = req.body?.partnerType === 'Agency' ? 'Agency' : 'Individual';
    const businessOrFullName = sanitizeText(req.body?.businessOrFullName, 140);
    const rawContact = sanitizeText(req.body?.contact, 160);
    let contactNumber = sanitizeText(req.body?.contactNumber, 20).replace(/\D/g, '');
    let email = sanitizeText(req.body?.email, 160).toLowerCase();
    if (!contactNumber && !email && rawContact) {
      if (rawContact.includes('@')) {
        email = rawContact.toLowerCase();
      } else {
        contactNumber = rawContact.replace(/\D/g, '');
      }
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const serviceCategories = Array.isArray(req.body?.serviceCategories)
      ? req.body.serviceCategories.map((s: unknown) => sanitizeText(s, 40)).filter(Boolean)
      : [];
    const experienceYears = Number(req.body?.experienceYears || 0);
    const skills = Array.isArray(req.body?.skills)
      ? req.body.skills.map((s: unknown) => sanitizeText(s, 80)).filter(Boolean)
      : sanitizeText(req.body?.skillsText, 300)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    const operatingLocalityIds = Array.isArray(req.body?.operatingLocalityIds)
      ? req.body.operatingLocalityIds.map((s: unknown) => sanitizeText(s, 40)).filter(Boolean)
      : [];
    const serviceRadiusKm = Number(req.body?.serviceRadiusKm || 5);
    const languages = Array.isArray(req.body?.languages)
      ? req.body.languages.map((s: unknown) => sanitizeText(s, 40)).filter(Boolean)
      : ['Marathi', 'Hindi'];
    const availabilityWindow = sanitizeText(req.body?.availabilityWindow || '09:00 AM – 07:00 PM', 80);
    const availabilityDays = Array.isArray(req.body?.availabilityDays)
      ? req.body.availabilityDays.map((s: unknown) => sanitizeText(s, 10)).filter(Boolean)
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const idDocLast4 = sanitizeText(req.body?.idDocLast4, 8) || '0000';
    const idDocType = (req.body?.idDocType as
      | 'Aadhaar / Govt ID'
      | 'Trade / Wireman License'
      | 'Agency GST / Shop Act') || 'Aadhaar / Govt ID';
    const idFileName = sanitizeText(req.body?.idFileName, 120) || 'partner_verification_doc.pdf';
    const vendorReferralCode = sanitizeText(req.body?.vendorReferralCode, 40).toUpperCase();

    if (
      !businessOrFullName ||
      password.length < 8 ||
      serviceCategories.length === 0 ||
      operatingLocalityIds.length === 0
    ) {
      res.status(400).json({
        error: 'Name/business, password (8+ chars), service category, and locality are required.',
      });
      return;
    }
    if (!email && !contactNumber) {
      res.status(400).json({
        error: 'Please enter either a valid Gmail/email address or a 10-digit contact number to register.',
      });
      return;
    }
    if (email && !isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid Gmail or email address.' });
      return;
    }
    if (contactNumber && !isValidIndianMobile(contactNumber)) {
      res.status(400).json({ error: 'Please enter a valid 10-digit contact number.' });
      return;
    }

    const result = adapter.updateState((draft) => {
      if (
        draft.users.some(
          (u) =>
            (email && u.email && u.email.toLowerCase() === email) ||
            (contactNumber && u.mobile && u.mobile === contactNumber),
        )
      ) {
        return { error: 'An account with this email or contact number already exists.', status: 409 as const };
      }

      const now = new Date().toISOString();
      const userId = generateId('USR-P');
      const partnerId = generateId('FGP');
      const applicationId = generateId('FGA');
      const refCode = `FGP-${businessOrFullName.split(' ')[0].toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'PART'}-${partnerId.slice(-3)}`;

      draft.users.push({
        id: userId,
        email,
        mobile: contactNumber,
        role: 'PARTNER',
        passwordHash: hashPassword(password),
        status: 'Pending',
        createdAt: now,
      });

      const partner: PartnerProfile = {
        id: partnerId,
        userId,
        partnerType,
        businessOrFullName,
        contactNumber,
        email,
        serviceCategories,
        experienceYears: Number.isFinite(experienceYears) ? Math.max(0, Math.min(60, experienceYears)) : 1,
        skills,
        operatingLocalityIds,
        serviceRadiusKm: Number.isFinite(serviceRadiusKm) ? Math.max(1, Math.min(30, serviceRadiusKm)) : 5,
        languages,
        availabilityDays,
        availabilityWindow,
        isAvailableNow: false,
        verificationStatus: 'Pending' as const,
        activationStatus: 'Inactive' as const,
        profileCompleteness: skills.length > 0 && idDocLast4 !== '0000' ? 85 : 65,
        ratingSummaryNote: 'New Application · Verification Pending',
        createdAt: now,
        referralCode: refCode,
      };
      draft.partners.push(partner);

      const application = {
        id: applicationId,
        partnerId,
        currentStage: 'Application Submitted' as const,
        status: 'Submitted' as const,
        nextStepDescription: 'Initial screening by Partner Operations team (1–2 working days).',
        adminNotes: 'Awaiting initial screening and identity verification check.',
        submittedAt: now,
        updatedAt: now,
      };
      draft.partnerApplications.push(application);

      draft.partnerDocuments.push({
        id: generateId('DOC'),
        partnerId,
        docType: idDocType,
        referenceLast4: idDocLast4.slice(-4),
        fileName: idFileName,
        status: 'Submitted',
        uploadedAt: now,
      });

      if (vendorReferralCode) {
        const referrerPartner = draft.partners.find((p) => p.referralCode === vendorReferralCode);
        if (referrerPartner) {
          draft.referrals.push({
            id: generateId('REF-V'),
            type: 'VENDOR',
            referrerId: referrerPartner.id,
            referrerName: referrerPartner.businessOrFullName,
            referredName: businessOrFullName,
            referredContact: contactNumber || email,
            referralCode: vendorReferralCode,
            status: 'Registered',
            rewardDescription: `₹${draft.settings.vendorReferralActivationBonusInr} upon activation + ₹${draft.settings.vendorReferralCompletionBonusInr} after completed trial jobs`,
            bonusAmountInr: draft.settings.vendorReferralActivationBonusInr,
            createdAt: now,
          });
        }
      }

      const token = signSessionToken({ userId, role: 'PARTNER', profileId: partnerId, email: email || contactNumber });
      return { token, partner, application, role: 'PARTNER' as const };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  app.get('/api/partner/me', requireAuth, requireRole('PARTNER'), (req: AuthedRequest, res) => {
    const state = adapter.readState();
    const partner = state.partners.find((p) => p.userId === req.auth!.userId);
    if (!partner) {
      res.status(404).json({ error: 'Partner profile not found.' });
      return;
    }

    const application = state.partnerApplications.find((a) => a.partnerId === partner.id);
    const documents = state.partnerDocuments.filter((d) => d.partnerId === partner.id);
    const assessment = state.partnerAssessments.find((a) => a.partnerId === partner.id) || null;

    // Jobs assigned to THIS partner only
    const myJobs = state.bookings
      .filter((b) => b.partnerId === partner.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    // Eligible job offers only if partner is Active & Verified
    const eligibleOffers =
      partner.activationStatus === 'Active' && partner.verificationStatus === 'Verified'
        ? state.bookings
            .filter(
              (b) =>
                (b.status === 'Awaiting Partner Assignment' || b.status === 'Booking Received') &&
                !b.partnerId &&
                partner.operatingLocalityIds.includes(b.localityId) &&
                partner.serviceCategories.includes(b.categoryId),
            )
            .map((b) => ({
              id: b.id,
              localityName: b.localityName,
              pinCode: b.pinCode,
              categoryName: b.categoryName,
              serviceName: b.serviceName,
              issueDescription: b.issueDescription,
              preferredDate: b.preferredDate,
              preferredSlot: b.preferredSlot,
              visitChargeInr: b.visitChargeInr,
              isFamilyAssisted: b.isFamilyAssisted,
              createdAt: b.createdAt,
            }))
        : [];

    const myJobIds = new Set(myJobs.map((j) => j.id));
    const quotations = state.quotations.filter((q) => q.partnerId === partner.id && myJobIds.has(q.bookingId));
    const payments = state.payments.filter((p) => myJobIds.has(p.bookingId));
    const feedback = state.feedback.filter((f) => f.partnerId === partner.id);
    const referrals = state.referrals.filter((r) => r.type === 'VENDOR' && r.referrerId === partner.id);

    const completedJobs = myJobs.filter((j) => j.status === 'Completed');
    const totalEarningsInr = completedJobs.reduce((sum, job) => {
      const q = quotations.find((x) => x.bookingId === job.id && x.status === 'Approved');
      return sum + (q ? q.totalAmountInr : job.visitChargeInr);
    }, 0);

    res.json({
      profile: partner,
      application,
      documents,
      assessment,
      eligibleOffers,
      myJobs,
      quotations,
      payments,
      feedback,
      referrals,
      earningsSummary: {
        completedCount: completedJobs.length,
        totalGrossInr: totalEarningsInr,
        payoutModel: 'Weekly bank / UPI settlement after customer post-work confirmation',
      },
    });
  });

  app.patch('/api/partner/availability', requireAuth, requireRole('PARTNER'), (req: AuthedRequest, res) => {
    const isAvailableNow = Boolean(req.body?.isAvailableNow);
    const updated = adapter.updateState((draft) => {
      const partner = draft.partners.find((p) => p.userId === req.auth!.userId);
      if (!partner) return null;
      if (partner.activationStatus !== 'Active') return 'NOT_ACTIVE' as const;
      partner.isAvailableNow = isAvailableNow;
      return partner;
    });
    if (updated === 'NOT_ACTIVE') {
      res.status(400).json({ error: 'Only activated partners can toggle live job availability.' });
      return;
    }
    if (!updated) {
      res.status(404).json({ error: 'Partner profile not found.' });
      return;
    }
    res.json({ profile: updated });
  });

  app.post('/api/partner/offers/:bookingId/accept', requireAuth, requireRole('PARTNER'), (req: AuthedRequest, res) => {
    const bookingId = sanitizeText(req.params.bookingId, 40);
    const result = adapter.updateState((draft) => {
      const partner = draft.partners.find((p) => p.userId === req.auth!.userId);
      const booking = draft.bookings.find((b) => b.id === bookingId);
      if (!partner || !booking) return { error: 'Booking or partner not found.', status: 404 as const };
      if (partner.activationStatus !== 'Active' || partner.verificationStatus !== 'Verified') {
        return { error: 'Partner account must be Verified & Active to accept jobs.', status: 403 as const };
      }
      if (booking.partnerId) {
        return { error: 'This booking has already been assigned to a partner.', status: 409 as const };
      }
      if (!partner.operatingLocalityIds.includes(booking.localityId) || !partner.serviceCategories.includes(booking.categoryId)) {
        return { error: 'Booking is outside your configured locality or service category.', status: 403 as const };
      }

      const now = new Date().toISOString();
      booking.partnerId = partner.id;
      booking.partnerName = partner.businessOrFullName;
      booking.status = 'Partner Assigned';
      booking.assignedAt = now;
      booking.acknowledgementMessage = `${partner.businessOrFullName} accepted your booking for ${booking.preferredDate} (${booking.preferredSlot}).`;
      booking.updatedAt = now;

      draft.bookingHistory.push({
        id: generateId('BH'),
        bookingId: booking.id,
        status: 'Partner Assigned',
        note: `Accepted by ${partner.businessOrFullName}.`,
        actorRole: 'PARTNER',
        timestamp: now,
      });

      const customer = draft.customers.find((c) => c.id === booking.customerId);
      if (customer) {
        draft.notifications.push({
          id: generateId('NOTIF'),
          userId: customer.userId,
          title: `Partner assigned for ${booking.id}`,
          message: `${partner.businessOrFullName} has accepted your ${booking.serviceName} appointment.`,
          isRead: false,
          createdAt: now,
        });
      }
      return { booking };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.patch('/api/partner/bookings/:bookingId/status', requireAuth, requireRole('PARTNER'), (req: AuthedRequest, res) => {
    const bookingId = sanitizeText(req.params.bookingId, 40);
    const nextStatus = req.body?.status as BookingStatus;
    const allowedPartnerStatuses: BookingStatus[] = [
      'Appointment Confirmed',
      'Professional On The Way',
      'Professional Arrived',
      'Inspection in Progress',
      'Work in Progress',
      'Completed',
    ];
    if (!allowedPartnerStatuses.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid status transition for partner.' });
      return;
    }

    const result = adapter.updateState((draft) => {
      const partner = draft.partners.find((p) => p.userId === req.auth!.userId);
      const booking = draft.bookings.find((b) => b.id === bookingId);
      if (!partner || !booking) return { error: 'Booking not found.', status: 404 as const };
      if (booking.partnerId !== partner.id) return { error: 'You can only update bookings assigned to you.', status: 403 as const };

      const now = new Date().toISOString();
      booking.status = nextStatus;
      booking.updatedAt = now;
      if (nextStatus === 'Completed') {
        booking.completedAt = now;
        const pay = draft.payments.find((p) => p.bookingId === booking.id);
        if (pay) {
          pay.status = 'Settled Off-Platform / Recorded';
          pay.updatedAt = now;
        }
      }

      draft.bookingHistory.push({
        id: generateId('BH'),
        bookingId: booking.id,
        status: nextStatus,
        note: `Updated by ${partner.businessOrFullName}.`,
        actorRole: 'PARTNER',
        timestamp: now,
      });
      return { booking };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/partner/bookings/:bookingId/quotation', requireAuth, requireRole('PARTNER'), (req: AuthedRequest, res) => {
    const bookingId = sanitizeText(req.params.bookingId, 40);
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const notes = sanitizeText(req.body?.notes, 500);

    if (items.length === 0) {
      res.status(400).json({ error: 'At least one quotation line item is required.' });
      return;
    }

    const result = adapter.updateState((draft) => {
      const partner = draft.partners.find((p) => p.userId === req.auth!.userId);
      const booking = draft.bookings.find((b) => b.id === bookingId);
      if (!partner || !booking) return { error: 'Booking not found.', status: 404 as const };
      if (booking.partnerId !== partner.id) return { error: 'Access denied.', status: 403 as const };

      const parsedItems: QuotationLineItem[] = items.map(
        (item: { label?: string; type?: string; amountInr?: number }) => ({
          id: generateId('QI'),
          label: sanitizeText(item.label, 140) || 'Service Work',
          type: (item.type === 'Spare Part' || item.type === 'Visit Adjustment' ? item.type : 'Labour') as
            | 'Labour'
            | 'Spare Part'
            | 'Visit Adjustment',
          amountInr: Number(item.amountInr) || 0,
        }),
      );
      const totalAmountInr = Math.max(0, parsedItems.reduce((acc, i) => acc + i.amountInr, 0));
      const now = new Date().toISOString();

      const quote = {
        id: generateId('QT'),
        bookingId: booking.id,
        partnerId: partner.id,
        items: parsedItems,
        totalAmountInr,
        notes,
        status: 'Pending Customer Approval' as const,
        createdAt: now,
      };
      draft.quotations.push(quote);
      booking.status = 'Quotation Awaiting Approval';
      booking.updatedAt = now;

      draft.bookingHistory.push({
        id: generateId('BH'),
        bookingId: booking.id,
        status: 'Quotation Awaiting Approval',
        note: `Partner submitted itemized quotation (₹${totalAmountInr}).`,
        actorRole: 'PARTNER',
        timestamp: now,
      });

      const customer = draft.customers.find((c) => c.id === booking.customerId);
      if (customer) {
        draft.notifications.push({
          id: generateId('NOTIF'),
          userId: customer.userId,
          title: `Quotation awaiting approval (${booking.id})`,
          message: `${partner.businessOrFullName} submitted an inspection estimate of ₹${totalAmountInr}.`,
          isRead: false,
          createdAt: now,
        });
      }
      return { quotation: quote, booking };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  app.post('/api/partner/bookings/:bookingId/appliance-record', requireAuth, requireRole('PARTNER'), (req: AuthedRequest, res) => {
    const bookingId = sanitizeText(req.params.bookingId, 40);
    const applianceType = sanitizeText(req.body?.applianceType, 100);
    const brand = sanitizeText(req.body?.brand, 80);
    const model = sanitizeText(req.body?.model, 80) || undefined;
    const approximateAgeYears = Number(req.body?.approximateAgeYears || 1);
    const reportedIssue = sanitizeText(req.body?.reportedIssue, 300);
    const diagnosis = sanitizeText(req.body?.diagnosis, 400);
    const repairPerformed = sanitizeText(req.body?.repairPerformed, 400);
    const partsReplacedText = sanitizeText(req.body?.partsReplacedText, 300);
    const technicianObservations = sanitizeText(req.body?.technicianObservations, 500);
    const maintenanceRecommendationsText = sanitizeText(req.body?.maintenanceRecommendationsText, 400);
    const condition = (['Good', 'Monitor', 'Attention Required'].includes(req.body?.condition)
      ? req.body.condition
      : 'Good') as ApplianceCondition;

    if (!applianceType || !brand || !diagnosis || !repairPerformed) {
      res.status(400).json({ error: 'Appliance type, brand, diagnosis, and repair performed are required.' });
      return;
    }

    const result = adapter.updateState((draft) => {
      const partner = draft.partners.find((p) => p.userId === req.auth!.userId);
      const booking = draft.bookings.find((b) => b.id === bookingId);
      if (!partner || !booking) return { error: 'Booking not found.', status: 404 as const };
      if (booking.partnerId !== partner.id) return { error: 'Access denied.', status: 403 as const };

      draft.customerAppliances ||= [];
      let linkedApplianceId = booking.applianceId;
      if (!linkedApplianceId) {
        const matched = draft.customerAppliances.find(
          (a) =>
            a.customerId === booking.customerId &&
            a.applianceType.toLowerCase() === applianceType.toLowerCase() &&
            a.brand.toLowerCase() === brand.toLowerCase(),
        );
        if (matched) {
          linkedApplianceId = matched.id;
        } else {
          const created = {
            id: generateId('APPL'),
            customerId: booking.customerId,
            name: `${brand} ${applianceType}`,
            applianceType,
            brand,
            model,
            approximateAgeYears: Math.max(0, Math.min(40, approximateAgeYears)),
            createdAt: new Date().toISOString(),
          };
          draft.customerAppliances.push(created);
          linkedApplianceId = created.id;
        }
        booking.applianceId = linkedApplianceId;
      }

      const maintenanceRecommendations = maintenanceRecommendationsText
        ? maintenanceRecommendationsText
            .split(/\n|;/)
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

      const record = {
        id: generateId('APL'),
        customerId: booking.customerId,
        applianceId: linkedApplianceId,
        bookingId: booking.id,
        partnerId: partner.id,
        partnerName: partner.businessOrFullName,
        applianceType,
        brand,
        model,
        approximateAgeYears: Math.max(0, Math.min(40, approximateAgeYears)),
        reportedIssue: reportedIssue || booking.issueDescription,
        diagnosis,
        repairPerformed,
        partsReplaced: partsReplacedText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        technicianObservations,
        maintenanceRecommendations,
        condition,
        recordedAt: new Date().toISOString(),
      };
      draft.applianceRecords.push(record);
      return { record };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  app.post('/api/partner/referrals', requireAuth, requireRole('PARTNER'), (req: AuthedRequest, res) => {
    const referredName = sanitizeText(req.body?.referredName, 120);
    const referredContact = sanitizeText(req.body?.referredContact, 20).replace(/\D/g, '');
    if (!referredName || !isValidIndianMobile(referredContact)) {
      res.status(400).json({ error: 'Technician/agency name and valid 10-digit contact number required.' });
      return;
    }
    const created = adapter.updateState((draft) => {
      const partner = draft.partners.find((p) => p.userId === req.auth!.userId);
      if (!partner) return null;
      const ref = {
        id: generateId('REF-V'),
        type: 'VENDOR' as const,
        referrerId: partner.id,
        referrerName: partner.businessOrFullName,
        referredName,
        referredContact,
        referralCode: partner.referralCode,
        status: 'Invited' as const,
        rewardDescription: `₹${draft.settings.vendorReferralActivationBonusInr} on activation + ₹${draft.settings.vendorReferralCompletionBonusInr} bonus after completed jobs`,
        bonusAmountInr: draft.settings.vendorReferralActivationBonusInr,
        createdAt: new Date().toISOString(),
      };
      draft.referrals.push(ref);
      return ref;
    });
    if (!created) {
      res.status(404).json({ error: 'Partner profile not found.' });
      return;
    }
    res.status(201).json({ referral: created });
  });

  // =========================================================================
  // PROTECTED ADMIN / DEVELOPER CONSOLE
  // =========================================================================
  app.get('/api/admin/auth-status', (_req, res) => {
    const state = adapter.readState();
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    res.json({
      envConfigured,
      claimed: Boolean(state.adminCredentialHash),
    });
  });

  app.post('/api/admin/bootstrap', (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      res.status(409).json({ error: 'Admin passcode is already configured via server environment.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 8) {
      res.status(400).json({ error: 'Admin passcode must be at least 8 characters.' });
      return;
    }

    const result = adapter.updateState((draft) => {
      if (draft.adminCredentialHash) {
        return { error: 'Admin account has already been claimed. Please sign in.', status: 409 as const };
      }
      draft.adminCredentialHash = hashPassword(passcode);
      draft.auditLogs.push({
        id: generateId('AUD'),
        actor: 'Primary Admin',
        action: 'ADMIN_BOOTSTRAP_CLAIMED',
        targetType: 'SYSTEM',
        targetId: 'ADMIN',
        details: 'First-run administrator passcode claimed securely.',
        timestamp: new Date().toISOString(),
      });
      return { ok: true };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    const token = signSessionToken({ userId: 'ADMIN-ROOT', role: 'ADMIN', email: 'admin@fabguard.local' });
    res.status(201).json({ token, role: 'ADMIN' });
  });

  app.post('/api/admin/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Admin passcode is required.' });
      return;
    }
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const state = adapter.readState();

    let authenticated = false;
    if (envPasscode) {
      authenticated = timingSafeEqualString(passcode, envPasscode);
    } else if (state.adminCredentialHash) {
      authenticated = verifyPassword(passcode, state.adminCredentialHash);
    } else {
      res.status(412).json({ error: 'Admin console has not been initialized yet. Complete first-run setup.' });
      return;
    }

    if (!authenticated) {
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }

    const token = signSessionToken({ userId: 'ADMIN-ROOT', role: 'ADMIN', email: 'admin@fabguard.local' });
    res.json({ token, role: 'ADMIN' });
  });

  app.get('/api/admin/workspace', requireAuth, requireRole('ADMIN'), (_req, res) => {
    const state = adapter.readState();
    const customersWithCounts = state.customers.map((c) => ({
      ...c,
      bookingsCount: state.bookings.filter((b) => b.customerId === c.id).length,
    }));

    const partnersJoined = state.partners.map((p) => {
      const appInfo = state.partnerApplications.find((a) => a.partnerId === p.id);
      const docs = state.partnerDocuments.filter((d) => d.partnerId === p.id);
      const assessment = state.partnerAssessments.find((a) => a.partnerId === p.id) || null;
      const assignedJobs = state.bookings.filter((b) => b.partnerId === p.id);
      const completedJobs = assignedJobs.filter((b) => b.status === 'Completed');
      return {
        ...p,
        application: appInfo,
        documents: docs,
        assessment,
        totalAssignedCount: assignedJobs.length,
        completedCount: completedJobs.length,
      };
    });

    const totalBookings = state.bookings.length;
    const completedBookings = state.bookings.filter((b) => b.status === 'Completed').length;
    const cancelledBookings = state.bookings.filter((b) => b.status === 'Cancelled').length;
    const pendingBookings = state.bookings.filter((b) => b.status !== 'Completed' && b.status !== 'Cancelled').length;
    const assignedBookings = state.bookings.filter((b) => b.assignedAt && b.createdAt);
    const avgAssignmentMins =
      assignedBookings.length > 0
        ? Math.round(
            assignedBookings.reduce(
              (acc, b) => acc + (new Date(b.assignedAt!).getTime() - new Date(b.createdAt).getTime()) / 60000,
              0,
            ) / assignedBookings.length,
          )
        : 0;

    const customerBookingCounts = new Map<string, number>();
    for (const b of state.bookings) {
      if (b.status !== 'Cancelled') {
        customerBookingCounts.set(b.customerId, (customerBookingCounts.get(b.customerId) || 0) + 1);
      }
    }
    const repeatCustomers = [...customerBookingCounts.values()].filter((n) => n > 1).length;
    const activeCustomerCount = customerBookingCounts.size;

    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const newRegistrations7d = state.customers.filter((c) => new Date(c.createdAt).getTime() >= sevenDaysAgo).length;

    const analytics = {
      totalCustomers: state.customers.length,
      newRegistrations: newRegistrations7d,
      totalPartners: state.partners.length,
      pendingPartnerApplications: state.partnerApplications.filter(
        (a) => a.status !== 'Active' && a.status !== 'Rejected',
      ).length,
      activePartners: state.partners.filter((p) => p.activationStatus === 'Active').length,
      totalBookings,
      pendingBookings,
      completedBookings,
      cancelledBookings,
      partnerAcceptanceRatePct: totalBookings > 0 ? Math.round((assignedBookings.length / totalBookings) * 100) : 0,
      avgAssignmentTimeMinutes: avgAssignmentMins,
      customerRepeatRatePct: activeCustomerCount > 0 ? Math.round((repeatCustomers / activeCustomerCount) * 100) : 0,
      complaintRatePct: totalBookings > 0 ? Math.round((state.complaints.length / totalBookings) * 100) : 0,
    };

    res.json({
      environmentMode: adapter.mode,
      customers: customersWithCounts,
      partners: partnersJoined,
      bookings: [...state.bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      quotations: state.quotations,
      payments: state.payments,
      categories: [...state.categories].sort((a, b) => a.priorityOrder - b.priorityOrder),
      localities: computeServiceability(state),
      pricingRules: state.pricingRules,
      feedback: state.feedback,
      complaints: state.complaints,
      promotions: state.promotions,
      referrals: state.referrals,
      auditLogs: [...state.auditLogs].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 60),
      settings: {
        ...state.settings,
        officialLogoUrl: state.settings.officialLogoUrl || '/assets/aistudio/image_b4809411.png',
      },
      analytics,
    });
  });

  app.patch('/api/admin/customers/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
    const customerId = sanitizeText(req.params.id, 40);
    const status = req.body?.accountStatus === 'Suspended' ? 'Suspended' : 'Active';
    const ok = adapter.updateState((draft) => {
      const c = draft.customers.find((x) => x.id === customerId);
      if (!c) return false;
      c.accountStatus = status;
      const u = draft.users.find((x) => x.id === c.userId);
      if (u) u.status = status;
      draft.auditLogs.push({
        id: generateId('AUD'),
        actor: 'Admin',
        action: `CUSTOMER_STATUS_${status.toUpperCase()}`,
        targetType: 'CUSTOMER',
        targetId: c.id,
        details: `Set account status to ${status}.`,
        timestamp: new Date().toISOString(),
      });
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: 'Customer not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/partners/:id/review', requireAuth, requireRole('ADMIN'), (req, res) => {
    const partnerId = sanitizeText(req.params.id, 40);
    const stage = req.body?.currentStage as PartnerOnboardingStage | undefined;
    const status = req.body?.status as PartnerApplicationStatus | undefined;
    const activationStatus = req.body?.activationStatus as 'Inactive' | 'Trial' | 'Active' | 'Suspended' | undefined;
    const nextStepDescription = sanitizeText(req.body?.nextStepDescription, 300);
    const adminNotes = sanitizeText(req.body?.adminNotes, 500);

    const result = adapter.updateState((draft) => {
      const partner = draft.partners.find((p) => p.id === partnerId);
      const appInfo = draft.partnerApplications.find((a) => a.partnerId === partnerId);
      if (!partner || !appInfo) return { error: 'Partner not found.', status: 404 as const };

      if (activationStatus === 'Active') {
        const assessment = draft.partnerAssessments.find((a) => a.partnerId === partnerId);
        if (
          partner.verificationStatus !== 'Verified' ||
          !assessment ||
          !assessment.mandatoryIdentityPassed ||
          !assessment.mandatorySafetyPassed ||
          !assessment.mandatoryQualificationPassed
        ) {
          return {
            error: 'Cannot activate partner until verification is Verified and mandatory identity, safety & qualification checks pass.',
            status: 400 as const,
          };
        }
      }

      const now = new Date().toISOString();
      if (stage) appInfo.currentStage = stage;
      if (status) appInfo.status = status;
      if (nextStepDescription) appInfo.nextStepDescription = nextStepDescription;
      if (adminNotes) appInfo.adminNotes = adminNotes;
      appInfo.updatedAt = now;

      if (activationStatus) {
        partner.activationStatus = activationStatus;
        if (activationStatus === 'Active') {
          partner.isAvailableNow = true;
          appInfo.currentStage = 'Activation';
          appInfo.status = 'Active';
          const user = draft.users.find((u) => u.id === partner.userId);
          if (user) user.status = 'Active';

          // Credit vendor referral if any
          const vRef = draft.referrals.find(
            (r) =>
              r.type === 'VENDOR' &&
              ((partner.contactNumber && r.referredContact === partner.contactNumber) ||
                (partner.email && r.referredContact.toLowerCase() === partner.email.toLowerCase())) &&
              r.status !== 'Reward Credited',
          );
          if (vRef) {
            vRef.status = 'Qualified';
          }
        } else if (activationStatus === 'Suspended') {
          partner.isAvailableNow = false;
          appInfo.status = 'On Hold';
        }
      }

      draft.auditLogs.push({
        id: generateId('AUD'),
        actor: 'Admin',
        action: 'PARTNER_APPLICATION_UPDATED',
        targetType: 'PARTNER',
        targetId: partner.id,
        details: `Stage: ${appInfo.currentStage}, Status: ${appInfo.status}, Activation: ${partner.activationStatus}`,
        timestamp: now,
      });

      return { partner, application: appInfo };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.patch('/api/admin/partners/:id/verification', requireAuth, requireRole('ADMIN'), (req, res) => {
    const partnerId = sanitizeText(req.params.id, 40);
    const verificationStatus = req.body?.verificationStatus as VerificationStatus;
    const docId = sanitizeText(req.body?.docId, 40);
    const docStatus = req.body?.docStatus as 'Submitted' | 'Verified' | 'Rejected' | 'Re-upload Requested' | undefined;
    const reviewerNote = sanitizeText(req.body?.reviewerNote, 200);

    const ok = adapter.updateState((draft) => {
      const partner = draft.partners.find((p) => p.id === partnerId);
      if (!partner) return false;
      const now = new Date().toISOString();
      if (verificationStatus) {
        partner.verificationStatus = verificationStatus;
      }
      if (docId && docStatus) {
        const doc = draft.partnerDocuments.find((d) => d.id === docId && d.partnerId === partnerId);
        if (doc) {
          doc.status = docStatus;
          doc.reviewedAt = now;
          doc.reviewerNote = reviewerNote;
        }
      }
      const appInfo = draft.partnerApplications.find((a) => a.partnerId === partnerId);
      if (appInfo && verificationStatus === 'Info Required') {
        appInfo.status = 'Information Required';
        appInfo.nextStepDescription = reviewerNote || 'Please re-upload verification documents.';
        appInfo.updatedAt = now;
      } else if (appInfo && verificationStatus === 'Verified' && appInfo.status === 'Verification in Progress') {
        appInfo.currentStage = 'Skill Assessment';
        appInfo.status = 'Assessment Pending';
        appInfo.updatedAt = now;
      }

      draft.auditLogs.push({
        id: generateId('AUD'),
        actor: 'Admin',
        action: 'PARTNER_VERIFICATION_UPDATED',
        targetType: 'PARTNER',
        targetId: partner.id,
        details: `Verification: ${partner.verificationStatus}${docStatus ? ` (Doc ${docId}: ${docStatus})` : ''}`,
        timestamp: now,
      });
      return true;
    });

    if (!ok) {
      res.status(404).json({ error: 'Partner not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/admin/partners/:id/assessment', requireAuth, requireRole('ADMIN'), (req, res) => {
    const partnerId = sanitizeText(req.params.id, 40);
    const scores = req.body?.scores as PartnerScorecardBreakdown;
    const mandatoryIdentityPassed = Boolean(req.body?.mandatoryIdentityPassed);
    const mandatorySafetyPassed = Boolean(req.body?.mandatorySafetyPassed);
    const mandatoryQualificationPassed = Boolean(req.body?.mandatoryQualificationPassed);
    const assessorNotes = sanitizeText(req.body?.assessorNotes, 400);

    if (!scores) {
      res.status(400).json({ error: 'Scorecard dimensions are required.' });
      return;
    }

    const clamped: PartnerScorecardBreakdown = {
      technicalSkills: Math.max(0, Math.min(30, Number(scores.technicalSkills) || 0)),
      identityAndReferences: Math.max(0, Math.min(20, Number(scores.identityAndReferences) || 0)),
      reliabilityAndAvailability: Math.max(0, Math.min(15, Number(scores.reliabilityAndAvailability) || 0)),
      communicationAndConduct: Math.max(0, Math.min(15, Number(scores.communicationAndConduct) || 0)),
      pricingCompetitiveness: Math.max(0, Math.min(10, Number(scores.pricingCompetitiveness) || 0)),
      localityCoverage: Math.max(0, Math.min(10, Number(scores.localityCoverage) || 0)),
    };
    const totalScore =
      clamped.technicalSkills +
      clamped.identityAndReferences +
      clamped.reliabilityAndAvailability +
      clamped.communicationAndConduct +
      clamped.pricingCompetitiveness +
      clamped.localityCoverage;

    const eligibilityBand =
      totalScore >= 80
        ? ('Eligible for Activation (80-100)' as const)
        : totalScore >= 65
        ? ('Conditional Assessment (65-79)' as const)
        : ('Not Eligible (<65)' as const);

    const saved = adapter.updateState((draft) => {
      const partner = draft.partners.find((p) => p.id === partnerId);
      if (!partner) return null;

      const now = new Date().toISOString();
      const existingIdx = draft.partnerAssessments.findIndex((a) => a.partnerId === partnerId);
      const assessment = {
        id: existingIdx >= 0 ? draft.partnerAssessments[existingIdx].id : generateId('ASS'),
        partnerId,
        scores: clamped,
        totalScore,
        eligibilityBand,
        mandatoryIdentityPassed,
        mandatorySafetyPassed,
        mandatoryQualificationPassed,
        assessorNotes,
        assessedAt: now,
        assessedBy: 'Admin Operations QA',
      };
      if (existingIdx >= 0) {
        draft.partnerAssessments[existingIdx] = assessment;
      } else {
        draft.partnerAssessments.push(assessment);
      }

      const appInfo = draft.partnerApplications.find((a) => a.partnerId === partnerId);
      if (appInfo && appInfo.status !== 'Active') {
        const allMandatoryPassed = mandatoryIdentityPassed && mandatorySafetyPassed && mandatoryQualificationPassed;
        if (allMandatoryPassed && totalScore >= 80) {
          appInfo.currentStage = 'Commercial Agreement';
          appInfo.status = 'Agreement Pending';
          appInfo.nextStepDescription = 'Passed scorecard (80+). Commercial agreement & orientation next.';
        } else if (!allMandatoryPassed || totalScore < 65) {
          appInfo.status = 'On Hold';
          appInfo.nextStepDescription = 'Did not meet mandatory checks or minimum 65 threshold.';
        } else {
          appInfo.status = 'Under Review';
          appInfo.nextStepDescription = 'Conditional assessment band (65–79). Re-evaluation or trial observation required.';
        }
        appInfo.updatedAt = now;
      }

      draft.auditLogs.push({
        id: generateId('AUD'),
        actor: 'Admin',
        action: 'PARTNER_SCORECARD_RECORDED',
        targetType: 'PARTNER',
        targetId: partnerId,
        details: `Score: ${totalScore}/100 (${eligibilityBand}), Mandatory pass: ${
          mandatoryIdentityPassed && mandatorySafetyPassed && mandatoryQualificationPassed
        }`,
        timestamp: now,
      });

      return assessment;
    });

    if (!saved) {
      res.status(404).json({ error: 'Partner not found.' });
      return;
    }
    res.json({ assessment: saved });
  });

  app.patch('/api/admin/bookings/:id/assign', requireAuth, requireRole('ADMIN'), (req, res) => {
    const bookingId = sanitizeText(req.params.id, 40);
    const partnerId = sanitizeText(req.body?.partnerId, 40);

    const result = adapter.updateState((draft) => {
      const booking = draft.bookings.find((b) => b.id === bookingId);
      const partner = draft.partners.find((p) => p.id === partnerId);
      if (!booking || !partner) return { error: 'Booking or partner not found.', status: 404 as const };
      if (partner.activationStatus !== 'Active') {
        return { error: 'Only active partners can be assigned to customer bookings.', status: 400 as const };
      }

      const now = new Date().toISOString();
      booking.partnerId = partner.id;
      booking.partnerName = partner.businessOrFullName;
      booking.status = 'Partner Assigned';
      booking.assignedAt = now;
      booking.acknowledgementMessage = `Admin assigned ${partner.businessOrFullName} for ${booking.preferredDate} (${booking.preferredSlot}).`;
      booking.updatedAt = now;

      draft.bookingHistory.push({
        id: generateId('BH'),
        bookingId: booking.id,
        status: 'Partner Assigned',
        note: `Assigned to ${partner.businessOrFullName} by Operations Console.`,
        actorRole: 'ADMIN',
        timestamp: now,
      });

      draft.auditLogs.push({
        id: generateId('AUD'),
        actor: 'Admin',
        action: 'BOOKING_PARTNER_ASSIGNED',
        targetType: 'BOOKING',
        targetId: booking.id,
        details: `Assigned to ${partner.businessOrFullName} (${partner.id}).`,
        timestamp: now,
      });

      return { booking };
    });

    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.patch('/api/admin/bookings/:id/status', requireAuth, requireRole('ADMIN'), (req, res) => {
    const bookingId = sanitizeText(req.params.id, 40);
    const status = req.body?.status as BookingStatus;
    const note = sanitizeText(req.body?.note, 300) || `Status set to ${status} by Admin.`;

    const booking = adapter.updateState((draft) => {
      const b = draft.bookings.find((x) => x.id === bookingId);
      if (!b) return null;
      const now = new Date().toISOString();
      b.status = status;
      b.updatedAt = now;
      if (status === 'Completed') b.completedAt = now;
      if (status === 'Cancelled') b.cancelledAt = now;
      draft.bookingHistory.push({
        id: generateId('BH'),
        bookingId: b.id,
        status,
        note,
        actorRole: 'ADMIN',
        timestamp: now,
      });
      return b;
    });

    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    res.json({ booking });
  });

  app.patch('/api/admin/categories/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
    const id = sanitizeText(req.params.id, 40);
    const isConfiguredActive = Boolean(req.body?.isConfiguredActive);
    const updated = adapter.updateState((draft) => {
      const cat = draft.categories.find((c) => c.id === id);
      if (!cat) return null;
      cat.isConfiguredActive = isConfiguredActive;
      draft.auditLogs.push({
        id: generateId('AUD'),
        actor: 'Admin',
        action: 'CATEGORY_CONFIG_UPDATED',
        targetType: 'CATEGORY',
        targetId: id,
        details: `${cat.name} configured active: ${isConfiguredActive}`,
        timestamp: new Date().toISOString(),
      });
      return cat;
    });
    if (!updated) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    res.json({ category: updated });
  });

  app.patch('/api/admin/localities/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
    const id = sanitizeText(req.params.id, 40);
    const isOperational = req.body?.isOperational;
    const enabledCategoryIds = req.body?.enabledCategoryIds as string[] | undefined;

    const updated = adapter.updateState((draft) => {
      const loc = draft.localities.find((l) => l.id === id);
      if (!loc) return null;
      if (typeof isOperational === 'boolean') loc.isOperational = isOperational;
      if (Array.isArray(enabledCategoryIds)) loc.enabledCategoryIds = enabledCategoryIds;
      draft.auditLogs.push({
        id: generateId('AUD'),
        actor: 'Admin',
        action: 'LOCALITY_CONFIG_UPDATED',
        targetType: 'LOCALITY',
        targetId: id,
        details: `${loc.name} operational=${loc.isOperational}, categories=${loc.enabledCategoryIds.join(',')}`,
        timestamp: new Date().toISOString(),
      });
      return loc;
    });

    if (!updated) {
      res.status(404).json({ error: 'Locality not found.' });
      return;
    }
    res.json({ locality: updated });
  });

  app.post('/api/admin/localities', requireAuth, requireRole('ADMIN'), (req, res) => {
    const state = sanitizeText(req.body?.state || 'Maharashtra', 60);
    const city = sanitizeText(req.body?.city, 60);
    const name = sanitizeText(req.body?.name, 100);
    const pinCode = sanitizeText(req.body?.pinCode, 10);
    const rolloutPhase = (req.body?.rolloutPhase || 'Phase 3: Selective Pune Expansion') as
      | 'Phase 1: Baner-Balewadi'
      | 'Phase 2: Wakad-Hinjewadi'
      | 'Phase 3: Selective Pune Expansion'
      | 'Future City Expansion';
    if (!state || !city || !name || !pinCode) {
      res.status(400).json({ error: 'State, city, locality name, and PIN code are required.' });
      return;
    }
    const created = adapter.updateState((draft) => {
      const loc = {
        id: generateId('LOC'),
        state,
        city,
        name,
        pinCodes: [pinCode],
        rolloutPhase,
        isOperational: false,
        enabledCategoryIds: [],
        notes: 'Added via Admin Locality Management.',
      };
      draft.localities.push(loc);
      return loc;
    });
    res.status(201).json({ locality: created });
  });

  app.post('/api/admin/promotions', requireAuth, requireRole('ADMIN'), (req, res) => {
    const code = sanitizeText(req.body?.code, 30).toUpperCase();
    const title = sanitizeText(req.body?.title, 120);
    const type = (req.body?.type || 'Society Campaign') as
      | 'First-Booking Fee Waiver'
      | 'Introductory Membership'
      | 'Society Campaign';
    const discountInr = Math.max(0, Number(req.body?.discountInr) || 0);
    const terms = sanitizeText(req.body?.terms, 300);
    const eligibility = sanitizeText(req.body?.eligibility, 160);
    const localityFilter = sanitizeText(req.body?.localityFilter || 'ALL', 40);
    const expiresAt = sanitizeText(req.body?.expiresAt || '2027-03-31', 20);

    if (!code || !title || !terms) {
      res.status(400).json({ error: 'Code, title, and terms are required.' });
      return;
    }

    const promo = adapter.updateState((draft) => {
      const item = {
        id: generateId('PROMO'),
        code,
        title,
        type,
        discountInr,
        terms,
        eligibility: eligibility || 'Configured localities',
        localityFilter,
        expiresAt,
        isActive: true,
      };
      draft.promotions.push(item);
      return item;
    });
    res.status(201).json({ promotion: promo });
  });

  app.patch('/api/admin/promotions/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
    const id = sanitizeText(req.params.id, 40);
    const isActive = Boolean(req.body?.isActive);
    const ok = adapter.updateState((draft) => {
      const p = draft.promotions.find((x) => x.id === id);
      if (!p) return false;
      p.isActive = isActive;
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: 'Promotion not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/referrals/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
    const id = sanitizeText(req.params.id, 40);
    const status = req.body?.status as 'Invited' | 'Registered' | 'Qualified' | 'Reward Credited';
    const ok = adapter.updateState((draft) => {
      const r = draft.referrals.find((x) => x.id === id);
      if (!r) return false;
      r.status = status;
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: 'Referral not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/complaints/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
    const id = sanitizeText(req.params.id, 40);
    const status = req.body?.status as 'Open' | 'Under Investigation' | 'Resolved' | 'Closed';
    const resolutionNote = sanitizeText(req.body?.resolutionNote, 400);
    const ok = adapter.updateState((draft) => {
      const c = draft.complaints.find((x) => x.id === id);
      if (!c) return false;
      c.status = status;
      if (resolutionNote) c.resolutionNote = resolutionNote;
      c.updatedAt = new Date().toISOString();
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/settings', requireAuth, requireRole('ADMIN'), (req, res) => {
    const officialLogoUrl = sanitizeText(req.body?.officialLogoUrl, 400);
    const whatsappSupportNumber = sanitizeText(req.body?.whatsappSupportNumber, 40);
    const customerReferralRewardInr = Number(req.body?.customerReferralRewardInr);
    const vendorReferralActivationBonusInr = Number(req.body?.vendorReferralActivationBonusInr);

    // Block javascript: or data: URLs for logo
    if (officialLogoUrl && !/^https?:\/\//i.test(officialLogoUrl) && !officialLogoUrl.startsWith('/')) {
      res.status(400).json({ error: 'Logo URL must start with https://, http://, or /' });
      return;
    }

    const updated = adapter.updateState((draft) => {
      draft.settings.officialLogoUrl = officialLogoUrl;
      if (whatsappSupportNumber) draft.settings.whatsappSupportNumber = whatsappSupportNumber;
      if (Number.isFinite(customerReferralRewardInr) && customerReferralRewardInr >= 0) {
        draft.settings.customerReferralRewardInr = customerReferralRewardInr;
      }
      if (Number.isFinite(vendorReferralActivationBonusInr) && vendorReferralActivationBonusInr >= 0) {
        draft.settings.vendorReferralActivationBonusInr = vendorReferralActivationBonusInr;
      }
      return draft.settings;
    });
    res.json({ settings: updated });
  });

  // =========================================================================
  // SERVER-SIDE FABGUARD AI ASSISTANT (@google/genai)
  // =========================================================================
  app.post('/api/ai/assistant', optionalAuth, async (req: AuthedRequest, res) => {
    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const messages = rawMessages
      .slice(-10)
      .map((m: { role?: unknown; text?: unknown }) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        text: sanitizeText(m.text, 1200),
      }))
      .filter((m: { role: string; text: string }) => m.text.length > 0);

    if (messages.length === 0) {
      res.status(400).json({ error: 'Please enter a message for the FABGUARD AI Assistant.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'FABGUARD AI Assistant requires GEMINI_API_KEY to be configured in server secrets.',
      });
      return;
    }

    const state = adapter.readState();
    const serviceability = computeServiceability(state);

    const catalogSnapshot = {
      categories: state.categories
        .sort((a, b) => a.priorityOrder - b.priorityOrder)
        .map((c) => ({
          name: c.name,
          configuredActive: c.isConfiguredActive,
          summary: c.summary,
          services: c.services.map((s) => ({
            name: s.name,
            visitChargeInr: s.visitChargeInr,
            estimatedLabourRange: s.estimatedLabourRange,
            supportsApplianceHealth: s.supportsApplianceHealth,
          })),
        })),
      localities: serviceability.map((l) => ({
        state: l.state,
        city: l.city,
        locality: l.name,
        pinCodes: l.pinCodes,
        isOperational: l.isOperational,
        bookableCategories: l.categoryAvailability.filter((ca) => ca.isBookable).map((ca) => ca.categoryName),
      })),
      activePromotions: state.promotions
        .filter((p) => p.isActive)
        .map((p) => ({ code: p.code, title: p.title, discountInr: p.discountInr, terms: p.terms })),
      humanSupportNumber: state.settings.whatsappSupportNumber,
    };

    let scopedCustomerContext = 'User is browsing anonymously (not signed in as a customer).';
    if (req.auth?.role === 'CUSTOMER') {
      const customer = state.customers.find((c) => c.userId === req.auth!.userId);
      if (customer) {
        const myAppliances = (state.customerAppliances || []).filter((a) => a.customerId === customer.id);
        const myRecords = state.applianceRecords
          .filter((r) => r.customerId === customer.id)
          .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
        const myBookings = state.bookings
          .filter((b) => b.customerId === customer.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 6)
          .map((b) => ({
            id: b.id,
            serviceName: b.serviceName,
            status: b.status,
            preferredDate: b.preferredDate,
            localityName: b.localityName,
            isFamilyAssisted: b.isFamilyAssisted,
          }));
        scopedCustomerContext = JSON.stringify({
          signedInCustomerFirstName: customer.fullName.split(' ')[0],
          locality: customer.localityName,
          city: customer.city,
          myAppliances,
          myApplianceRecords: myRecords,
          myRecentBookings: myBookings,
        });
      }
    }

    const systemInstruction = `You are the FABGUARD 2.0 AI Assistant for Indian households.
Follow these strict rules in every response:
1. SCOPE: Help with finding home services, comparing service categories, checking locality/PIN availability, explaining booking steps, explaining configured visit charges and itemized quotation approval, explaining the signed-in customer's own Appliance Health records, and sharing general safe home/appliance maintenance guidance.
2. NEVER INVENT FACTS: Only quote prices, visit charges, promotions, and serviceable localities/PIN codes from the live catalog snapshot below. If an area or category is not marked operational/bookable, state honestly that it is planned/unavailable right now.
3. NO FAKE ACTIONS: You CANNOT confirm bookings, dispatch or assign technicians, cancel bookings, or waive charges. Tell users clearly to use "Book a Service", their Customer Dashboard, or Customer Support for live booking actions.
4. APPLIANCE HEALTH DISTINCTION: Clearly distinguish between (a) what a customer reported, (b) verified technician inspection findings/condition records in the customer's history, and (c) general maintenance tips. NEVER predict remaining appliance lifespan or present unverified diagnostics as certain facts.
5. PRIVACY: Never speculate about or disclose other households' information.
6. STYLE: Keep answers concise, warm, plain text (avoid noisy markdown formatting), and practical for Indian home users. If the user asks for urgent human assistance, mention Customer Support / WhatsApp (${state.settings.whatsappSupportNumber}) or the In-App Support & Complaints tab.

LIVE CATALOG & AVAILABILITY SNAPSHOT:
${JSON.stringify(catalogSnapshot)}

SIGNED-IN CUSTOMER CONTEXT (STRICTLY SCOPED):
${scopedCustomerContext}`;

    try {
      const { GoogleGenAI, ThinkingLevel } = await import('@google/genai');
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: messages.map((m: { role: string; text: string }) => ({
          role: m.role as 'user' | 'model',
          parts: [{ text: m.text }],
        })),
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'The AI assistant returned an empty response. Please try again.' });
        return;
      }
      res.json({ reply });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach Gemini AI service.';
      res.status(502).json({ error: `AI Assistant error: ${message}` });
    }
  });

  // =========================================================================
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC HOSTING
  // =========================================================================
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      }),
    );
    vitePromise.catch((err) => {
      console.error('Vite dev server initialization error:', err);
    });
    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const PORT = Number(process.env.PORT) || 3000;
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`FABGUARD 2.0 server listening on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start FABGUARD server:', err);
  process.exit(1);
});
