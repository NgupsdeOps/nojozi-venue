export const VENUE_DETAILS = {
  companyName: 'Nojozi Food & Services',
  venueName: 'Nojozi Venue',
  address: '18 Milner Drive, Kibler Park, Johannesburg South, 2091',
  phoneDisplay: '069 909 0089',
  whatsappNumber: '27699090089',
  email: 'nojozirestaurant@gmail.com',
  maxGuests: 80,
  damageDeposit: 300,
  bank: {
    bankName: 'Capitec Bank',
    accountHolder: 'NOJOZI BOOKINGS',
    accountType: 'Savings Account',
    accountNumber: '17 36 39 78 32',
    branchCode: '470010',
  },
};

export interface EventPackageOption {
  id: string;
  label: string;
  shortName: string;
  price: number;
  unit: 'flat' | 'per_person';
  description: string;
}

export const EVENT_PACKAGES: EventPackageOption[] = [
  {
    id: 'full-day-conference',
    label: 'Full-Day Conference Venue Package — R4,500',
    shortName: 'Full-Day Conference Venue Package',
    price: 4500,
    unit: 'flat',
    description: 'Full-day main hall access, tables, chairs & standard setup (08:00–17:00)',
  },
  {
    id: 'half-day-conference',
    label: 'Half-Day Conference Venue Package — R2,800',
    shortName: 'Half-Day Conference Venue Package',
    price: 2800,
    unit: 'flat',
    description: 'Half-day conference room & hall access with standard tables, chairs & setup',
  },
  {
    id: 'executive-boardroom',
    label: 'Executive Boardroom Package — R1,800',
    shortName: 'Executive Boardroom Package',
    price: 1800,
    unit: 'flat',
    description: 'Private boardroom hire for meetings, strategy sessions & small workshops',
  },
  {
    id: 'team-building',
    label: 'Team Building Package — R3,500',
    shortName: 'Team Building Package',
    price: 3500,
    unit: 'flat',
    description: 'Indoor and outdoor grounds access for team activities & corporate groups',
  },
  {
    id: 'weddings-engagements',
    label: 'Weddings & Engagements Venue Package — R15,000',
    shortName: 'Weddings & Engagements Venue Package',
    price: 15000,
    unit: 'flat',
    description: 'Dedicated wedding & engagement venue hire with standard tables, chairs & setup',
  },
  {
    id: 'private-function',
    label: 'Private Function(inculding catering) — R150/pp',
    shortName: 'Private Function',
    price: 150,
    unit: 'per_person',
    description: 'Per-guest venue rate for milestone celebrations, functions & gatherings',
  },
  {
    id: 'private-pool-party',
    label: 'Private Pool Party — R120/pp',
    shortName: 'Private Pool Party',
    price: 120,
    unit: 'per_person',
    description: 'Per-guest poolside celebration package with dedicated setup options',
  },
  {
    id: 'day-visit',
    label: 'Day Visit (Chill, Braai & Swim) — R75/pp',
    shortName: 'Day Visit (Chill, Braai & Swim)',
    price: 75,
    unit: 'per_person',
    description: 'Day-visit entry per guest to chill, braai, and swim with friends (subject to availability)',
  },
];

export interface CateringOption {
  id: string;
  title: string;
  pricePerHead: number;
  description: string;
}

export const CATERING_OPTIONS: CateringOption[] = [
  {
    id: 'none',
    title: 'No Catering (Venue & Extras Only)',
    pricePerHead: 0,
    description: 'Self-catered or drinks-only arrangement.',
  },
  {
    id: 'tier-1',
    title: 'Tier 1: Essential Package — R150/pp',
    pricePerHead: 150,
    description:
      'Main + 2 Sides + 1 Salad. Choice of 2 proteins (Peri-Peri/Lemon-Herb Chicken, Beef Stew, Pork Chops, or Crispy Hake).',
  },
  {
    id: 'tier-2',
    title: 'Tier 2: Classic Event Package — R300/pp',
    pricePerHead: 300,
    description:
      'Starter + Main + 3 Sides + Dessert. Choice of 2–3 proteins (Stuffed Chicken Breast, Apricot Pork Neck, Beef Curry/Stroganoff, Grilled Hake).',
  },
  {
    id: 'tier-3',
    title: 'Tier 3: Executive Feast — R500/pp',
    pricePerHead: 500,
    description:
      'Starter + Main + 3 Sides + Dessert. 3 proteins served (Sticky BBQ Pork Ribs, Carved Sirloin/Rump, Chicken Ballotine, Kingklip Fillet).',
  },
  {
    id: 'tier-4',
    title: 'Tier 4: VIP Signature Banquet — R750/pp',
    pricePerHead: 750,
    description:
      'Arrival Canapés + Plated Starter + 4 Luxury Proteins (Beef Fillet, Crispy Pork Belly, Norwegian Salmon, Truffle Chicken) + 4 Sides + Dessert.',
  },
];

export interface DecorOption {
  label: string;
  price: number;
}

export const DECOR_OPTIONS: DecorOption[] = [
  { label: 'No Decor Package', price: 0 },
  { label: 'Royal Elegance (Navy & Gold) (+R750)', price: 750 },
  { label: 'Botanical Harmony (Sage & White) (+R650)', price: 650 },
  { label: 'Midnight Glamour (Black & Gold) (+R900)', price: 900 },
  { label: 'Earthy Warmth (Terracotta & Cream) (+R600)', price: 600 },
  { label: 'Classic Pure (All White & Silver) (+R400)', price: 400 },
];

export interface SoundOption {
  label: string;
  price: number;
}

export const SOUND_OPTIONS: SoundOption[] = [
  { label: 'No Sound Equipment', price: 0 },
  { label: 'Cordless Microphone Only (+R150)', price: 150 },
  { label: 'CDJ & Mixer Setup (+R850)', price: 850 },
  { label: 'PA Speakers System (+R1,500)', price: 1500 },
  { label: 'Full Sound Bundle (Speakers + CDJ/Mixer + Mic) (+R2,500)', price: 2500 },
];

export interface ExtraItem {
  id: string;
  name: string;
  price: number;
}

export const EXTRA_ITEMS: ExtraItem[] = [
  { id: 'jumping_castle', name: 'Jumping Castle (Full Day Hire)', price: 950 },
  { id: 'vip_lounge_couch', name: 'VIP Lounge Couch Set', price: 750 },
  { id: 'single_accent_couch', name: 'Single Accent Couch', price: 500 },
  { id: 'glass_table', name: 'Glass Cocktail / Dining Table', price: 350 },
  { id: 'standard_table', name: 'Standard Event Table', price: 200 },
  { id: 'high_cocktail_table', name: 'High Cocktail Table', price: 150 },
  { id: 'cocktail_stool', name: 'Cocktail Bar Stool / Chair', price: 45 },
  { id: 'event_chair', name: 'Event Chair (Standard / Tiffany)', price: 35 },
  { id: 'security_guard', name: 'Dedicated Event Security Guard', price: 1200 },
];

export function calculateQuoteTotals(params: {
  eventPackageLabel: string;
  guestCount: number;
  cateringTitle: string;
  decorLabel: string;
  soundLabel: string;
  extrasQuantities: Record<string, number>;
}) {
  const guests = Math.max(1, Number(params.guestCount) || 1);

  const pkg = EVENT_PACKAGES.find((p) => p.label === params.eventPackageLabel) || EVENT_PACKAGES[0];
  const venueCost = pkg.unit === 'per_person' ? pkg.price * guests : pkg.price;

  const catering =
    CATERING_OPTIONS.find((c) => c.title === params.cateringTitle) || CATERING_OPTIONS[0];
  const cateringCost = catering.pricePerHead * guests;

  const decor = DECOR_OPTIONS.find((d) => d.label === params.decorLabel) || DECOR_OPTIONS[0];
  const decorCost = decor.price;

  const sound = SOUND_OPTIONS.find((s) => s.label === params.soundLabel) || SOUND_OPTIONS[0];
  const soundCost = sound.price;

  const extrasCost = EXTRA_ITEMS.reduce((sum, item) => {
    const qty = Math.max(0, Number(params.extrasQuantities[item.id] || 0));
    return sum + item.price * qty;
  }, 0);

  const estimatedTotal = venueCost + cateringCost + decorCost + soundCost + extrasCost;
  const depositDueNow = Math.round(estimatedTotal * 0.5);
  const balanceDue = estimatedTotal - depositDueNow;
  const damageDeposit = VENUE_DETAILS.damageDeposit; // R300 refundable
  const totalUpfrontWithDamageDeposit = depositDueNow + damageDeposit;

  return {
    venueCost,
    cateringCost,
    decorCost,
    soundCost,
    extrasCost,
    estimatedTotal,
    depositDueNow,
    balanceDue,
    damageDeposit,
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
  const deposit = Math.round(params.estimatedTotal * 0.5);
  const balance = params.estimatedTotal - deposit;

  const selectedExtrasText = EXTRA_ITEMS.filter(
    (item) => Number(params.extrasQuantities[item.id] || 0) > 0
  )
    .map((item) => {
      const qty = Number(params.extrasQuantities[item.id]);
      return `${item.name} x${qty} (R${(item.price * qty).toLocaleString()})`;
    })
    .join(', ');

  const lines = [
    `*NOJOZI FOOD & SERVICES — BOOKING & QUOTE*`,
    `Ref: ${params.bookingReference}`,
    `Venue: ${VENUE_DETAILS.address}`,
    ``,
    `*1. Contact Details*`,
    `Name: ${params.clientName}`,
    `Email: ${params.clientEmail}`,
    `Phone / WhatsApp: ${params.clientPhone}`,
    ``,
    `*2. Event / Package & Date*`,
    `Package: ${params.eventPackageLabel}`,
    `Date: ${params.eventDate}`,
    `Guests: ${params.guestCount} (Max ${VENUE_DETAILS.maxGuests} pax)`,
    ``,
    `*3. Catering Selection*`,
    `Menu: ${params.cateringTitle}`,
    `Catering / Halaal Notes: ${params.cateringNotes || 'None'}`,
    ``,
    `*4. Decor, Sound & Event Extras*`,
    `Decor: ${params.decorLabel}`,
    `Sound: ${params.soundLabel}`,
    `Extras: ${selectedExtrasText || 'None'}`,
    ``,
    `*5. Event Details & Enquiry*`,
    `${params.specialRequests}`,
    ``,
    `*Payment Breakdown & EFT Details*`,
    `Estimated Total: R${params.estimatedTotal.toLocaleString()} (Cleaning fee included)`,
    `50% Non-Refundable Deposit Due Now: R${deposit.toLocaleString()}`,
    `50% Balance (Due on/before event date): R${balance.toLocaleString()}`,
    `Refundable Damage Deposit: R${VENUE_DETAILS.damageDeposit}.00`,
    `Bank: ${VENUE_DETAILS.bank.bankName} (${VENUE_DETAILS.bank.accountType})`,
    `Account Holder: ${VENUE_DETAILS.bank.accountHolder}`,
    `Account Number: ${VENUE_DETAILS.bank.accountNumber} | Branch: ${VENUE_DETAILS.bank.branchCode}`,
    `Payment Ref: ${params.clientName} (${params.bookingReference})`,
    ``,
    `*Contract & Venue Terms*`,
    `- Deposit (50%) non-refundable; remaining 50% due on or before event date.`,
    `- Cancellation >7 days prior: deposit forfeited. <7 days prior: 30% of total rental fee.`,
    `- Venue cancellation due to unforeseen circumstances: full refund of payments made.`,
    `- Canned/plastic beverages only (glass prohibited unless agreed). Max ${VENUE_DETAILS.maxGuests} pax.`,
    `- Governed by South African law in Gauteng.`,
  ];

  return `https://wa.me/${VENUE_DETAILS.whatsappNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
}