import { Link } from 'react-router-dom';
import { VENUE_DETAILS } from './lib/bookingContract';

export default function Terms() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-14 text-neutral-900">
      <div className="mb-10 border-b border-neutral-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
          {VENUE_DETAILS.companyName}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Venue Booking Contract &amp; Terms
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          Venue Address: {VENUE_DETAILS.address} • Phone / WhatsApp: {VENUE_DETAILS.phoneDisplay}
        </p>
      </div>

      <div className="space-y-8 text-sm leading-relaxed text-neutral-700">
        <section>
          <h2 className="text-lg font-semibold text-neutral-900">1. Payment Terms &amp; 50/50 Split</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              <strong>50% Non-Refundable Deposit:</strong> 50% of the total fee is payable upfront to
              lock in your booking date.
            </li>
            <li>
              <strong>50% Final Balance:</strong> The remaining 50% balance is due on or before the
              event date.
            </li>
            <li>
              <strong>Cleaning &amp; Damage Deposit:</strong> A cleaning charge is included in the
              venue fee, and a <strong>R300.00 refundable damage deposit</strong> applies.
            </li>
            <li>
              <strong>Maximum Capacity:</strong> The venue accommodates up to{' '}
              <strong>{VENUE_DETAILS.maxGuests} guests</strong>. Any special or premium catering
              must be agreed in writing and may incur additional charges.
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-neutral-200 bg-neutral-50 p-5">
          <h2 className="text-lg font-semibold text-neutral-900">2. EFT Banking Details</h2>
          <p className="mt-2 text-neutral-600">
            Please use your <strong>Name &amp; Surname + Booking Reference</strong> as the payment
            reference and share proof of payment via WhatsApp ({VENUE_DETAILS.phoneDisplay}).
          </p>
          <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase text-neutral-500">Bank</dt>
              <dd className="font-medium text-neutral-900">{VENUE_DETAILS.bank.bankName}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-neutral-500">Account Holder</dt>
              <dd className="font-medium text-neutral-900">{VENUE_DETAILS.bank.accountHolder}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-neutral-500">Account Type</dt>
              <dd className="font-medium text-neutral-900">{VENUE_DETAILS.bank.accountType}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-neutral-500">Account Number</dt>
              <dd className="font-medium text-neutral-900">{VENUE_DETAILS.bank.accountNumber}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-neutral-500">Branch Code</dt>
              <dd className="font-medium text-neutral-900">{VENUE_DETAILS.bank.branchCode}</dd>
            </div>
          </dl>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-neutral-900">3. Cancellation Policy</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              <strong>More than 7 days before the event date:</strong> The client forfeits the
              deposit.
            </li>
            <li>
              <strong>Less than 7 days before the event date:</strong> The client is liable for{' '}
              <strong>30% of the total rental fee</strong>.
            </li>
            <li>
              <strong>Venue cancellation:</strong> If the venue cancels due to unforeseen
              circumstances, any deposits and payments made by the client will be refunded.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-neutral-900">
            4. Use of Venue, Beverages, Liability &amp; Governing Law
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              Clients must not damage venue property and must follow venue rules on noise levels,
              decorations, catering, and guest conduct. Management may refuse entry or eject
              guests displaying inappropriate conduct.
            </li>
            <li>
              <strong>Beverages:</strong> Only <strong>canned or plastic beverages</strong> are
              permitted; glass bottles are prohibited unless agreed in advance.
            </li>
            <li>
              <strong>Insurance &amp; Liability:</strong> Clients are responsible for event insurance
              where needed. The venue is not liable for loss, damage, or injury unless caused by
              gross negligence or wilful misconduct of the venue.
            </li>
            <li>
              <strong>Governing Law:</strong> Governed by the laws of{' '}
              <strong>South Africa in the province of Gauteng</strong>.
            </li>
          </ul>
        </section>
      </div>

      <div className="mt-10 flex flex-wrap gap-4 border-t border-neutral-200 pt-6">
        <Link
          to="/quote"
          className="rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-800"
        >
          Proceed to Booking Form
        </Link>
        <Link
          to="/contact"
          className="rounded-lg border border-neutral-300 px-5 py-2.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
        >
          Contact &amp; Enquiry
        </Link>
      </div>
    </div>
  );
}