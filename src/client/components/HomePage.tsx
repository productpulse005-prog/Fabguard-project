import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BedDouble,
  CalendarCheck2,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ClipboardList,
  Clock,
  Droplets,
  Headphones,
  HeartHandshake,
  History,
  MapPin,
  MessageCircle,
  Phone,
  Quote,
  Scissors,
  ShieldCheck,
  Shirt,
  Star,
  Wrench,
} from 'lucide-react';
import type { CatalogResponse } from '../api';
import { copy, type Lang } from '../i18n';
import type { AppView } from './TopNav';
import { BrandLogo } from './BrandLogo';
import { SearchableSelect, type SearchableOption } from './SearchableSelect';

interface HomePageProps {
  catalog: CatalogResponse;
  selectedLocalityId: string;
  onSelectLocalityId: (id: string) => void;
  onStartBooking: (preset?: { localityId?: string; categoryId?: string; serviceId?: string; familyMode?: boolean; applianceId?: string }) => void;
  onNavigate: (
    view: AppView,
    anchorId?: string,
    customerTab?: 'active' | 'appliances' | 'support',
    partnerCategoryId?: string,
  ) => void;
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
}

const HERO_IMG = '/assets/aistudio/image_846c1bdf.png';
const ELEC_IMG = '/src/assets/images/service_electrical_pune_1796800313363.jpg';
const PLUMB_IMG = '/src/assets/images/service_plumbing_pune_1796800313212.jpg';
const APPL_IMG = '/src/assets/images/service_appliance_repair_1796804577322.jpg';
const CARP_IMG = '/src/assets/images/service_carpentry_1796804576922.jpg';
const FAMILY_IMG = '/src/assets/images/family_assisted_care_1796800313347.jpg';

const CLEAN_IMG = '/src/assets/images/upcoming_cleaning_service_1796805719887.jpg';
const LAUNDRY_IMG = '/src/assets/images/upcoming_laundry_ironing_1796805720012.jpg';
const TAILOR_IMG = '/src/assets/images/upcoming_tailor_booking_1796805719810.jpg';
const MATTRESS_IMG = '/src/assets/images/upcoming_pillow_mattress_1796805719831.jpg';
const COOK_IMG = '/src/assets/images/upcoming_cook_baker_1796805720822.jpg';
const YOGA_IMG = '/src/assets/images/upcoming_yoga_trainer_1796805720069.jpg';

const CATEGORY_IMAGES: Record<string, { src: string; alt: string }> = {
  'CAT-ELEC': {
    src: ELEC_IMG,
    alt: 'Verified electrician inspecting a home distribution board cleanly',
  },
  'CAT-PLUMB': {
    src: PLUMB_IMG,
    alt: 'Verified plumber repairing a modern kitchen sink mixer faucet',
  },
  'CAT-APPL': {
    src: APPL_IMG,
    alt: 'Verified appliance technician servicing a split air conditioner indoors',
  },
  'CAT-CARP': {
    src: CARP_IMG,
    alt: 'Verified carpenter adjusting modular kitchen cabinet hinges carefully',
  },
};

const UPCOMING_CATEGORY_MEDIA: Record<
  string,
  { src: string; alt: string; icon: React.ComponentType<{ className?: string }> }
> = {
  'CAT-CLEAN': {
    src: CLEAN_IMG,
    alt: 'Home cleaning specialist sanitizing kitchen sink fixtures and tiles cleanly',
    icon: Droplets,
  },
  'CAT-LAUNDRY': {
    src: LAUNDRY_IMG,
    alt: 'Neighbourhood garment care specialist steam-ironing and folding cotton clothes',
    icon: Shirt,
  },
  'CAT-TAILOR': {
    src: TAILOR_IMG,
    alt: 'Tailor taking shoulder and sleeve measurements during an in-home appointment',
    icon: Scissors,
  },
  'CAT-MATTRESS': {
    src: MATTRESS_IMG,
    alt: 'Artisan inspecting a quilted custom mattress and upholstered home cushions',
    icon: BedDouble,
  },
  'CAT-COOK': {
    src: COOK_IMG,
    alt: 'Verified home chef and baker preparing fresh home meals and a celebration cake',
    icon: ChefHat,
  },
  'CAT-YOGA': {
    src: YOGA_IMG,
    alt: 'Certified yoga instructor guiding a morning home wellness session',
    icon: Activity,
  },
};

type FaqCategoryKey =
  | 'ALL'
  | 'ABOUT FABGUARD'
  | 'SERVICES'
  | 'LOCATION AND AVAILABILITY'
  | 'BOOKING AND FAMILY'
  | 'PRICING AND PAYMENT'
  | 'PROFESSIONALS AND SUPPORT'
  | 'HOME MANAGEMENT'
  | 'PARTNER REGISTRATION';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategoryKey, 'ALL'>;
  q: string;
  a: string;
}

const FAQ_CATEGORY_LIST: FaqCategoryKey[] = [
  'ALL',
  'ABOUT FABGUARD',
  'SERVICES',
  'LOCATION AND AVAILABILITY',
  'BOOKING AND FAMILY',
  'PRICING AND PAYMENT',
  'PROFESSIONALS AND SUPPORT',
  'HOME MANAGEMENT',
  'PARTNER REGISTRATION',
];

export const HomePage: React.FC<HomePageProps> = ({
  catalog,
  selectedLocalityId,
  onSelectLocalityId,
  onStartBooking,
  onNavigate,
  lang,
  onChangeLang,
}) => {
  const t = copy[lang];
  const [openFaqId, setOpenFaqId] = useState<string | null>('faq-about-1');
  const [selectedFaqCategory, setSelectedFaqCategory] = useState<FaqCategoryKey>('ALL');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedUpcomingImgs, setFailedUpcomingImgs] = useState<Record<string, boolean>>({});

  const initialLocality =
    catalog.localities.find((l) => l.id === selectedLocalityId) || catalog.localities[0];

  const [draftState, setDraftState] = useState<string>(initialLocality?.state || 'Maharashtra');
  const [draftLocalityId, setDraftLocalityId] = useState<string>(initialLocality?.id || '');
  const [draftPin, setDraftPin] = useState<string>(initialLocality?.pinCodes[0] || '');
  const [availabilityChecked, setAvailabilityChecked] = useState<boolean>(false);

  useEffect(() => {
    if (!initialLocality) return;
    setDraftState(initialLocality.state || 'Maharashtra');
    setDraftLocalityId(initialLocality.id);
    setDraftPin(initialLocality.pinCodes[0] || '');
  }, [initialLocality?.id]);

  // Unique States list
  const stateOptions: SearchableOption[] = useMemo(() => {
    const map = new Map<string, { activeCount: number; totalCount: number }>();
    for (const loc of catalog.localities) {
      const st = loc.state || 'Maharashtra';
      const entry = map.get(st) || { activeCount: 0, totalCount: 0 };
      entry.totalCount += 1;
      if (loc.isOperational) entry.activeCount += 1;
      map.set(st, entry);
    }
    return [...map.entries()].map(([stateName, counts]) => ({
      value: stateName,
      label: stateName,
      sublabel: `${counts.totalCount} configured area${counts.totalCount > 1 ? 's' : ''}`,
      statusText: counts.activeCount > 0 ? 'Active Areas' : 'Planned',
      statusTone: counts.activeCount > 0 ? 'active' : 'planned',
    }));
  }, [catalog.localities]);

  // City / Location options filtered by selected State
  const cityLocationOptions: SearchableOption[] = useMemo(() => {
    return catalog.localities
      .filter((loc) => (loc.state || 'Maharashtra') === draftState)
      .map((loc) => ({
        value: loc.id,
        label: `${loc.city} — ${loc.name}`,
        sublabel: `PIN ${loc.pinCodes.join(', ')}`,
        statusText: loc.isOperational ? 'Serviceable' : 'Planned',
        statusTone: loc.isOperational ? 'active' : 'planned',
      }));
  }, [catalog.localities, draftState]);

  // PIN Code options filtered by selected City / Location (or all PINs in State if none)
  const pinOptions: SearchableOption[] = useMemo(() => {
    const activeLoc = catalog.localities.find((l) => l.id === draftLocalityId);
    const sourceLocalities = activeLoc
      ? [activeLoc]
      : catalog.localities.filter((l) => (l.state || 'Maharashtra') === draftState);

    const list: SearchableOption[] = [];
    for (const loc of sourceLocalities) {
      for (const pin of loc.pinCodes) {
        list.push({
          value: pin,
          label: pin,
          sublabel: `${loc.city} — ${loc.name}`,
          statusText: loc.isOperational ? 'Active' : 'Planned',
          statusTone: loc.isOperational ? 'active' : 'planned',
        });
      }
    }
    return list;
  }, [catalog.localities, draftLocalityId, draftState]);

  const handleStateChange = (nextState: string) => {
    setDraftState(nextState);
    const matches = catalog.localities.filter((l) => (l.state || 'Maharashtra') === nextState);
    const preferred = matches.find((l) => l.isOperational) || matches[0];
    if (preferred) {
      setDraftLocalityId(preferred.id);
      setDraftPin(preferred.pinCodes[0] || '');
      onSelectLocalityId(preferred.id);
    }
    setAvailabilityChecked(false);
  };

  const handleLocalityChange = (nextLocalityId: string) => {
    setDraftLocalityId(nextLocalityId);
    const loc = catalog.localities.find((l) => l.id === nextLocalityId);
    if (loc) {
      setDraftState(loc.state || 'Maharashtra');
      setDraftPin(loc.pinCodes[0] || '');
      onSelectLocalityId(loc.id);
    }
    setAvailabilityChecked(false);
  };

  const handlePinChange = (nextPin: string) => {
    setDraftPin(nextPin);
    const loc = catalog.localities.find((l) => l.pinCodes.includes(nextPin));
    if (loc) {
      setDraftState(loc.state || 'Maharashtra');
      setDraftLocalityId(loc.id);
      onSelectLocalityId(loc.id);
    }
    setAvailabilityChecked(false);
  };

  const handleCheckAvailability = () => {
    const matched =
      catalog.localities.find((l) => l.id === draftLocalityId) ||
      catalog.localities.find((l) => l.pinCodes.includes(draftPin)) ||
      catalog.localities[0];
    if (matched) {
      onSelectLocalityId(matched.id);
    }
    setAvailabilityChecked(true);
  };

  const selectedLocality =
    catalog.localities.find((l) => l.id === selectedLocalityId) || catalog.localities[0];

  // Dynamic values for truthful FAQ answers
  const operationalLocalities = catalog.localities.filter((l) => l.isOperational);
  const activeCategories = catalog.categories.filter((c) => c.isConfiguredActive);
  const configurableCategories = catalog.categories.filter((c) => !c.isConfiguredActive);
  const phasedRolloutCategories = configurableCategories.filter(
    (c) => c.rolloutTier === 'phased_rollout' || c.id === 'CAT-CLEAN' || c.id === 'CAT-LAUNDRY',
  );
  const futureExpansionCategories = configurableCategories.filter(
    (c) => c.rolloutTier === 'future_expansion',
  );
  const visitChargeNumbers = catalog.pricingRules.map((p) => p.standardVisitChargeInr);
  const minVisitCharge = visitChargeNumbers.length > 0 ? Math.min(...visitChargeNumbers) : 149;
  const maxVisitCharge = visitChargeNumbers.length > 0 ? Math.max(...visitChargeNumbers) : 199;
  const activeStateNames = [...new Set(operationalLocalities.map((l) => l.state || 'Maharashtra'))];
  const activeCitiesSummary = operationalLocalities
    .map((l) => `${l.name}, ${l.city} (${l.pinCodes.join(', ')})`)
    .join('; ');

  const faqs: FaqItem[] = useMemo(
    () => [
      // ABOUT FABGUARD (3)
      {
        id: 'faq-about-1',
        category: 'ABOUT FABGUARD',
        q: 'What is FABGUARD?',
        a: 'FABGUARD is a neighbourhood-focused home services platform connecting households with verified local professionals for everyday home maintenance and repairs, while keeping family bookings, estimates, and home service records organized in one place.',
      },
      {
        id: 'faq-about-2',
        category: 'ABOUT FABGUARD',
        q: 'How is FABGUARD different from other home-service platforms?',
        a: 'FABGUARD focuses on locality-verified service discovery before booking, Family-Assisted Booking for parents or elderly relatives, upfront visit charges with customer approval before work begins, and an evolving Home Service History for household appliances.',
      },
      {
        id: 'faq-about-3',
        category: 'ABOUT FABGUARD',
        q: 'Who can use FABGUARD?',
        a: 'Homeowners, tenants, adult children arranging repairs for parents or relatives, and qualified individual technicians or local service agencies who wish to onboard as verified service partners.',
      },
      // SERVICES (3)
      {
        id: 'faq-services-1',
        category: 'SERVICES',
        q: 'What home services are available on FABGUARD?',
        a: `Currently configured active categories include ${activeCategories
          .map((c) => c.name)
          .join(', ')}. Upcoming phased-rollout categories (${phasedRolloutCategories
          .map((c) => c.name)
          .join(', ')}) open per locality once partner verification and QA thresholds are met, alongside future expansion categories (${futureExpansionCategories
          .map((c) => c.name)
          .join(', ')}).`,
      },
      {
        id: 'faq-services-2',
        category: 'SERVICES',
        q: 'Can I book multiple services in one request?',
        a: 'Currently, each booking covers one specific category and issue so an appropriate specialist is matched directly. You can submit consecutive bookings for additional categories from your dashboard; combined multi-service cart booking is planned.',
      },
      {
        id: 'faq-services-3',
        category: 'SERVICES',
        q: 'What is included in a typical service visit?',
        a: 'A typical visit includes doorstep inspection by an assigned local professional, problem diagnosis, and an itemized quotation (labour and any required spare parts) sent to your portal for approval before repair work starts.',
      },
      // LOCATION AND AVAILABILITY (3)
      {
        id: 'faq-location-1',
        category: 'LOCATION AND AVAILABILITY',
        q: 'Where is FABGUARD currently available?',
        a: `FABGUARD expands locality by locality as local partner verification completes. Active service zones currently cover ${activeCitiesSummary || 'configured active localities'} in ${activeStateNames.join(', ') || 'configured states'}, with planned expansion areas shown transparently in the availability checker.`,
      },
      {
        id: 'faq-location-2',
        category: 'LOCATION AND AVAILABILITY',
        q: 'How do I check if services are available in my area?',
        a: 'Use the "Check Service Availability in Your Area" tool at the top of this page: select your State, City / Location, and PIN Code, then click "Check Availability" to see which service categories are active right now.',
      },
      {
        id: 'faq-location-3',
        category: 'LOCATION AND AVAILABILITY',
        q: 'What if FABGUARD is not yet available in my locality or PIN code?',
        a: 'Areas marked Planned are not yet open for customer bookings because partner onboarding and verification are still underway. Local tradespeople in your area can apply through the Partner Portal to help activate coverage.',
      },
      // BOOKING AND FAMILY (4)
      {
        id: 'faq-booking-1',
        category: 'BOOKING AND FAMILY',
        q: 'How do I book a service?',
        a: 'Select your location in the availability checker, click "Book a Service", pick a category and service, describe the issue and preferred slot, review the upfront visit fee, and submit your request inside your customer account.',
      },
      {
        id: 'faq-booking-2',
        category: 'BOOKING AND FAMILY',
        q: 'Can I book a service for my parents or family members?',
        a: 'Yes. Use the "For Parents / Family" option when booking or save family recipients in your Customer Dashboard. Updates and itemized quotations are routed to your account, subject to the family-sharing details you configure.',
      },
      {
        id: 'faq-booking-3',
        category: 'BOOKING AND FAMILY',
        q: 'Can I cancel or reschedule a booking?',
        a: 'Eligible active bookings (before work is in progress) can be cancelled directly from your Customer Dashboard—free within the configured category window (2–3 hours prior to the slot). Direct self-service rescheduling is planned; currently you can cancel and book a new slot or message Support.',
      },
      {
        id: 'faq-booking-4',
        category: 'BOOKING AND FAMILY',
        q: 'How do I track my booking status?',
        a: 'Use the "Track Booking" page with your Booking ID (such as FG-2612-2018) or open "Active & Upcoming" in your Customer Dashboard to view step-by-step progress and assignment timestamps.',
      },
      // PRICING AND PAYMENT (4)
      {
        id: 'faq-pricing-1',
        category: 'PRICING AND PAYMENT',
        q: 'How does pricing work on FABGUARD?',
        a: `Every service lists its standard inspection visit charge upfront (currently ₹${minVisitCharge}–₹${maxVisitCharge} depending on category). After inspection, the professional submits an itemized repair quotation for your approval before work starts.`,
      },
      {
        id: 'faq-pricing-2',
        category: 'PRICING AND PAYMENT',
        q: 'Are visit or inspection charges separate from repair charges?',
        a: 'The visit charge covers doorstep inspection if you decide not to proceed with repairs (unless waived by an active promotion). For active categories where visit adjustment applies, the visit fee is adjusted into your final approved repair bill.',
      },
      {
        id: 'faq-pricing-3',
        category: 'PRICING AND PAYMENT',
        q: 'Will I know the total cost before work starts?',
        a: 'Yes. The technician submits an itemized breakdown showing labour, spare parts, and visit fee adjustments in your dashboard. Repair work begins only after you approve the estimate.',
      },
      {
        id: 'faq-pricing-4',
        category: 'PRICING AND PAYMENT',
        q: 'What payment methods are accepted?',
        a: 'FABGUARD currently supports Pay After Work (UPI / Cash) settled once approved work or inspection is completed, with valid promo waivers applied automatically on visit charges. Additional online payment options will be shown clearly if enabled.',
      },
      // PROFESSIONALS AND SUPPORT (4)
      {
        id: 'faq-pro-1',
        category: 'PROFESSIONALS AND SUPPORT',
        q: 'Are service professionals verified?',
        a: 'Yes. Before a partner is activated to accept bookings, they must complete document/identity verification and pass mandatory safety, identity, and skill assessment checks in the Operations Console.',
      },
      {
        id: 'faq-pro-2',
        category: 'PROFESSIONALS AND SUPPORT',
        q: 'What if a technician asks for extra charges or does not show up?',
        a: 'Only approve itemized costs shown inside your FABGUARD quotation. You can decline unapproved work, log a complaint against the specific Booking ID in your Customer Dashboard, or contact Support directly.',
      },
      {
        id: 'faq-pro-3',
        category: 'PROFESSIONALS AND SUPPORT',
        q: 'How do I contact customer support?',
        a: `Call our Customer Calling & Complaints line at ${catalog.settings.whatsappSupportNumber}, open the Support & Complaints tab in your Customer Dashboard to log an issue against any booking, or message FABGUARD Support on WhatsApp (${catalog.settings.whatsappSupportNumber}).`,
      },
      {
        id: 'faq-pro-4',
        category: 'PROFESSIONALS AND SUPPORT',
        q: 'How are service issues or complaints handled?',
        a: 'Complaints raised in your dashboard receive a complaint reference linked to your booking, move through Open, Under Investigation, and Resolved stages, and include recorded operations resolution notes.',
      },
      // HOME MANAGEMENT (2)
      {
        id: 'faq-home-1',
        category: 'HOME MANAGEMENT',
        q: 'Does FABGUARD keep a record of past bookings and appliance repairs?',
        a: 'Yes. Your Customer Dashboard preserves completed Booking History, approved quotations, and structured Appliance Health records detailing brand, approximate age, diagnosis, repairs performed, and parts replaced.',
      },
      {
        id: 'faq-home-2',
        category: 'HOME MANAGEMENT',
        q: 'What is Appliance Health Insight?',
        a: 'Appliance Health Insight is an evolving digital service-log feature that captures factual inspection findings and technician condition markers (Good, Monitor, or Attention Required) after completed visits—not a validated predictive failure model.',
      },
      // PARTNER REGISTRATION (3)
      {
        id: 'faq-partner-1',
        category: 'PARTNER REGISTRATION',
        q: 'How can electricians, plumbers, or technicians join FABGUARD?',
        a: 'Open the "For Partners" portal from the top navigation or click "Become a Partner", choose Individual Professional or Service Agency, and submit your trade skills, service localities, and verification ID details.',
      },
      {
        id: 'faq-partner-2',
        category: 'PARTNER REGISTRATION',
        q: 'What happens after a partner submits an application?',
        a: 'Applications enter an 8-stage onboarding workflow covering screening, document verification, skill assessment scoring, agreement confirmation, and activation—each visible live in the Partner Portal.',
      },
      {
        id: 'faq-partner-3',
        category: 'PARTNER REGISTRATION',
        q: 'Is partner activation instant after registration?',
        a: 'No. Partner accounts start inactive after registration and are activated for live customer job offers only once document verification and mandatory skill/safety checks are approved.',
      },
    ],
    [activeCategories, configurableCategories, activeCitiesSummary, activeStateNames, minVisitCharge, maxVisitCharge, catalog.settings.whatsappSupportNumber],
  );

  const visibleFaqs = useMemo(() => {
    if (selectedFaqCategory === 'ALL') return faqs;
    return faqs.filter((item) => item.category === selectedFaqCategory);
  }, [faqs, selectedFaqCategory]);

  const rawSupportNumber = (catalog.settings.whatsappSupportNumber || '+91 72629 27177').trim();
  const phoneHref = `tel:${rawSupportNumber.replace(/[^\d+]/g, '')}`;
  const whatsappHref = `https://wa.me/${rawSupportNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
    'Hello FABGUARD Support, I need assistance with a home service booking.',
  )}`;

  const fiveBenefits = [
    {
      letter: 'A',
      icon: HeartHandshake,
      title: 'Family-Assisted Booking',
      desc: 'Arrange services for parents, elderly relatives, or family members from anywhere, subject to your configured family-sharing permissions.',
    },
    {
      letter: 'B',
      icon: MapPin,
      title: 'Local Service Network',
      desc: 'Discover verified professionals actively serving your actual locality and PIN code, with real-time service availability and booking status shown upfront.',
    },
    {
      letter: 'C',
      icon: ClipboardList,
      title: 'Transparent Service Experience',
      desc: 'Review visit and inspection charges before booking, and approve itemized estimates covering labour and additional materials before work begins.',
    },
    {
      letter: 'D',
      icon: History,
      title: 'Home Service History',
      desc: 'Keep previous bookings, service details, and appliance repair records organized. Appliance Health Insight is an evolving feature—built as a factual service log, not a validated predictive capability.',
    },
    {
      letter: 'E',
      icon: Headphones,
      title: 'Accessible Customer Support',
      desc: 'Contact support easily, track live booking updates, cancel or follow rescheduling guidance under configured policies, and raise service concerns directly.',
    },
  ];


  return (
    <div className="bg-[#F7FAFC] text-[#13315C]">
      {/* Brand Hairline Accent Strip */}
      <div className="h-1 w-full fg-brand-gradient" />

      {/* Workspace Utility Strip */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#13315C]">{t.brandTagline}</span>
            <span aria-hidden="true">·</span>
            <span>Home Services &amp; Household Care Network</span>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="inline-flex items-center p-0.5 bg-[#EDF9F8] rounded-lg border border-[#C4EBE9]"
              role="group"
              aria-label="Language switch"
            >
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-white text-[#13315C] shadow-xs' : 'text-slate-600 hover:text-[#13315C]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('hi')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  lang === 'hi' ? 'bg-white text-[#13315C] shadow-xs' : 'text-slate-600 hover:text-[#13315C]'
                }`}
              >
                हिन्दी
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('customer')}
              className="text-xs font-semibold text-[#3E6DB3] hover:text-[#3B85F4] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Customer Sign In
            </button>
          </div>
        </div>
      </div>

      {/* 1. HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-6">
        <div className="space-y-3 max-w-4xl">
          <p className="text-sm font-semibold text-[#1E8E87]">{t.brandTagline}</p>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#13315C] leading-[1.08] text-balance">
            {t.heroHeadline}
          </h1>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
            {t.heroSubhead}
          </p>
        </div>

        {/* Aligned Side-by-Side Row: Service Availability Checker & Visual Showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Cascading Searchable Location & PIN Availability Checker */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-bold text-[#13315C] flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#2DC0B5] shrink-0" />
                  <span>{t.localityCheckLabel}</span>
                </h2>
                {selectedLocality && (
                  <span
                    className={`text-xs font-semibold ${
                      selectedLocality.isOperational ? 'text-emerald-700' : 'text-[#3E6DB3]'
                    }`}
                  >
                    {selectedLocality.isOperational ? 'Serviceable Area' : 'Expanding Soon'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <SearchableSelect
                  id="hero-state-select"
                  label="State"
                  value={draftState}
                  options={stateOptions}
                  placeholder="Select State"
                  searchPlaceholder="Search state..."
                  onChange={handleStateChange}
                />

                <SearchableSelect
                  id="hero-city-select"
                  label="City / Location"
                  value={draftLocalityId}
                  options={cityLocationOptions}
                  placeholder="Select City / Location"
                  searchPlaceholder="Search city or locality..."
                  emptyText={`No configured locations in ${draftState}`}
                  onChange={handleLocalityChange}
                />

                <SearchableSelect
                  id="hero-pin-select"
                  label="PIN Code"
                  value={draftPin}
                  options={pinOptions}
                  placeholder="Select PIN Code"
                  searchPlaceholder="Type PIN code..."
                  emptyText="No PIN codes listed for this area"
                  onChange={handlePinChange}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500">
                  Selected: <strong className="text-[#13315C]">{selectedLocality?.city} — {selectedLocality?.name}</strong>{' '}
                  <span className="font-mono-tabular">({selectedLocality?.pinCodes.join(', ')})</span>
                </p>
                <button
                  type="button"
                  onClick={handleCheckAvailability}
                  className="px-5 py-2.5 min-h-[42px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  Check Availability
                </button>
              </div>
            </div>

            {selectedLocality && (
              <div
                className={`pt-3 border-t space-y-2.5 transition-colors ${
                  availabilityChecked ? 'border-[#33A4D2]/50 bg-[#EDF9F8]/50 -mx-5 px-5 -mb-5 pb-5 rounded-b-xl' : 'border-slate-100'
                }`}
              >
                <div className="flex items-center text-xs">
                  <span
                    className={
                      selectedLocality.isOperational
                        ? 'text-emerald-700 font-bold'
                        : 'text-[#3E6DB3] font-bold'
                    }
                  >
                    {selectedLocality.isOperational
                      ? 'Open for Bookings'
                      : 'Onboarding Partners · Waitlist'}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-0.5">
                  {selectedLocality.categoryAvailability.slice(0, 6).map((ca) => (
                    <div key={ca.categoryId} className="text-xs flex items-center gap-1.5 text-slate-700">
                      {ca.isBookable ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#2DC0B5] shrink-0" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span className="truncate">{ca.categoryName}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: FABGUARD 2.0 visual showcase aligned on same horizontal row */}
          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 bg-white shadow-xs flex items-center justify-center">
            {!heroImgFailed ? (
              <img
                src={HERO_IMG}
                alt="FABGUARD 2.0 Trusted Home Services for Everyday Needs with verified professionals and differentiators"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-contain block"
              />
            ) : (
              <div className="w-full h-full min-h-[260px] flex flex-col items-center justify-center p-8 text-center text-white fg-brand-gradient">
                <ShieldCheck className="w-12 h-12 text-white mb-3" />
                <p className="font-semibold text-lg">FABGUARD 2.0 Verified Local Network</p>
                <p className="text-sm text-white/90 mt-1">{t.brandTagline}</p>
              </div>
            )}
          </div>
        </div>

        {/* Primary CTA & Partner link */}
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => onStartBooking({ localityId: selectedLocality?.id })}
            className="px-6 py-3.5 min-h-[48px] fg-btn-primary font-semibold text-base rounded-lg inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{t.primaryCtaBook}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('partner')}
            className="px-5 py-3.5 min-h-[48px] bg-white hover:bg-[#EDF9F8] text-[#13315C] border border-[#3E6DB3]/40 font-semibold text-base rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {t.becomePartnerCta}
          </button>

          <button
            type="button"
            onClick={() => onStartBooking({ localityId: selectedLocality?.id, familyMode: true })}
            className="text-sm font-semibold text-[#3E6DB3] hover:text-[#3B85F4] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
          >
            Book for Parents / Family
          </button>
        </div>

        {/* Four Core Value Proposition Highlights */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: MapPin,
              title: 'Local Home Services',
              desc: 'Find services available in your area.',
            },
            {
              icon: HeartHandshake,
              title: 'Family-Assisted Booking',
              desc: 'Help parents and family members manage home-service requirements.',
            },
            {
              icon: Wrench,
              title: 'Appliance Health & Service History',
              desc: 'Keep appliance repairs and maintenance organised.',
            },
            {
              icon: ShieldCheck,
              title: 'Transparent Service Experience',
              desc: 'Understand charges, booking status and service updates.',
            },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-[#EDF9F8] border border-[#C4EBE9] flex items-center justify-center text-[#1E8E87] shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[#13315C]">{pillar.title}</h2>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{pillar.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. SERVICE CATEGORIES (CONSISTENT 4:3 IMAGE CARDS + PHASED ROLLOUT) */}
      <section id="services-section" className="bg-white border-t border-b border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#1E8E87] mb-1">Core Service Categories</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#13315C] tracking-tight">
                {t.serviceCategoriesTitle}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-1.5 max-w-2xl">
                {t.serviceCategoriesSub}
              </p>
            </div>
            <div className="text-sm text-slate-700 font-medium">
              Showing availability for:{' '}
              <span className="text-[#13315C] font-bold">
                {selectedLocality?.city} — {selectedLocality?.name}
              </span>
            </div>
          </div>

          {/* Active Categories Grid — uniform 4:3 card proportions across Electrical, Plumbing, Appliance Repair, Carpentry */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {activeCategories.map((cat) => {
              const avail = selectedLocality?.categoryAvailability.find((c) => c.categoryId === cat.id);
              const isBookable = Boolean(avail?.isBookable);
              const media = CATEGORY_IMAGES[cat.id] || {
                src: ELEC_IMG,
                alt: `${cat.name} home service professional`,
              };
              const minVisit =
                cat.services.length > 0 ? Math.min(...cat.services.map((s) => s.visitChargeInr)) : 0;

              return (
                <div
                  key={cat.id}
                  className="bg-[#F7FAFC] border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="w-full aspect-[4/3] overflow-hidden bg-slate-100">
                      <img
                        src={media.src}
                        alt={media.alt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-[50%_20%]"
                      />
                    </div>
                    <div className="p-6 space-y-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span>
                            {lang === 'hi' ? cat.nameHi : cat.name} ·{' '}
                            {minVisit > 0 ? `Visit charge from ₹${minVisit}` : 'Check inspection scope'}
                          </span>
                          <span className={isBookable ? 'text-emerald-700 font-semibold' : 'text-[#3E6DB3] font-semibold'}>
                            {isBookable ? 'Available Now' : 'Not Active in Area'}
                          </span>
                        </div>
                        <h3 className="text-xl font-bold text-[#13315C] mt-1.5">{cat.name}</h3>
                        <p className="text-sm text-slate-600 mt-1 leading-relaxed">{cat.summary}</p>
                      </div>

                      <div className="divide-y divide-slate-200/80 border-t border-slate-200/80">
                        {cat.services.map((srv) => (
                          <div key={srv.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                            <span className="text-slate-800 font-medium truncate">
                              {lang === 'hi' ? srv.nameHi : srv.name}
                            </span>
                            {srv.visitChargeInr > 0 && (
                              <span className="text-xs font-mono-tabular text-[#3E6DB3] font-semibold whitespace-nowrap shrink-0">
                                Visit ₹{srv.visitChargeInr}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-slate-500">{avail?.reason}</span>
                    {isBookable ? (
                      <button
                        type="button"
                        onClick={() => onStartBooking({ localityId: selectedLocality?.id, categoryId: cat.id })}
                        className="px-4 py-2.5 min-h-[40px] fg-btn-primary text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Book {cat.name}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onNavigate('partner')}
                        className="px-4 py-2.5 min-h-[40px] bg-white hover:bg-[#EDF9F8] border border-slate-300 text-[#13315C] text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Partner Needed Here
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Phased Rollout Categories – Coming Soon (Single Unified Heading, Small Thumbnails, Minimal Copy) */}
          {configurableCategories.length > 0 && (
            <div className="pt-8 border-t border-slate-200 space-y-5">
              <div className="space-y-1">
                <h3 className="text-xl sm:text-2xl font-bold text-[#13315C] tracking-tight">
                  Phased Rollout Categories – Coming Soon
                </h3>
                <p className="text-sm text-slate-600">
                  Launching locality by locality once partner verification thresholds are met.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {configurableCategories.map((cat) => {
                  const media = UPCOMING_CATEGORY_MEDIA[cat.id];
                  const CatIcon = media?.icon || Clock;
                  const imgFailed = Boolean(failedUpcomingImgs[cat.id]);
                  const points =
                    cat.highlights && cat.highlights.length > 0
                      ? cat.highlights.slice(0, 3)
                      : [cat.summary];
                  const tierLabel =
                    cat.rolloutTier === 'phased_rollout' || cat.id === 'CAT-CLEAN' || cat.id === 'CAT-LAUNDRY'
                      ? 'Phased Rollout'
                      : 'Upcoming Opportunity';

                  return (
                    <article
                      key={cat.id}
                      className="h-full bg-[#F7FAFC] border border-dashed border-[#C4EBE9] rounded-xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <div className="w-12 aspect-[4/3] rounded-md overflow-hidden bg-[#EDF9F8] border border-slate-200 shrink-0">
                            {media && !imgFailed ? (
                              <img
                                src={media.src}
                                alt={media.alt}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedUpcomingImgs((prev) => ({ ...prev, [cat.id]: true }))
                                }
                                className="w-full h-full object-cover object-[50%_20%]"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#1E8E87]">
                                <CatIcon className="w-5 h-5" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-[#3E6DB3] truncate">
                              {tierLabel}
                            </p>
                            <h4 className="text-sm sm:text-base font-bold text-[#13315C] leading-snug">
                              {lang === 'hi' ? cat.nameHi : cat.name}
                            </h4>
                          </div>
                        </div>

                        <ul className="space-y-1 text-xs text-slate-600">
                          {points.map((pt) => (
                            <li key={pt} className="flex items-start gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#2DC0B5] shrink-0 mt-0.5" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-2.5 border-t border-slate-200/80 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500">Not Yet Bookable</span>
                        <button
                          type="button"
                          onClick={() => onNavigate('partner', undefined, undefined, cat.id)}
                          className="px-3 py-1.5 min-h-[34px] bg-white hover:bg-[#EDF9F8] border border-slate-300 text-[#13315C] text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Partner Application
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

            </div>
          )}
        </div>
      </section>

      {/* 3. KEY DIFFERENTIATOR — APPLIANCE HEALTH & SERVICE HISTORY */}
      <section id="appliance-health-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10 space-y-8">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-semibold text-[#1E8E87]">Appliance Health &amp; Service History</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#13315C] tracking-tight text-balance">
              {t.applianceTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{t.applianceSub}</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* 7 Customer Benefits of Appliance Service Tracking */}
            <div className="lg:col-span-5 space-y-4">
              <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                {[
                  {
                    title: 'Appliance-wise service history',
                    desc: 'Organise each AC, geyser, washing machine, or refrigerator in your household with brand, model, and approximate age.',
                  },
                  {
                    title: 'Past repairs and technician diagnosis',
                    desc: 'Review what issue was reported and what the technician diagnosed on every visit.',
                  },
                  {
                    title: 'Parts replaced and inspection observations',
                    desc: 'Keep a clear record of replaced components and technician notes without relying on paper bills.',
                  },
                  {
                    title: 'Recorded appliance condition',
                    desc: 'See factual condition markers recorded at inspection time (Good, Monitor, or Attention Required).',
                  },
                  {
                    title: 'Maintenance recommendations',
                    desc: 'Access periodic care guidance alongside technician post-service notes.',
                  },
                  {
                    title: 'Easy access before repeat repairs',
                    desc: 'Check prior repair notes anytime inside My Appliances so you never repeat paid work blindly.',
                  },
                  {
                    title: 'Permission-scoped family access',
                    desc: 'Track appliances cared for during Family-Assisted Bookings for parents and family residences.',
                  },
                ].map((item, idx) => (
                  <div key={item.title} className="py-2.5 flex items-start gap-3">
                    <span className="text-xs font-mono-tabular font-bold text-[#1E8E87] pt-0.5">
                      0{idx + 1}.
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#13315C]">{item.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('customer', undefined, 'appliances')}
                  className="px-5 py-2.5 min-h-[42px] fg-btn-primary text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Explore My Appliances</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onStartBooking({ localityId: selectedLocality?.id, categoryId: 'CAT-APPL' })}
                  className="px-4 py-2.5 min-h-[42px] bg-[#EDF9F8] hover:bg-[#C4EBE9] text-[#13315C] text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Book Appliance Inspection
                </button>
              </div>
            </div>

            {/* Visual Chronological Air Conditioner Service Record Showcase */}
            <div className="lg:col-span-7 bg-[#F7FAFC] border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <p className="text-xs font-semibold text-[#3E6DB3]">
                    Illustrative Appliance Record · Customer Dashboard View
                  </p>
                  <h3 className="text-lg font-bold text-[#13315C] mt-0.5">
                    Master Bedroom Split AC · Daikin (1.5 Ton Inverter)
                  </h3>
                  <p className="text-xs font-mono-tabular text-slate-500 mt-0.5">
                    Model FTKM50TV · Purchased 2022 (~4 yrs) · 2 Recorded Visits
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Technician Recorded: Good
                </span>
              </div>

              {/* Chronological Visit Timeline */}
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#13315C] inline-flex items-center gap-1.5">
                      <CalendarCheck2 className="w-3.5 h-3.5 text-[#1E8E87]" />
                      <span>25 Nov 2026 · Booking FG-2611-1042 (Sahyadri Care)</span>
                    </span>
                    <span className="font-semibold text-emerald-700">Condition: Good</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
                    <div>
                      <p className="font-semibold text-slate-500">Customer Reported</p>
                      <p className="mt-0.5">Weak cooling and slight indoor water drip.</p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-500">Parts Replaced</p>
                      <p className="mt-0.5">Anti-fungal drain tablet</p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-500">Verified Technician Diagnosis &amp; Repair</p>
                      <p className="mt-0.5">
                        Dust buildup on evaporator fins &amp; drain pipe clog. Jet-pump coil wash and drain line flush completed.
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-500">Technician Observations</p>
                      <p className="mt-0.5">
                        Outdoor condenser fan and refrigerant suction pressure measured normal during visit.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#13315C] inline-flex items-center gap-1.5">
                      <CalendarCheck2 className="w-3.5 h-3.5 text-[#3E6DB3]" />
                      <span>12 Apr 2026 · Baseline Pre-Summer Visit</span>
                    </span>
                    <span className="font-semibold text-emerald-700">Condition: Good</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    <strong>Verified Work:</strong> Dry brush evaporator clean, blower rinse &amp; capacitor check. No parts required.
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-[#EDF9F8] border border-[#C4EBE9] rounded-lg text-xs text-slate-700 space-y-1">
                <p className="font-semibold text-[#13315C]">
                  Maintenance Guidance &amp; Scope Transparency
                </p>
                <p>
                  Recommended upkeep: rinse indoor mesh filters every 3–4 weeks and schedule condensate drain cleaning before peak summer. Condition records reflect inspected technician findings only—FABGUARD does not claim predictive appliance lifespan forecasts (automated predictive alerts remain a future roadmap capability).
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. WHY CHOOSE FABGUARD? — "More Than Just a Home Service Booking" */}
      <section className="bg-white border-t border-b border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold text-[#1E8E87] mb-1.5">Why Choose FABGUARD</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#13315C] tracking-tight text-balance">
              {t.whyMoreTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2">{t.whyMoreSub}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {fiveBenefits.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.letter}
                  className="bg-[#F7FAFC] border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="w-9 h-9 rounded-lg bg-white border border-[#C4EBE9] flex items-center justify-center text-[#1E8E87]">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-mono-tabular font-semibold text-[#3E6DB3]">
                        {item.letter}.
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-[#13315C]">{item.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}

            {/* Visual Household Care Card (6th slot in 3x2 grid — aspect-ratio locked 4:3 image) */}
            <div className="bg-[#13315C] text-white rounded-xl overflow-hidden border border-slate-200 flex flex-col justify-between">
              <div className="w-full aspect-[4/3] overflow-hidden bg-slate-800">
                <img
                  src={FAMILY_IMG}
                  alt="Indian family enjoying peace of mind during a scheduled home appliance inspection"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_20%]"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <p className="text-xs font-semibold text-[#3EC1BC]">Household Peace of Mind</p>
                  <p className="text-sm text-slate-100 mt-1 leading-relaxed">
                    Book for yourself or your parents, review every estimate remotely, and track all repairs from one dashboard.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartBooking({ localityId: selectedLocality?.id, familyMode: true })}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3EC1BC] hover:text-white cursor-pointer w-fit"
                >
                  <span>Arrange a Family Visit</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. FAMILY-ASSISTED BOOKING & STEPS */}
      <section id="family-care-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        {/* Family-Assisted Booking Deep-Dive */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-semibold text-[#1E8E87] flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-[#2DC0B5]" />
              <span>{t.familyTitle}</span>
            </div>
            <h3 className="text-2xl font-bold text-[#13315C] tracking-tight text-balance">
              {t.familyMarketing}
            </h3>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{t.familyDesc}</p>
          </div>
          <button
            type="button"
            onClick={() => onStartBooking({ localityId: selectedLocality?.id, familyMode: true })}
            className="px-5 py-3 min-h-[44px] fg-btn-primary text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Start Family-Assisted Booking</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* 6. 4-STEP JOURNEY & INTRODUCTORY OFFERS */}
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#13315C] tracking-tight mb-6">
            {t.howItWorksTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                num: '01.',
                title: 'Check Your Area',
                desc: 'Choose State, City / Location, and PIN code to confirm live category availability.',
              },
              {
                num: '02.',
                title: 'Select Service & Fee',
                desc: 'Pick Electrical, Plumbing, Appliance Repair, or Carpentry with upfront visit charges.',
              },
              {
                num: '03.',
                title: 'Book for Self or Family',
                desc: 'Select your address or save a parent/family recipient under your account permissions.',
              },
              {
                num: '04.',
                title: 'Approve Quote & Track',
                desc: 'Get an instant Booking ID, approve itemized repair estimates, pay after work, and store repair logs.',
              },
            ].map((step) => (
              <div key={step.num} className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-sm font-mono-tabular font-semibold text-[#1E8E87]">{step.num}</p>
                <h3 className="text-base font-bold text-[#13315C] mt-1">{step.title}</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#13315C]">
                Introductory Offers &amp; Neighbourhood Referrals
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Configurable introductory offers with transparent eligibility and expiry dates.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onStartBooking({ localityId: selectedLocality?.id })}
              className="px-4 py-2.5 min-h-[40px] fg-btn-primary text-sm font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              Apply Offer on Booking
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {catalog.promotions.map((promo) => (
              <div
                key={promo.id}
                className="p-4 bg-[#F7FAFC] border border-slate-200 rounded-lg flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{promo.type}</span>
                    <span className="font-mono-tabular font-bold text-[#3E6DB3]">{promo.code}</span>
                  </div>
                  <h3 className="text-base font-bold text-[#13315C] mt-1">{promo.title}</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{promo.terms}</p>
                </div>
                <div className="pt-2 border-t border-slate-200 text-xs text-slate-500 flex items-center justify-between">
                  <span>{promo.eligibility}</span>
                  <span className="font-mono-tabular">Exp: {promo.expiresAt}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. CUSTOMER REVIEWS ("What Our Customers Say") */}
      <section className="bg-white border-t border-b border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1E8E87]">
              Customer Reviews
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#13315C]">{t.testimonialsTitle}</h2>
            <p className="text-sm sm:text-base text-slate-600">{t.testimonialsSub}</p>
          </div>

          {(() => {
            const publishedReviews = [
              {
                id: 'FG-REV-AASEM',
                customerName: 'Aasem',
                locationOrService: 'Delhi',
                rating: 5,
                comment: 'The transaction between service provider and customer is very transparent.',
              },
              {
                id: 'FG-REV-ABUZAR',
                customerName: 'Abuzar',
                locationOrService: 'Mumbai',
                rating: 5,
                comment:
                  'FabGuard has the most innovative, reliable & quick service at very low cost with full quality satisfaction.',
              },
              {
                id: 'FG-REV-DEEPJYOTI',
                customerName: 'Deepjyoti Das',
                locationOrService: 'Bangalore',
                rating: 5,
                comment:
                  'Fast, quick and reliable services. Highly recommended for all home service needs!',
              },
            ];

            const liveReviews = (catalog.recentVerifiedFeedback || []).map((fb) => ({
              id: fb.id,
              customerName: fb.customerName,
              locationOrService: fb.serviceName,
              rating: fb.rating,
              comment: fb.comment,
            }));

            const displayedReviews = [...liveReviews, ...publishedReviews].slice(0, 6);

            return (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {displayedReviews.map((rev) => {
                  const initial = (rev.customerName || 'F').trim().charAt(0).toUpperCase();
                  return (
                    <article
                      key={rev.id}
                      className="p-6 bg-[#F7FAFC] border border-slate-200 rounded-xl flex flex-col justify-between space-y-6"
                    >
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className="flex items-center gap-1"
                            aria-label={`${rev.rating} out of 5 stars`}
                          >
                            {Array.from({ length: 5 }).map((_, idx) => (
                              <Star
                                key={idx}
                                className={`w-4 h-4 ${
                                  idx < rev.rating
                                    ? 'text-amber-500 fill-amber-500'
                                    : 'text-slate-300'
                                }`}
                              />
                            ))}
                          </div>
                          <Quote className="w-6 h-6 text-[#C4EBE9] shrink-0" />
                        </div>
                        <p className="text-sm sm:text-base text-slate-700 leading-relaxed italic">
                          “{rev.comment}”
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-200 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#2DC0B5] text-white font-bold text-sm flex items-center justify-center shrink-0">
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#13315C] truncate">
                            {rev.customerName}
                          </p>
                          <p className="text-xs text-slate-500 truncate">{rev.locationOrService}</p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </section>

      {/* 8. CATEGORIZED FAQs (8 CATEGORIES · 26 QUESTIONS) */}
      <section id="faq-section" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#13315C] tracking-tight">{t.faqTitle}</h2>
            <p className="text-sm text-slate-600 mt-1">
              Clear answers about FABGUARD 2.0 services, location coverage, family booking, pricing, and partner onboarding.
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-slate-500">
            Showing {visibleFaqs.length} of {faqs.length} questions
          </span>
        </div>

        {/* Category Filter Buttons */}
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="FAQ categories">
          {FAQ_CATEGORY_LIST.map((cat) => {
            const active = selectedFaqCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedFaqCategory(cat);
                  const firstMatch = cat === 'ALL' ? faqs[0] : faqs.find((f) => f.category === cat);
                  setOpenFaqId(firstMatch?.id || null);
                }}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#13315C] text-white border-[#13315C]'
                    : 'bg-white text-[#13315C] border-slate-200 hover:border-[#33A4D2] hover:bg-[#EDF9F8]'
                }`}
              >
                {cat === 'ALL' ? 'All Categories' : cat}
              </button>
            );
          })}
        </div>

        {/* Accordion List */}
        <div className="divide-y divide-slate-200 border border-slate-200 bg-white rounded-xl">
          {visibleFaqs.map((faq) => {
            const isOpen = openFaqId === faq.id;
            return (
              <div key={faq.id}>
                <button
                  type="button"
                  onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                  className="w-full px-6 py-4 min-h-[54px] text-left flex items-center justify-between gap-4 hover:bg-[#EDF9F8]/60 transition-colors cursor-pointer"
                >
                  <div className="space-y-0.5 pr-4">
                    <p className="text-[11px] font-semibold text-[#1E8E87]">{faq.category}</p>
                    <p className="text-sm sm:text-base font-semibold text-[#13315C]">{faq.q}</p>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[#3E6DB3] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">{faq.a}</div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* QUIET FOOTER */}
      <footer className="bg-[#13315C] text-slate-200 border-t border-slate-800 pb-20 sm:pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3 md:col-span-2">
            <div className="inline-flex items-center bg-white px-3.5 py-2 rounded-lg">
              <BrandLogo heightClass="h-8" />
            </div>
            <p className="text-sm text-[#3EC1BC] font-medium">{t.brandTagline}</p>
            <p className="text-sm text-slate-300 max-w-md">
              Trusted help. Right around the corner. Your neighbourhood’s verified home-service network for everyday repairs and family care.
            </p>
            <p className="text-xs text-slate-400 pt-1">{catalog.environmentNotice}</p>
          </div>

          <div className="space-y-2 text-sm">
            <p className="font-semibold text-white">Portals</p>
            <div className="flex flex-col items-start gap-1.5 text-slate-300">
              <button type="button" onClick={() => onNavigate('customer')} className="hover:text-white cursor-pointer">
                Customer Dashboard
              </button>
              <button type="button" onClick={() => onNavigate('track')} className="hover:text-white cursor-pointer">
                Track Booking ID
              </button>
              <button type="button" onClick={() => onNavigate('partner')} className="hover:text-white cursor-pointer">
                Partner Registration &amp; Portal
              </button>
              <button type="button" onClick={() => onNavigate('admin')} className="hover:text-white cursor-pointer">
                Admin Operations Console
              </button>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <p className="font-semibold text-white">Support Channels</p>
            <p className="text-xs text-slate-300">
              Customer calling, complaints &amp; booking support via phone, WhatsApp, or in-app dashboards.
            </p>
            <div className="flex flex-col items-start gap-2">
              <a
                href={phoneHref}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] bg-white hover:bg-[#EDF9F8] text-[#13315C] text-xs font-semibold rounded-lg transition-colors"
              >
                <Phone className="w-4 h-4 text-[#1E8E87]" />
                <span>Customer Calling &amp; Complaints ({rawSupportNumber})</span>
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[40px] bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>
                  {t.whatsappSupport} ({rawSupportNumber})
                </span>
              </a>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-400">
          FABGUARD 2.0 · Local Home Services &amp; Family Care Network · {t.brandTagline}
        </div>
      </footer>
    </div>
  );
};
