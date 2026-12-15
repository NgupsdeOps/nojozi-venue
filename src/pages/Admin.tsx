import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  History,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { VENUE_DETAILS } from '../lib/bookingContract';

export interface AdminBooking {
  id: number | string;
  bookingReference: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  eventDate: string; // YYYY-MM-DD
  eventType: string;
  guestCount: number;
  cateringTier?: string;
  cateringNotes?: string;
  decorTheme?: string;
  soundPackage?: string;
  estimatedTotal: number;
  depositDueNow?: number;
  balanceDue?: number;
  status: string; // pending | confirmed | cancelled | completed
  paymentStatus: string; // unpaid | deposit_paid | paid
  specialRequests?: string;
}

const ADMIN_PASSCODE =
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_ADMIN_PASSCODE) ||
  'nojozi2026';

function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayStr(): string {
  return toLocalDateStr(new Date());
}

function formatRand(amount: number): string {
  return `R ${Math.max(0, Number(amount) || 0).toLocaleString()}`;
}

function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return 'TBD';
  const parts = dateStr.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-ZA', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function Admin() {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('nojozi_admin_auth') === '1';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusNotice, setStatusNotice] = useState('');

  // Time horizon & filters
  const [timeTab, setTimeTab] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Calendar state
  const now = new Date();
  const [calYear, setCalYear] = useState<number>(now.getFullYear());
  const [calMonth, setCalMonth] = useState<number>(now.getMonth()); // 0-11
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Offline booking modal / drawer state
  const [showOfflineForm, setShowOfflineForm] = useState(false);
  const [offlineForm, setOfflineForm] = useState({
    clientName: '',
    clientPhone: '',
    clientEmail: '',
    eventDate: getTodayStr(),
    eventType: 'Private Function [Offline Contact]',
    guestCount: 30,
    estimatedTotal: 4500,
    status: 'confirmed',
    paymentStatus: 'deposit_paid',
    specialRequests: '',
  });
  const [savingOffline, setSavingOffline] = useState(false);

  // Optional announcement quick toggle
  const [promoText, setPromoText] = useState('');
  const [promoActive, setPromoActive] = useState(false);
  const [savingPromo, setSavingPromo] = useState(false);

  const todayStr = useMemo(() => getTodayStr(), []);

  const fetchBookings = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin-bookings', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to load bookings.');
      }
      const list = Array.isArray(data?.bookings) ? data.bookings : Array.isArray(data?.data) ? data.data : [];
      setBookings(list);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not load bookings from TiDB Cloud.');
    } finally {
      setLoading(false);
    }
  };

  const fetchAnnouncement = async () => {
    try {
      const res = await fetch('/api/announcements', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const item = data?.announcement || (Array.isArray(data?.announcements) ? data.announcements[0] : null);
      if (item) {
        setPromoText(String(item.message || item.text || item.title || ''));
        setPromoActive(Boolean(item.is_active ?? item.active ?? false));
      }
    } catch {
      // ignore if announcements endpoint isn't configured yet
    }
  };

  useEffect(() => {
    if (unlocked) {
      fetchBookings();
      fetchAnnouncement();
    }
  }, [unlocked]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === ADMIN_PASSCODE) {
      setUnlocked(true);
      setPinError('');
      try {
        sessionStorage.setItem('nojozi_admin_auth', '1');
      } catch {
        // ignore
      }
    } else {
      setPinError('Incorrect admin passcode.');
    }
  };

  // Group bookings by YYYY-MM-DD for calendar cells
  const bookingsByDate = useMemo(() => {
    const map: Record<string, AdminBooking[]> = {};
    for (const b of bookings) {
      const key = String(b.eventDate || '').slice(0, 10);
      if (!key) continue;
      if (!map[key]) map[key] = [];
      map[key].push(b);
    }
    return map;
  }, [bookings]);

  // Split upcoming vs past events
  const { upcomingBookings, pastBookings } = useMemo(() => {
    const upcoming: AdminBooking[] = [];
    const past: AdminBooking[] = [];
    for (const b of bookings) {
      const d = String(b.eventDate || '').slice(0, 10);
      if (!d || d >= todayStr) {
        upcoming.push(b);
      } else {
        past.push(b);
      }
    }
    // Sort upcoming soonest first, past most recent first
    upcoming.sort((a, b) => String(a.eventDate).localeCompare(String(b.eventDate)));
    past.sort((a, b) => String(b.eventDate).localeCompare(String(a.eventDate)));
    return { upcomingBookings: upcoming, pastBookings: past };
  }, [bookings, todayStr]);

  const filteredBookings = useMemo(() => {
    const source =
      timeTab === 'upcoming'
        ? upcomingBookings
        : timeTab === 'past'
          ? pastBookings
          : bookings;

    return source.filter((b) => {
      const bDate = String(b.eventDate || '').slice(0, 10);
      if (selectedDate && bDate !== selectedDate) return false;
      if (statusFilter !== 'all' && String(b.status || '').toLowerCase() !== statusFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${b.bookingReference} ${b.clientName} ${b.clientPhone} ${b.clientEmail} ${b.eventType} ${b.eventDate}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [timeTab, upcomingBookings, pastBookings, bookings, selectedDate, statusFilter, searchQuery]);

  // Summary KPIs
  const summaryStats = useMemo(() => {
    const activeUpcoming = upcomingBookings.filter(
      (b) => String(b.status || '').toLowerCase() !== 'cancelled'
    );
    const totalPipelineValue = activeUpcoming.reduce(
      (sum, b) => sum + (Number(b.estimatedTotal) || 0),
      0
    );
    const totalGuestsUpcoming = activeUpcoming.reduce(
      (sum, b) => sum + (Number(b.guestCount) || 0),
      0
    );
    return {
      upcomingCount: upcomingBookings.length,
      pastCount: pastBookings.length,
      totalPipelineValue,
      totalGuestsUpcoming,
    };
  }, [upcomingBookings, pastBookings]);

  const handleUpdateBooking = async (
    booking: AdminBooking,
    patch: { status?: string; paymentStatus?: string }
  ) => {
    setStatusNotice('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin-bookings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: booking.id,
          bookingReference: booking.bookingReference,
          ...patch,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Update failed.');

      setBookings((prev) =>
        prev.map((item) =>
          item.id === booking.id || item.bookingReference === booking.bookingReference
            ? {
                ...item,
                status: patch.status ?? item.status,
                paymentStatus: patch.paymentStatus ?? item.paymentStatus,
              }
            : item
        )
      );
      setStatusNotice(`Updated ${booking.bookingReference}.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update booking.');
    }
  };

  const handleCreateOfflineBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOffline(true);
    setErrorMsg('');
    setStatusNotice('');
    try {
      const res = await fetch('/api/admin-bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...offlineForm,
          guestCount: Math.max(1, Math.min(VENUE_DETAILS.maxGuests, Number(offlineForm.guestCount) || 1)),
          estimatedTotal: Math.max(0, Number(offlineForm.estimatedTotal) || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not save offline booking.');

      setShowOfflineForm(false);
      setOfflineForm({
        clientName: '',
        clientPhone: '',
        clientEmail: '',
        eventDate: getTodayStr(),
        eventType: 'Private Function [Offline Contact]',
        guestCount: 30,
        estimatedTotal: 4500,
        status: 'confirmed',
        paymentStatus: 'deposit_paid',
        specialRequests: '',
      });
      setStatusNotice(`Saved offline booking ${data.bookingReference || ''}.`);
      await fetchBookings();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error creating offline booking.');
    } finally {
      setSavingOffline(false);
    }
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPromo(true);
    setErrorMsg('');
    setStatusNotice('');
    try {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: promoText.trim(),
          text: promoText.trim(),
          is_active: promoActive,
          active: promoActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to save announcement.');
      setStatusNotice(promoActive ? 'Announcement banner activated.' : 'Announcement banner hidden.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not update announcement.');
    } finally {
      setSavingPromo(false);
    }
  };

  // Calendar grid computation
  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(calYear, calMonth, 1);
    const startWeekday = firstDayOfMonth.getDay(); // 0 (Sun) - 6 (Sat)
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

    const cells: Array<{
      day: number | null;
      dateStr: string | null;
      items: AdminBooking[];
      isPast: boolean;
      isToday: boolean;
    }> = [];

    for (let i = 0; i < startWeekday; i++) {
      cells.push({ day: null, dateStr: null, items: [], isPast: false, isToday: false });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const items = bookingsByDate[dateStr] || [];
      cells.push({
        day: d,
        dateStr,
        items,
        isPast: dateStr < todayStr,
        isToday: dateStr === todayStr,
      });
    }

    return cells;
  }, [calYear, calMonth, bookingsByDate, todayStr]);

  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString('en-ZA', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
  };

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#FAF6F0] px-4 py-16 text-[#2B2620]">
        <div className="mx-auto max-w-md rounded-2xl border border-[#E8DCCB] bg-white p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6B26]">
            {VENUE_DETAILS.name}
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold">Admin Dashboard</h1>
          <p className="mt-2 text-sm text-[#6E6254]">
            Enter the admin passcode to manage bookings, view the event calendar, and toggle announcements.
          </p>

          <form onSubmit={handleUnlock} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5C5144]">
                Passcode
              </label>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter admin passcode"
                className="mt-1.5 w-full rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] px-4 py-2.5 text-sm outline-none focus:border-[#9A6B26]"
                required
              />
            </div>
            {pinError && <p className="text-sm text-red-600">{pinError}</p>}
            <button
              type="submit"
              className="w-full rounded-xl bg-[#9A6B26] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#82591D]"
            >
              Unlock Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] px-4 py-8 text-[#2B2620] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E8DCCB] bg-white p-6 shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6B26]">
              {VENUE_DETAILS.companyName} • Max {VENUE_DETAILS.maxGuests} Guests
            </p>
            <h1 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">
              Bookings &amp; Event Schedule
            </h1>
            <p className="mt-1 text-sm text-[#6E6254]">
              Today is <strong className="text-[#2B2620]">{formatDisplayDate(todayStr)}</strong>. Events before today automatically group under Past Events.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowOfflineForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#9A6B26] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#82591D]"
            >
              <Plus className="h-4 w-4" />
              Log Offline Booking
            </button>
            <button
              type="button"
              onClick={fetchBookings}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] px-4 py-2.5 text-sm font-semibold text-[#2B2620] transition hover:bg-[#F2EAE0]"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}
        {statusNotice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {statusNotice}
          </div>
        )}

        {/* Offline Booking Form */}
        {showOfflineForm && (
          <form
            onSubmit={handleCreateOfflineBooking}
            className="grid grid-cols-1 gap-4 rounded-2xl border border-[#E8DCCB] bg-white p-6 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-between border-b border-[#EFE6D8] pb-3">
              <h2 className="font-serif text-lg font-bold">Add Walk-In / WhatsApp Booking</h2>
              <button
                type="button"
                onClick={() => setShowOfflineForm(false)}
                className="text-xs font-semibold text-[#6E6254] hover:text-[#2B2620]"
              >
                Close
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C5144]">Client Name *</label>
              <input
                type="text"
                required
                value={offlineForm.clientName}
                onChange={(e) => setOfflineForm({ ...offlineForm, clientName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C5144]">Phone / WhatsApp</label>
              <input
                type="text"
                value={offlineForm.clientPhone}
                onChange={(e) => setOfflineForm({ ...offlineForm, clientPhone: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C5144]">Event Date *</label>
              <input
                type="date"
                required
                value={offlineForm.eventDate}
                onChange={(e) => setOfflineForm({ ...offlineForm, eventDate: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C5144]">
                Guests (Max {VENUE_DETAILS.maxGuests})
              </label>
              <input
                type="number"
                min={1}
                max={VENUE_DETAILS.maxGuests}
                value={offlineForm.guestCount}
                onChange={(e) =>
                  setOfflineForm({
                    ...offlineForm,
                    guestCount: Math.min(VENUE_DETAILS.maxGuests, Math.max(1, Number(e.target.value) || 1)),
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C5144]">Event Package / Type</label>
              <input
                type="text"
                value={offlineForm.eventType}
                onChange={(e) => setOfflineForm({ ...offlineForm, eventType: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C5144]">Estimated Total (R)</label>
              <input
                type="number"
                min={0}
                value={offlineForm.estimatedTotal}
                onChange={(e) =>
                  setOfflineForm({ ...offlineForm, estimatedTotal: Math.max(0, Number(e.target.value) || 0) })
                }
                className="mt-1 w-full rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C5144]">Booking Status</label>
              <select
                value={offlineForm.status}
                onChange={(e) => setOfflineForm({ ...offlineForm, status: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] px-3 py-2 text-sm"
              >
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C5144]">Payment Status</label>
              <select
                value={offlineForm.paymentStatus}
                onChange={(e) => setOfflineForm({ ...offlineForm, paymentStatus: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] px-3 py-2 text-sm"
              >
                <option value="unpaid">Unpaid</option>
                <option value="deposit_paid">50% Deposit Paid</option>
                <option value="paid">Paid in Full</option>
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-semibold text-[#5C5144]">Notes</label>
              <input
                type="text"
                value={offlineForm.specialRequests}
                onChange={(e) => setOfflineForm({ ...offlineForm, specialRequests: e.target.value })}
                placeholder="Braai sides, decor notes, or payment reference..."
                className="mt-1 w-full rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={savingOffline}
                className="w-full rounded-xl bg-[#2B2620] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-60"
              >
                {savingOffline ? 'Saving...' : 'Save Booking'}
              </button>
            </div>
          </form>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E8DCCB] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#6E6254]">
              <span>Upcoming Events</span>
              <CalendarIcon className="h-4 w-4 text-[#9A6B26]" />
            </div>
            <p className="mt-2 font-serif text-3xl font-bold">{summaryStats.upcomingCount}</p>
            <p className="mt-1 text-xs text-[#6E6254]">From today onward</p>
          </div>

          <div className="rounded-2xl border border-[#E8DCCB] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#6E6254]">
              <span>Past Events</span>
              <History className="h-4 w-4 text-[#6E6254]" />
            </div>
            <p className="mt-2 font-serif text-3xl font-bold">{summaryStats.pastCount}</p>
            <p className="mt-1 text-xs text-[#6E6254]">Completed / prior dates</p>
          </div>

          <div className="rounded-2xl border border-[#E8DCCB] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#6E6254]">
              <span>Upcoming Guests</span>
              <Users className="h-4 w-4 text-[#9A6B26]" />
            </div>
            <p className="mt-2 font-serif text-3xl font-bold">{summaryStats.totalGuestsUpcoming}</p>
            <p className="mt-1 text-xs text-[#6E6254]">Active upcoming bookings</p>
          </div>

          <div className="rounded-2xl border border-[#E8DCCB] bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#6E6254]">
              <span>Upcoming Pipeline</span>
              <Wallet className="h-4 w-4 text-[#9A6B26]" />
            </div>
            <p className="mt-2 font-serif text-3xl font-bold">
              {formatRand(summaryStats.totalPipelineValue)}
            </p>
            <p className="mt-1 text-xs text-[#6E6254]">Excl. R{VENUE_DETAILS.damageDeposit} damage deposit</p>
          </div>
        </div>

        {/* Calendar + Announcement Strip */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Interactive Event Calendar */}
          <div className="rounded-2xl border border-[#E8DCCB] bg-white p-6 shadow-sm lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-5 w-5 text-[#9A6B26]" />
                <h2 className="font-serif text-xl font-bold">{monthLabel}</h2>
              </div>

              <div className="flex items-center gap-2">
                {selectedDate && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(null)}
                    className="rounded-lg bg-[#F5EFE6] px-3 py-1.5 text-xs font-semibold text-[#9A6B26] hover:bg-[#EADEC9]"
                  >
                    Clear Date ({selectedDate})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="rounded-lg border border-[#D8CBB8] p-1.5 hover:bg-[#FAF6F0]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const t = new Date();
                    setCalYear(t.getFullYear());
                    setCalMonth(t.getMonth());
                  }}
                  className="rounded-lg border border-[#D8CBB8] px-2.5 py-1 text-xs font-semibold hover:bg-[#FAF6F0]"
                >
                  This Month
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="rounded-lg border border-[#D8CBB8] p-1.5 hover:bg-[#FAF6F0]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-[#6E6254]">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (!cell.day || !cell.dateStr) {
                  return <div key={`empty-${idx}`} className="h-16 rounded-xl bg-transparent" />;
                }

                const isSelected = selectedDate === cell.dateStr;
                const hasEvents = cell.items.length > 0;
                const hasConfirmed = cell.items.some(
                  (b) => String(b.status || '').toLowerCase() === 'confirmed'
                );

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => {
                      const nextSelected = isSelected ? null : cell.dateStr;
                      setSelectedDate(nextSelected);
                      if (nextSelected) {
                        setTimeTab(nextSelected < todayStr ? 'past' : 'upcoming');
                      }
                    }}
                    className={`flex h-16 flex-col justify-between rounded-xl border p-1.5 text-left transition ${
                      isSelected
                        ? 'border-[#9A6B26] bg-[#9A6B26]/10 ring-2 ring-[#9A6B26]/30'
                        : cell.isToday
                          ? 'border-[#9A6B26] bg-[#FAF6F0]'
                          : hasEvents
                            ? hasConfirmed
                              ? 'border-amber-300 bg-amber-50/80 hover:bg-amber-100/70'
                              : 'border-sky-200 bg-sky-50/60 hover:bg-sky-100/60'
                            : cell.isPast
                              ? 'border-[#EFE8DC] bg-[#FAF8F5] text-[#9A8F82] hover:bg-[#F3EEE6]'
                              : 'border-[#EAE0D2] bg-white hover:bg-[#FAF6F0]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-bold ${
                          cell.isToday ? 'text-[#9A6B26]' : ''
                        }`}
                      >
                        {cell.day}
                      </span>
                      {cell.isToday && (
                        <span className="rounded bg-[#9A6B26] px-1 py-0.5 text-[9px] font-bold text-white">
                          TODAY
                        </span>
                      )}
                    </div>

                    {hasEvents ? (
                      <div className="space-y-0.5 overflow-hidden">
                        <span
                          className={`block truncate rounded px-1 py-0.5 text-[10px] font-semibold ${
                            hasConfirmed
                              ? 'bg-[#9A6B26] text-white'
                              : 'bg-sky-700 text-white'
                          }`}
                        >
                          {cell.items.length === 1
                            ? cell.items[0].clientName
                            : `${cell.items.length} events`}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[10px] text-[#A4988A]">
                        {cell.isPast ? 'Past' : 'Open'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#EFE6D8] pt-3 text-xs text-[#6E6254]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#9A6B26]" />
                Confirmed Event
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-700" />
                Pending / Other Event
              </span>
              <span>Click any date to filter the list below.</span>
            </div>
          </div>

          {/* Quick Promo Banner Control */}
          <form
            onSubmit={handleSaveAnnouncement}
            className="flex flex-col justify-between rounded-2xl border border-[#E8DCCB] bg-white p-6 shadow-sm"
          >
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#9A6B26]" />
                <h2 className="font-serif text-lg font-bold">Announcement Banner</h2>
              </div>
              <p className="text-xs text-[#6E6254]">
                Display a seasonal special or booking notice across the site header banner.
              </p>
              <div>
                <label className="block text-xs font-semibold text-[#5C5144]">
                  Banner Message
                </label>
                <textarea
                  rows={3}
                  value={promoText}
                  onChange={(e) => setPromoText(e.target.value)}
                  placeholder="e.g., Summer Braai & Swim Specials Now Open — Book Before Dates Fill Up!"
                  className="mt-1 w-full rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] p-3 text-sm outline-none focus:border-[#9A6B26]"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={promoActive}
                  onChange={(e) => setPromoActive(e.target.checked)}
                  className="h-4 w-4 rounded border-[#D8CBB8] text-[#9A6B26] focus:ring-[#9A6B26]"
                />
                <span>Show banner on live site</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={savingPromo}
              className="mt-6 w-full rounded-xl bg-[#2B2620] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black disabled:opacity-60"
            >
              {savingPromo ? 'Saving Banner...' : 'Save Banner Settings'}
            </button>
          </form>
        </div>

        {/* Upcoming vs Past Events Separation + Filters */}
        <div className="rounded-2xl border border-[#E8DCCB] bg-white p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EFE6D8] pb-4">
            {/* Upcoming / Past / All Tabs */}
            <div className="inline-flex rounded-xl bg-[#FAF6F0] p-1 border border-[#E8DCCB]">
              <button
                type="button"
                onClick={() => setTimeTab('upcoming')}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  timeTab === 'upcoming'
                    ? 'bg-[#9A6B26] text-white shadow-xs'
                    : 'text-[#5C5144] hover:text-[#2B2620]'
                }`}
              >
                <Clock className="h-4 w-4" />
                Upcoming Events ({upcomingBookings.length})
              </button>
              <button
                type="button"
                onClick={() => setTimeTab('past')}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  timeTab === 'past'
                    ? 'bg-[#2B2620] text-white shadow-xs'
                    : 'text-[#5C5144] hover:text-[#2B2620]'
                }`}
              >
                <History className="h-4 w-4" />
                Past Events ({pastBookings.length})
              </button>
              <button
                type="button"
                onClick={() => setTimeTab('all')}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                  timeTab === 'all'
                    ? 'bg-[#EAE0D2] text-[#2B2620]'
                    : 'text-[#5C5144] hover:text-[#2B2620]'
                }`}
              >
                All ({bookings.length})
              </button>
            </div>

            {/* Search & Status Filter */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8A7D6E]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ref, client, phone..."
                  className="rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#9A6B26]"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-[#D8CBB8] bg-[#FAF6F0] px-3 py-2 text-sm outline-none focus:border-[#9A6B26]"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-bold">
              {selectedDate
                ? `Events on ${formatDisplayDate(selectedDate)}`
                : timeTab === 'upcoming'
                  ? 'Upcoming Events'
                  : timeTab === 'past'
                    ? 'Past Events'
                    : 'All Events'}
            </h3>
            <span className="text-xs font-medium text-[#6E6254]">
              Showing {filteredBookings.length} {filteredBookings.length === 1 ? 'booking' : 'bookings'}
            </span>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-[#6E6254]">Loading bookings...</div>
          ) : filteredBookings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D8CBB8] bg-[#FAF6F0]/60 py-10 text-center text-sm text-[#6E6254]">
              No {timeTab === 'all' ? '' : timeTab} events match the current filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E8DCCB] text-xs font-bold uppercase tracking-wider text-[#6E6254]">
                    <th className="px-3 py-3">Ref &amp; Date</th>
                    <th className="px-3 py-3">Client</th>
                    <th className="px-3 py-3">Event &amp; Guests</th>
                    <th className="px-3 py-3">Quote &amp; Split</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE6D8]">
                  {filteredBookings.map((b) => {
                    const total = Number(b.estimatedTotal) || 0;
                    const deposit =
                      typeof b.depositDueNow === 'number' && b.depositDueNow > 0
                        ? b.depositDueNow
                        : Math.round(total * 0.5);
                    const balance =
                      typeof b.balanceDue === 'number' && b.balanceDue >= 0
                        ? b.balanceDue
                        : Math.max(0, total - deposit);
                    const isPastEvent = String(b.eventDate || '').slice(0, 10) < todayStr;

                    return (
                      <tr
                        key={String(b.id)}
                        className={`align-top transition hover:bg-[#FAF6F0]/70 ${
                          isPastEvent ? 'bg-[#FAF8F5]/60' : ''
                        }`}
                      >
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <div className="font-mono text-xs font-bold text-[#9A6B26]">
                            {b.bookingReference}
                          </div>
                          <div className="mt-0.5 font-semibold text-[#2B2620]">
                            {formatDisplayDate(b.eventDate)}
                          </div>
                          <span
                            className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isPastEvent
                                ? 'bg-stone-200 text-stone-700'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {isPastEvent ? (
                              <>
                                <History className="h-2.5 w-2.5" /> Past
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-2.5 w-2.5" /> Upcoming
                              </>
                            )}
                          </span>
                        </td>

                        <td className="px-3 py-3.5">
                          <div className="font-semibold text-[#2B2620]">{b.clientName || '-'}</div>
                          <div className="text-xs text-[#6E6254]">{b.clientPhone || '-'}</div>
                          {b.clientEmail && (
                            <div className="text-xs text-[#6E6254]">{b.clientEmail}</div>
                          )}
                        </td>

                        <td className="px-3 py-3.5 max-w-xs">
                          <div className="font-medium text-[#2B2620]">{b.eventType}</div>
                          <div className="text-xs text-[#6E6254]">
                            {b.guestCount} {b.guestCount === 1 ? 'guest' : 'guests'}
                            {b.cateringTier ? ` • ${b.cateringTier}` : ''}
                          </div>
                          {b.cateringNotes && (
                            <div className="mt-1 text-xs italic text-[#6E6254]">
                              Sides/Notes: {b.cateringNotes}
                            </div>
                          )}
                          {b.specialRequests && (
                            <div className="mt-1 text-xs text-[#6E6254]">
                              Note: {b.specialRequests}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <div className="font-bold text-[#2B2620]">{formatRand(total)}</div>
                          <div className="text-xs text-[#6E6254]">
                            50% Dep: {formatRand(deposit)} • Bal: {formatRand(balance)}
                          </div>
                          <div className="text-[11px] text-[#8A7D6E]">
                            +R{VENUE_DETAILS.damageDeposit} damage dep.
                          </div>
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <select
                            aria-label={`Booking status for ${b.bookingReference}`}
                            value={String(b.status || 'pending').toLowerCase()}
                            onChange={(e) =>
                              handleUpdateBooking(b, { status: e.target.value })
                            }
                            className="rounded-lg border border-[#D8CBB8] bg-white px-2.5 py-1.5 text-xs font-semibold capitalize"
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <select
                            aria-label={`Payment status for ${b.bookingReference}`}
                            value={String(b.paymentStatus || 'unpaid').toLowerCase()}
                            onChange={(e) =>
                              handleUpdateBooking(b, { paymentStatus: e.target.value })
                            }
                            className="rounded-lg border border-[#D8CBB8] bg-white px-2.5 py-1.5 text-xs font-semibold"
                          >
                            <option value="unpaid">Unpaid</option>
                            <option value="deposit_paid">50% Deposit Paid</option>
                            <option value="paid">Paid in Full</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Admin;