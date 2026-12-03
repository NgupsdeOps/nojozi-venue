import Quote from './Quote';
import { VENUE_DETAILS } from '../lib/bookingContract';

export default function Contact() {
  return (
    <div>
      <div className="border-b border-neutral-200 bg-neutral-50 px-6 py-6 text-sm text-neutral-700">
        <div className="mx-auto max-w-4xl">
          <p className="font-semibold text-neutral-900">{VENUE_DETAILS.companyName}</p>
          <p className="mt-1">
            {VENUE_DETAILS.address} • Call / WhatsApp: {VENUE_DETAILS.phoneDisplay}
          </p>
        </div>
      </div>
      <Quote />
    </div>
  );
}