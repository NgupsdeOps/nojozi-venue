export interface EventPackageOption {
  id: string;
  label: string;
  shortName: string;
  description: string;
  inclusions: string[];
  pricingModel: 'day_visit' | 'self_build' | 'fixed_package' | 'per_person';
  baseAmount: number;
  fixedGuests?: number;
  includesBaseCatering?: boolean;
}

export interface CateringOption {
  id: string;
  title: string;
  description: string;
  pricePerPerson: number;
}

export interface DecorOption {
  label: string;
  price: number;
}

export interface SoundOption {
  label: string;
  price: number;
}

export interface ExtraItemOption {
  id: string;
  name: string;
  subtitle: string;
  price: number;
}

export const VENUE_DETAILS = {
  name: 'Nojozi Venue',
  companyName: 'Nojozi Food & Services',
  address: '18 Milner Drive, Kibler Park, Johannesburg South, 2091',
  phoneDisplay: '069 909 0089',
  email: 'nojozirestaurant@gmail.com',
  maxGuests: 100,
  damageDeposit: 300,
  bank: {
    bankName: 'Capitec Bank',
    accountType: 'Savings Account',
    accountHolder: 'NOJOZI BOOKINGS',
    accountNumber: '18 64 37 71 41',
    branchCode: '470010',
  },
};

export const EVENT_PACKAGES: EventPackageOption[] = [
  {
    id: 'day-visit',
    label: 'Day Visit (Chill, Braai & Swim)',
    shortName: 'Day Visit Package',
    description:
      'Daytime access to the venue grounds and leisure facilities with optional catering or add-ons.',
    inclusions: [
      'Daytime venue & leisure area access',
      'Braai & outdoor relaxation space',
      'Optional self-build catering, decor, sound & extras',
    ],
    pricingModel: 'day_visit',
    baseAmount: 75, // Multiplied by guestCount when no separate catering tier overrides it
  },
  {
    id: 'graduation',
    label: 'Graduation Celebration',
    shortName: 'Graduation (Self-Build)',
    description:
      'Self-build graduation celebration that includes complimentary welcome drinks. Choose your preferred catering, furniture, sound, and decor.',
    inclusions: [
      'Complimentary welcome drinks included',
      'Self-build pricing based on your selected catering & add-ons',
      'Dedicated celebration space for up to 100 guests',
    ],
    pricingModel: 'self_build',
    baseAmount: 0,
  },
  {
    id: 'wedding-engagement',
    label: 'Weddings & Engagements',
    shortName: 'Weddings & Engagements (Self-Build)',
    description:
      'Self-build wedding or engagement package featuring complimentary welcome drinks and full flexibility to choose catering, furniture, decor, and sound.',
    inclusions: [
      'Complimentary welcome drinks included',
      'Self-build catering, seating, decor & sound customization',
      'Ceremony & reception setting for up to 100 guests',
    ],
    pricingModel: 'self_build',
    baseAmount: 0,
  },
  {
    id: 'corporate-team-build',
    label: 'Corporate Conference & Team Building (30 Guests)',
    shortName: 'Corporate Conference & Team Building',
    description:
      'Complete package for 30 guests including South African braai catering: wors, chuck, pap, and your choice of 2 sides (potato salad, Greek salad, or chakalaka).',
    inclusions: [
      'Package tailored for 30 guests',
      'Included braai menu: wors, chuck & pap',
      'Choice of 2 sides: potato salad, Greek salad, or chakalaka',
    ],
    pricingModel: 'fixed_package',
    baseAmount: 4500,
    fixedGuests: 30,
    includesBaseCatering: true,
  },
  {
    id: 'private-function',
    label: 'Private Function (Includes Basic Catering)',
    shortName: 'Private Function',
    description:
      'Private function package with a basic catering option included, plus optional add-ons or catering tier upgrades.',
    inclusions: [
      'Basic catering option included',
      'Private event hosting space',
      'Optional decor, sound, furniture & catering upgrades',
    ],
    pricingModel: 'per_person',
    baseAmount: 150,
    includesBaseCatering: true,
  },
];

// Keep your existing catering tiers & prices for clients wanting dedicated catering tiers
export const CATERING_OPTIONS: CateringOption[] = [
  {
    id: 'no-tier',
    title: 'No Separate Catering Tier (Use Included Meal or Self-Cater)',
    description:
      'Select this if your package already includes a meal (such as Corporate Conference & Team Building or Private Function) or if you are arranging self-catering.',
    pricePerPerson: 0,
  },
  {
    id: 'tier-1',
    title: 'Tier 1: Essential Package',
    description:
      'Main + 2 Sides + 1 Salad. Choice of 2 proteins (Peri-Peri/Lemon-Herb Chicken, Beef Stew, Pork Chops, or Crispy Hake).',
    pricePerPerson: 150,
  },
  {
    id: 'tier-2',
    title: 'Tier 2: Classic Event Package',
    description:
      'Starter + Main + 3 Sides + Dessert. Choice of 2–3 proteins (Stuffed Chicken Breast, Apricot Pork Neck, Beef Curry/Stroganoff, Grilled Hake).',
    pricePerPerson: 300,
  },
  {
    id: 'tier-3',
    title: 'Tier 3: Executive Feast',
    description:
      'Starter + Main + 3 Sides + Dessert. 3 proteins served (Sticky BBQ Pork Ribs, Carved Sirloin/Rump, Chicken Ballotine, Kingklip Fillet).',
    pricePerPerson: 500,
  },
  {
    id: 'tier-4',
    title: 'Tier 4: VIP Signature Banquet',
    description:
      'Arrival Canapes + Plated Starter + 4 Luxury Proteins (Beef Fillet, Crispy Pork Belly, Norwegian Salmon, Truffle Chicken) + 4 Sides + Dessert.',
    pricePerPerson: 750,
  },
];

export const DECOR_OPTIONS: DecorOption[] = [
  { label: 'No Decor Package', price: 0 },
  { label: 'Classic Pure (All White & Silver)', price: 400 },
  { label: 'Earthy Warmth (Terracotta & Cream)', price: 600 },
  { label: 'Botanical Harmony (Sage & White)', price: 650 },
  { label: 'Royal Elegance (Navy & Gold)', price: 750 },
  { label: 'Midnight Glamour (Black & Gold)', price: 900 },
];

// Single standard sound price only
export const SOUND_OPTIONS: SoundOption[] = [
  { label: 'No Sound Equipment', price: 0 },
  { label: 'Full Standard Sound System', price: 4000 },
];

// Lowered on-site add-on prices (reasonable add-on rates instead of external hire rates)
export const EXTRA_ITEMS: ExtraItemOption[] = [
  {
    id: 'standard-chair',
    name: 'Standard Event Chair',
    subtitle: 'On-site seating add-on',
    price: 15,
  },
  {
    id: 'tiffany-chair',
    name: 'Tiffany / Banquet Chair',
    subtitle: 'On-site event chair add-on',
    price: 25,
  },
  {
    id: 'round-table',
    name: 'Round Banquet Table',
    subtitle: 'On-site dining table add-on',
    price: 65,
  },
  {
    id: 'trestle-table',
    name: 'Rectangular Trestle Table',
    subtitle: 'On-site buffet or event table add-on',
    price: 50,
  },
  {
    id: 'cocktail-table',
    name: 'High Cocktail Table',
    subtitle: 'On-site cocktail add-on',
    price: 55,
  },
  {
    id: 'lounge-set',
    name: 'VIP Lounge Seating Set',
    subtitle: 'On-site lounge add-on',
    price: 250,
  },
  {
    id: 'accent-couch',
    name: 'Single Accent Couch',
    subtitle: 'On-site feature seating add-on',
    price: 120,
  },
  {
    id: 'jumping-castle',
    name: 'Jumping Castle Add-On',
    subtitle: 'Kids play add-on',
    price: 450,
  },
];

export interface QuoteCalculationInput {
  eventPackageLabel: string;
  guestCount: number;
  cateringTitle: string;
  decorLabel: string;
  soundLabel: string;
  extrasQuantities: Record<string, number>;
}

export function calculateQuoteTotals(input: QuoteCalculationInput) {
  const safeGuests = Math.max(1, Math.min(VENUE_DETAILS.maxGuests, Math.floor(Number(input.guestCount) || 1)));

  const pkg =
    EVENT_PACKAGES.find((p) => p.label === input.eventPackageLabel) || EVENT_PACKAGES[0];
  const catering =
    CATERING_OPTIONS.find((c) => c.title === input.cateringTitle) || CATERING_OPTIONS[0];
  const decor =
    DECOR_OPTIONS.find((d) => d.label === input.decorLabel) || DECOR_OPTIONS[0];
  const sound =
    SOUND_OPTIONS.find((s) => s.label === input.soundLabel) || SOUND_OPTIONS[0];

  // 1. Venue / Package cost (never double-charged)
  let venueCost = 0;
  if (pkg.pricingModel === 'fixed_package') {
    venueCost = pkg.baseAmount; // R4,500 fixed for Corporate Conference & Team Building (30 pax)
  } else if (pkg.pricingModel === 'per_person') {
    venueCost = pkg.baseAmount * safeGuests; // R150pp for Private Function (includes basic catering)
  } else if (pkg.pricingModel === 'day_visit') {
    venueCost = pkg.baseAmount * safeGuests;
  } else if (pkg.pricingModel === 'self_build') {
    venueCost = 0; // Graduation & Weddings/Engagements are self-build with complimentary welcome drinks
  }

  // 2. Separate Catering Tier cost:
  // Only charged when a paid catering tier is selected; if a package already includes catering
  // and no separate tier is picked, cateringCost is 0 so included meals are never double-billed.
  const cateringCost = catering.pricePerPerson > 0 ? catering.pricePerPerson * safeGuests : 0;

  // 3. Decor, Sound & Extras
  const decorCost = decor.price;
  const soundCost = sound.price;

  const extrasCost = EXTRA_ITEMS.reduce((sum, item) => {
    const qty = Math.max(0, Math.floor(Number(input.extrasQuantities?.[item.id]) || 0));
    return sum + item.price * qty;
  }, 0);

  // 4. Totals & 50/50 split + refundable damage deposit (calculated once)
  const estimatedTotal = venueCost + cateringCost + decorCost + soundCost + extrasCost;
  const damageDeposit = VENUE_DETAILS.damageDeposit;
  const fullTotalWithDamageDeposit = estimatedTotal + damageDeposit;

  const depositDueNow = Math.round(estimatedTotal * 0.5);
  const balanceDue = Math.max(0, estimatedTotal - depositDueNow);
  const totalUpfrontWithDamageDeposit = depositDueNow + damageDeposit;

  return {
    safeGuests,
    venueCost,
    cateringCost,
    decorCost,
    soundCost,
    extrasCost,
    estimatedTotal,
    damageDeposit,
    fullTotalWithDamageDeposit,
    depositDueNow,
    balanceDue,
    totalUpfrontWithDamageDeposit,
  };
}

export function buildWhatsAppBookingMessage(params: {
  bookingReference: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  eventPackageLabel: string;
  eventDate: string;
  guestCount: number;
  cateringTitle: string;
  cateringNotes: string;
  decorLabel: string;
  soundLabel: string;
  extrasQuantities: Record<string, number>;
  specialRequests: string;
  estimatedTotal: number;
}) {
  const chosenExtras = EXTRA_ITEMS.filter(
    (item) => (params.extrasQuantities?.[item.id] || 0) > 0
  )
    .map((item) => `${item.name} x${params.extrasQuantities[item.id]}`)
    .join(', ');

  const lines = [
    `*Nojozi Venue Booking — ${params.bookingReference}*`,
    `Name: ${params.clientName}`,
    `Phone: ${params.clientPhone}`,
    `Email: ${params.clientEmail}`,
    `Event Type: ${params.eventPackageLabel}`,
    `Date: ${params.eventDate}`,
    `Guests: ${params.guestCount} (Max ${VENUE_DETAILS.maxGuests})`,
    `Catering: ${params.cateringTitle}`,
    params.cateringNotes ? `Catering/Meal Notes: ${params.cateringNotes}` : '',
    `Decor: ${params.decorLabel}`,
    `Sound: ${params.soundLabel}`,
    chosenExtras ? `Extras: ${chosenExtras}` : '',
    `Estimated Event Subtotal: R${params.estimatedTotal.toLocaleString()} (+ R${VENUE_DETAILS.damageDeposit} refundable damage deposit)`,
    `Notes: ${params.specialRequests}`,
  ].filter(Boolean);

  const cleanPhone = VENUE_DETAILS.phoneDisplay.replace(/\D/g, '');
  const intlPhone = cleanPhone.startsWith('0') ? `27${cleanPhone.slice(1)}` : cleanPhone;
  return `https://wa.me/${intlPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}