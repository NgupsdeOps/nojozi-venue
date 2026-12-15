import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, Send, Sparkles, CheckCircle2 } from 'lucide-react';
import { AvailabilityCalendar } from '../components/AvailabilityCalendar';
import type { BookedSlot } from '../components/AvailabilityCalendar';
import {
  buildWhatsAppBookingMessage,
  calculateQuoteTotals,
  CATERING_OPTIONS,
  DECOR_OPTIONS,
  EVENT_PACKAGES,
  EXTRA_ITEMS,
  SOUND_OPTIONS,
  VENUE_DETAILS,
} from '../lib/bookingContract';
import { downloadInvoicePdf } from '../lib/invoicePdfClient';
import { usePageMeta } from '../lib/usePageMeta';

const PACKAGE_INCLUDED_SIDES = ['Potato Salad', 'Greek Salad', 'Chakalaka'] as const;

export function Quote() {
  usePageMeta({
    title: 'Build an Instant Event Quote | Nojozi Venue Johannesburg South',
    description:
      'Calculate an instant venue hire estimate, select your event date, and reserve Nojozi Venue in Kibler Park online.',
    canonicalPath: '/quote',
  });

  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [eventPackageLabel, setEventPackageLabel] = useState(EVENT_PACKAGES[0].label);
  const [eventDate, setEventDate] = useState('');
  const [guestCount, setGuestCount] = useState<number>(30);

  // For packages that include a set meal (e.g., Corporate Conference & Team Building: 2 sides)
  const [includedSides, setIncludedSides] = useState<string[]>(['Potato Salad', 'Chakalaka']);

  // For clients who want full/dedicated catering tiers ("real catering")
  const [cateringTitle, setCateringTitle] = useState(CATERING_OPTIONS[0].title);
  const [cateringNotes, setCateringNotes] = useState('');

  const [decorLabel, setDecorLabel] = useState(DECOR_OPTIONS[0].label);
  const [soundLabel, setSoundLabel] = useState(SOUND_OPTIONS[0].label);
  const [extrasQuantities, setExtrasQuantities] = useState<Record<string, number>>({});
  const [specialRequests, setSpecialRequests] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Optional specials/announcements banner (can also be fetched from an API/config)
  const [promoNotice] = useState<{
    active: boolean;
    title: string;
    detail: string;
  }>({
    active: true,
    title: 'Seasonal Specials & Event Notices',
    detail:
      'Ask our team about current seasonal packages, weekday/off-peak specials, and group bundle discounts when confirming your quote.',
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [bookingRef, setBookingRef] = useState('');
  const [whatsappUrl, setWhatsappUrl] = useState('');

  const selectedPackageObj = useMemo(
    () => EVENT_PACKAGES.find((p) => p.label === eventPackageLabel) || EVENT_PACKAGES[0],
    [eventPackageLabel]
  );
  const selectedPackageInclusions = (
    selectedPackageObj as typeof selectedPackageObj & { inclusions?: string[] }
  ).inclusions;

  // Default guest count for the 30-pax corporate/team-building package.
  const handlePackageChange = (nextLabel: string) => {
    setEventPackageLabel(nextLabel);
    const pkg = EVENT_PACKAGES.find((p) => p.label === nextLabel);
    if (pkg?.id === 'corporate-team-build') {
      setGuestCount(30);
    }
  };

  const toggleIncludedSide = (side: string) => {
    setIncludedSides((prev) => {
      if (prev.includes(side)) {
        return prev.filter((item) => item !== side);
      }
      if (prev.length >= 2) {
        // Replace oldest selected side so the client always has up to 2 sides
        return [prev[1], side];
      }
      return [...prev, side];
    });
  };

  const [bookedSlots, setBookedSlots] = useState<BookedSlot[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/availability')
      .then((r) => (r.ok ? r.json() : { bookedDates: [] }))
      .then((data) => {
        if (active && Array.isArray(data.bookedDates)) {
          setBookedSlots(data.bookedDates);
        }
      })
      .catch(() => {
        // Calendar still renders even if availability endpoint is offline
      });
    return () => {
      active = false;
    };
  }, []);

  const isSelectedDateBooked = bookedSlots.some(
    (slot) => slot.date === eventDate.slice(0, 10)
  );

  const totals = useMemo(
    () =>
      calculateQuoteTotals({
        eventPackageLabel,
        guestCount,
        cateringTitle,
        decorLabel,
        soundLabel,
        extrasQuantities,
      }),
    [eventPackageLabel, guestCount, cateringTitle, decorLabel, soundLabel, extrasQuantities]
  );

  const handleExtraQtyChange = (id: string, value: string) => {
    const num = Math.max(0, Math.floor(Number(value) || 0));
    setExtrasQuantities((prev) => ({ ...prev, [id]: num }));
  };

  const formattedCateringNotes = useMemo(() => {
    const parts: string[] = [];
    if (selectedPackageObj.id === 'corporate-team-build') {
      parts.push(
        `Included Braai Meal (30 pax): Wors, Chuck, Pap + 2 Sides (${includedSides.join(', ') || 'None selected'})`
      );
    }
    if (cateringNotes.trim()) {
      parts.push(cateringNotes.trim());
    }
    return parts.join(' | ');
  }, [selectedPackageObj.id, includedSides, cateringNotes]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (isSelectedDateBooked) {
      setErrorMsg('That date is already booked. Please select an available date on the calendar.');
      return;
    }

    if (
      !clientName.trim() ||
      !clientEmail.trim() ||
      !clientPhone.trim() ||
      !eventDate.trim() ||
      !guestCount ||
      !specialRequests.trim()
    ) {
      setErrorMsg('Please complete all required fields marked with *.');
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
      const res = await fetch('/api/submit-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim(),
          clientPhone: clientPhone.trim(),
          eventType: eventPackageLabel,
          eventDate,
          guestCount: Number(guestCount),
          cateringTier: cateringTitle,
          cateringNotes: formattedCateringNotes,
          decorTheme: decorLabel,
          soundPackage: soundLabel,
          extrasQuantities,
          specialRequests: specialRequests.trim(),
          estimatedTotal: totals.estimatedTotal,
          depositDueNow: totals.depositDueNow,
          balanceDue: totals.balanceDue,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit booking.');
      }

      const refCode = data.bookingReference || `NJZ-${Date.now().toString().slice(-6)}`;
      const waLink = buildWhatsAppBookingMessage({
        bookingReference: refCode,
        clientName: clientName.trim(),
        clientEmail: clientEmail.trim(),
        clientPhone: clientPhone.trim(),
        eventPackageLabel,
        eventDate,
        guestCount: Number(guestCount),
        cateringTitle,
        cateringNotes: formattedCateringNotes,
        decorLabel,
        soundLabel,
        extrasQuantities,
        specialRequests: specialRequests.trim(),
        estimatedTotal: totals.estimatedTotal,
      });

      setBookingRef(refCode);
      setWhatsappUrl(waLink);
      window.open(waLink, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf6f0] px-4 py-10 text-[#2b2620]">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Specials & Notices Banner */}
        {promoNotice.active && (
          <div className="flex items-start gap-3 rounded-xl border border-[#dfb97a] bg-[#fff9ee] p-4 text-xs text-[#4a3718] shadow-xs">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#9a6b26]" />
            <div>
              <p className="font-semibold uppercase tracking-wider text-[#9a6b26]">
                {promoNotice.title}
              </p>
              <p className="mt-0.5 leading-relaxed text-[#5c4a2e]">{promoNotice.detail}</p>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9a6b26]">
            RESERVATIONS &amp; GENERAL ENQUIRIES
          </p>
          <h1 className="mt-2 font-serif text-4xl font-normal tracking-tight text-[#1f1b16]">
            Book Your Event or Request a Custom Quote
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#6c6257]">
            Choose your event style, catering, and add-ons below. Your full itemized price
            breakdown appears in the Live Quote Breakdown and on your invoice.
          </p>
        </div>

        {/* Contact Info Card */}
        <div className="rounded-xl border border-[#e7dfd3] bg-white p-5 shadow-xs">
          <div className="flex items-center gap-3 text-sm text-[#2b2620]">
            <Phone className="h-4 w-4 text-[#9a6b26]" />
            <span>Calls &amp; WhatsApp: {VENUE_DETAILS.phoneDisplay}</span>
          </div>
          <div className="mt-3 flex items-center gap-3 text-sm text-[#2b2620]">
            <Mail className="h-4 w-4 text-[#9a6b26]" />
            <span>Email: {VENUE_DETAILS.email}</span>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        {bookingRef && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-5 text-sm text-emerald-950">
            <p className="font-semibold">Booking Saved — Reference: {bookingRef}</p>
            <p className="mt-1">
              Event Subtotal: <strong>R{totals.estimatedTotal.toLocaleString()}</strong> • 50%
              Deposit: <strong>R{totals.depositDueNow.toLocaleString()}</strong> • Total Upfront
              (incl. R300 Damage Deposit):{' '}
              <strong>R{totals.totalUpfrontWithDamageDeposit.toLocaleString()}</strong>
            </p>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block rounded-lg bg-[#1c1917] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white"
              >
                Open WhatsApp Message
              </a>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Your Contact Details */}
          <section className="rounded-xl border border-[#e7dfd3] bg-white p-6 shadow-xs">
            <h2 className="border-b border-[#efe8dd] pb-3 font-serif text-2xl font-normal text-[#1f1b16]">
              1. Your Contact Details <span className="text-red-600">*</span>
            </h2>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  FULL NAME / COMPANY NAME <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g., Thabo Mokoena"
                  className="mt-1.5 w-full rounded-md border border-[#dcd2c3] bg-white px-3.5 py-2.5 text-sm text-[#2b2620] placeholder-[#a89e92] focus:border-[#9a6b26] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  EMAIL ADDRESS <span className="text-red-600">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="mt-1.5 w-full rounded-md border border-[#dcd2c3] bg-white px-3.5 py-2.5 text-sm text-[#2b2620] placeholder-[#a89e92] focus:border-[#9a6b26] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  PHONE / WHATSAPP NUMBER <span className="text-red-600">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="e.g., 073 123 4567"
                  className="mt-1.5 w-full rounded-md border border-[#dcd2c3] bg-white px-3.5 py-2.5 text-sm text-[#2b2620] placeholder-[#a89e92] focus:border-[#9a6b26] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 2. Event Type & Date */}
          <section className="rounded-xl border border-[#e7dfd3] bg-white p-6 shadow-xs">
            <h2 className="border-b border-[#efe8dd] pb-3 font-serif text-2xl font-normal text-[#1f1b16]">
              2. Event Type &amp; Date <span className="text-red-600">*</span>
            </h2>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  SELECT EVENT TYPE <span className="text-red-600">*</span>
                </label>
                <select
                  required
                  value={eventPackageLabel}
                  onChange={(e) => handlePackageChange(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#dcd2c3] bg-white px-3.5 py-2.5 text-sm text-[#2b2620] focus:border-[#9a6b26] focus:outline-none"
                >
                  {EVENT_PACKAGES.map((pkg) => (
                    <option key={pkg.id} value={pkg.label}>
                      {pkg.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Package Inclusions & Self-Build Guide */}
              <div className="rounded-lg border border-[#e7dfd3] bg-[#faf6f0] p-4 text-xs text-[#4a4238]">
                <p className="font-semibold text-[#1f1b16]">{selectedPackageObj.label}</p>
                <p className="mt-1 leading-relaxed text-[#6c6257]">
                  {selectedPackageObj.description}
                </p>
                {selectedPackageInclusions && selectedPackageInclusions.length > 0 && (
                  <ul className="mt-2.5 space-y-1">
                    {selectedPackageInclusions.map((item) => (
                      <li key={item} className="flex items-center gap-2 text-[#2b2620]">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#9a6b26]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {selectedPackageObj.id === 'corporate-team-build' && (
                  <div className="mt-3 border-t border-[#e7dfd3] pt-3">
                    <p className="font-semibold text-[#1f1b16]">
                      Choose 2 Included Sides (Wors, Chuck &amp; Pap included for 30 guests):
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {PACKAGE_INCLUDED_SIDES.map((side) => {
                        const active = includedSides.includes(side);
                        return (
                          <button
                            key={side}
                            type="button"
                            onClick={() => toggleIncludedSide(side)}
                            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                              active
                                ? 'border-[#1c1917] bg-[#1c1917] text-white'
                                : 'border-[#dcd2c3] bg-white text-[#4a4238] hover:border-[#9a6b26]'
                            }`}
                          >
                            {side}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  PREFERRED EVENT DATE <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#dcd2c3] bg-white px-3.5 py-2.5 text-sm text-[#2b2620] focus:border-[#9a6b26] focus:outline-none"
                />
                {isSelectedDateBooked && (
                  <p className="mt-1.5 text-xs font-medium text-red-700">
                    This date is already booked. Please select an available date.
                  </p>
                )}
                <div className="mt-3">
                  <AvailabilityCalendar
                    bookedSlots={bookedSlots}
                    selectedDate={eventDate.slice(0, 10)}
                    onSelectDate={setEventDate}
                    showLabels
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  ESTIMATED GUEST COUNT (MAX {VENUE_DETAILS.maxGuests} GUESTS){' '}
                  <span className="text-red-600">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={VENUE_DETAILS.maxGuests}
                  value={guestCount}
                  onChange={(e) => setGuestCount(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-md border border-[#dcd2c3] bg-white px-3.5 py-2.5 text-sm text-[#2b2620] focus:border-[#9a6b26] focus:outline-none"
                />
                <p className="mt-1 text-xs text-[#6c6257]">
                  Venue maximum is {VENUE_DETAILS.maxGuests} guests.
                </p>
              </div>
            </div>
          </section>

          {/* 3. Catering Menu Selection */}
          <section className="rounded-xl border border-[#e7dfd3] bg-white p-6 shadow-xs">
            <h2 className="border-b border-[#efe8dd] pb-3 font-serif text-2xl font-normal text-[#1f1b16]">
              3. Catering Menu Selection
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-[#6c6257]">
              Packages that include catering (such as Corporate Conference &amp; Team Building and
              Private Function) already cover their included meal. Select a Catering Tier below if
              you want dedicated event catering tiers or custom upgrades.
            </p>

            <div className="mt-4 space-y-3">
              {CATERING_OPTIONS.map((option) => {
                const isSelected = cateringTitle === option.title;
                return (
                  <label
                    key={option.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition ${
                      isSelected
                        ? 'border-[#2b2620] bg-[#fcfaf6]'
                        : 'border-[#e7dfd3] bg-white hover:border-[#cbbd9f]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="cateringOption"
                      checked={isSelected}
                      onChange={() => setCateringTitle(option.title)}
                      className="mt-1 accent-[#2563eb]"
                    />
                    <div className="text-sm">
                      <div className="font-semibold text-[#1f1b16]">{option.title}</div>
                      <p className="mt-1 text-xs leading-relaxed text-[#6c6257]">
                        {option.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                CATERING / HALAAL &amp; DIETARY NOTES
              </label>
              <input
                type="text"
                value={cateringNotes}
                onChange={(e) => setCateringNotes(e.target.value)}
                placeholder="e.g., Separate Halaal trays needed or self-catering on event date"
                className="mt-1.5 w-full rounded-md border border-[#dcd2c3] bg-white px-3.5 py-2.5 text-sm text-[#2b2620] placeholder-[#a89e92] focus:border-[#9a6b26] focus:outline-none"
              />
            </div>
          </section>

          {/* 4. Decor, Sound & Event Extras */}
          <section className="rounded-xl border border-[#e7dfd3] bg-white p-6 shadow-xs">
            <h2 className="border-b border-[#efe8dd] pb-3 font-serif text-2xl font-normal text-[#1f1b16]">
              4. Decor, Sound &amp; Event Extras
            </h2>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  DECOR THEME
                </label>
                <select
                  value={decorLabel}
                  onChange={(e) => setDecorLabel(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#dcd2c3] bg-white px-3.5 py-2.5 text-sm text-[#2b2620] focus:border-[#9a6b26] focus:outline-none"
                >
                  {DECOR_OPTIONS.map((d) => (
                    <option key={d.label} value={d.label}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  SOUND SYSTEM
                </label>
                <select
                  value={soundLabel}
                  onChange={(e) => setSoundLabel(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#dcd2c3] bg-white px-3.5 py-2.5 text-sm text-[#2b2620] focus:border-[#9a6b26] focus:outline-none"
                >
                  {SOUND_OPTIONS.map((s) => (
                    <option key={s.label} value={s.label}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  FURNITURE, JUMPING CASTLE &amp; SECURITY ADD-ONS
                </label>

                <div className="mt-3 space-y-2.5">
                  {EXTRA_ITEMS.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 rounded-lg border border-[#e7dfd3] px-4 py-3"
                    >
                      <div>
                        <div className="text-sm font-medium text-[#1f1b16]">{item.name}</div>
                        <div className="text-xs text-[#6c6257]">
                          Add-on item (priced in Live Quote Breakdown)
                        </div>
                      </div>
                      <input
                        type="number"
                        min={0}
                        value={extrasQuantities[item.id] ?? 0}
                        onChange={(e) => handleExtraQtyChange(item.id, e.target.value)}
                        className="w-24 rounded-md border border-[#dcd2c3] px-3 py-1.5 text-center text-sm text-[#2b2620] focus:border-[#9a6b26] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 5. Event Details & Enquiry Message */}
          <section className="rounded-xl border border-[#e7dfd3] bg-white p-6 shadow-xs">
            <h2 className="border-b border-[#efe8dd] pb-3 font-serif text-2xl font-normal text-[#1f1b16]">
              5. Event Details &amp; Enquiry Message <span className="text-red-600">*</span>
            </h2>

            <div className="mt-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                TELL US ABOUT YOUR EVENT SCHEDULE, QUESTIONS, OR SETUP REQUIREMENTS{' '}
                <span className="text-red-600">*</span>
              </label>
              <textarea
                required
                rows={4}
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder="Required: Share start/end times, specific questions for our team, or setup preferences..."
                className="mt-1.5 w-full rounded-md border border-[#dcd2c3] bg-white p-3.5 text-sm text-[#2b2620] placeholder-[#a89e92] focus:border-[#9a6b26] focus:outline-none"
              />
            </div>
          </section>

          {/* Single Clean Live Quote Breakdown + Contract & EFT Terms */}
          <section className="rounded-xl border border-[#e7dfd3] bg-white p-6 shadow-xs">
            <h2 className="border-b border-[#efe8dd] pb-3 font-serif text-2xl font-normal text-[#1f1b16]">
              Live Quote Breakdown
            </h2>

            <div className="mt-4 space-y-2.5 text-sm text-[#2b2620]">
              <div className="flex justify-between">
                <span className="text-[#6c6257]">{selectedPackageObj.shortName}</span>
                <span className="font-medium">R {totals.venueCost.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6c6257]">Catering ({guestCount} guests)</span>
                <span className="font-medium">R {totals.cateringCost.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6c6257]">Decor ({decorLabel})</span>
                <span className="font-medium">R {totals.decorCost.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6c6257]">Sound ({soundLabel})</span>
                <span className="font-medium">R {totals.soundCost.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6c6257]">Extras &amp; Furniture</span>
                <span className="font-medium">R {totals.extrasCost.toLocaleString()}</span>
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-[#e7dfd3] pt-4 text-sm">
              <div className="flex justify-between text-[#4a4238]">
                <span>Event &amp; Services Subtotal</span>
                <span>R {totals.estimatedTotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#4a4238]">
                <span>Refundable Damage Deposit</span>
                <span>R {totals.damageDeposit.toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-t border-[#dcd2c3] pt-2 text-base font-bold text-[#1a1a1a]">
                <span>FULL TOTAL AMOUNT (INCLUDING DAMAGE DEPOSIT)</span>
                <span className="font-serif text-2xl text-[#9a6b26]">
                  R {(totals.estimatedTotal + totals.damageDeposit).toLocaleString()}
                </span>
              </div>

              <div className="mt-3 space-y-1.5 rounded-lg bg-[#faf6f0] p-3.5 text-xs">
                <div className="flex justify-between text-[#4a4238]">
                  <span>50% Booking Deposit (Non-Refundable)</span>
                  <strong>R {totals.depositDueNow.toLocaleString()}</strong>
                </div>
                <div className="flex justify-between text-[#4a4238]">
                  <span>Refundable Damage Deposit</span>
                  <strong>R {totals.damageDeposit.toLocaleString()}</strong>
                </div>
                <div className="flex justify-between border-t border-[#e7dfd3] pt-1.5 font-bold text-[#9a6b26]">
                  <span>Total Due Upfront to Secure Date</span>
                  <span>R {totals.totalUpfrontWithDamageDeposit.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-[#6b6054]">
                  <span>Remaining 50% Balance (Due on or before event date)</span>
                  <strong>R {totals.balanceDue.toLocaleString()}</strong>
                </div>
              </div>
            </div>

            {/* EFT Banking & Contract Summary */}
            <div className="mt-5 rounded-lg border border-[#e7dfd3] bg-[#faf6f0] p-4 text-xs leading-relaxed text-[#4a4238]">
              <div>
                <p className="font-semibold text-[#1f1b16]">EFT Banking Details</p>
                <p>
                  {VENUE_DETAILS.bank.bankName} ({VENUE_DETAILS.bank.accountType}) • Holder:{' '}
                  <strong>{VENUE_DETAILS.bank.accountHolder}</strong> • Acc:{' '}
                  <strong>{VENUE_DETAILS.bank.accountNumber}</strong> • Branch:{' '}
                  <strong>{VENUE_DETAILS.bank.branchCode}</strong>
                </p>
              </div>

              <div className="mt-3 border-t border-[#e7dfd3] pt-2.5">
                <p className="font-semibold text-[#1f1b16]">Key Contract &amp; Venue Terms</p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  <li>
                    Cancellation &gt;7 days prior forfeits deposit; &lt;7 days prior incurs 30% of
                    total rental fee; venue cancellation refunds payments made.
                  </li>
                  <li>
                    Only canned or plastic beverages permitted (glass bottles prohibited unless
                    agreed); noise, decor &amp; catering rules apply.
                  </li>
                  <li>Governed by the laws of South Africa in the province of Gauteng.</li>
                </ul>
              </div>
            </div>

            <label className="mt-4 flex items-start gap-2.5 text-xs leading-relaxed text-[#4a4238]">
              <input
                type="checkbox"
                required
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 accent-[#1c1917]"
              />
              <span>
                I accept the{' '}
                <Link to="/terms" className="font-semibold underline text-[#1f1b16]">
                  Venue Booking Contract, 50/50 Payment &amp; Cancellation Terms
                </Link>
                , banking instructions, and venue rules. <span className="text-red-600">*</span>
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-md bg-[#1c1917] px-5 py-3.5 text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-[#2f2a27] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? 'Submitting Booking...' : 'SUBMIT BOOKING & SEND TO WHATSAPP'}
            </button>

            <p className="mt-3 text-center text-xs leading-relaxed text-[#6c6257]">
              Submitting saves your quote in our database, emails our events desk, and opens
              WhatsApp ({VENUE_DETAILS.phoneDisplay}) for instant confirmation.
            </p>

            <button
              type="button"
              onClick={() =>
                downloadInvoicePdf({
                  bookingReference: bookingRef || 'NJZ-DRAFT',
                  issueDate: new Date().toLocaleDateString('en-ZA'),
                  clientName: clientName.trim(),
                  clientEmail: clientEmail.trim(),
                  clientPhone: clientPhone.trim(),
                  eventPackageLabel,
                  eventDate,
                  guestCount: Number(guestCount),
                  cateringTitle,
                  decorLabel,
                  soundLabel,
                  venueCost: totals.venueCost,
                  cateringCost: totals.cateringCost,
                  decorCost: totals.decorCost,
                  soundCost: totals.soundCost,
                  extrasCost: totals.extrasCost,
                  estimatedTotal: totals.estimatedTotal,
                  depositDueNow: totals.depositDueNow,
                  damageDeposit: totals.damageDeposit,
                  totalUpfrontDue: totals.totalUpfrontWithDamageDeposit,
                  balanceDue: totals.balanceDue,
                })
              }
              className="mt-3 inline-flex items-center justify-center rounded-md border border-[#9a6b26] bg-white px-4 py-2.5 text-sm font-semibold text-[#9a6b26] hover:bg-[#faf6f0]"
            >
              Download Invoice PDF
            </button>
          </section>
        </form>
      </div>
    </div>
  );
}

export default Quote;