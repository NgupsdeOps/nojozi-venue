import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  buildWhatsAppBookingUrl,
  calculateBookingBreakdown,
  CATERING_TIERS,
  EVENT_OPTIONS,
  EXTRAS_OPTIONS,
  VENUE_DETAILS,
} from '../lib/bookingContract';

const DECOR_THEMES = [
  'Standard Venue Setup',
  'Classic Elegant / Wedding Styling',
  'Corporate / Conference Layout',
  'Poolside & Braai Setup',
  'Custom / Client Decor',
];

const SOUND_PACKAGES = [
  'Standard Venue Audio',
  'Conference AV & Microphones',
  'Poolside / Party Sound Setup',
  'No Sound Required',
];

export function Quote() {
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [eventType, setEventType] = useState(EVENT_OPTIONS[0].label);
  const [eventDate, setEventDate] = useState('');
  const [guestCount, setGuestCount] = useState<number>(20);
  const [cateringTier, setCateringTier] = useState(CATERING_TIERS[0].label);
  const [cateringNotes, setCateringNotes] = useState('');
  const [decorTheme, setDecorTheme] = useState(DECOR_THEMES[0]);
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);
  const [soundPackage, setSoundPackage] = useState(SOUND_PACKAGES[0]);
  const [specialRequests, setSpecialRequests] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [bookingRef, setBookingRef] = useState('');
  const [whatsappUrl, setWhatsappUrl] = useState('');

  const breakdown = useMemo(
    () =>
      calculateBookingBreakdown({
        eventType,
        guestCount,
        cateringTier,
        selectedExtras,
      }),
    [eventType, guestCount, cateringTier, selectedExtras]
  );

  const toggleExtra = (label: string) => {
    setSelectedExtras((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (
      !clientName.trim() ||
      !clientEmail.trim() ||
      !clientPhone.trim() ||
      !eventType.trim() ||
      !eventDate.trim() ||
      !guestCount ||
      !specialRequests.trim()
    ) {
      setErrorMsg('Please fill in all required booking and enquiry fields.');
      return;
    }

    if (Number(guestCount) > VENUE_DETAILS.maxGuests) {
      setErrorMsg(`Maximum venue capacity is ${VENUE_DETAILS.maxGuests} guests.`);
      return;
    }

    if (!acceptedTerms) {
      setErrorMsg('Please accept the Venue Booking Contract, 50/50 Payment & Cancellation Terms.');
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch('/api/submit-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim(),
          clientPhone: clientPhone.trim(),
          eventType,
          eventDate,
          guestCount: Number(guestCount),
          cateringTier,
          cateringNotes: cateringNotes.trim(),
          decorTheme,
          selectedExtras,
          soundPackage,
          specialRequests: specialRequests.trim(),
          estimatedTotal: breakdown.estimatedTotal,
          depositDueNow: breakdown.depositDueNow,
          balanceDue: breakdown.balanceDue,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not submit booking.');
      }

      const generatedRef = data.bookingReference || `NJZ-${Date.now().toString().slice(-6)}`;
      const waLink = buildWhatsAppBookingUrl({
        bookingReference: generatedRef,
        clientName: clientName.trim(),
        clientEmail: clientEmail.trim(),
        clientPhone: clientPhone.trim(),
        eventType,
        eventDate,
        guestCount: Number(guestCount),
        cateringTier,
        cateringNotes: cateringNotes.trim(),
        selectedExtras,
        specialRequests: specialRequests.trim(),
        estimatedTotal: breakdown.estimatedTotal,
      });

      setBookingRef(generatedRef);
      setWhatsappUrl(waLink);
      window.open(waLink, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 text-neutral-900">
      <div className="border-b border-neutral-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
          {VENUE_DETAILS.companyName}
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          Event Quote, Catering &amp; Booking
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          {VENUE_DETAILS.address} • Phone / WhatsApp: {VENUE_DETAILS.phoneDisplay} • Max{' '}
          {VENUE_DETAILS.maxGuests} guests
        </p>
      </div>

      {errorMsg && (
        <div className="mt-6 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {bookingRef && (
        <div className="mt-6 rounded-xl border border-emerald-300 bg-emerald-50 p-5 text-sm text-emerald-950">
          <p className="font-semibold">Booking Saved — Reference: {bookingRef}</p>
          <p className="mt-1">
            Estimated Total: <strong>R{breakdown.estimatedTotal.toLocaleString()}</strong> • 50%
            Deposit: <strong>R{breakdown.depositDueNow.toLocaleString()}</strong> • Remaining 50%
            Balance: <strong>R{breakdown.balanceDue.toLocaleString()}</strong>
          </p>
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800"
            >
              Open WhatsApp with Full Summary &amp; Banking Details
            </a>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-8 space-y-6">
        {/* Client & Event Details */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium">Full Name *</label>
            <input
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Your full name"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium">Phone / WhatsApp *</label>
            <input
              type="tel"
              required
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              placeholder="069 909 0089"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium">Email Address *</label>
            <input
              type="email"
              required
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium">Preferred Event Date *</label>
            <input
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium">Package / Visit Type *</label>
            <select
              required
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
            >
              {EVENT_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.label}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium">
              Number of Guests (Max {VENUE_DETAILS.maxGuests}) *
            </label>
            <input
              type="number"
              required
              min={1}
              max={VENUE_DETAILS.maxGuests}
              value={guestCount}
              onChange={(e) => setGuestCount(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium">Catering Menu Tier</label>
            <select
              value={cateringTier}
              onChange={(e) => setCateringTier(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
            >
              {CATERING_TIERS.map((tier) => (
                <option key={tier.label} value={tier.label}>
                  {tier.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium">Decor Theme</label>
            <select
              value={decorTheme}
              onChange={(e) => setDecorTheme(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
            >
              {DECOR_THEMES.map((theme) => (
                <option key={theme} value={theme}>
                  {theme}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium">Sound &amp; AV Setup</label>
            <select
              value={soundPackage}
              onChange={(e) => setSoundPackage(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
            >
              {SOUND_PACKAGES.map((pkg) => (
                <option key={pkg} value={pkg}>
                  {pkg}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Catering & Halaal Notes */}
        <div>
          <label className="block text-sm font-medium">
            Catering, Halaal / Pork-Separation or Self-Catering Notes
          </label>
          <input
            type="text"
            value={cateringNotes}
            onChange={(e) => setCateringNotes(e.target.value)}
            placeholder="e.g., Halaal / pork-free preparation required, or self-catering on event date"
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
          />
        </div>

        {/* Optional Extras */}
        <div>
          <span className="block text-sm font-medium">Optional Extras &amp; Equipment</span>
          <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {EXTRAS_OPTIONS.map((extra) => (
              <label
                key={extra.label}
                className="flex items-center gap-2.5 rounded-lg border border-neutral-200 p-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={selectedExtras.includes(extra.label)}
                  onChange={() => toggleExtra(extra.label)}
                />
                <span>{extra.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Enquiry & Special Requests */}
        <div>
          <label className="block text-sm font-medium">Enquiry &amp; Special Requests *</label>
          <textarea
            required
            rows={4}
            value={specialRequests}
            onChange={(e) => setSpecialRequests(e.target.value)}
            placeholder="Share event details, start/end times, or any questions..."
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
          />
        </div>

        {/* Live Pricing, 50/50 Split, Banking & Contract Terms */}
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5 text-sm">
          <h2 className="font-semibold text-neutral-900">
            Estimated Quote, 50/50 Payment &amp; Contract Summary
          </h2>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-neutral-200 bg-white p-3">
              <span className="text-xs text-neutral-500">Estimated Total (Cleaning incl.)</span>
              <p className="mt-0.5 text-lg font-semibold text-neutral-900">
                R{breakdown.estimatedTotal.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-white p-3">
              <span className="text-xs text-neutral-500">50% Non-Refundable Deposit</span>
              <p className="mt-0.5 text-lg font-semibold text-neutral-900">
                R{breakdown.depositDueNow.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-white p-3">
              <span className="text-xs text-neutral-500">50% Balance (On/Before Event Date)</span>
              <p className="mt-0.5 text-lg font-semibold text-neutral-900">
                R{breakdown.balanceDue.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-1.5 text-xs text-neutral-700">
            <p>
              <strong>Damage Deposit &amp; Capacity:</strong> R{VENUE_DETAILS.damageDeposit}.00
              refundable damage deposit; cleaning fee included; maximum{' '}
              <strong>{VENUE_DETAILS.maxGuests} guests</strong>[cite: 8].
            </p>
            <p>
              <strong>EFT Banking Details:</strong> {VENUE_DETAILS.bank.bankName} (
              {VENUE_DETAILS.bank.accountType}) • Holder:{' '}
              <strong>{VENUE_DETAILS.bank.accountHolder}</strong> • Acc:{' '}
              <strong>{VENUE_DETAILS.bank.accountNumber}</strong> • Branch:{' '}
              <strong>{VENUE_DETAILS.bank.branchCode}</strong> (Ref: Name &amp; Surname)[cite: 8].
            </p>
            <p>
              <strong>Cancellation Policy:</strong> &gt;7 days prior forfeits deposit; &lt;7 days
              prior incurs 30% of total rental fee; venue cancellation refunds payments made[cite: 8, 9].
            </p>
            <p>
              <strong>Venue Rules &amp; Law:</strong> Canned/plastic beverages only (no glass unless
              agreed); noise, decor &amp; catering rules apply; governed by South African law in
              Gauteng[cite: 9].
            </p>
          </div>
        </div>

        {/* Terms Checkbox */}
        <label className="flex items-start gap-2.5 text-sm text-neutral-700">
          <input
            type="checkbox"
            required
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-1"
          />
          <span>
            I agree to the{' '}
            <Link to="/terms" className="font-medium underline text-neutral-900">
              Venue Booking Contract, 50/50 Payment &amp; Cancellation Terms
            </Link>
            , including canned/plastic beverage rules and max {VENUE_DETAILS.maxGuests} guests[cite: 8, 9]. *
          </span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-neutral-900 px-6 py-3 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
        >
          {submitting ? 'Submitting Booking...' : 'Submit Booking & Open WhatsApp'}
        </button>
      </form>
    </div>
  );
}

export default Quote;