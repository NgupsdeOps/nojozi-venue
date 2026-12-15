export interface EventPackage {
  id: string;
  name: string;
  pricingModel: 'per_person' | 'fixed_package' | 'self_build' | 'day_visit';
  basePrice: number; // 0 for self_build
  includedGuests?: number;
  badge?: string;
  tagline: string;
  whatsIncluded: string[];
  allowCateringSelection: boolean;
}

export const MAX_GUESTS = 100;
export const DAMAGE_DEPOSIT = 300;

export const EVENT_PACKAGES: EventPackage[] = [
  {
    id: 'day-visit',
    name: 'Day Visit',
    pricingModel: 'day_visit',
    basePrice: 100, // Keep your existing Day Visit rate here
    tagline: 'Relaxed daytime access to the grounds and facilities.',
    whatsIncluded: [
      'Full daytime venue access',
      'Access to outdoor seating & braai areas',
      'Secure on-site parking',
    ],
    allowCateringSelection: true,
  },
  {
    id: 'graduation',
    name: 'Graduation Celebration',
    pricingModel: 'self_build',
    basePrice: 0,
    badge: 'Self-Build + Welcome Drinks',
    tagline: 'Custom-build your celebration by picking your preferred braai catering, furniture, sound, and decor.',
    whatsIncluded: [
      'Complimentary Welcome Drinks on arrival',
      'Flexible self-build pricing (pay only for selected catering & add-ons)',
      'Dedicated celebration space & secure parking',
    ],
    allowCateringSelection: true,
  },
  {
    id: 'wedding-engagement',
    name: 'Weddings & Engagements',
    pricingModel: 'self_build',
    basePrice: 0,
    badge: 'Self-Build Package',
    tagline: 'Tailor your special day with full control over catering, seating, decor, and sound.',
    whatsIncluded: [
      'Complimentary Welcome Drinks for guests',
      'Exclusive ceremony & reception area access',
      'Custom self-build catering, furniture & decor selection',
      'On-site venue coordination support',
    ],
    allowCateringSelection: true,
  },
  {
    id: 'corporate-team-build',
    name: 'Corporate Conference & Team Building',
    pricingModel: 'fixed_package',
    basePrice: 4500,
    includedGuests: 30,
    badge: 'All-In for 30 Guests',
    tagline: 'Complete full-day conference & team-building package with South African braai lunch included.',
    whatsIncluded: [
      'Full-day venue hire for up to 30 guests',
      'Included Braai Catering: Wors, Chuck & Pap',
      'Choice of 2 Sides (Potato Salad, Greek Salad, or Chakalaka)',
      'Conference seating & team-building lawn access',
    ],
    allowCateringSelection: false, // Catering is already included in the R4,500 package
  },
  {
    id: 'private-function',
    name: 'Private Function',
    pricingModel: 'per_person',
    basePrice: 150,
    badge: 'Includes Basic Catering',
    tagline: 'Ideal for birthdays, family gatherings, and private parties with basic catering included.',
    whatsIncluded: [
      'Private venue area access',
      'Basic catering option included per guest',
      'Option to upgrade catering or add furniture, decor & sound',
    ],
    allowCateringSelection: true,
  },
];

export const CATERING_TIERS = [
  {
    id: 'braai-standard',
    name: 'Standard SA Braai Menu',
    pricePerPerson: 120, // Keep your existing tier price
    items: [
      'Meats: Boerewors & Grilled Chicken',
      'Starch: Pap & Savoury Rice',
      'Sides: Chakalaka & Salsa',
      '1 Refreshment Drink per guest',
    ],
  },
  {
    id: 'braai-classic',
    name: 'Classic SA Braai Feast',
    pricePerPerson: 165, // Keep your existing tier price
    items: [
      'Meats: Boerewors, Beef Chuck & Grilled Chicken',
      'Starch: Pap & Savoury Rice',
      'Sides: Potato Salad, Greek Salad, Chakalaka & Salsa',
      'Assorted Refreshment Drinks',
    ],
  },
  {
    id: 'braai-premium',
    name: 'Executive SA Braai Platter',
    pricePerPerson: 220, // Keep your existing tier price
    items: [
      'Generous portions of Wors, Prime Chuck & Flame-Grilled Chicken',
      'Starch: Creamy Pap & Savoury Rice',
      'All 4 Sides: Potato Salad, Greek Salad, Chakalaka & Fresh Salsa',
      'Assorted Refreshment Drinks & Welcome Juice',
    ],
  },
];

export const FURNITURE_ADDONS = [
  { id: 'plastic-chair', name: 'Standard Event Chair', unitPrice: 15 },
  { id: 'tiffany-chair', name: 'Tiffany / Wimbledon Chair', unitPrice: 30 },
  { id: 'round-table', name: 'Round Banquet Table (Seats 8–10)', unitPrice: 65 },
  { id: 'trestle-table', name: 'Rectangular Trestle Table', unitPrice: 50 },
  { id: 'cocktail-table', name: 'Cocktail High Table', unitPrice: 60 },
  { id: 'lounge-set', name: 'Outdoor Lounge Seating Set', unitPrice: 250 },
];

export const SOUND_OPTIONS = [
  {
    id: 'full-standard-sound',
    name: 'Full Standard Sound System',
    description: 'Complete PA speakers, mixer, and wireless microphone setup for speeches & background music.',
    price: 4000,
  },
];