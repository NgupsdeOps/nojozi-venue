export const VENUE_DETAILS = {
  companyName: 'Nojozi Food & Services',
  venueName: 'Nojozi Venue',
  address: '18 Milner Drive, Kibler Park, Johannesburg South, 2091',
  phoneDisplay: '069 909 0089',
  whatsappNumber: '27699090089',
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

export interface EventOption {
  label: string;
  price: number;
  unit: 'flat' | 'per_person';
}

export const EVENT_OPTIONS: EventOption[] = [
  { label: 'Day Visit — Chill, Braai & Swim (R70/pp)', price: 70, unit: 'per_person' },
  { label: 'Private Pool Party (R120/pp)', price: 120, unit: 'per_person' },
  { label: 'Private Function (R100/pp)', price: 100, unit: 'per_person' },
  { label: 'Executive Boardroom (R1,800)', price: 1800, unit: 'flat' },
  { label: 'Half-Day Conference (R2,800)', price: 2800, unit: 'flat' },
  { label: 'Team Building (R3,500)', price: 3500, unit: 'flat' },
  { label: 'Full-Day Conference (R4,500)', price: 4500, unit: 'flat' },
  { label: 'Weddings & Engagements (R15,000)', price: 15000, unit: 'flat' },
];

export const CATERING_TIERS = [
  { label: 'No Standard Catering (Self-Catering)', pricePerHead: 0 },
  { label: 'Tier 1 Essential (R150/pp)', pricePerHead: 150 },
  { label: 'Tier 2 Classic (R300/pp)', pricePerHead: 300 },
  { label: 'Tier 3 Executive (R500/pp)', pricePerHead: 500 },
  { label: 'Tier 4 VIP Banquet (R750/pp)', pricePerHead: 750 },
];

export const EXTRAS_OPTIONS = [
  { label: 'Jumping Castle (R950)', price: 950 },
  { label: 'Lounge Couch Sets', price: 0 },
  { label: 'Tables & Chairs Setup', price: 0 },
  { label: 'Event Security', price: 0 },
];

export function calculateBookingBreakdown(params: {
  eventType: string;
  guestCount: number;
  cateringTier: string;
  selectedExtras: string[];
}) {
  const guests = Math.max(1, Number(params.guestCount) || 1);
  const eventOption = EVENT_OPTIONS.find((item) => item.label === params.eventType);
  const cateringOption = CATERING_TIERS.find((item) => item.label === params.cateringTier);

  const eventCost = eventOption
    ? eventOption.unit === 'per_person'
      ? eventOption.price * guests
      : eventOption.price
    : 0;

  const cateringCost = cateringOption ? cateringOption.pricePerHead * guests : 0;

  const extrasCost = params.selectedExtras.reduce((sum, extraLabel) => {
    const found = EXTRAS_OPTIONS.find((e) => e.label === extraLabel);
    return sum + (found ? found.price : 0);
  }, 0);

  const estimatedTotal = eventCost + cateringCost + extrasCost;
  const depositDueNow = Math.round(estimatedTotal * 0.5);
  const balanceDue = estimatedTotal - depositDueNow;

  return {
    estimatedTotal,
    depositDueNow,
    balanceDue,
  };
}

export function buildWhatsAppBookingUrl(payload: {
  bookingReference: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  eventType: string;
  eventDate: string;
  guestCount: number;
  cateringTier: string;
  cateringNotes: string;
  selectedExtras: string[];
  specialRequests: string;
  estimatedTotal: number;
}) {
  const deposit = Math.round(payload.estimatedTotal * 0.5);
  const balance = payload.estimatedTotal - deposit;
  const extrasText = payload.selectedExtras.length > 0 ? payload.selectedExtras.join(', ') : 'None';

  const lines = [
    `*${VENUE_DETAILS.companyName.toUpperCase()} — BOOKING & ENQUIRY*`,
    `Reference: ${payload.bookingReference}`,
    `Venue: ${VENUE_DETAILS.address}`,
    ``,
    `*Client & Event Details*`,
    `Name: ${payload.clientName}`,
    `Phone: ${payload.clientPhone}`,
    `Email: ${payload.clientEmail}`,
    `Event Type: ${payload.eventType}`,
    `Event Date: ${payload.eventDate}`,
    `Guests: ${payload.guestCount} (Max ${VENUE_DETAILS.maxGuests} pax)`,
    `Catering: ${payload.cateringTier || 'None'}`,
    payload.cateringNotes ? `Catering / Halaal Notes: ${payload.cateringNotes}` : `Catering / Halaal Notes: None`,
    `Extras: ${extrasText}`,
    `Enquiry / Requests: ${payload.specialRequests}`,
    ``,
    `*50/50 Payment Breakdown (EFT)*`,
    `Estimated Total: R${payload.estimatedTotal.toLocaleString()} (Cleaning fee included)`,
    `50% Deposit Due Now (Non-refundable): R${deposit.toLocaleString()}`,
    `50% Balance (Due on/before event date): R${balance.toLocaleString()}`,
    `Refundable Damage Deposit: R${VENUE_DETAILS.damageDeposit}.00`,
    `Bank: ${VENUE_DETAILS.bank.bankName} (${VENUE_DETAILS.bank.accountType})`,
    `Account Holder: ${VENUE_DETAILS.bank.accountHolder}`,
    `Account Number: ${VENUE_DETAILS.bank.accountNumber}`,
    `Branch Code: ${VENUE_DETAILS.bank.branchCode}`,
    `Payment Reference: ${payload.clientName} (${payload.bookingReference})`,
    ``,
    `*Key Venue Terms*`,
    `- 50% deposit is non-refundable; remaining 50% due on or before event date.`,
    `- Cancellation >7 days prior: deposit forfeited. <7 days prior: 30% of total rental fee.`,
    `- Venue cancellation due to unforeseen circumstances: full refund of payments made.`,
    `- Only canned/plastic beverages permitted (glass bottles prohibited unless agreed).`,
    `- Governed by the laws of South Africa (Gauteng province).`,
  ];

  return `https://wa.me/${VENUE_DETAILS.whatsappNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
}