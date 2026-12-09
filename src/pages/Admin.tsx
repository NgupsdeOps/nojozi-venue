import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Download,
  Lock,
  MessageCircle,
  PlusCircle,
  RefreshCw,
  Search,
} from 'lucide-react';
import { AvailabilityCalendar } from '../components/AvailabilityCalendar';
import type { BookedSlot } from '../components/AvailabilityCalendar';
import { downloadInvoicePdf } from '../lib/invoicePdfClient';
import { usePageMeta } from '../lib/usePageMeta';

interface BookingRecord {
  id: number;
  booking_reference?: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  event_package: string;
  event_date: string;
  guest_count: number;
  catering_tier?: string;
  decor_theme?: string;
  sound_package?: string;
  special_requests?: string;
  estimated_total: number;
  payment_status?: string;
  status?: string;
}

export default function Admin() {

  usePageMeta({
  title: 'Admin Dashboard | Nojozi Venue',
  description: 'Internal venue operations and booking schedule.',
  canonicalPath: '/admin',
  noIndex: true,
});

  const [adminKey, setAdminKey] = useState(() => sessionStorage.getItem('njz_admin_key') || '');
  const [passwordInput, setPasswordInput] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Filters & Tabs
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [searchTerm, setSearchTerm] = useState('');

  // Manual Offline Booking / Block Date Form
  const [manualDate, setManualDate] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualPackage, setManualPackage] = useState('Private Function (Offline Contact)');
  const [manualGuests, setManualGuests] = useState(30);
  const [manualTotal, setManualTotal] = useState(0);
  const [manualPaymentStatus, setManualPaymentStatus] = useState('deposit_paid');
  const [manualNotes, setManualNotes] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);

  const fetchBookings = async (keyToUse: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin-bookings', {
        headers: { 'x-admin-key': keyToUse },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to authenticate.');
      }
      setBookings(Array.isArray(data.bookings) ? data.bookings : []);
      setIsAuthenticated(true);
      sessionStorage.setItem('njz_admin_key', keyToUse);
      setAdminKey(keyToUse);
    } catch (err: any) {
      setError(err.message || 'Unable to load bookings.');
      setIsAuthenticated(false);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    fetchBookings(passwordInput.trim());
  };

  const handleManualBlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualDate) return;
    setSavingManual(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/admin-bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': adminKey,
        },
        body: JSON.stringify({
          eventDate: manualDate,
          clientName: manualName || 'Personal Contact / Blocked Date',
          clientPhone: manualPhone || '069 909 0089',
          eventPackage: manualPackage,
          guestCount: manualGuests,
          estimatedTotal: manualTotal,
          paymentStatus: manualPaymentStatus,
          notes: manualNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to block date.');

      setSuccessMsg(data.message || `Date ${manualDate} marked as booked.`);
      setManualDate('');
      setManualName('');
      setManualPhone('');
      setManualTotal(0);
      setManualNotes('');
      await fetchBookings(adminKey);
    } catch (err: any) {
      setError(err.message || 'Could not save offline booking.');
    } finally {
      setSavingManual(false);
    }
  };

const handleStatusUpdate = async (
    id: number,
    updates: { status?: string; paymentStatus?: string }
  ) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/admin-bookings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': adminKey,
        },
        body: JSON.stringify({ id, ...updates }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.details || data.error || `Update failed (${res.status})`);
      }

      setBookings((prev) =>
        prev.map((row) =>
          row.id === id
            ? {
                ...row,
                ...(updates.status ? { status: updates.status } : {}),
                ...(updates.paymentStatus ? { payment_status: updates.paymentStatus } : {}),
              }
            : row
        )
      );
      setSuccessMsg('Booking updated.');
    } catch (err: any) {
      setError(err.message || 'Could not update booking.');
      await fetchBookings(adminKey);
    }
  };

  const bookedSlots: BookedSlot[] = useMemo(() => {
    return bookings
      .filter((b) => (b.status || '').toLowerCase() !== 'cancelled' && b.event_date)
      .map((b) => ({
        date: String(b.event_date).slice(0, 10),
        packageLabel: `${b.event_package} (${b.client_name})`,
        status: b.status || 'confirmed',
      }));
  }, [bookings]);

  const { upcomingBookings, pastBookings, totalRevenue, pendingDepositsCount } = useMemo(() => {
    const active = bookings.filter((b) => (b.status || '').toLowerCase() !== 'cancelled');
    const upcoming = active
      .filter((b) => String(b.event_date).slice(0, 10) >= todayIso)
      .sort((a, b) => String(a.event_date).localeCompare(String(b.event_date)));

    const past = active
      .filter((b) => String(b.event_date).slice(0, 10) < todayIso)
      .sort((a, b) => String(b.event_date).localeCompare(String(a.event_date)));

    const revenue = active.reduce((sum, b) => sum + Number(b.estimated_total || 0), 0);
    const unpaid = upcoming.filter((b) => (b.payment_status || 'unpaid') === 'unpaid').length;

    return {
      upcomingBookings: upcoming,
      pastBookings: past,
      totalRevenue: revenue,
      pendingDepositsCount: unpaid,
    };
  }, [bookings, todayIso]);

  const displayedBookings = useMemo(() => {
    const base =
      activeTab === 'upcoming'
        ? upcomingBookings
        : activeTab === 'past'
          ? pastBookings
          : bookings;

    if (!searchTerm.trim()) return base;
    const q = searchTerm.toLowerCase();
    return base.filter(
      (b) =>
        (b.client_name || '').toLowerCase().includes(q) ||
        (b.client_phone || '').toLowerCase().includes(q) ||
        (b.booking_reference || '').toLowerCase().includes(q) ||
        (b.event_package || '').toLowerCase().includes(q) ||
        String(b.event_date || '').includes(q)
    );
  }, [activeTab, upcomingBookings, pastBookings, bookings, searchTerm]);

  const exportCsv = () => {
    const headers = [
      'Reference',
      'Event Date',
      'Client Name',
      'Phone',
      'Email',
      'Package',
      'Guests',
      'Total (ZAR)',
      'Payment Status',
      'Booking Status',
    ];
    const rows = displayedBookings.map((b) => [
      b.booking_reference || `ID-${b.id}`,
      String(b.event_date).slice(0, 10),
      `"${(b.client_name || '').replace(/"/g, '""')}"`,
      b.client_phone || '',
      b.client_email || '',
      `"${(b.event_package || '').replace(/"/g, '""')}"`,
      b.guest_count || 0,
      b.estimated_total || 0,
      b.payment_status || 'unpaid',
      b.status || 'pending',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Nojozi-Bookings-${activeTab}-${todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-[75vh] bg-[#faf6f0] px-4 py-16">
        <div className="mx-auto max-w-md rounded-xl border border-[#e7dfd3] bg-white p-8 shadow-xs">
          <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#faf6f0] text-[#9a6b26]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="font-serif text-2xl text-[#1a1a1a]">Nojozi Venue Admin</h1>
          <p className="mt-1 text-sm text-[#6b6054]">
            Enter your admin passcode to manage bookings, block dates, and track payments.
          </p>

          {error && (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5b5247]">
                Admin Passcode
              </label>
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter admin passcode"
                className="mt-1.5 w-full rounded-md border border-[#dcd2c3] px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-[#9a6b26] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#82591e] disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Open Admin Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf6f0] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Top Bar */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-serif text-3xl text-[#1a1a1a]">Venue Operations &amp; Schedule</h1>
            <p className="text-sm text-[#6b6054]">
              Manage upcoming &amp; past events, block dates from personal contacts, and export invoices.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fetchBookings(adminKey)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#dcd2c3] bg-white px-3.5 py-2 text-xs font-semibold text-[#1a1a1a] hover:bg-[#faf6f0]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1a1a1a] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#333]"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#e7dfd3] bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6b6054]">
              Upcoming Events
            </p>
            <p className="mt-2 font-serif text-3xl text-[#1a1a1a]">{upcomingBookings.length}</p>
          </div>
          <div className="rounded-xl border border-[#e7dfd3] bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6b6054]">
              Past Events Completed
            </p>
            <p className="mt-2 font-serif text-3xl text-[#1a1a1a]">{pastBookings.length}</p>
          </div>
          <div className="rounded-xl border border-[#e7dfd3] bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6b6054]">
              Awaiting 50% Deposit
            </p>
            <p className="mt-2 font-serif text-3xl text-[#b45309]">{pendingDepositsCount}</p>
          </div>
          <div className="rounded-xl border border-[#e7dfd3] bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6b6054]">
              Active Pipeline Value
            </p>
            <p className="mt-2 font-serif text-3xl text-[#9a6b26]">
              R {totalRevenue.toLocaleString()}
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="flex items-center gap-2 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            <CheckCircle2 className="h-4 w-4" />
            {successMsg}
          </div>
        )}

        {/* Calendar + Manual Offline Booking / Date Blocker */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <AvailabilityCalendar
              bookedSlots={bookedSlots}
              selectedDate={manualDate}
              onSelectDate={(iso) => setManualDate(iso)}
              showLabels
            />
          </div>

          <div className="rounded-xl border border-[#e7dfd3] bg-white p-6 shadow-xs lg:col-span-5">
            <div className="flex items-center gap-2 border-b border-[#efe8dd] pb-3">
              <PlusCircle className="h-5 w-5 text-[#9a6b26]" />
              <h2 className="font-serif text-xl text-[#1a1a1a]">
                Log Offline Booking / Block Date
              </h2>
            </div>
            <p className="mt-2 text-xs text-[#6b6054]">
              Use this when a client books via WhatsApp, phone call, or personal contact—or to mark a date unavailable on the website calendar.
            </p>

            <form onSubmit={handleManualBlockSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-[#5b5247]">
                  Date to Mark Booked / Unavailable *
                </label>
                <input
                  type="date"
                  required
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5b5247]">
                    Client / Contact Name
                  </label>
                  <input
                    type="text"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="e.g., Thabo M. (Phone)"
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5b5247]">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={manualPhone}
                    onChange={(e) => setManualPhone(e.target.value)}
                    placeholder="e.g., 072 123 4567"
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5b5247]">
                    Event Type / Reason
                  </label>
                  <input
                    type="text"
                    value={manualPackage}
                    onChange={(e) => setManualPackage(e.target.value)}
                    placeholder="e.g., Private Pool Party / Maintenance"
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5b5247]">
                    Agreed Amount (ZAR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={manualTotal}
                    onChange={(e) => setManualTotal(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5b5247]">
                    Guests
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={80}
                    value={manualGuests}
                    onChange={(e) => setManualGuests(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#5b5247]">
                    Payment Status
                  </label>
                  <select
                    value={manualPaymentStatus}
                    onChange={(e) => setManualPaymentStatus(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#dcd2c3] bg-white px-3 py-2 text-sm"
                  >
                    <option value="deposit_paid">50% Deposit Paid</option>
                    <option value="fully_paid">Fully Paid</option>
                    <option value="unpaid">Unpaid / Hold</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-[#5b5247]">
                  Internal Notes
                </label>
                <input
                  type="text"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="Optional notes (e.g., R300 damage deposit paid cash)"
                  className="mt-1 w-full rounded-md border border-[#dcd2c3] px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingManual}
                className="w-full rounded-md bg-[#9a6b26] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#82591e] disabled:opacity-60"
              >
                {savingManual ? 'Saving to Schedule...' : 'Mark Date Booked / Unavailable'}
              </button>
            </form>
          </div>
        </div>

        {/* Upcoming vs Past Bookings Table */}
        <div className="rounded-xl border border-[#e7dfd3] bg-white p-6 shadow-xs">
          <div className="flex flex-col justify-between gap-4 border-b border-[#efe8dd] pb-4 md:flex-row md:items-center">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('upcoming')}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold ${
                  activeTab === 'upcoming'
                    ? 'bg-[#9a6b26] text-white'
                    : 'bg-[#faf6f0] text-[#4a4238] hover:bg-[#efe8dd]'
                }`}
              >
                Upcoming Bookings ({upcomingBookings.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('past')}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold ${
                  activeTab === 'past'
                    ? 'bg-[#9a6b26] text-white'
                    : 'bg-[#faf6f0] text-[#4a4238] hover:bg-[#efe8dd]'
                }`}
              >
                Past Bookings ({pastBookings.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold ${
                  activeTab === 'all'
                    ? 'bg-[#9a6b26] text-white'
                    : 'bg-[#faf6f0] text-[#4a4238] hover:bg-[#efe8dd]'
                }`}
              >
                All Records ({bookings.length})
              </button>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#8c8070]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search client, phone, ref, date..."
                className="w-full rounded-md border border-[#dcd2c3] py-2 pr-3 pl-9 text-xs"
              />
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#efe8dd] text-[11px] font-semibold uppercase tracking-wider text-[#6b6054]">
                  <th className="py-3 pr-3">Event Date</th>
                  <th className="py-3 pr-3">Client &amp; Ref</th>
                  <th className="py-3 pr-3">Package &amp; Guests</th>
                  <th className="py-3 pr-3">Total &amp; 50% Deposit</th>
                  <th className="py-3 pr-3">Payment</th>
                  <th className="py-3 pr-3">Status</th>
                  <th className="py-3 text-right">Actions</th>
                  
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f3ede4]">
                {displayedBookings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#6b6054]">
                      No bookings found in this view.
                    </td>
                  </tr>
                ) : (
                  displayedBookings.map((b) => {
                    const total = Number(b.estimated_total || 0);
                    const damageDeposit = 300;
                    const serviceAmount = Math.max(0, total - damageDeposit);
                    const deposit = Math.round(serviceAmount * 0.5);
                    const cleanPhone = (b.client_phone || '').replace(/\D/g, '');
                    const waPhone = cleanPhone.startsWith('0')
                      ? `27${cleanPhone.slice(1)}`
                      : cleanPhone;

                    return (
                      <tr key={b.id} className="hover:bg-[#faf8f5]">
                        <td className="py-3 pr-3 font-semibold text-[#1a1a1a]">
                          <span className="inline-flex items-center gap-1">
                            <CalendarIcon className="h-3.5 w-3.5 text-[#9a6b26]" />
                            {String(b.event_date).slice(0, 10)}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-[#1a1a1a]">{b.client_name}</div>
                          <div className="text-[11px] text-[#6b6054]">
                            {b.client_phone} • {b.booking_reference || `#${b.id}`}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-medium text-[#1a1a1a]">{b.event_package}</div>
                          <div className="text-[11px] text-[#6b6054]">{b.guest_count} guests</div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-[#1a1a1a]">
                            R {total.toLocaleString()}
                          </div>
                          <div className="text-[11px] text-[#6b6054]">
                            50%: R {deposit.toLocaleString()}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <select
                            value={b.payment_status || 'unpaid'}
                            onChange={(e) =>
                              handleStatusUpdate(b.id, { paymentStatus: e.target.value })
                            }
                            className="rounded border border-[#dcd2c3] bg-white px-2 py-1 text-xs"
                          >
                            <option value="unpaid">Unpaid</option>
                            <option value="deposit_paid">Deposit Paid</option>
                            <option value="fully_paid">Fully Paid</option>
                            <option value="damage_refunded">Damage Deposit Refunded</option>
                          </select>
                        </td>

                        <td className="py-3 pr-3">
                          <select
                            value={b.status || 'pending'}
                            onChange={(e) => handleStatusUpdate(b.id, { status: e.target.value })}
                            className="rounded border border-[#dcd2c3] bg-white px-2 py-1 text-xs"
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed (Blocks Date)</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled (Frees Date)</option>
                          </select>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {waPhone && (
                              <a
                                href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                                  `Hello ${b.client_name}, following up on your Nojozi Venue booking (${
                                    b.booking_reference || `#${b.id}`
                                  }) for ${String(b.event_date).slice(0, 10)}.`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="WhatsApp Client"
                                className="rounded border border-[#dcd2c3] p-1.5 text-[#1f512b] hover:bg-[#eef8ef]"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              title="Download Invoice PDF"
                              onClick={() =>
                                downloadInvoicePdf({
                                  bookingReference: b.booking_reference || `NJZ-${b.id}`,
                                  issueDate: new Date().toLocaleDateString('en-ZA'),
                                  clientName: b.client_name,
                                  clientEmail: b.client_email || '',
                                  clientPhone: b.client_phone || '',
                                  eventPackageLabel: b.event_package,
                                  eventDate: String(b.event_date).slice(0, 10),
                                  guestCount: Number(b.guest_count || 1),
                                  cateringTitle: b.catering_tier || 'Standard',
                                  decorLabel: b.decor_theme || 'Standard',
                                  soundLabel: b.sound_package || 'Standard',
                                  venueCost: total,
                                  cateringCost: 0,
                                  decorCost: 0,
                                  soundCost: 0,
                                  extrasCost: 0,
                                  estimatedTotal: total,
                                  depositDueNow: deposit,
                                  damageDeposit: 300,
                                  totalUpfrontDue: deposit + 300,
                                  balanceDue: total - deposit,
                                })
                              }
                              className="rounded border border-[#dcd2c3] p-1.5 text-[#9a6b26] hover:bg-[#faf6f0]"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}