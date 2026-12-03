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


export function Quote() {
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [eventType, setEventType] = useState(EVENT_OPTIONS[0].label);
  const [eventDate, setEventDate] = useState('');
  const [guestCount, setGuestCount] = useState<number>(20);
  const [cateringTier, setCateringTier] = useState(CATERING_TIERS[0].label);
  const [cateringNotes, setCateringNotes] = useState('');
  const [decorTheme, setDecorTheme] = useState('Standard Venue Setup');
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);
  const [soundPackage, setSoundPackage] = useState('Standard Venue Audio');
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
      setErrorMsg('Please accept the Venue Booking Terms & Cancellation Policy to continue.');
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
      <h1 className="text-3xl font-semibold tracking-tight">Booking &amp; Enquiry</h1>
      <p className="mt-2 text-sm text-neutral-600">
        {VENUE_DETAILS.companyName} • {VENUE_DETAILS.address} (Max {VENUE_DETAILS.maxGuests} pax)
      </p>

      {errorMsg && (
        <div className="mt-6 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {bookingRef && (
        <div className="mt-6 rounded-xl border border-emerald-300 bg-emerald-50 p-5 text-sm text-emerald-950">
          <p className="font-semibold">Booking Saved — Reference: {bookingRef}</p>
          <p className="mt-1">
            50% Deposit Due Now: <strong>R{breakdown.depositDueNow.toLocaleString()}</strong> •
            Remaining 50% Balance: <strong>R{breakdown.balanceDue.toLocaleString()}</strong>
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
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium">Full Name *</label>
            <input
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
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
            <label className="block text-sm font-medium">Event / Visit Type *</label>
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
            <label className="block text-sm font-medium">Catering Option</label>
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
            <label className="block text-sm font-medium">Decor / Sound / Setup Note</label>
            <input
              type="text"
              value={decorTheme}
              onChange={(e) => setDecorTheme(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium">Catering / Halaal &amp; Pork-Separation Notes</label>
          <input
            type="text"
            value={cateringNotes}
            onChange={(e) => setCateringNotes(e.target.value)}
            placeholder="e.g., Halaal requirements, self-catering, or dietary notes"
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
          />
        </div>

        <div>
          <span className="block text-sm font-medium">Optional Extras</span>
          <div className="mt-2 flex flex-wrap gap-3">
            {EXTRAS_OPTIONS.map((extra) => (
              <label key={extra.label} className="inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={selectedExtras.includes(extra.label)}
                  onChange={() => toggleExtra(extra.label)}
                />
                {extra.label}
              </label>
            ))}
          </div>
        </div>

        <div>
  <label className="block text-sm font-medium">Sound Package</label>
  <select
    value={soundPackage}
    onChange={(e) => setSoundPackage(e.target.value)}
    className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
  >
    <option value="Standard Venue Audio">Standard Venue Audio</option>
    <option value="Conference AV & Mic Setup">Conference AV &amp; Mic Setup</option>
    <option value="Poolside / Event Sound">Poolside / Event Sound</option>
    <option value="No Sound Required">No Sound Required</option>
  </select>
</div>

        <div>
          <label className="block text-sm font-medium">Enquiry &amp; Special Requests *</label>
          <textarea
            required
            rows={4}
            value={specialRequests}
            onChange={(e) => setSpecialRequests(e.target.value)}
            placeholder="Share your event details, questions, or setup requests..."
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2 text-sm"
          />
        </div>

        {/* Live 50/50 Payment & EFT Breakdown */}
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-5 text-sm">
          <h2 className="font-semibold text-neutral-900">Payment Breakdown &amp; EFT Details</h2>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <span className="text-xs text-neutral-500">Estimated Total (Cleaning incl.)</span>
              <p className="text-base font-semibold">R{breakdown.estimatedTotal.toLocaleString()}</p>
            </div>
            <div>
              <span className="text-xs text-neutral-500">50% Non-Refundable Deposit</span>
              <p className="text-base font-semibold">R{breakdown.depositDueNow.toLocaleString()}</p>
            </div>
            <div>
              <span className="text-xs text-neutral-500">50% Balance (Due on/before date)</span>
              <p className="text-base font-semibold">R{breakdown.balanceDue.toLocaleString()}</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-neutral-600">
            Refundable Damage Deposit: <strong>R{VENUE_DETAILS.damageDeposit}.00</strong> •{' '}
            {VENUE_DETAILS.bank.bankName} ({VENUE_DETAILS.bank.accountType}) •{' '}
            <strong>{VENUE_DETAILS.bank.accountHolder}</strong> • Acc:{' '}
            <strong>{VENUE_DETAILS.bank.accountNumber}</strong> • Branch:{' '}
            <strong>{VENUE_DETAILS.bank.branchCode}</strong>
          </p>
          <p className="mt-1 text-xs text-neutral-600">
            Cancellation: &gt;7 days prior forfeits deposit; &lt;7 days prior incurs 30% of total
            rental fee. Canned/plastic drinks only unless agreed. Governed by Gauteng / South African law.
          </p>
        </div>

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
            <Link to="/terms" className="underline font-medium text-neutral-900">
              Venue Booking Contract, 50/50 Payment &amp; Cancellation Terms
            </Link>
            , including canned/plastic beverage rules and max {VENUE_DETAILS.maxGuests} guests. *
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