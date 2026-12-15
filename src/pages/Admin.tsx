import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Lock,
  Plus,
  RefreshCw,
  Megaphone,
  Check,
  Search,
  Calendar,
  Users,
  Wallet,
} from 'lucide-react';
import {
  calculateQuoteTotals,
  CATERING_OPTIONS,
  DECOR_OPTIONS,
  EVENT_PACKAGES,
  SOUND_OPTIONS,
  VENUE_DETAILS,
} from '../lib/bookingContract';
import { usePageMeta } from '../lib/usePageMeta';

type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';
type PaymentStatus = 'unpaid' | 'deposit_paid' | 'paid' | 'refunded';

interface BookingRecord {
  id: number | string;
  booking_reference: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  event_type: string;
  event_date: string;
  guest_count: number;
  catering_tier: string;
  catering_notes?: string;
  decor_theme: string;
  sound_package: string;
  special_requests?: string;
  estimated_total: number;
  deposit_due_now: number;
  balance_due: number;
  status: BookingStatus;
  payment_status: PaymentStatus;
  created_at?: string;
}

const BOOKING_STATUSES: BookingStatus[] = ['pending', 'confirmed', 'completed', 'cancelled'];
const PAYMENT_STATUSES: PaymentStatus[] = ['unpaid', 'deposit_paid', 'paid', 'refunded'];

const STORAGE_PASS_KEY = 'nojozi_admin_passcode';

export function Admin() {
  usePageMeta({
    title: 'Admin Dashboard | Nojozi Venue',
    description: 'Manage bookings, payment statuses, and specials announcements for Nojozi Venue.',
    canonicalPath: '/admin',
  });

  const [passcode, setPasscode] = useState<string>(() => {
    try {
      return sessionStorage.getItem(STORAGE_PASS_KEY) || '';
    } catch {
      return '';
    }
  });
  const [unlocked, setUnlocked] = useState<boolean>(() => Boolean(passcode));
  const [authError, setAuthError] = useState('');

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Announcements state
  const [bannerActive, setBannerActive] = useState(false);
  const [bannerTitle, setBannerTitle] = useState('Seasonal Specials & Event Notices');
  const [bannerMessage, setBannerMessage] = useState('');
  const [bannerPromoCode, setBannerPromoCode] = useState('');
  const [bannerCtaLabel, setBannerCtaLabel] = useState('Build Your Quote');
  const [bannerCtaLink, setBannerCtaLink] = useState('/quote');
  const [savingBanner, setSavingBanner] = useState(false);

  // Offline / Manual booking form state
  const [showNewBooking, setShowNewBooking] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newEventType, setNewEventType] = useState(EVENT_PACKAGES[0].label);
  const [newEventDate, setNewEventDate] = useState('');
  const [newGuestCount, setNewGuestCount] = useState<number>(30);
  const [newCateringTier, setNewCateringTier] = useState(CATERING_OPTIONS[0].title);
  const [newCateringNotes, setNewCateringNotes] = useState('');
  const [newDecorTheme, setNewDecorTheme] = useState(DECOR_OPTIONS[0].label);
  const [newSoundPackage, setNewSoundPackage] = useState(SOUND_OPTIONS[0].label);
  const [newSpecialRequests, setNewSpecialRequests] = useState('Logged via Admin Dashboard');
  const [newStatus, setNewStatus] = useState<BookingStatus>('confirmed');
  const [newPaymentStatus, setNewPaymentStatus] = useState<PaymentStatus>('deposit_paid');
  const [creatingBooking, setCreatingBooking] = useState(false);

  const authHeaders = useMemo(() => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (passcode.trim()) {
      headers['x-admin-password'] = passcode.trim();
    }
    return headers;
  }, [passcode]);

  const loadBookings = useCallback(async () => {
    setLoadingBookings(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin-bookings', {
        method: 'GET',
        headers: authHeaders,
      });
      if (res.status === 401) {
        setUnlocked(false);
        setAuthError('Invalid admin passcode. Please try again.');
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load bookings.');
      }
      const list = Array.isArray(data.bookings) ? data.bookings : Array.isArray(data) ? data : [];
      setBookings(list);
      setUnlocked(true);
      setAuthError('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error loading bookings.');
    } finally {
      setLoadingBookings(false);
    }
  }, [authHeaders]);

  const loadAnnouncement = useCallback(async () => {
    try {
      const res = await fetch('/api/announcements');
      if (!res.ok) return;
      const data = await res.json();
      if (data?.announcement) {
        setBannerActive(Boolean(data.announcement.active));
        setBannerTitle(data.announcement.title || 'Seasonal Specials & Event Notices');
        setBannerMessage(data.announcement.message || '');
        setBannerPromoCode(data.announcement.promoCode || '');
        setBannerCtaLabel(data.announcement.ctaLabel || 'Build Your Quote');
        setBannerCtaLink(data.announcement.ctaLink || '/quote');
      }
    } catch {
      // Ignore if offline
    }
  }, []);

  useEffect(() => {
    loadAnnouncement();
    if (unlocked) {
      loadBookings();
    }
  }, [unlocked, loadBookings, loadAnnouncement]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      sessionStorage.setItem(STORAGE_PASS_KEY, passcode.trim());
    } catch {
      // Ignore storage errors
    }
    setUnlocked(true);
    loadBookings();
  };

  const handleUpdateBooking = async (
    booking: BookingRecord,
    patch: Partial<Pick<BookingRecord, 'status' | 'payment_status'>>
  ) => {
    setFeedbackMsg('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin-bookings', {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({
          id: booking.id,
          booking_reference: booking.booking_reference,
          ...patch,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not update booking.');
      }
      setBookings((prev) =>
        prev.map((item) =>
          item.booking_reference === booking.booking_reference ? { ...item, ...patch } : item
        )
      );
      setFeedbackMsg(`Updated ${booking.booking_reference}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Update failed.');
    }
  };

  const newBookingTotals = useMemo(
    () =>
      calculateQuoteTotals({
        eventPackageLabel: newEventType,
        guestCount: newGuestCount,
        cateringTitle: newCateringTier,
        decorLabel: newDecorTheme,
        soundLabel: newSoundPackage,
        extrasQuantities: {},
      }),
    [newEventType, newGuestCount, newCateringTier, newDecorTheme, newSoundPackage]
  );

  const handleCreateOfflineBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackMsg('');
    setErrorMsg('');

    if (Number(newGuestCount) > VENUE_DETAILS.maxGuests) {
      setErrorMsg(`Guest count cannot exceed ${VENUE_DETAILS.maxGuests}.`);
      return;
    }

    setCreatingBooking(true);
    try {
      const res = await fetch('/api/admin-bookings', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          clientName: newClientName.trim(),
          clientEmail: newClientEmail.trim(),
          clientPhone: newClientPhone.trim(),
          eventType: newEventType,
          eventDate: newEventDate,
          guestCount: newBookingTotals.safeGuests,
          cateringTier: newCateringTier,
          cateringNotes: newCateringNotes.trim(),
          decorTheme: newDecorTheme,
          soundPackage: newSoundPackage,
          specialRequests: newSpecialRequests.trim() || 'Offline / Walk-in booking',
          estimatedTotal: newBookingTotals.estimatedTotal,
          depositDueNow: newBookingTotals.depositDueNow,
          balanceDue: newBookingTotals.balanceDue,
          status: newStatus,
          paymentStatus: newPaymentStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create offline booking.');
      }

      setFeedbackMsg(`Created offline booking ${data.booking_reference || ''}.`);
      setShowNewBooking(false);
      setNewClientName('');
      setNewClientEmail('');
      setNewClientPhone('');
      setNewEventDate('');
      setNewCateringNotes('');
      await loadBookings();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error creating offline booking.');
    } finally {
      setCreatingBooking(false);
    }
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBanner(true);
    setFeedbackMsg('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/announcements', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          active: bannerActive,
          title: bannerTitle.trim(),
          message: bannerMessage.trim(),
          promoCode: bannerPromoCode.trim(),
          ctaLabel: bannerCtaLabel.trim() || 'Build Your Quote',
          ctaLink: bannerCtaLink.trim() || '/quote',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not save announcement.');
      }
      setFeedbackMsg('Specials & Announcements banner updated.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error saving announcement.');
    } finally {
      setSavingBanner(false);
    }
  };

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      const matchesStatus = statusFilter === 'all' || b.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        String(b.booking_reference || '').toLowerCase().includes(q) ||
        String(b.client_name || '').toLowerCase().includes(q) ||
        String(b.client_phone || '').toLowerCase().includes(q) ||
        String(b.event_type || '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [bookings, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const totalPipeline = bookings
      .filter((b) => b.status !== 'cancelled')
      .reduce((sum, b) => sum + Number(b.estimated_total || 0), 0);
    const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;
    const pendingCount = bookings.filter((b) => b.status === 'pending').length;
    return { totalPipeline, confirmedCount, pendingCount, totalCount: bookings.length };
  }, [bookings]);

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#faf6f0] px-4 py-16 text-[#2b2620]">
        <div className="mx-auto max-w-md rounded-xl border border-[#e7dfd3] bg-white p-8 shadow-xs">
          <div className="flex items-center gap-2.5 text-[#9a6b26]">
            <Lock className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-widest">
              Venue Operations
            </span>
          </div>
          <h1 className="mt-2 font-serif text-3xl text-[#1f1b16]">Admin Sign In</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#6c6257]">
            Enter your admin passcode to manage bookings, payment statuses, and specials notices.
          </p>

          {authError && (
            <div className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800">
              {authError}
            </div>
          )}

          <form onSubmit={handleUnlock} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                ADMIN PASSCODE
              </label>
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter passcode"
                className="mt-1.5 w-full rounded-md border border-[#dcd2c3] px-3.5 py-2.5 text-sm focus:border-[#9a6b26] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-md bg-[#1c1917] px-4 py-3 text-xs font-semibold uppercase tracking-widest text-white hover:bg-[#2f2a27]"
            >
              Unlock Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf6f0] px-4 py-8 text-[#2b2620]">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9a6b26]">
              NOJOZI VENUE • OPERATIONS
            </p>
            <h1 className="mt-1 font-serif text-3xl text-[#1f1b16]">Bookings &amp; Specials Admin</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadBookings}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#dcd2c3] bg-white px-3.5 py-2 text-xs font-semibold text-[#2b2620] hover:bg-[#f5efe6]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingBookings ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setShowNewBooking((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1c1917] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#2f2a27]"
            >
              <Plus className="h-3.5 w-3.5" />
              {showNewBooking ? 'Close Offline Form' : 'New Offline Booking'}
            </button>
          </div>
        </div>

        {feedbackMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
            <Check className="h-4 w-4 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {errorMsg}
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#e7dfd3] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs text-[#6c6257]">
              <span>Total Bookings</span>
              <Calendar className="h-4 w-4 text-[#9a6b26]" />
            </div>
            <p className="mt-2 font-serif text-2xl font-semibold text-[#1f1b16]">
              {stats.totalCount}
            </p>
          </div>

          <div className="rounded-xl border border-[#e7dfd3] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs text-[#6c6257]">
              <span>Pending Review</span>
              <Users className="h-4 w-4 text-[#9a6b26]" />
            </div>
            <p className="mt-2 font-serif text-2xl font-semibold text-[#1f1b16]">
              {stats.pendingCount}
            </p>
          </div>

          <div className="rounded-xl border border-[#e7dfd3] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs text-[#6c6257]">
              <span>Confirmed Events</span>
              <Check className="h-4 w-4 text-emerald-700" />
            </div>
            <p className="mt-2 font-serif text-2xl font-semibold text-[#1f1b16]">
              {stats.confirmedCount}
            </p>
          </div>

          <div className="rounded-xl border border-[#e7dfd3] bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs text-[#6c6257]">
              <span>Active Event Subtotal</span>
              <Wallet className="h-4 w-4 text-[#9a6b26]" />
            </div>
            <p className="mt-2 font-serif text-2xl font-semibold text-[#9a6b26]">
              R {stats.totalPipeline.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Specials & Announcements Manager */}
        <section className="rounded-xl border border-[#e7dfd3] bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 border-b border-[#efe8dd] pb-3">
            <Megaphone className="h-4 w-4 text-[#9a6b26]" />
            <h2 className="font-serif text-xl text-[#1f1b16]">
              Specials, Discounts &amp; Announcements Banner
            </h2>
          </div>

          <form onSubmit={handleSaveAnnouncement} className="mt-4 space-y-4">
            <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#1f1b16]">
              <input
                type="checkbox"
                checked={bannerActive}
                onChange={(e) => setBannerActive(e.target.checked)}
                className="h-4 w-4 accent-[#9a6b26]"
              />
              <span>Show announcement banner publicly on the website</span>
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  NOTICE HEADING
                </label>
                <input
                  type="text"
                  value={bannerTitle}
                  onChange={(e) => setBannerTitle(e.target.value)}
                  placeholder="e.g., Weekend Braai Special"
                  className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3.5 py-2 text-sm focus:border-[#9a6b26] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  PROMO CODE (OPTIONAL)
                </label>
                <input
                  type="text"
                  value={bannerPromoCode}
                  onChange={(e) => setBannerPromoCode(e.target.value)}
                  placeholder="e.g., NOJOZI10"
                  className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3.5 py-2 text-sm focus:border-[#9a6b26] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                ANNOUNCEMENT / DISCOUNT DETAILS
              </label>
              <input
                type="text"
                value={bannerMessage}
                onChange={(e) => setBannerMessage(e.target.value)}
                placeholder="e.g., Book a Private Function or Corporate Team Build this month for seasonal savings."
                className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3.5 py-2 text-sm focus:border-[#9a6b26] focus:outline-none"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  BUTTON TEXT
                </label>
                <input
                  type="text"
                  value={bannerCtaLabel}
                  onChange={(e) => setBannerCtaLabel(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3.5 py-2 text-sm focus:border-[#9a6b26] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  BUTTON LINK
                </label>
                <input
                  type="text"
                  value={bannerCtaLink}
                  onChange={(e) => setBannerCtaLink(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3.5 py-2 text-sm focus:border-[#9a6b26] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingBanner}
              className="rounded-md bg-[#9a6b26] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#82581d] disabled:opacity-50"
            >
              {savingBanner ? 'Saving Banner...' : 'Save Announcement'}
            </button>
          </form>
        </section>

        {/* Offline Booking Form */}
        {showNewBooking && (
          <section className="rounded-xl border border-[#e7dfd3] bg-white p-6 shadow-xs">
            <h2 className="border-b border-[#efe8dd] pb-3 font-serif text-xl text-[#1f1b16]">
              Log Offline / Walk-In Booking (Max {VENUE_DETAILS.maxGuests} Guests)
            </h2>

            <form onSubmit={handleCreateOfflineBooking} className="mt-4 space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                    CLIENT NAME *
                  </label>
                  <input
                    type="text"
                    required
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                    EMAIL *
                  </label>
                  <input
                    type="email"
                    required
                    value={newClientEmail}
                    onChange={(e) => setNewClientEmail(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                    PHONE *
                  </label>
                  <input
                    type="tel"
                    required
                    value={newClientPhone}
                    onChange={(e) => setNewClientPhone(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                    EVENT TYPE *
                  </label>
                  <select
                    value={newEventType}
                    onChange={(e) => setNewEventType(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] bg-white px-3 py-2 text-sm"
                  >
                    {EVENT_PACKAGES.map((pkg) => (
                      <option key={pkg.id} value={pkg.label}>
                        {pkg.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                    EVENT DATE *
                  </label>
                  <input
                    type="date"
                    required
                    value={newEventDate}
                    onChange={(e) => setNewEventDate(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                    GUESTS (MAX {VENUE_DETAILS.maxGuests}) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={VENUE_DETAILS.maxGuests}
                    value={newGuestCount}
                    onChange={(e) => setNewGuestCount(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                    CATERING TIER
                  </label>
                  <select
                    value={newCateringTier}
                    onChange={(e) => setNewCateringTier(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] bg-white px-3 py-2 text-sm"
                  >
                    {CATERING_OPTIONS.map((c) => (
                      <option key={c.id} value={c.title}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                    DECOR THEME
                  </label>
                  <select
                    value={newDecorTheme}
                    onChange={(e) => setNewDecorTheme(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] bg-white px-3 py-2 text-sm"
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
                    value={newSoundPackage}
                    onChange={(e) => setNewSoundPackage(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] bg-white px-3 py-2 text-sm"
                  >
                    {SOUND_OPTIONS.map((s) => (
                      <option key={s.label} value={s.label}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                    BOOKING STATUS
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as BookingStatus)}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] bg-white px-3 py-2 text-sm"
                  >
                    {BOOKING_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                    PAYMENT STATUS
                  </label>
                  <select
                    value={newPaymentStatus}
                    onChange={(e) => setNewPaymentStatus(e.target.value as PaymentStatus)}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] bg-white px-3 py-2 text-sm"
                  >
                    {PAYMENT_STATUSES.map((ps) => (
                      <option key={ps} value={ps}>
                        {ps}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                    CATERING / MEAL NOTES
                  </label>
                  <input
                    type="text"
                    value={newCateringNotes}
                    onChange={(e) => setNewCateringNotes(e.target.value)}
                    placeholder="e.g., Wors, chuck, pap + potato salad & chakalaka"
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                  NOTES
                </label>
                <input
                  type="text"
                  value={newSpecialRequests}
                  onChange={(e) => setNewSpecialRequests(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-[#faf6f0] p-3.5 text-xs">
                <div>
                  <span>Calculated Subtotal: </span>
                  <strong>R {newBookingTotals.estimatedTotal.toLocaleString()}</strong>
                  <span className="mx-2">•</span>
                  <span>50% Deposit: </span>
                  <strong>R {newBookingTotals.depositDueNow.toLocaleString()}</strong>
                  <span className="mx-2">•</span>
                  <span>+ R{newBookingTotals.damageDeposit} Refundable Damage Deposit</span>
                </div>
                <button
                  type="submit"
                  disabled={creatingBooking}
                  className="rounded-md bg-[#1c1917] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#2f2a27] disabled:opacity-50"
                >
                  {creatingBooking ? 'Saving...' : 'Save Offline Booking'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Bookings Filter & Table */}
        <section className="rounded-xl border border-[#e7dfd3] bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#efe8dd] pb-4">
            <h2 className="font-serif text-xl text-[#1f1b16]">Bookings ({filteredBookings.length})</h2>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#8c8072]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ref, name, phone..."
                  className="rounded-md border border-[#dcd2c3] py-1.5 pl-8 pr-3 text-xs focus:border-[#9a6b26] focus:outline-none"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-md border border-[#dcd2c3] bg-white px-3 py-1.5 text-xs font-medium"
              >
                <option value="all">All Statuses</option>
                {BOOKING_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e7dfd3] text-[11px] uppercase tracking-wider text-[#6c6257]">
                  <th className="py-3 pr-4">Ref &amp; Date</th>
                  <th className="py-3 pr-4">Client</th>
                  <th className="py-3 pr-4">Event &amp; Guests</th>
                  <th className="py-3 pr-4">Subtotal / Deposit</th>
                  <th className="py-3 pr-4">Booking Status</th>
                  <th className="py-3">Payment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0eae0]">
                {filteredBookings.map((b) => (
                  <tr key={String(b.booking_reference)} className="align-top">
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-[#1f1b16]">{b.booking_reference}</div>
                      <div className="text-[#6c6257]">{String(b.event_date || '').slice(0, 10)}</div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="font-medium text-[#1f1b16]">{b.client_name}</div>
                      <div className="text-[#6c6257]">{b.client_phone}</div>
                      <div className="text-[#6c6257]">{b.client_email}</div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="font-medium text-[#1f1b16]">{b.event_type}</div>
                      <div className="text-[#6c6257]">{b.guest_count} guests</div>
                      {b.catering_tier && (
                        <div className="text-[11px] text-[#7c7062]">{b.catering_tier}</div>
                      )}
                      {b.catering_notes && (
                        <div className="text-[11px] italic text-[#9a6b26]">{b.catering_notes}</div>
                      )}
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-[#1f1b16]">
                        R {Number(b.estimated_total || 0).toLocaleString()}
                      </div>
                      <div className="text-[#6c6257]">
                        50% Dep: R {Number(b.deposit_due_now || 0).toLocaleString()}
                      </div>
                      <div className="text-[#6c6257]">
                        Bal: R {Number(b.balance_due || 0).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <select
                        value={b.status}
                        onChange={(e) =>
                          handleUpdateBooking(b, { status: e.target.value as BookingStatus })
                        }
                        className="rounded border border-[#dcd2c3] bg-white px-2.5 py-1.5 text-xs capitalize"
                      >
                        {BOOKING_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5">
                      <select
                        value={b.payment_status}
                        onChange={(e) =>
                          handleUpdateBooking(b, {
                            payment_status: e.target.value as PaymentStatus,
                          })
                        }
                        className="rounded border border-[#dcd2c3] bg-white px-2.5 py-1.5 text-xs"
                      >
                        {PAYMENT_STATUSES.map((ps) => (
                          <option key={ps} value={ps}>
                            {ps}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}

                {!loadingBookings && filteredBookings.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-[#6c6257]">
                      No bookings match your current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Admin;