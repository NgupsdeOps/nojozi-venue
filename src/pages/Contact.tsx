import Quote from './Quote';
import { VENUE_DETAILS } from '../lib/bookingContract';
import { usePageMeta } from '../lib/usePageMeta';

export default function Contact() {

  
usePageMeta({
  title: 'Contact & Directions | Nojozi Venue, 18 Milner Drive, Kibler Park',
  description:
    'Get directions to 18 Milner Drive, Kibler Park, Johannesburg South, or reach Nojozi Venue on WhatsApp (069 909 0089) and email.',
  canonicalPath: '/contact',
});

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